export type ChordMark = { id: string; chord: string; line: number; index: number };

export type Paragraph = {
  id: string;
  title: string;
  text: string;
  repetitions: number;
  chords: ChordMark[];
  repeatChords?: Record<string, ChordMark[]>;
};

export type SongContent = { version?: 2; paragraphs: Paragraph[] };

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const FLAT_ROOTS = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];

function mod12(value: number) {
  return ((value % 12) + 12) % 12;
}

type ParsedRoot = { letter: string; accidental: '' | '#' | 'b'; pitch: number };

function parseRoot(token: string): ParsedRoot | null {
  const match = /^([A-Ga-g])([#b]?)/.exec(token.trim());
  if (!match) return null;
  const letter = match[1]!.toUpperCase();
  const accidental = (match[2] ?? '') as '' | '#' | 'b';
  const pitch = mod12(
    SHARP_NAMES.indexOf(letter) + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0),
  );
  return { letter, accidental, pitch };
}

function nameForPitch(pitch: number, preferFlats: boolean) {
  return preferFlats ? FLAT_NAMES[pitch]! : SHARP_NAMES[pitch]!;
}

function transposePiece(piece: string, semitones: number) {
  const match = /^([A-Ga-g][#b]?)(.*)$/.exec(piece.trim());
  if (!match) return piece;
  const rootText = match[1]!;
  const suffix = match[2] ?? '';
  const root = parseRoot(rootText);
  if (!root) return piece;
  const preferFlats = root.accidental === 'b' || (!root.accidental && FLAT_ROOTS.includes(root.letter));
  return `${nameForPitch(mod12(root.pitch + semitones), preferFlats)}${suffix}`;
}

function transposeToken(token: string, semitones: number) {
  if (!token.trim()) return token;
  const [main, bass, ...rest] = token.split('/');
  const nextMain = transposePiece(main ?? '', semitones);
  if (bass === undefined) return nextMain;
  const nextBass = transposePiece(bass, semitones);
  return [nextMain, nextBass, ...rest].join('/');
}

export function transposeChord(chord: string, semitones: number): string {
  if (!chord.trim() || semitones === 0) return chord;
  return chord
    .trim()
    .split(/\s+/)
    .map((token) => transposeToken(token, semitones))
    .join(' ');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNonNegativeInt(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0;
}

function normalizeMark(
  raw: unknown,
  fallbackId: string,
  line: number,
  markIndex: number,
): ChordMark | null {
  if (typeof raw === 'string') {
    return raw.trim() ? { id: `${fallbackId}-c${markIndex}`, chord: raw.trim(), line, index: 0 } : null;
  }
  const value = asRecord(raw);
  if (!value) return null;
  const chord = asString(value.chord).trim();
  if (!chord) return null;
  return {
    id: asString(value.id, `${fallbackId}-c${markIndex}`),
    chord,
    line: asNonNegativeInt(value.line ?? line),
    index: asNonNegativeInt(value.index),
  };
}

function normalizeMarks(value: unknown, fallbackId: string, line: number): ChordMark[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, markIndex) => normalizeMark(raw, fallbackId, line, markIndex))
    .filter((mark): mark is ChordMark => mark !== null);
}

function parseParagraph(raw: unknown, index: number): Paragraph {
  const value = asRecord(raw) ?? {};
  const id = asString(value.id, `paragraph-${index}`);
  const repetitions = Math.max(1, asNonNegativeInt(value.repetitions ?? 1));
  const repeatChords: Record<string, ChordMark[]> = {};
  const rawRepeats = asRecord(value.repeatChords);
  if (rawRepeats) {
    for (const [key, marks] of Object.entries(rawRepeats)) {
      if (Array.isArray(marks)) repeatChords[key] = normalizeMarks(marks, `${id}-r${key}`, 0);
    }
  }
  return {
    id,
    title: asString(value.title, 'Estrofa'),
    text: asString(value.text),
    repetitions,
    chords: normalizeMarks(value.chords, id, 0),
    ...(Object.keys(repeatChords).length ? { repeatChords } : {}),
  };
}

export function parseContent(value: unknown): SongContent {
  let source = value;
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch {
      source = null;
    }
  }
  const record = asRecord(source);
  if (!record) return { version: 2, paragraphs: [] };

  if (Array.isArray(record.paragraphs)) {
    return {
      version: 2,
      paragraphs: record.paragraphs.map((raw, index) => parseParagraph(raw, index)),
    };
  }

  if (Array.isArray(record.lines)) {
    const lines = record.lines.map((raw, lineIndex) => {
      const fallbackId = `line-${lineIndex}`;
      if (typeof raw === 'string') {
        return { id: fallbackId, text: raw, chords: [] as ChordMark[] };
      }
      const line = asRecord(raw) ?? {};
      return {
        id: asString(line.id, fallbackId),
        text: asString(line.text),
        chords: normalizeMarks(line.chords, fallbackId, lineIndex).map((mark) => ({
          ...mark,
          line: lineIndex,
        })),
      };
    });
    return {
      version: 2,
      paragraphs: [
        {
          id: 'paragraph-0',
          title: 'Estrofa',
          text: lines.map((line) => line.text).join('\n'),
          repetitions: 1,
          chords: lines.flatMap((line) => line.chords),
        },
      ],
    };
  }

  return { version: 2, paragraphs: [] };
}

function transposeMarks(marks: ChordMark[], offset: number): ChordMark[] {
  return marks.map((mark) => ({ ...mark, chord: transposeChord(mark.chord, offset) }));
}

export function transposeContent(content: SongContent, offset: number): SongContent {
  if (offset === 0) return content;
  return {
    ...content,
    paragraphs: content.paragraphs.map((paragraph) => ({
      ...paragraph,
      chords: transposeMarks(paragraph.chords, offset),
      ...(paragraph.repeatChords
        ? {
            repeatChords: Object.fromEntries(
              Object.entries(paragraph.repeatChords).map(([key, marks]) => [
                key,
                transposeMarks(marks, offset),
              ]),
            ),
          }
        : {}),
    })),
  };
}

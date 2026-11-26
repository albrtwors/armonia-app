import type { ChordMark, Paragraph, SongContent } from '@/lib/types';

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const FLAT_ROOTS = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];

export const CHORD_SUFFIXES = [
  '',
  'm',
  '7',
  'm7',
  'maj7',
  'sus2',
  'sus4',
  'add9',
  'dim',
  'aug',
  'm7b5',
  '9',
];

export const COMMON_CHORDS = [
  'C',
  'D',
  'E',
  'F',
  'G',
  'A',
  'B',
  'Am',
  'Dm',
  'Em',
  'Fm',
  'Gm',
  'Bm',
  'C#m',
  'F#m',
  'C7',
  'D7',
  'E7',
  'F7',
  'G7',
  'A7',
  'B7',
  'Am7',
  'Dm7',
  'Em7',
  'Cmaj7',
  'Fmaj7',
  'Gmaj7',
  'Csus4',
  'Gsus4',
  'Asus4',
  'Cadd9',
  'Gadd9',
  'Bb',
  'Eb',
  'Ab',
  'F#',
  'C#',
  'G#',
];

export const PARAGRAPH_TITLES = ['Estrofa', 'Coro', 'Puente', 'Intro', 'Outro', 'Instrumental'];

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

export function chordRootPitchClass(chord: string): number | null {
  const main = chord.trim().split('/')[0] ?? '';
  return parseRoot(main)?.pitch ?? null;
}

export function chordIntervals(chord: string): number[] {
  const main = chord.trim().split('/')[0] ?? '';
  const match = /^([A-Ga-g][#b]?)(.*)$/.exec(main);
  const suffix = match?.[2] ?? '';
  if (suffix.startsWith('dim')) return [0, 3, 6];
  if (suffix.startsWith('aug')) return [0, 4, 8];
  if (suffix.startsWith('sus2')) return [0, 2, 7];
  if (suffix.startsWith('sus4')) return [0, 5, 7];
  if (suffix.startsWith('m') && !suffix.startsWith('maj')) return [0, 3, 7];
  return [0, 4, 7];
}

export function emptyContent(): SongContent {
  return { version: 2, paragraphs: [] };
}

export function caretToLineIndex(text: string, selectionStart: number): { line: number; index: number } {
  const position = Math.max(0, Math.min(selectionStart, text.length));
  const lines = text.split('\n');
  let offset = 0;
  for (let line = 0; line < lines.length; line += 1) {
    const length = lines[line]?.length ?? 0;
    if (position < offset + length + 1 || line === lines.length - 1) {
      return { line, index: Math.max(0, Math.min(position - offset, length)) };
    }
    offset += length + 1;
  }
  return { line: 0, index: 0 };
}

export function lineIndexToOffset(text: string, line: number, index: number): number {
  const lines = text.split('\n');
  const targetLine = Math.max(0, Math.min(line, lines.length - 1));
  let offset = 0;
  for (let current = 0; current < targetLine; current += 1) {
    offset += (lines[current]?.length ?? 0) + 1;
  }
  return offset + Math.max(0, Math.min(index, lines[targetLine]?.length ?? 0));
}

export function getRepeatChords(paragraph: Paragraph, rep: number): ChordMark[] {
  const key = String(Math.max(0, rep - 1));
  return paragraph.repeatChords?.[key] ?? paragraph.chords;
}

export function setRepeatChords(paragraph: Paragraph, rep: number, marks: ChordMark[]): Paragraph {
  const key = String(Math.max(0, rep - 1));
  return {
    ...paragraph,
    repeatChords: { ...(paragraph.repeatChords ?? {}), [key]: marks },
  };
}

function normalizeMark(raw: unknown, fallbackId: string, line: number, index: number): ChordMark | null {
  if (typeof raw === 'string') {
    return raw.trim()
      ? { id: fallbackId, chord: raw.trim(), line, index: 0 }
      : null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const chord = typeof value.chord === 'string' ? value.chord.trim() : '';
  if (!chord) return null;
  const rawIndex = typeof value.index === 'number' ? value.index : Number(value.index);
  const rawLine = typeof value.line === 'number' ? value.line : Number(value.line);
  return {
    id: typeof value.id === 'string' ? value.id : fallbackId,
    chord,
    line: Number.isFinite(rawLine) ? Math.max(0, rawLine) : line,
    index: Number.isFinite(rawIndex) ? Math.max(0, rawIndex) : index,
  };
}

function normalizeMarks(value: unknown, prefix: string, line: number): ChordMark[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, index) => normalizeMark(raw, `${prefix}-c${index}`, line, index))
    .filter((mark): mark is ChordMark => mark !== null);
}

function normalizeRepeatChords(value: unknown, prefix: string): Record<string, ChordMark[]> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const result: Record<string, ChordMark[]> = {};
  for (const [key, marks] of Object.entries(value as Record<string, unknown>)) {
    const normalized = normalizeMarks(marks, `${prefix}-r${key}`, 0);
    if (normalized.length) result[key] = normalized;
  }
  return Object.keys(result).length ? result : undefined;
}

function parseLegacy(value: unknown): SongContent {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const lines = Array.isArray(source.lines) ? source.lines : [];
  const normalized = lines
    .map((raw, index) => {
      const id = `line-${index}`;
      if (typeof raw === 'string') return { id, text: raw, chords: [] as ChordMark[] };
      if (!raw || typeof raw !== 'object') return null;
      const line = raw as Record<string, unknown>;
      return {
        id: typeof line.id === 'string' ? line.id : id,
        text: typeof line.text === 'string' ? line.text : '',
        chords: normalizeMarks(line.chords, id, index).map((mark) => ({ ...mark, line: index })),
      };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);

  if (!normalized.length) return emptyContent();
  return {
    version: 2,
    paragraphs: [
      {
        id: 'paragraph-legacy',
        title: 'Estrofa',
        text: normalized.map((line) => line.text).join('\n'),
        repetitions: 1,
        chords: normalized.flatMap((line) => line.chords),
      },
    ],
  };
}

export function parseContent(value: unknown): SongContent {
  let source = value;
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch {
      return emptyContent();
    }
  }
  if (!source || typeof source !== 'object') return emptyContent();
  const record = source as Record<string, unknown>;
  if (!Array.isArray(record.paragraphs)) return parseLegacy(record);

  const paragraphs = record.paragraphs
    .map((raw, index): Paragraph | null => {
      const id = typeof raw === 'object' && raw !== null && typeof (raw as Record<string, unknown>).id === 'string'
        ? ((raw as Record<string, unknown>).id as string)
        : `paragraph-${index}`;
      if (!raw || typeof raw !== 'object') return null;
      const value = raw as Record<string, unknown>;
      const repetitions = Number(value.repetitions);
      return {
        id,
        title: typeof value.title === 'string' ? value.title : 'Estrofa',
        text: typeof value.text === 'string' ? value.text : '',
        repetitions: Number.isFinite(repetitions)
          ? Math.max(1, Math.min(20, Math.floor(repetitions)))
          : 1,
        chords: normalizeMarks(value.chords, id, 0),
        repeatChords: normalizeRepeatChords(value.repeatChords, id),
      };
    })
    .filter((paragraph): paragraph is Paragraph => paragraph !== null);

  return { version: 2, paragraphs };
}

function transposeMarks(marks: ChordMark[], semitones: number): ChordMark[] {
  return marks.map((mark) => ({ ...mark, chord: transposeChord(mark.chord, semitones) }));
}

export function transposeContent(content: SongContent, semitones: number): SongContent {
  if (semitones === 0) return content;
  return {
    ...content,
    version: 2,
    paragraphs: content.paragraphs.map((paragraph) => {
      const repeatChords = paragraph.repeatChords
        ? Object.fromEntries(
            Object.entries(paragraph.repeatChords).map(([key, marks]) => [
              key,
              transposeMarks(marks, semitones),
            ]),
          )
        : undefined;
      return {
        ...paragraph,
        chords: transposeMarks(paragraph.chords, semitones),
        repeatChords,
      };
    }),
  };
}

export function collectChords(content: SongContent): string[] {
  const found = new Set<string>();
  const addMarks = (marks: ChordMark[]) => {
    for (const mark of marks) {
      for (const chord of mark.chord.split(/[\s,]+/)) {
        if (chord.trim()) found.add(chord.trim());
      }
    }
  };
  for (const paragraph of content.paragraphs) {
    addMarks(paragraph.chords);
    for (const marks of Object.values(paragraph.repeatChords ?? {})) addMarks(marks);
  }
  return Array.from(found).sort((a, b) => a.localeCompare(b, 'es'));
}

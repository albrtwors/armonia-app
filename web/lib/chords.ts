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

function transposeMarks(marks: ChordMark[], semitones: number): ChordMark[] {
  return marks.map((mark) => ({ ...mark, chord: transposeChord(mark.chord, semitones) }));
}

export function transposeContent(content: SongContent, semitones: number): SongContent {
  if (semitones === 0) return content;
  return {
    version: content.version ?? 2,
    paragraphs: content.paragraphs.map((paragraph) => {
      const next: Paragraph = {
        ...paragraph,
        chords: transposeMarks(paragraph.chords, semitones),
      };
      if (paragraph.repeatChords) {
        next.repeatChords = Object.fromEntries(
          Object.entries(paragraph.repeatChords).map(([key, marks]) => [
            key,
            transposeMarks(marks, semitones),
          ]),
        );
      }
      return next;
    }),
  };
}

function normalizeMark(raw: unknown, fallbackId: string, line: number): ChordMark | null {
  if (typeof raw === 'string') {
    return raw.trim() ? { id: fallbackId, chord: raw.trim(), line, index: 0 } : null;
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
    line: Number.isFinite(rawLine) ? Math.max(0, Math.round(rawLine)) : line,
    index: Number.isFinite(rawIndex) ? Math.max(0, Math.round(rawIndex)) : 0,
  };
}

function normalizeMarks(value: unknown, fallbackId: string, defaultLine: number): ChordMark[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, index) => normalizeMark(raw, `${fallbackId}-c${index}`, defaultLine))
    .filter((mark): mark is ChordMark => mark !== null);
}

function normalizeRepeatChords(value: unknown, paragraphId: string): Record<string, ChordMark[]> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const result: Record<string, ChordMark[]> = {};
  for (const [key, marks] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d+$/.test(key)) continue;
    result[key] = normalizeMarks(marks, `${paragraphId}-r${key}`, 0);
  }
  return result;
}

function normalizeParagraph(raw: unknown, index: number): Paragraph | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const id = typeof value.id === 'string' && value.id ? value.id : `paragraph-${index}`;
  const rawRepetitions = typeof value.repetitions === 'number' ? value.repetitions : Number(value.repetitions);
  const repetitions = Number.isFinite(rawRepetitions)
    ? Math.min(20, Math.max(1, Math.round(rawRepetitions)))
    : 1;
  const paragraph: Paragraph = {
    id,
    title: typeof value.title === 'string' ? value.title : 'Estrofa',
    text: typeof value.text === 'string' ? value.text : '',
    repetitions,
    chords: normalizeMarks(value.chords, id, 0),
  };
  const repeatChords = normalizeRepeatChords(value.repeatChords, id);
  if (repeatChords) paragraph.repeatChords = repeatChords;
  return paragraph;
}

function normalizeLegacy(value: Record<string, unknown>): SongContent {
  const linesValue = Array.isArray(value.lines) ? value.lines : [];
  const lines = linesValue.map((raw, lineIndex) => {
    const id = `line-${lineIndex}`;
    if (typeof raw === 'string') return { id, text: raw, chords: [] as ChordMark[] };
    if (!raw || typeof raw !== 'object') return { id, text: '', chords: [] as ChordMark[] };
    const line = raw as Record<string, unknown>;
    return {
      id: typeof line.id === 'string' && line.id ? line.id : id,
      text: typeof line.text === 'string' ? line.text : '',
      chords: normalizeMarks(line.chords, id, lineIndex).map((mark) => ({ ...mark, line: lineIndex })),
    };
  });
  if (!lines.length) return emptyContent();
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

export function parseContent(value: unknown): SongContent {
  let source = value;
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch {
      source = null;
    }
  }
  if (!source || typeof source !== 'object' || Array.isArray(source)) return emptyContent();
  const record = source as Record<string, unknown>;
  if (Array.isArray(record.paragraphs)) {
    const paragraphs = record.paragraphs
      .map((raw, index) => normalizeParagraph(raw, index))
      .filter((paragraph): paragraph is Paragraph => paragraph !== null);
    return { version: 2, paragraphs };
  }
  if (Array.isArray(record.lines)) return normalizeLegacy(record);
  return emptyContent();
}

export function emptyContent(): SongContent {
  return {
    version: 2,
    paragraphs: [
      {
        id: 'paragraph-0',
        title: 'Estrofa',
        text: '',
        repetitions: 1,
        chords: [],
      },
    ],
  };
}

export function caretToLineIndex(text: string, selectionStart: number): { line: number; index: number } {
  const safe = Math.min(text.length, Math.max(0, selectionStart));
  const before = text.slice(0, safe);
  const line = before.split('\n').length - 1;
  const lastBreak = before.lastIndexOf('\n');
  return { line, index: before.length - (lastBreak + 1) };
}

export function lineIndexToOffset(text: string, line: number, index: number): number {
  const lines = text.split('\n');
  const safeLine = Math.min(lines.length - 1, Math.max(0, line));
  const safeIndex = Math.min(lines[safeLine]!.length, Math.max(0, index));
  let offset = safeIndex;
  for (let current = 0; current < safeLine; current += 1) offset += lines[current]!.length + 1;
  return offset;
}

export function getRepeatChords(paragraph: Paragraph, rep: number): ChordMark[] {
  const key = String(Math.max(0, rep - 1));
  if (paragraph.repeatChords && Object.prototype.hasOwnProperty.call(paragraph.repeatChords, key)) {
    return paragraph.repeatChords[key]!;
  }
  return paragraph.chords;
}

export function setRepeatChords(paragraph: Paragraph, rep: number, marks: ChordMark[]): Paragraph {
  const key = String(Math.max(0, rep - 1));
  return {
    ...paragraph,
    repeatChords: { ...(paragraph.repeatChords ?? {}), [key]: marks },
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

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

export type User = {
  id: string;
  name: string;
  email: string;
  createdAt?: string | number;
  avatarMime?: string | null;
  avatarUrl?: string | null;
};

export type Song = {
  id: string;
  title: string;
  artist: string;
  authors: string[];
  genres: string[];
  defaultKey: string;
  createdBy?: string | null;
  createdAt?: string | number;
  updatedAt?: string | number;
  versionCount?: number;
};

export type SongVersion = {
  id: string;
  songId: string;
  versionName: string;
  contentJson: SongContent | string;
  baseKey: string;
  createdBy?: string | null;
  createdAt?: string | number;
};

export type KeyPreset = {
  id: string;
  songId: string;
  versionId?: string | null;
  presetName: string;
  semitoneOffset: number;
  createdBy?: string | null;
};

export type Songbook = {
  id: string;
  title: string;
  description: string;
  date: string | null;
  createdBy?: string | null;
  createdAt?: string | number;
  songCount?: number;
};

export type SongbookSong = Song & {
  preferredVersionId: string | null;
  preferredPresetId: string | null;
  orderIndex: number;
};

export type SongDetailResponse = {
  song: Song;
  versions: SongVersion[];
  presets: KeyPreset[];
};

export type SongbookDetailResponse = {
  songbook: Songbook;
  songs: SongbookSong[];
};

export type Comment = {
  id: string;
  targetType: 'song' | 'songbook';
  targetId: string;
  userId: string;
  userName: string;
  body: string;
  createdAt: string;
};

export type MessageResponse = { message: string };

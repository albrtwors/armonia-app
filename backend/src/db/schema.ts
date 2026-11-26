import { sql } from 'drizzle-orm';
import { blob, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const now = sql`(unixepoch() * 1000)`;

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  avatarBlob: blob('avatar_blob', { mode: 'buffer' }),
  avatarMime: text('avatar_mime'),
  resetCode: text('reset_code'),
  resetCodeExpires: integer('reset_code_expires', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
});

export const songs = sqliteTable('songs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  artist: text('artist').notNull(),
  authors: text('authors').notNull().default('[]'),
  genres: text('genres').notNull().default('[]'),
  defaultKey: text('default_key').notNull().default('C'),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now),
});

export const songVersions = sqliteTable('song_versions', {
  id: text('id').primaryKey(),
  songId: text('song_id')
    .notNull()
    .references(() => songs.id, { onDelete: 'cascade' }),
  versionName: text('version_name').notNull(),
  contentJson: text('content_json').notNull(),
  baseKey: text('base_key').notNull().default('C'),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
});

export const songKeyPresets = sqliteTable('song_key_presets', {
  id: text('id').primaryKey(),
  songId: text('song_id')
    .notNull()
    .references(() => songs.id, { onDelete: 'cascade' }),
  versionId: text('version_id').references(() => songVersions.id, { onDelete: 'cascade' }),
  presetName: text('preset_name').notNull(),
  semitoneOffset: integer('semitone_offset').notNull(),
  createdBy: text('created_by').references(() => users.id),
});

export const songbooks = sqliteTable('songbooks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  eventDate: integer('event_date', { mode: 'timestamp_ms' }),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
});

export const comments = sqliteTable(
  'comments',
  {
    id: text('id').primaryKey(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
  },
  (table) => [index('comments_target_idx').on(table.targetType, table.targetId)],
);

export const songbookSongs = sqliteTable('songbook_songs', {
  id: text('id').primaryKey(),
  songbookId: text('songbook_id')
    .notNull()
    .references(() => songbooks.id, { onDelete: 'cascade' }),
  songId: text('song_id')
    .notNull()
    .references(() => songs.id, { onDelete: 'cascade' }),
  preferredVersionId: text('preferred_version_id').references(() => songVersions.id, {
    onDelete: 'set null',
  }),
  preferredPresetId: text('preferred_preset_id').references(() => songKeyPresets.id, {
    onDelete: 'set null',
  }),
  orderIndex: integer('order_index').notNull().default(0),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Song = typeof songs.$inferSelect;
export type NewSong = typeof songs.$inferInsert;
export type SongVersion = typeof songVersions.$inferSelect;
export type NewSongVersion = typeof songVersions.$inferInsert;
export type KeyPreset = typeof songKeyPresets.$inferSelect;
export type NewKeyPreset = typeof songKeyPresets.$inferInsert;
export type Songbook = typeof songbooks.$inferSelect;
export type NewSongbook = typeof songbooks.$inferInsert;
export type SongbookSong = typeof songbookSongs.$inferSelect;
export type NewSongbookSong = typeof songbookSongs.$inferInsert;
export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;

export const schema = {
  users,
  songs,
  songVersions,
  songKeyPresets,
  songbooks,
  songbookSongs,
  comments,
};

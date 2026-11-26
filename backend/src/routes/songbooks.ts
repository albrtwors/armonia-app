import { and, asc, eq, gte, lte, or, sql, type SQL } from 'drizzle-orm';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import {
  type NewSongbook,
  type Song,
  type Songbook,
  comments,
  songbookSongs,
  songbooks,
  songKeyPresets,
  songs,
  songVersions,
} from '../db/schema.js';
import { likePattern, parseStringArray } from '../lib/api.js';
import { currentUserId, requireAuth } from '../lib/auth.js';
import { asyncHandler, HttpError, validate } from '../lib/http.js';

export const songbooksRouter = Router();

const idSchema = z.object({ id: z.string().min(1) });
const entryParamSchema = z.object({
  id: z.string().min(1),
  songId: z.string().min(1),
});

const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)');

function parseDateOnly(value: string): Date | null {
  if (!dateStringSchema.safeParse(value).success) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return null;
  const date = new Date(timestamp);
  return date.toISOString().slice(0, 10) === value ? date : null;
}

const dateInputSchema = dateStringSchema.refine((value) => parseDateOnly(value) !== null, {
  message: 'Fecha inválida',
});

const createSongbookSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional(),
  date: dateInputSchema.nullable().optional(),
});
const updateSongbookSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  date: dateInputSchema.nullable().optional(),
});

const listSongbooksQuerySchema = z.object({
  query: z.string().optional(),
  from: dateInputSchema.optional(),
  to: dateInputSchema.optional(),
  date: dateInputSchema.optional(),
});

const nullableId = z.string().min(1).nullable();
const addSongSchema = z.object({
  songId: z.string().min(1),
  preferredVersionId: nullableId.optional(),
  preferredPresetId: nullableId.optional(),
});
const updateEntrySchema = z.object({
  preferredVersionId: nullableId.optional(),
  preferredPresetId: nullableId.optional(),
  orderIndex: z.number().int().min(0).optional(),
});
const reorderSchema = z.object({
  orderedSongIds: z
    .array(z.string().min(1))
    .refine((ids) => new Set(ids).size === ids.length, 'Hay IDs de canción repetidos'),
});

type CreateSongbookInput = z.infer<typeof createSongbookSchema>;
type UpdateSongbookInput = z.infer<typeof updateSongbookSchema>;
type ListSongbooksQuery = z.infer<typeof listSongbooksQuerySchema>;
type AddSongInput = z.infer<typeof addSongSchema>;
type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
type ReorderInput = z.infer<typeof reorderSchema>;

function formatDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function serializeSongbook(songbook: Songbook, songCount?: number) {
  const { eventDate, ...rest } = songbook;
  return {
    ...rest,
    date: formatDate(eventDate),
    ...(songCount !== undefined ? { songCount } : {}),
  };
}

function dateToInsert(value: string | null | undefined): Date | null {
  return value ? parseDateOnly(value) : null;
}

async function songbookSongsPayload(songbookId: string) {
  const rows = await db
    .select({ song: songs, entry: songbookSongs })
    .from(songbookSongs)
    .innerJoin(songs, eq(songbookSongs.songId, songs.id))
    .where(eq(songbookSongs.songbookId, songbookId))
    .orderBy(asc(songbookSongs.orderIndex));

  return rows.map((row) => {
    const { authors, genres, ...song } = row.song;
    return {
      ...song,
      authors: parseStringArray(authors),
      genres: parseStringArray(genres),
      preferredVersionId: row.entry.preferredVersionId,
      preferredPresetId: row.entry.preferredPresetId,
      orderIndex: row.entry.orderIndex,
    };
  });
}

async function assertReferencesBelongToSong(
  songId: string,
  versionId: string | null | undefined,
  presetId: string | null | undefined,
): Promise<void> {
  if (versionId) {
    const [version] = await db
      .select({ id: songVersions.id })
      .from(songVersions)
      .where(and(eq(songVersions.id, versionId), eq(songVersions.songId, songId)))
      .limit(1);
    if (!version) throw new HttpError(400, 'La versión no pertenece a la canción');
  }
  if (presetId) {
    const [preset] = await db
      .select({ id: songKeyPresets.id })
      .from(songKeyPresets)
      .where(and(eq(songKeyPresets.id, presetId), eq(songKeyPresets.songId, songId)))
      .limit(1);
    if (!preset) throw new HttpError(400, 'El preset no pertenece a la canción');
  }
}

async function findSongbook(id: string) {
  const [songbook] = await db.select().from(songbooks).where(eq(songbooks.id, id)).limit(1);
  if (!songbook) throw new HttpError(404, 'Cancionero no encontrado');
  return songbook;
}

songbooksRouter.get(
  '/',
  requireAuth,
  validate(listSongbooksQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { query, from, to, date } = req.query as ListSongbooksQuery;
    const search = query?.trim() ?? '';
    const conditions: SQL[] = [];

    if (search) {
      const searchCondition = or(
        likePattern(songbooks.title, search),
        likePattern(songbooks.description, search),
      );
      if (searchCondition) conditions.push(searchCondition);
    }
    if (date) conditions.push(eq(songbooks.eventDate, parseDateOnly(date)!));
    if (from) conditions.push(gte(songbooks.eventDate, parseDateOnly(from)!));
    if (to) conditions.push(lte(songbooks.eventDate, parseDateOnly(to)!));

    const counts = db
      .select({
        songbookId: songbookSongs.songbookId,
        count: sql<number>`cast(count(*) as integer)`.as('count'),
      })
      .from(songbookSongs)
      .groupBy(songbookSongs.songbookId)
      .as('songbook_counts');

    const rows = await db
      .select({ songbook: songbooks, songCount: sql<number>`coalesce(${counts.count}, 0)` })
      .from(songbooks)
      .leftJoin(counts, eq(songbooks.id, counts.songbookId))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(
        sql`case when ${songbooks.eventDate} is null then 1 else 0 end`,
        asc(songbooks.eventDate),
        asc(songbooks.title),
      );

    res.json({
      songbooks: rows.map((row) =>
        serializeSongbook(row.songbook, Number(row.songCount)),
      ),
    });
  }),
);

songbooksRouter.post(
  '/',
  requireAuth,
  validate(createSongbookSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as CreateSongbookInput;
    const [created] = await db
      .insert(songbooks)
      .values({
        id: randomUUID(),
        title: input.title,
        description: input.description ?? '',
        eventDate: dateToInsert(input.date),
        createdBy: currentUserId(req),
      })
      .returning();
    res.status(201).json({ songbook: serializeSongbook(created, 0) });
  }),
);

songbooksRouter.patch(
  '/:id/order',
  requireAuth,
  validate(idSchema, 'params'),
  validate(reorderSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const { orderedSongIds } = req.body as ReorderInput;
    await findSongbook(id);

    const existing = await db
      .select({ songId: songbookSongs.songId, id: songbookSongs.id })
      .from(songbookSongs)
      .where(eq(songbookSongs.songbookId, id));
    const entryIdBySongId = new Map(existing.map((entry) => [entry.songId, entry.id]));

    for (const songId of orderedSongIds) {
      if (!entryIdBySongId.has(songId)) {
        throw new HttpError(400, `La canción ${songId} no está en el cancionero`);
      }
    }

    await db.transaction(async (tx) => {
      for (const [index, songId] of orderedSongIds.entries()) {
        await tx
          .update(songbookSongs)
          .set({ orderIndex: index })
          .where(eq(songbookSongs.id, entryIdBySongId.get(songId)!));
      }
    });

    res.json({ songs: await songbookSongsPayload(id) });
  }),
);

songbooksRouter.post(
  '/:id/songs',
  requireAuth,
  validate(idSchema, 'params'),
  validate(addSongSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const input = req.body as AddSongInput;
    await findSongbook(id);

    const [song] = await db.select({ id: songs.id }).from(songs).where(eq(songs.id, input.songId)).limit(1);
    if (!song) throw new HttpError(404, 'Canción no encontrada');

    await assertReferencesBelongToSong(input.songId, input.preferredVersionId, input.preferredPresetId);

    const [maxRow] = await db
      .select({ max: sql<number>`coalesce(max(${songbookSongs.orderIndex}), -1)` })
      .from(songbookSongs)
      .where(eq(songbookSongs.songbookId, id));

    const [created] = await db
      .insert(songbookSongs)
      .values({
        id: randomUUID(),
        songbookId: id,
        songId: input.songId,
        preferredVersionId: input.preferredVersionId ?? null,
        preferredPresetId: input.preferredPresetId ?? null,
        orderIndex: Number(maxRow?.max ?? -1) + 1,
      })
      .returning();

    res.status(201).json({ entry: created });
  }),
);

songbooksRouter.patch(
  '/:id/songs/:songId',
  requireAuth,
  validate(entryParamSchema, 'params'),
  validate(updateEntrySchema),
  asyncHandler(async (req, res) => {
    const { id, songId } = req.params as z.infer<typeof entryParamSchema>;
    const input = req.body as UpdateEntryInput;

    const [entry] = await db
      .select()
      .from(songbookSongs)
      .where(and(eq(songbookSongs.songbookId, id), eq(songbookSongs.songId, songId)))
      .limit(1);
    if (!entry) throw new HttpError(404, 'Canción no encontrada en el cancionero');

    await assertReferencesBelongToSong(songId, input.preferredVersionId, input.preferredPresetId);

    const [updated] = await db
      .update(songbookSongs)
      .set({
        ...(input.preferredVersionId !== undefined
          ? { preferredVersionId: input.preferredVersionId }
          : {}),
        ...(input.preferredPresetId !== undefined
          ? { preferredPresetId: input.preferredPresetId }
          : {}),
        ...(input.orderIndex !== undefined ? { orderIndex: input.orderIndex } : {}),
      })
      .where(eq(songbookSongs.id, entry.id))
      .returning();

    res.json({ entry: updated });
  }),
);

songbooksRouter.delete(
  '/:id/songs/:songId',
  requireAuth,
  validate(entryParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id, songId } = req.params as z.infer<typeof entryParamSchema>;
    const [entry] = await db
      .select()
      .from(songbookSongs)
      .where(and(eq(songbookSongs.songbookId, id), eq(songbookSongs.songId, songId)))
      .limit(1);
    if (!entry) throw new HttpError(404, 'Canción no encontrada en el cancionero');

    await db.delete(songbookSongs).where(eq(songbookSongs.id, entry.id));
    res.json({ message: 'Canción eliminada del cancionero' });
  }),
);

songbooksRouter.get(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const songbook = await findSongbook(id);
    const songs = await songbookSongsPayload(id);
    res.json({ songbook: serializeSongbook(songbook, songs.length), songs });
  }),
);

songbooksRouter.patch(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  validate(updateSongbookSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const input = req.body as UpdateSongbookInput;
    await findSongbook(id);

    const updates: Partial<NewSongbook> = {};
    if (input.title !== undefined) updates.title = input.title;
    if (input.description !== undefined) updates.description = input.description;
    if (input.date !== undefined) updates.eventDate = dateToInsert(input.date);

    const [updated] = await db
      .update(songbooks)
      .set(updates)
      .where(eq(songbooks.id, id))
      .returning();
    res.json({ songbook: serializeSongbook(updated) });
  }),
);

songbooksRouter.delete(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    await findSongbook(id);

    await db.transaction(async (tx) => {
      await tx
        .delete(comments)
        .where(and(eq(comments.targetType, 'songbook'), eq(comments.targetId, id)));
      await tx.delete(songbookSongs).where(eq(songbookSongs.songbookId, id));
      await tx.delete(songbooks).where(eq(songbooks.id, id));
    });

    res.json({ message: 'Cancionero eliminado' });
  }),
);

export type SongbookSongWithDetails = Omit<Song, 'authors' | 'genres'> & {
  authors: string[];
  genres: string[];
  preferredVersionId: string | null;
  preferredPresetId: string | null;
  orderIndex: number;
};

export default songbooksRouter;

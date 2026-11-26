import { and, asc, eq, exists, or, sql, type SQL } from 'drizzle-orm';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import { db } from '../db/client.js';
import {
  type NewKeyPreset,
  type NewSong,
  type NewSongVersion,
  type Song,
  comments,
  songbookSongs,
  songKeyPresets,
  songs,
  songVersions,
} from '../db/schema.js';
import {
  jsonLikePattern,
  likePattern,
  normalizeStringArray,
  parseStringArray,
} from '../lib/api.js';
import { currentUserId, requireAuth } from '../lib/auth.js';
import { type ChordMark, parseContent, transposeChord, type SongContent } from '../lib/chords.js';
import { asyncHandler, HttpError, validate } from '../lib/http.js';

export const songsRouter = Router();
export const versionsRouter = Router();
export const presetsRouter = Router();

const idSchema = z.object({ id: z.string().min(1) });

const stringArraySchema = z.array(z.string()).transform(normalizeStringArray);

const createSongSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    artist: z.string().trim().min(1).max(200).optional(),
    authors: stringArraySchema.optional(),
    genres: stringArraySchema.optional(),
    defaultKey: z.string().trim().min(1).max(30).optional(),
  })
  .refine((song) => Boolean(song.artist || song.authors?.length), {
    message: 'Se requiere artist o al menos un author',
    path: ['artist'],
  });
const updateSongSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    artist: z.string().trim().min(1).max(200).optional(),
    authors: stringArraySchema.optional(),
    genres: stringArraySchema.optional(),
    defaultKey: z.string().trim().min(1).max(30).optional(),
  })
  .partial();

const pdfQuerySchema = z.object({
  versionId: z.string().min(1).optional(),
  offset: z.coerce.number().int().min(-12).max(12).optional(),
});

const createVersionSchema = z.object({
  versionName: z.string().trim().min(1).max(200),
  contentJson: z.record(z.string(), z.unknown()),
  baseKey: z.string().trim().min(1).max(30).optional(),
});
const updateVersionSchema = z.object({
  versionName: z.string().trim().min(1).max(200).optional(),
  contentJson: z.record(z.string(), z.unknown()).optional(),
  baseKey: z.string().trim().min(1).max(30).optional(),
});

const createPresetSchema = z.object({
  presetName: z.string().trim().min(1).max(200),
  semitoneOffset: z.number().int().min(-12).max(12),
});

type CreateSongInput = z.infer<typeof createSongSchema>;
type UpdateSongInput = z.infer<typeof updateSongSchema>;
type CreateVersionInput = z.infer<typeof createVersionSchema>;
type UpdateVersionInput = z.infer<typeof updateVersionSchema>;
type CreatePresetInput = z.infer<typeof createPresetSchema>;

function serializeSong(song: Song, versionCount: number) {
  const { authors, genres, ...rest } = song;
  return {
    ...rest,
    authors: parseStringArray(authors),
    genres: parseStringArray(genres),
    versionCount,
  };
}

function queryList(value: unknown): string[] {
  return typeof value === 'string'
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

async function countVersions(songId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`cast(count(*) as integer)` })
    .from(songVersions)
    .where(eq(songVersions.songId, songId));
  return Number(row?.count ?? 0);
}

function sanitizeFilename(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-')
      .slice(0, 120) || 'cancion'
  );
}

function chordRow(text: string, marks: ChordMark[]): string {
  const width = Math.max(0, text.length, ...marks.map((mark) => mark.index + mark.chord.length));
  const cells = Array.from({ length: width }, () => ' ');
  for (const mark of [...marks].sort((a, b) => a.index - b.index)) {
    for (let i = 0; i < mark.chord.length; i += 1) {
      cells[mark.index + i] = mark.chord[i]!;
    }
  }
  return cells.join('');
}

function renderPdf(doc: PDFKit.PDFDocument, song: Song, content: SongContent, offset: number): void {
  const left = doc.page.margins.left;
  const right = doc.page.margins.right;
  const width = doc.page.width - left - right;
  const bottom = doc.page.height - doc.page.margins.bottom;

  doc.font('Helvetica-Oblique').fontSize(22).text(song.title, left, doc.y, { width });
  doc.moveDown(0.4);
  doc.font('Helvetica').fontSize(11).text(`${song.artist} · ${song.defaultKey}`, left, doc.y, {
    width,
  });
  doc.moveDown(1);

  let cursorY = doc.y;
  const ensureSpace = (needed: number) => {
    if (cursorY + needed > bottom) {
      doc.addPage();
      cursorY = doc.page.margins.top;
    }
  };

  if (!content.paragraphs.length) {
    ensureSpace(30);
    doc.font('Helvetica').fontSize(12).text('Sin versiones', left, cursorY, { width });
    return;
  }

  for (const paragraph of content.paragraphs) {
    for (let repetition = 1; repetition <= paragraph.repetitions; repetition += 1) {
      ensureSpace(60);
      const title = `${paragraph.title} · Repetición ${repetition}/${paragraph.repetitions}`;
      doc.font('Helvetica-Oblique').fontSize(13).text(title, left, cursorY, { width });
      cursorY = doc.y + 4;

      const marks = paragraph.repeatChords?.[String(repetition - 1)] ?? paragraph.chords;
      const transposed = marks.map((mark) => ({
        ...mark,
        chord: transposeChord(mark.chord, offset),
      }));

      for (const [lineNumber, line] of paragraph.text.split('\n').entries()) {
        ensureSpace(30);
        const row = chordRow(line, transposed.filter((mark) => mark.line === lineNumber));
        doc.font('Courier').fontSize(9).text(row, left, cursorY, { lineBreak: false });
        doc.font('Courier').fontSize(11).text(line, left, cursorY + 11, { lineBreak: false });
        cursorY += 28;
      }
      cursorY += 8;
    }
  }
}

songsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rawQuery = req.query.query;
    const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';
    const authors = queryList(req.query.authors);
    const genres = queryList(req.query.genres);
    const pattern = query;

    const conditions: SQL[] = [];
    if (query) {
      const queryCondition = or(
        likePattern(songs.title, pattern),
        likePattern(songs.artist, pattern),
        likePattern(songs.authors, pattern),
        likePattern(songs.genres, pattern),
        exists(
          db
            .select({ id: songVersions.id })
            .from(songVersions)
            .where(
              and(eq(songVersions.songId, songs.id), likePattern(songVersions.contentJson, pattern)),
            ),
        ),
      );
      if (queryCondition) conditions.push(queryCondition);
    }
    if (authors.length) {
      const authorCondition = or(...authors.map((author) => jsonLikePattern(songs.authors, author)));
      if (authorCondition) conditions.push(authorCondition);
    }
    if (genres.length) {
      const genreCondition = or(...genres.map((genre) => jsonLikePattern(songs.genres, genre)));
      if (genreCondition) conditions.push(genreCondition);
    }

    const versionCounts = db
      .select({
        songId: songVersions.songId,
        count: sql<number>`cast(count(*) as integer)`.as('count'),
      })
      .from(songVersions)
      .groupBy(songVersions.songId)
      .as('version_counts');

    const rows = await db
      .select({
        song: songs,
        versionCount: sql<number>`coalesce(${versionCounts.count}, 0)`,
      })
      .from(songs)
      .leftJoin(versionCounts, eq(songs.id, versionCounts.songId))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(songs.title));

    res.json({
      songs: rows.map((row) => serializeSong(row.song, Number(row.versionCount))),
    });
  }),
);

songsRouter.get(
  '/:id/pdf',
  requireAuth,
  validate(idSchema, 'params'),
  validate(pdfQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const { versionId, offset = 0 } = req.query as z.infer<typeof pdfQuerySchema>;

    const [song] = await db.select().from(songs).where(eq(songs.id, id)).limit(1);
    if (!song) throw new HttpError(404, 'Canción no encontrada');

    const version = versionId
      ? (
          await db
            .select()
            .from(songVersions)
            .where(and(eq(songVersions.id, versionId), eq(songVersions.songId, id)))
            .limit(1)
        )[0]
      : (
          await db
            .select()
            .from(songVersions)
            .where(eq(songVersions.songId, id))
            .orderBy(asc(songVersions.createdAt))
            .limit(1)
        )[0];
    if (versionId && !version) throw new HttpError(404, 'Versión no encontrada');

    const content = parseContent(version?.contentJson ?? { paragraphs: [] });
    const artistName = song.artist || parseStringArray(song.authors)[0] || 'cancion';
    const filename = `${sanitizeFilename(song.title)}-${sanitizeFilename(artistName)}.pdf`;

    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: { Title: song.title, Author: song.artist },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    const finished = new Promise<void>((resolve, reject) => {
      doc.once('end', resolve);
      doc.once('error', reject);
    });

    try {
      renderPdf(doc, song, content, offset);
      doc.end();
      await finished;
    } catch (error) {
      doc.destroy();
      throw error;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.concat(chunks));
  }),
);

songsRouter.post(
  '/',
  requireAuth,
  validate(createSongSchema),
  asyncHandler(async (req, res) => {
    const { title, artist, authors, genres, defaultKey } = req.body as CreateSongInput;
    const [created] = await db
      .insert(songs)
      .values({
        id: randomUUID(),
        title,
        artist: artist ?? authors?.[0] ?? '',
        authors: JSON.stringify(authors ?? []),
        genres: JSON.stringify(genres ?? []),
        defaultKey: defaultKey ?? 'C',
        createdBy: currentUserId(req),
      })
      .returning();
    if (!created) throw new HttpError(500, 'No se pudo crear la canción');
    res.status(201).json({ song: serializeSong(created, 0) });
  }),
);

versionsRouter.patch(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  validate(updateVersionSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const input = req.body as UpdateVersionInput;

    const [existing] = await db
      .select()
      .from(songVersions)
      .where(eq(songVersions.id, id))
      .limit(1);
    if (!existing) throw new HttpError(404, 'Versión no encontrada');

    const updates: Partial<NewSongVersion> = {};
    if (input.versionName !== undefined) updates.versionName = input.versionName;
    if (input.contentJson !== undefined) updates.contentJson = JSON.stringify(input.contentJson);
    if (input.baseKey !== undefined) updates.baseKey = input.baseKey;

    const [updated] = await db
      .update(songVersions)
      .set(updates)
      .where(eq(songVersions.id, id))
      .returning();
    res.json({ version: updated });
  }),
);

versionsRouter.delete(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const [existing] = await db
      .select()
      .from(songVersions)
      .where(eq(songVersions.id, id))
      .limit(1);
    if (!existing) throw new HttpError(404, 'Versión no encontrada');

    await db.transaction(async (tx) => {
      await tx
        .update(songbookSongs)
        .set({ preferredVersionId: null })
        .where(eq(songbookSongs.preferredVersionId, id));
      await tx.delete(songKeyPresets).where(eq(songKeyPresets.versionId, id));
      await tx.delete(songVersions).where(eq(songVersions.id, id));
    });

    res.json({ message: 'Versión eliminada' });
  }),
);

presetsRouter.delete(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const [existing] = await db
      .select()
      .from(songKeyPresets)
      .where(eq(songKeyPresets.id, id))
      .limit(1);
    if (!existing) throw new HttpError(404, 'Preset no encontrado');

    await db.transaction(async (tx) => {
      await tx
        .update(songbookSongs)
        .set({ preferredPresetId: null })
        .where(eq(songbookSongs.preferredPresetId, id));
      await tx.delete(songKeyPresets).where(eq(songKeyPresets.id, id));
    });

    res.json({ message: 'Preset eliminado' });
  }),
);

songsRouter.get(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const [song] = await db.select().from(songs).where(eq(songs.id, id)).limit(1);
    if (!song) throw new HttpError(404, 'Canción no encontrada');

    const [versions, presets, versionCount] = await Promise.all([
      db
        .select()
        .from(songVersions)
        .where(eq(songVersions.songId, id))
        .orderBy(asc(songVersions.createdAt)),
      db
        .select()
        .from(songKeyPresets)
        .where(eq(songKeyPresets.songId, id))
        .orderBy(asc(songKeyPresets.id)),
      countVersions(id),
    ]);

    res.json({ song: serializeSong(song, versionCount), versions, presets });
  }),
);

songsRouter.patch(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  validate(updateSongSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const input = req.body as UpdateSongInput;

    const [existing] = await db.select().from(songs).where(eq(songs.id, id)).limit(1);
    if (!existing) throw new HttpError(404, 'Canción no encontrada');

    const updates: Partial<NewSong> = { updatedAt: new Date() };
    if (input.title !== undefined) updates.title = input.title;
    if (input.artist !== undefined) updates.artist = input.artist;
    if (input.authors !== undefined) updates.authors = JSON.stringify(input.authors);
    if (input.genres !== undefined) updates.genres = JSON.stringify(input.genres);
    if (input.defaultKey !== undefined) updates.defaultKey = input.defaultKey;

    const [updated] = await db
      .update(songs)
      .set(updates)
      .where(eq(songs.id, id))
      .returning();
    res.json({ song: serializeSong(updated, await countVersions(id)) });
  }),
);

songsRouter.delete(
  '/:id',
  requireAuth,
  validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idSchema>;
    const [existing] = await db.select().from(songs).where(eq(songs.id, id)).limit(1);
    if (!existing) throw new HttpError(404, 'Canción no encontrada');

    await db.transaction(async (tx) => {
      await tx.delete(comments).where(and(eq(comments.targetType, 'song'), eq(comments.targetId, id)));
      await tx.delete(songbookSongs).where(eq(songbookSongs.songId, id));
      await tx.delete(songKeyPresets).where(eq(songKeyPresets.songId, id));
      await tx.delete(songVersions).where(eq(songVersions.songId, id));
      await tx.delete(songs).where(eq(songs.id, id));
    });

    res.json({ message: 'Canción eliminada' });
  }),
);

songsRouter.post(
  '/:id/versions',
  requireAuth,
  validate(idSchema, 'params'),
  validate(createVersionSchema),
  asyncHandler(async (req, res) => {
    const { id: songId } = req.params as z.infer<typeof idSchema>;
    const input = req.body as CreateVersionInput;

    const [song] = await db.select({ id: songs.id }).from(songs).where(eq(songs.id, songId)).limit(1);
    if (!song) throw new HttpError(404, 'Canción no encontrada');

    const [created] = await db
      .insert(songVersions)
      .values({
        id: randomUUID(),
        songId,
        versionName: input.versionName,
        contentJson: JSON.stringify(input.contentJson),
        baseKey: input.baseKey ?? 'C',
        createdBy: currentUserId(req),
      })
      .returning();
    res.status(201).json({ version: created });
  }),
);

songsRouter.post(
  '/:id/presets',
  requireAuth,
  validate(idSchema, 'params'),
  validate(createPresetSchema),
  asyncHandler(async (req, res) => {
    const { id: songId } = req.params as z.infer<typeof idSchema>;
    const input = req.body as CreatePresetInput;

    const [song] = await db.select({ id: songs.id }).from(songs).where(eq(songs.id, songId)).limit(1);
    if (!song) throw new HttpError(404, 'Canción no encontrada');

    const values: NewKeyPreset = {
      id: randomUUID(),
      songId,
      presetName: input.presetName,
      semitoneOffset: input.semitoneOffset,
      createdBy: currentUserId(req),
    };
    const [created] = await db.insert(songKeyPresets).values(values).returning();
    res.status(201).json({ preset: created });
  }),
);

export default songsRouter;

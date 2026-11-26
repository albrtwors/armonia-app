import { and, asc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import {
  type Comment,
  comments,
  songs,
  songbooks,
  users,
} from '../db/schema.js';
import { currentUserId, requireAuth } from '../lib/auth.js';
import { asyncHandler, HttpError, validate } from '../lib/http.js';

export const commentsRouter = Router();
export const commentDeleteRouter = Router();

const idSchema = z.object({ id: z.string().min(1) });
const bodySchema = z.object({ body: z.string().trim().min(1).max(2000) });

type TargetType = 'song' | 'songbook';

async function assertTargetExists(targetType: TargetType, targetId: string): Promise<void> {
  if (targetType === 'song') {
    const [target] = await db.select({ id: songs.id }).from(songs).where(eq(songs.id, targetId)).limit(1);
    if (!target) throw new HttpError(404, 'Canción no encontrada');
    return;
  }
  const [target] = await db
    .select({ id: songbooks.id })
    .from(songbooks)
    .where(eq(songbooks.id, targetId))
    .limit(1);
  if (!target) throw new HttpError(404, 'Cancionero no encontrado');
}

function serializeComment(comment: Comment, userName: string) {
  return {
    id: comment.id,
    targetType: comment.targetType,
    targetId: comment.targetId,
    userId: comment.userId,
    userName,
    body: comment.body,
    createdAt: comment.createdAt,
  };
}

async function listComments(targetType: TargetType, targetId: string) {
  await assertTargetExists(targetType, targetId);
  const rows = await db
    .select({ comment: comments, userName: users.name })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(and(eq(comments.targetType, targetType), eq(comments.targetId, targetId)))
    .orderBy(asc(comments.createdAt), asc(comments.id));
  return rows.map((row) => serializeComment(row.comment, row.userName));
}

function registerCommentsRoutes(targetType: TargetType) {
  const path = targetType === 'song' ? '/songs/:id/comments' : '/songbooks/:id/comments';

  commentsRouter.get(
    path,
    requireAuth,
    validate(idSchema, 'params'),
    asyncHandler(async (req, res) => {
      const { id } = req.params as z.infer<typeof idSchema>;
      res.json({ comments: await listComments(targetType, id) });
    }),
  );

  commentsRouter.post(
    path,
    requireAuth,
    validate(idSchema, 'params'),
    validate(bodySchema),
    asyncHandler(async (req, res) => {
      const { id } = req.params as z.infer<typeof idSchema>;
      const { body } = req.body as z.infer<typeof bodySchema>;
      const userId = currentUserId(req);
      await assertTargetExists(targetType, id);

      const [created] = await db
        .insert(comments)
        .values({
          id: randomUUID(),
          targetType,
          targetId: id,
          userId,
          body,
        })
        .returning();
      if (!created) throw new HttpError(500, 'No se pudo crear el comentario');

      const [author] = await db.select({ name: users.name }).from(users).where(eq(users.id, userId)).limit(1);
      res.status(201).json({ comment: serializeComment(created, author?.name ?? '') });
    }),
  );
}

registerCommentsRoutes('song');
registerCommentsRoutes('songbook');

const deleteComment = asyncHandler(async (req, res) => {
  const { id } = req.params as z.infer<typeof idSchema>;
  const [existing] = await db.select({ id: comments.id }).from(comments).where(eq(comments.id, id)).limit(1);
  if (!existing) throw new HttpError(404, 'Comentario no encontrado');

  await db.delete(comments).where(eq(comments.id, id));
  res.json({ message: 'Comentario eliminado' });
});

commentsRouter.delete('/comments/:id', requireAuth, validate(idSchema, 'params'), deleteComment);
commentDeleteRouter.delete('/:id', requireAuth, validate(idSchema, 'params'), deleteComment);

export default commentsRouter;

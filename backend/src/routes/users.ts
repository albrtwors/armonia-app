import { eq } from 'drizzle-orm';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { z } from 'zod';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { currentUserId, publicUser, requireAuth } from '../lib/auth.js';
import { asyncHandler, HttpError, validate } from '../lib/http.js';

export const usersRouter = Router();

const patchMeSchema = z.object({
  name: z.string().trim().min(1).max(120),
});
type PatchMeInput = z.infer<typeof patchMeSchema>;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new HttpError(400, 'El archivo debe ser una imagen'));
      return;
    }
    cb(null, true);
  },
});

usersRouter.get(
  '/:id/avatar',
  asyncHandler(async (req, res) => {
    const [user] = await db
      .select({ avatarBlob: users.avatarBlob, avatarMime: users.avatarMime })
      .from(users)
      .where(eq(users.id, req.params.id))
      .limit(1);

    if (!user?.avatarBlob || !user.avatarMime) {
      throw new HttpError(404, 'Avatar no encontrado');
    }

    res.setHeader('Content-Type', user.avatarMime);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(user.avatarBlob);
  }),
);

usersRouter.patch(
  '/me',
  requireAuth,
  validate(patchMeSchema),
  asyncHandler(async (req, res) => {
    const { name } = req.body as PatchMeInput;
    const [updated] = await db
      .update(users)
      .set({ name })
      .where(eq(users.id, currentUserId(req)))
      .returning();
    if (!updated) throw new HttpError(404, 'Usuario no encontrado');
    res.json({ user: publicUser(updated) });
  }),
);

usersRouter.post(
  '/me/avatar',
  requireAuth,
  upload.single('avatar'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Falta el archivo avatar');

    const original = req.file.buffer;
    const pipeline = sharp(original).rotate();
    const metadata = await pipeline.metadata();

    const isSmallOriginal =
      (metadata.format === 'jpeg' || metadata.format === 'png') &&
      original.length <= 64 * 1024 &&
      (metadata.width ?? 0) <= 256 &&
      (metadata.height ?? 0) <= 256;

    const avatarBlob = isSmallOriginal
      ? original
      : await pipeline.resize(256, 256, { fit: 'cover', withoutEnlargement: true }).webp().toBuffer();
    const avatarMime = isSmallOriginal
      ? metadata.format === 'jpeg'
        ? 'image/jpeg'
        : 'image/png'
      : 'image/webp';

    const [updated] = await db
      .update(users)
      .set({ avatarBlob, avatarMime })
      .where(eq(users.id, currentUserId(req)))
      .returning();
    if (!updated) throw new HttpError(404, 'Usuario no encontrado');

    res.json({ user: publicUser(updated) });
  }),
);

export default usersRouter;

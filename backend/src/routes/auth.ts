import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import {
  clearAuthCookie,
  currentUserId,
  hashPassword,
  publicUser,
  requireAuth,
  setAuthCookie,
  signToken,
  verifyPassword,
} from '../lib/auth.js';
import { asyncHandler, HttpError, validate } from '../lib/http.js';
import { sendResetCode } from '../lib/mail.js';

export const authRouter = Router();

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(6).max(200);

const registerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  password: passwordSchema,
});
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1) });
const forgotSchema = z.object({ email: emailSchema });
const resetSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/, 'El código debe tener 6 dígitos'),
  password: passwordSchema,
});

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;
type ForgotInput = z.infer<typeof forgotSchema>;
type ResetInput = z.infer<typeof resetSchema>;

authRouter.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body as RegisterInput;

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing) throw new HttpError(409, 'El correo ya está registrado');

    const [created] = await db
      .insert(users)
      .values({ id: randomUUID(), name, email, passwordHash: await hashPassword(password) })
      .returning();
    if (!created) throw new HttpError(500, 'No se pudo crear el usuario');

    res.status(201).json({ user: publicUser(created) });
  }),
);

authRouter.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as LoginInput;

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new HttpError(401, 'Correo o contraseña incorrectos');
    }

    const token = signToken(user.id);
    setAuthCookie(res, token);
    res.json({ user: publicUser(user), token });
  }),
);

authRouter.post('/logout', requireAuth, (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Sesión cerrada' });
});

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, currentUserId(req)))
      .limit(1);
    if (!user) throw new HttpError(401, 'No autorizado');
    res.json({ user: publicUser(user) });
  }),
);

authRouter.post(
  '/forgot-password',
  validate(forgotSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as ForgotInput;
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (user) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      await db
        .update(users)
        .set({ resetCode: code, resetCodeExpires: new Date(Date.now() + 15 * 60 * 1000) })
        .where(eq(users.id, user.id));
      await sendResetCode(user.email, code);
    }

    res.json({ message: 'Si el correo existe, se envió un código de restablecimiento' });
  }),
);

authRouter.post(
  '/reset-password',
  validate(resetSchema),
  asyncHandler(async (req, res) => {
    const { email, code, password } = req.body as ResetInput;
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (
      !user ||
      user.resetCode !== code ||
      !user.resetCodeExpires ||
      user.resetCodeExpires.getTime() < Date.now()
    ) {
      throw new HttpError(400, 'Código inválido o expirado');
    }

    await db
      .update(users)
      .set({
        passwordHash: await hashPassword(password),
        resetCode: null,
        resetCodeExpires: null,
      })
      .where(eq(users.id, user.id));

    res.json({ message: 'Contraseña actualizada' });
  }),
);

export default authRouter;

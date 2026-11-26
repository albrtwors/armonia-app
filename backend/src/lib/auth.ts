import 'dotenv/config';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import type { User } from '../db/schema.js';
import { HttpError } from './http.js';

const JWT_SECRET = process.env.JWT_SECRET?.trim() || 'armonia-development-secret-change-me';

export const TOKEN_COOKIE = 'armonia_token';
export const TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface AuthenticatedRequest extends Request {
  armoniaUserId?: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (typeof payload === 'string' || typeof payload.sub !== 'string') return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export function tokenFromRequest(req: Request): string | null {
  const authorization = req.headers.authorization;
  if (authorization?.startsWith('Bearer ')) {
    const token = authorization.slice(7).trim();
    return token || null;
  }
  const cookieToken = req.cookies?.[TOKEN_COOKIE];
  return typeof cookieToken === 'string' && cookieToken ? cookieToken : null;
}

export const requireAuth: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  const token = tokenFromRequest(req);
  const userId = token ? verifyToken(token) : null;
  if (!userId) {
    next(new HttpError(401, 'No autorizado'));
    return;
  }
  (req as AuthenticatedRequest).armoniaUserId = userId;
  next();
};

export function currentUserId(req: Request): string {
  const userId = (req as AuthenticatedRequest).armoniaUserId;
  if (!userId) throw new HttpError(401, 'No autorizado');
  return userId;
}

export function setAuthCookie(res: Response, token: string): void {
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: TOKEN_MAX_AGE_MS,
  });
}

export function clearAuthCookie(res: Response): void {
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie(TOKEN_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  });
}

export function publicUser(user: User) {
  const avatarVersion = user.avatarBlob
    ? createHash('sha256').update(user.avatarBlob).digest('hex').slice(0, 16)
    : null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    avatarMime: user.avatarMime,
    avatarUrl: avatarVersion ? `/api/users/${user.id}/avatar?v=${avatarVersion}` : null,
  };
}

export type PublicUser = ReturnType<typeof publicUser>;

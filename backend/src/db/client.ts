import 'dotenv/config';
import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { schema } from './schema.js';

const url = process.env.TURSO_DATABASE_URL?.trim() || 'file:./data/armonia.db';
const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;

if (url.startsWith('file:')) {
  const filePath = resolve(url.slice('file:'.length));
  mkdirSync(dirname(filePath), { recursive: true });
}

export const client = createClient({ url, authToken });

export const db = drizzle(client, { schema });

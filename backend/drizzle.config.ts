import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const url = process.env.TURSO_DATABASE_URL?.trim() || 'file:./data/armonia.db';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials:
    url.startsWith('libsql://') || url.startsWith('https://')
      ? { url, authToken: process.env.TURSO_AUTH_TOKEN }
      : { url },
});

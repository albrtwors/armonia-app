import 'dotenv/config';
import { mkdirSync } from 'node:fs';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { client, db } from '../db/client.js';

const migrationsFolder = './drizzle';

async function main(): Promise<void> {
  mkdirSync(migrationsFolder, { recursive: true });
  await client.execute('PRAGMA foreign_keys = ON');
  await migrate(db, { migrationsFolder });
  console.log('[Armonía] Migraciones aplicadas correctamente');
}

main()
  .catch((error: unknown) => {
    console.error('[Armonía] Error aplicando migraciones:', error);
    process.exitCode = 1;
  })
  .finally(() => {
    client.close();
  });

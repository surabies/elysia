import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as dotenv from 'dotenv';
import path from 'path';
import { conn } from './client';
import { assertCurrentDatabaseAllowed } from './database-operations';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export async function runMigrations(allowlistVariable = 'ALLOW_MIGRATE_DB') {
  await assertCurrentDatabaseAllowed(allowlistVariable);
  const migrationClient = postgres(process.env.DATABASE_URL!, { max: 1 });
  const migrationDb = drizzle(migrationClient);
  console.log('Applying database migrations...');
  try {
    await migrate(migrationDb, { migrationsFolder: path.resolve(__dirname, 'migrations') });
    console.log('Migrations applied successfully!');
  } finally {
    await migrationClient.end();
  }
}

if (import.meta.main) {
  runMigrations()
    .catch((error: unknown) => {
      console.error('Migration error:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await conn.end({ timeout: 5 });
    });
}

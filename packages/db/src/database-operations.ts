import { sql } from 'drizzle-orm';
import { db } from './client';

export function parseAllowedDatabaseNames(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

export function assertAllowedDatabaseName(
  currentDatabase: string,
  allowedDatabases: string | undefined,
  variableName: string,
): void {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL wajib diatur. Perintah database tidak menggunakan koneksi fallback.',
    );
  }

  const allowed = parseAllowedDatabaseNames(allowedDatabases);
  if (!allowed.includes(currentDatabase)) {
    throw new Error(
      `Operasi ditolak: database aktif '${currentDatabase}' tidak cocok dengan ${variableName} (${allowed.join(', ') || 'belum diatur'}).`,
    );
  }
}

export async function assertCurrentDatabaseAllowed(
  variableName: string,
): Promise<string> {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL wajib diatur. Perintah database tidak menggunakan koneksi fallback.',
    );
  }

  const [row] = await db.execute(sql`SELECT current_database() AS db_name`);
  const currentDatabase = String((row as { db_name?: unknown } | undefined)?.db_name ?? '');
  if (!currentDatabase) {
    throw new Error('Tidak dapat memastikan nama database aktif; operasi dibatalkan.');
  }

  assertAllowedDatabaseName(
    currentDatabase,
    process.env[variableName],
    variableName,
  );
  return currentDatabase;
}

export function getDatabaseConfirmationArgument(args: string[]): string | undefined {
  const value = args.find((arg) => arg.startsWith('--confirm='));
  return value?.slice('--confirm='.length);
}

export function assertResetEnvironmentAllowed(nodeEnvironment: string | undefined): void {
  if (nodeEnvironment === 'production') {
    throw new Error('Reset data melalui CLI diblokir pada NODE_ENV=production.');
  }
}

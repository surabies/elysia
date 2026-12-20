import * as dotenv from 'dotenv';
import path from 'path';
import { seedAccounts, SEED_OFFICIAL_ROSTER } from './seeds/modules/01-accounts';
import { conn } from './client';
import { assertCurrentDatabaseAllowed } from './database-operations';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export { seedAccounts, SEED_OFFICIAL_ROSTER };

if (import.meta.main) {
  const main = async () => {
    if (
      !process.argv.includes('--profile=tirtawening') &&
      process.env.SEED_PROFILE !== 'tirtawening'
    ) {
      throw new Error(
        'Roster akun ini khusus Tirtawening. Gunakan `bun run db:seed:accounts:tirtawening` hanya untuk instalasi yang sesuai.',
      );
    }

    const currentDbName = await assertCurrentDatabaseAllowed('ALLOW_SEED_DB');
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
      throw new Error(
        `Seed roster akun pada NODE_ENV=production diblokir. Untuk cut-over yang telah disetujui, set ALLOW_PRODUCTION_SEED=true dan ALLOW_SEED_DB=${currentDbName}.`,
      );
    }

    const password = process.env.SEED_DEFAULT_PASSWORD;
    if (!password || password.trim().length < 12) {
      throw new Error('SEED_DEFAULT_PASSWORD wajib diatur dengan minimal 12 karakter.');
    }

    console.log(`Target database: ${currentDbName}`);
    const result = await seedAccounts(password);
    console.log('Finished seeding accounts:', result.message);
  };

  main()
    .catch((err: unknown) => {
      console.error('Error seeding accounts:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await conn.end({ timeout: 5 });
    });
}

import * as dotenv from 'dotenv';
import path from 'path';
import { conn } from './client';
import { assertCurrentDatabaseAllowed } from './database-operations';
import { runMigrations } from './migrate';
import {
  createInitialAdmin,
  validateBootstrapAdminInput,
} from './bootstrap-admin';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function setup() {
  const currentDatabase = await assertCurrentDatabaseAllowed('ALLOW_SETUP_DB');
  const adminInput = validateBootstrapAdminInput({
    email: process.env.BOOTSTRAP_ADMIN_EMAIL,
    password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    name: process.env.BOOTSTRAP_ADMIN_NAME,
  });

  console.log(`Menyiapkan skema dan akses admin awal pada database '${currentDatabase}'.`);
  await runMigrations('ALLOW_SETUP_DB');

  const admin = await createInitialAdmin(adminInput);
  console.log(
    admin.created
      ? `Setup selesai. Admin awal (${admin.email}) dibuat dan wajib mengganti password saat login pertama.`
      : 'Setup skema selesai. Akun SUPERADMIN sudah ada dan tidak diubah.',
  );
  console.log(
    'Data pelanggan, tarif, periode, dan dataset khusus tidak dimuat otomatis. Gunakan alur impor sesuai format data pelanggan.',
  );
}

if (import.meta.main) {
  setup()
    .catch((error: unknown) => {
      console.error('Setup database gagal:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await conn.end({ timeout: 5 });
    });
}

import { db, conn, type DBExecutor } from './client';
import { wilayahPelayanan } from './schema';
import { MASTER_WILAYAH_PELAYANAN_SEED } from '@cater/types';

/**
 * Seed idempoten untuk wilayah awal PW1 s.d. PW6.
 * PW1-PW6 hanyalah nilai awal; wilayah masa depan ditambahkan lewat master/import.
 * Tidak menimpa nama_kantor / alamat_kantor / telepon_kantor / koordinat yang sudah diisi admin,
 * dan tidak mengarang alamat kantor contoh.
 */
export async function seedWilayahPelayanan(database: DBExecutor = db) {
  return [];
}

if (import.meta.main) {
  seedWilayahPelayanan()
    .then((kodes) => {
      console.log(`Seed master wilayah_pelayanan selesai (${kodes.join(', ')}).`);
    })
    .catch((error) => {
      console.error('Seed wilayah_pelayanan gagal:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await conn.end({ timeout: 5 });
    });
}

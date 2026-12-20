import { db } from './client';
import { conn } from './client';
import { periodePenagihan, caterBacaMeter } from './schema';
import { seedMasterKondisi } from './seed-kondisi';
import { seedMasterTarif } from './seed-tarif';
import { orchestrateMultiPwImport } from './etl/import-progres-cater';
import { syncAreaLayanan21Kelurahan, seedDataVerifikasi } from './seed-data-verifikasi';
import { seedPeriode } from './seeds/modules/06-periode';
import { seedBroadcast } from './seeds/modules/07-broadcast';
import { seedPengaturan } from './seeds/modules/08-pengaturan';
import { seedKpi } from './seeds/modules/09-kpi';
import { seedAturanAnomali, backfillEvaluasiAnomali } from './seeds/modules/10-anomali';
import { eq, sql } from 'drizzle-orm';
import * as dotenv from 'dotenv';
import path from 'path';
import { assertCurrentDatabaseAllowed } from './database-operations';
import { resolveSeedPws } from './seed-pw-config';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

/**
 * Unified Data Seed (Dipisahkan dari Seed Akun — jalankan `bun run db:seed:accounts` untuk akun pengguna).
 *
 * PENGAMAN (SECURITY GUARDS):
 * 1. Memeriksa nama database target terhadap allowlist eksplisit (`ALLOW_SEED_DB` atau default dev `neondb`/`elysia_db`).
 * 2. Menolak dijalankan apabila periode yang sedang open (`status = 'BERJALAN'`) sudah memiliki data pembacaan di `cater_baca_meter`
 */
export async function seed() {
  console.log('=== STARTING UNIFIED DATABASE DATA SEED ===');
    if (
      !process.argv.includes('--profile=tirtawening') &&
      process.env.SEED_PROFILE !== 'tirtawening'
    ) {
      throw new Error(
        'Seed ini berisi data khusus Tirtawening. Jalankan `bun run db:seed:tirtawening` hanya setelah memastikan dataset dan target database memang untuk instalasi Tirtawening.',
      );
    }

    const targetPws = resolveSeedPws();
    const masterOnly = process.env.SEED_MASTER_ONLY === 'true';
    const currentDbName = await assertCurrentDatabaseAllowed('ALLOW_SEED_DB');
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
      throw new Error(
        `Seed pada NODE_ENV=production diblokir. Untuk cut-over yang telah disetujui, set ALLOW_PRODUCTION_SEED=true dan ALLOW_SEED_DB=${currentDbName}.`,
      );
    }

    // Guard 2: Tolak jika periode yang sedang OPEN (BERJALAN) sudah memiliki pembacaan meter
    const openPeriods = await db
      .select({ periode: periodePenagihan.periode })
      .from(periodePenagihan)
      .where(eq(periodePenagihan.status, 'BERJALAN'));

    for (const op of openPeriods) {
      const [readingCount] = await db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(caterBacaMeter)
        .where(eq(caterBacaMeter.thbl, op.periode));

      if ((readingCount?.cnt ?? 0) > 0) {
        throw new Error(
          `Periode berjalan '${op.periode}' sudah memiliki ${readingCount.cnt} bacaan meter. Seed ditolak agar tidak mengganggu operasional aktif.`,
        );
      }
    }

    console.log(`Seed wilayah eksplisit: ${targetPws.join(', ')}`);
    const preflight = await orchestrateMultiPwImport(
      {
        pws: targetPws,
        dryRun: true,
        masterOnly,
        checkDatabaseConflictsInDryRun: true,
      },
    );
    const missingSources = preflight.perPw
      .filter((item) => item.status === 'SKIPPED_FILE_MISSING')
      .map((item) => item.pw);
    if (missingSources.length > 0) {
      throw new Error(
        `Seed dibatalkan sebelum menulis data. Berkas CSV tidak tersedia untuk: ${missingSources.join(', ')}.`,
      );
    }

    // 1. Seed Master Kondisi Catat
    console.log('1. Seeding Master Kondisi Catat...');
    await seedMasterKondisi();

    // 2. Seed Master Tarif, Blok Konsumsi Progresif, & Biaya Tetap Ukuran Meter
    console.log('2. Seeding Master Golongan, Blok Tarif, & Biaya Tetap...');
    await seedMasterTarif();

    // 3. Seed Master Pelanggan & Transaksi Catat Meter + Carry-Forward Periode Berikutnya (Idempoten)
    console.log('3. Running Idempotent ProgresCater ETL & Carry-Forward...');
    await db.transaction((transaction) =>
      orchestrateMultiPwImport(
        { pws: targetPws, dryRun: false, masterOnly },
        transaction,
      ),
    );

    // 4. Sync Area Layanan (Kecamatan & Kelurahan)
    if (targetPws.includes('PW5')) {
      console.log('4. Syncing Area Layanan khusus PW5...');
      await syncAreaLayanan21Kelurahan();
    } else {
      console.log('4. Lewati geometri khusus PW5; PW5 tidak termasuk target seed.');
    }

    // 4b. Rekonsiliasi Kelurahan Pelanggan (Pastikan tidak ada kelurahan_kode null/unmapped)
    console.log('4b. Rekonsiliasi Kelurahan Pelanggan...');
    await db.execute(sql`
      UPDATE pelanggan
      SET kelurahan_kode = UPPER(SUBSTRING(rute_kode FROM 1 FOR 3))
      WHERE (kelurahan_kode IS NULL OR trim(kelurahan_kode) = '')
        AND rute_kode IS NOT NULL
        AND wilayah_pelayanan_kode IN (${sql.join(
          targetPws.map((pw) => sql`${pw}`),
          sql`, `,
        )})
    `);

    // 5. Update Koordinat Pelanggan dari Data Verifikasi Spasial
    if (targetPws.includes('PW5')) {
      console.log('5. Seeding Data Verifikasi Spasial khusus PW5...');
      await seedDataVerifikasi();
    } else {
      console.log('5. Lewati verifikasi spasial PW5; PW5 tidak termasuk target seed.');
    }

    // 6. Sinkronisasi Periode Penagihan dari Data Transaksi
    console.log('6. Syncing Periode Penagihan...');
    await seedPeriode();

    // 7. Seed Broadcast Banners & Informasi Publik
    if (targetPws.includes('PW5')) {
      console.log('7. Seeding template broadcast statis berlabel PW5...');
      await seedBroadcast();
    } else {
      console.log('7. Lewati template broadcast PW5; PW5 tidak termasuk target seed.');
    }

    // 8. Seed Pengaturan Toleransi & Running Text
    console.log('8. Seeding Pengaturan Sistem...');
    await seedPengaturan();

    // 9. Seed Balanced Scorecard KPI
    console.log('9. Seeding KPI Balanced Scorecard...');
    await seedKpi();

    // 10. Seed Master Aturan Anomali SSOT v1
    console.log('10. Seeding Master Aturan Anomali SSOT v1...');
    await seedAturanAnomali.run({});

    // 11. SSOT Evaluasi Anomali pada seluruh pembacaan meter
    console.log('11. Mengevaluasi Anomali SSOT pada cater_baca_meter...');
    await backfillEvaluasiAnomali();

    console.log('=== DATA SEEDING COMPLETED SUCCESSFULLY! ===');
    console.log(
      'Akun resmi Tirtawening tidak dibuat oleh seed data. Untuk roster lama yang memang diperlukan, gunakan `bun run db:seed:accounts:tirtawening` dengan persetujuan eksplisit.',
    );
}

if (import.meta.main) {
  seed()
    .catch((err: unknown) => {
      console.error('Seeding error:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await conn.end({ timeout: 5 });
    });
}

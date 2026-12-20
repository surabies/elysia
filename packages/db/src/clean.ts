import { db } from './client';
import { conn } from './client';
import { sql } from 'drizzle-orm';
import * as dotenv from 'dotenv';
import path from 'path';
import { createInterface } from 'node:readline/promises';
import {
  assertCurrentDatabaseAllowed,
  assertResetEnvironmentAllowed,
  getDatabaseConfirmationArgument,
} from './database-operations';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

/**
 * The table names passed here are source-controlled constants. Names returned
 * by PostgreSQL are still quoted before being used as identifiers.
 */
type QueryExecutor = Pick<typeof db, 'execute'>;

async function truncateIfExists(executor: QueryExecutor, tables: string[]) {
  const existingRows = await executor.execute(sql`
    SELECT table_name
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
      AND table_name IN (${sql.join(tables.map((table) => sql`${table}`), sql`, `)})
  `);

  const existingTables = Array.from(existingRows)
    .map((row) => row.table_name)
    .filter((tableName): tableName is string => typeof tableName === 'string')
    .map((tableName) => `"${tableName.replace(/"/g, '""')}"`);
  if (existingTables.length > 0) {
    await executor.execute(
      sql.raw(`TRUNCATE TABLE ${existingTables.join(', ')} RESTART IDENTITY CASCADE`),
    );
  }
}

async function confirmDatabaseReset(databaseName: string): Promise<void> {
  const argument = getDatabaseConfirmationArgument(process.argv.slice(2));
  let confirmation = argument;

  if (confirmation === undefined && process.stdin.isTTY && process.stdout.isTTY) {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
      confirmation = await prompt.question(
        `Ketik nama database '${databaseName}' untuk mengonfirmasi penghapusan data: `,
      );
    } finally {
      prompt.close();
    }
  }

  if (confirmation !== databaseName) {
    throw new Error(
      `Reset dibatalkan. Jalankan ulang secara interaktif atau tambahkan --confirm=${databaseName}.`,
    );
  }
}

async function assertNoOpenReadings(tx: QueryExecutor) {
  const [schema] = await tx.execute(sql`
    SELECT
      to_regclass('public.periode_penagihan') IS NOT NULL AS has_period_table,
      to_regclass('public.cater_baca_meter') IS NOT NULL AS has_reading_table
  `);
  const schemaInfo = schema as {
    has_period_table: boolean;
    has_reading_table: boolean;
  };
  if (!schemaInfo.has_period_table || !schemaInfo.has_reading_table) {
    throw new Error(
      'Skema database belum siap untuk reset. Jalankan bun run db:migrate terlebih dahulu.',
    );
  }

  await tx.execute(sql`
    LOCK TABLE public.periode_penagihan, public.cater_baca_meter IN ACCESS EXCLUSIVE MODE
  `);
  const openReadings = await tx.execute(sql`
    SELECT p.periode, count(c.id)::int AS cnt
    FROM periode_penagihan p
    JOIN cater_baca_meter c ON c.thbl = p.periode
    WHERE p.status = 'BERJALAN'
    GROUP BY p.periode
  `);
  const activePeriods = Array.from(openReadings)
    .filter((row) => typeof row.periode === 'string')
    .map((row) => ({ periode: String(row.periode), count: Number(row.cnt) }));
  if (activePeriods.length > 0) {
    const info = activePeriods
      .map((row) => `${row.periode} (${row.count} bacaan)`)
      .join(', ');
    throw new Error(
      `Reset ditolak karena periode berjalan memiliki bacaan aktif: ${info}. Selesaikan atau amankan data periode tersebut terlebih dahulu.`,
    );
  }
}

export async function cleanDatabase(isCleanAll = process.argv.includes('--all')) {
  assertResetEnvironmentAllowed(process.env.NODE_ENV);

  const currentDbName = await assertCurrentDatabaseAllowed('ALLOW_RESET_DB');
  await confirmDatabaseReset(currentDbName);

  console.log(`Target database: ${currentDbName}`);
  console.log(
    isCleanAll
      ? 'Mode: hapus data operasional, master, akun, dan sesi yang tercantum di skrip.'
      : 'Mode: hapus data operasional dan master; akun serta sesi dipertahankan.',
  );

  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('cater-db-clean'))`);
    await assertNoOpenReadings(tx);

    await truncateIfExists(tx, [
      'cater_verifikasi_log',
      'cater_baca_meter',
      'cater_mandiri_pelanggan',
      'rekening_drd',
      'daftar_catat',
      'gwm_baca_meter',
      'water_meter_mutasi',
      'riwayat_pengaduan',
      'pengaduan',
      'riwayat_mutasi_wilayah',
      'periode_penagihan_wilayah',
      'periode_penagihan',
      'kpi_realisasi',
      'kpi_indikator',
      'kpi_objektif',
      'kpi_perspektif',
      'broadcast',
      'pengaturan_konten',
      'aturan_anomali_audit_log',
      'aturan_kondisi_meter_map',
      'aturan_anomali_versi',
      'aturan_anomali',
    ]);

    await truncateIfExists(tx, [
      'pelanggan',
      'water_meter',
      'grand_water_meter',
      'rute_cater',
      'petugas_cater',
      'wilayah_pelayanan_kelurahan',
      'kelurahan',
      'kecamatan',
      'wilayah_administrasi',
      'zona_distribusi',
      'golongan_tarif',
      'biaya_tetap',
      'tarif_blok',
      'master_kondisi_catat',
      'area_layanan',
      'places',
      'sumber_air',
      'pipa_jaringan',
    ]);

    if (isCleanAll) {
      await truncateIfExists(tx, [
        'user_rute_assignment',
        'user_wilayah_pelayanan_scope',
        'user_wilayah_scope',
        'user_roles',
        'session',
        'account',
        'verification',
        'user',
      ]);
    }
  });

  console.log('Pembersihan selesai. Semua perubahan reset dijalankan dalam satu transaksi.');
}

if (import.meta.main) {
  cleanDatabase()
    .catch((error: unknown) => {
      console.error('Pembersihan database gagal:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await conn.end({ timeout: 5 });
    });
}

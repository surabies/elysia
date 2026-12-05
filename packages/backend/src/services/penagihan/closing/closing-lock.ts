import { sql } from 'drizzle-orm';
import { db } from '@cater/db';
import { ClosingError } from './closing-errors';

/**
 * Kunci eksklusif per periode berbasis Postgres advisory lock.
 *
 * Berbeda dengan `Set` di memori, kunci ini berlaku lintas proses/instance sehingga
 * eksekusi closing, pengesahan bacaan, verifikasi mutasi, dan konfirmasi PEL pada
 * periode yang sama tidak pernah berjalan bersamaan. Kunci dilepas otomatis saat
 * transaksi pembungkus selesai (commit/rollback/koneksi putus).
 */
function lockKey(periode: string): string {
  return `closing-periode:${periode}`;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Jalankan `fn` dengan kunci periode (non-blocking). Bila sibuk, tolak dengan CONFLICT. */
export async function withPeriodeLock<T>(
  periode: string,
  busyMessage: string,
  fn: () => Promise<T>,
): Promise<T> {
  return withPeriodeLocks([periode], busyMessage, fn);
}

/** Ambil beberapa lock periode dalam urutan konsisten untuk mencegah deadlock. */
export async function withPeriodeLocks<T>(
  periodeList: readonly string[],
  busyMessage: string,
  fn: () => Promise<T>,
): Promise<T> {
  const periodeSorted = [...new Set(periodeList)].sort();
  return db.transaction(async (tx) => {
    for (const periode of periodeSorted) {
      const rows = (await tx.execute(
        sql`SELECT pg_try_advisory_xact_lock(hashtextextended(${lockKey(periode)}, 0)) AS ok`,
      )) as unknown as Array<{ ok: boolean }>;
      if (!rows[0]?.ok) throw new ClosingError('CONFLICT', busyMessage);
    }
    return fn();
  });
}

/** Ambil kunci periode (blocking) di dalam transaksi yang sudah berjalan; lepas saat transaksi selesai. */
export async function acquirePeriodeLockInTx(
  tx: Tx,
  periode: string,
): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey(periode)}, 0))`,
  );
}

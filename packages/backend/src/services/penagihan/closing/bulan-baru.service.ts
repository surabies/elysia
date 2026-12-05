/**
 * Service: Buka Bulan Baru (Inisialisasi Periode N+1 & Penerbitan DPM Baru Terpadu)
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM, Transaksi, & Domain Engine)
 *
 * Menyatukan tiga operasi persiapan bulan baru dalam SATU eksekusi otomatis:
 * 1. Normalisasi urutan rute pelanggan yang belum berurutan (Sequencing).
 * 2. Carry-forward stand akhir periode N ke roster PEL yang telah dikonfirmasi
 *    untuk DPM periode N+1.
 */

import { eq, sql } from 'drizzle-orm';
import {
  carryForwardPeriode,
  db,
  daftarCatat,
  nextPeriode,
  periodePenagihan,
  user,
} from '@cater/db';
import { ClosingError } from './closing-errors';
import { withPeriodeLocks } from './closing-lock';
import { assertPeriodeValid } from './closing-validation';

export interface BukaBulanBaruInput {
  periodeLalu: string;
  periodeBaru: string;
  userId?: string | null;
}

export interface HasilBukaBulanBaru {
  periodeBaru: string;
  totalDpmDiterbitkan: number;
  dilewatiDicabut: number;
  message: string;
}

export class BulanBaruService {
  /**
   * Menginisialisasi siklus penagihan bulan baru (N+1) secara menyeluruh dalam satu langkah.
   */
  async bukaBulanBaru(input: BukaBulanBaruInput): Promise<HasilBukaBulanBaru> {
    const { periodeLalu, periodeBaru } = input;
    assertPeriodeValid(periodeLalu, 'Periode sebelumnya');
    assertPeriodeValid(periodeBaru, 'Periode baru');
    if (periodeBaru !== nextPeriode(periodeLalu)) {
      throw new ClosingError(
        'VALIDATION',
        `Periode baru harus tepat satu bulan setelah ${periodeLalu} (yaitu ${nextPeriode(periodeLalu)}), bukan ${periodeBaru}.`,
      );
    }

    return withPeriodeLocks(
      [periodeLalu, periodeBaru],
      `Proses pembukaan jadwal bulan baru ${periodeBaru} sedang berlangsung. Mohon tunggu sebentar; data Anda tetap aman.`,
      () => this.jalankanBukaBulanBaru(input),
    );
  }

  private async jalankanBukaBulanBaru(
    input: BukaBulanBaruInput,
  ): Promise<HasilBukaBulanBaru> {
    const { periodeLalu, periodeBaru, userId } = input;

    const [periodeSumber] = await db
      .select({
        status: periodePenagihan.status,
        masterPelConfirmedAt: periodePenagihan.masterPelConfirmedAt,
        masterPelTarget: periodePenagihan.masterPelTarget,
      })
      .from(periodePenagihan)
      .where(eq(periodePenagihan.periode, periodeLalu))
      .limit(1);
    if (periodeSumber?.status !== 'TERKUNCI') {
      throw new Error(
        `Jadwal bulan baru ${periodeBaru} belum dapat dibuka karena periode sebelumnya (${periodeLalu}) belum dikunci.`
      );
    }
    if (
      !periodeSumber.masterPelConfirmedAt ||
      periodeSumber.masterPelTarget !== periodeBaru
    ) {
      throw new Error(
        `PEL periode ${periodeLalu} belum dikonfirmasi untuk target ${periodeBaru}. Pratinjau dan konfirmasi PEL terlebih dahulu agar daftar DPM mengikuti roster resmi.`
      );
    }

    const targetRows = await db
      .select({ nolg: daftarCatat.nolg })
      .from(daftarCatat)
      .where(eq(daftarCatat.periode, periodeBaru));
    const targetNolgs = new Set(targetRows.map((row) => row.nolg));
    if (targetNolgs.size === 0) {
      throw new Error(
        `PEL ${periodeLalu} sudah ditandai dikonfirmasi, tetapi roster DPM ${periodeBaru} kosong. Tidak ada data yang diubah.`
      );
    }

    let validUserId: string | null = null;
    if (userId) {
      const [existingUser] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.id, userId))
        .limit(1);
      validUserId = existingUser?.id ?? null;
    }

    // 1. Pastikan nomor urut kunjungan rute pelanggan yang masih kosong/0 sudah rapi sebelum carry-forward
    await db.execute(sql`
      WITH ranked AS (
        SELECT nolg, ROW_NUMBER() OVER (PARTITION BY coalesce(rute_kode, 'DEFAULT') ORDER BY nolg ASC)::int AS seq_num
        FROM pelanggan
      )
      UPDATE pelanggan AS p
      SET no_urut_rute = ranked.seq_num,
          updated_at = NOW()
      FROM ranked
      WHERE p.nolg = ranked.nolg
        AND (p.no_urut_rute IS NULL OR p.no_urut_rute <= 0)
    `);

    // 2. Carry forward only the PEL-confirmed roster; master status is not the target authority.
    const hasil = await carryForwardPeriode({
      periodeLalu,
      periodeBaru,
      userId: validUserId,
      includeOnlyNolgs: targetNolgs,
    });

    return {
      periodeBaru: hasil.periodeBaru,
      totalDpmDiterbitkan: hasil.totalDpmDiterbitkan,
      dilewatiDicabut: hasil.dilewatiDicabut,
      message: `Jadwal bulan baru ${periodeBaru} berhasil dibuka menggunakan roster PEL yang dikonfirmasi: ${hasil.totalDpmDiterbitkan.toLocaleString('id-ID')} rekening.`,
    };
  }
}

export const bulanBaruService = new BulanBaruService();

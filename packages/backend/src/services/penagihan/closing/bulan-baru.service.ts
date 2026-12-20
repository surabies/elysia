/**
 * Service: Buka Bulan Baru (Inisialisasi Periode N+1 & Penerbitan DPM Baru Terpadu)
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM, Transaksi, & Domain Engine)
 *
 * Menyatukan tiga operasi persiapan bulan baru dalam SATU eksekusi otomatis:
 * 1. Normalisasi urutan rute pelanggan yang belum berurutan (Sequencing).
 * 2. Carry-forward stand akhir periode N ke roster PEL yang telah dikonfirmasi
 *    untuk DPM periode N+1.
 */

import { and, eq, sql } from 'drizzle-orm';
import {
  carryForwardPeriode,
  db,
  daftarCatat,
  nextPeriode,
  periodePenagihan,
  periodePenagihanWilayah,
  user,
} from '@cater/db';
import type { WilayahPelayananKode, WilayahScopeContext } from '@cater/types';
import {
  buildDrizzleWilayahCondition,
  buildRawSqlWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import { ClosingError } from './closing-errors';
import { withPeriodeLocks } from './closing-lock';
import { assertPeriodeValid } from './closing-validation';

export interface BukaBulanBaruInput {
  periodeLalu: string;
  periodeBaru: string;
  userId?: string | null;
  scope?: WilayahScopeContext;
  pw?: string;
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

    const effectivePws = resolveScopedWilayahList(
      input.scope,
      input.pw,
      'closing.bulan-baru'
    );
    if (effectivePws !== null && effectivePws.length === 0) {
      throw new ClosingError(
        'FORBIDDEN',
        'Akun Anda belum memiliki penugasan Wilayah Pelayanan untuk membuka jadwal bulan baru.'
      );
    }

    return withPeriodeLocks(
      [periodeLalu, periodeBaru],
      `Proses pembukaan jadwal bulan baru ${periodeBaru} sedang berlangsung. Mohon tunggu sebentar; data Anda tetap aman.`,
      () => this.jalankanBukaBulanBaru(input, effectivePws),
    );
  }

  private async jalankanBukaBulanBaru(
    input: BukaBulanBaruInput,
    effectivePws: WilayahPelayananKode[] | null,
  ): Promise<HasilBukaBulanBaru> {
    const { periodeLalu, periodeBaru, userId } = input;
    const singlePw =
      effectivePws && effectivePws.length === 1 ? effectivePws[0] : null;

    const [periodeSumberGlobal, periodeSumberPw] = await Promise.all([
      db
        .select({
          status: periodePenagihan.status,
          masterPelConfirmedAt: periodePenagihan.masterPelConfirmedAt,
          masterPelTarget: periodePenagihan.masterPelTarget,
        })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, periodeLalu))
        .limit(1)
        .then((rows) => rows[0]),
      singlePw
        ? db
            .select({
              status: periodePenagihanWilayah.status,
              masterPelConfirmedAt: periodePenagihanWilayah.masterPelConfirmedAt,
              masterPelTarget: periodePenagihanWilayah.masterPelTarget,
            })
            .from(periodePenagihanWilayah)
            .where(
              and(
                eq(periodePenagihanWilayah.periode, periodeLalu),
                eq(periodePenagihanWilayah.wilayahPelayananKode, singlePw)
              )
            )
            .limit(1)
            .then((rows) => rows[0])
        : Promise.resolve(undefined),
    ]);

    const effectiveLocked = singlePw
      ? periodeSumberPw?.status === 'TERKUNCI' ||
        periodeSumberGlobal?.status === 'TERKUNCI'
      : periodeSumberGlobal?.status === 'TERKUNCI';

    if (!effectiveLocked) {
      throw new Error(
        `Jadwal bulan baru ${periodeBaru} belum dapat dibuka karena periode sebelumnya (${periodeLalu}${singlePw ? ` ${singlePw}` : ''}) belum dikunci.`
      );
    }

    const pelConfirmedAt =
      periodeSumberPw?.masterPelConfirmedAt ??
      periodeSumberGlobal?.masterPelConfirmedAt;
    const pelTarget =
      periodeSumberPw?.masterPelTarget ??
      periodeSumberGlobal?.masterPelTarget;

    if (!pelConfirmedAt || pelTarget !== periodeBaru) {
      throw new Error(
        `PEL periode ${periodeLalu} belum dikonfirmasi untuk target ${periodeBaru}. Pratinjau dan konfirmasi PEL terlebih dahulu agar daftar DPM mengikuti roster resmi.`
      );
    }

    const dpmPwCond = buildDrizzleWilayahCondition(
      daftarCatat.wilayahPelayananKode,
      effectivePws
    );
    const targetRows = await db
      .select({ nolg: daftarCatat.nolg })
      .from(daftarCatat)
      .where(and(eq(daftarCatat.periode, periodeBaru), dpmPwCond));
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

    const pelRawPwClause = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );

    // 1. Pastikan nomor urut kunjungan rute pelanggan yang masih kosong/0 sudah rapi sebelum carry-forward
    await db.execute(sql`
      WITH ranked AS (
        SELECT nolg, ROW_NUMBER() OVER (PARTITION BY coalesce(rute_kode, 'DEFAULT') ORDER BY nolg ASC)::int AS seq_num
        FROM pelanggan
        WHERE ${pelRawPwClause}
      )
      UPDATE pelanggan AS p
      SET no_urut_rute = ranked.seq_num,
          updated_at = NOW()
      FROM ranked
      WHERE p.nolg = ranked.nolg
        AND (p.no_urut_rute IS NULL OR p.no_urut_rute <= 0)
    `);

    // 2. Carry forward only the PEL-confirmed roster; master status is not the target authority.
    if (effectivePws === null || singlePw) {
      const hasil = await carryForwardPeriode({
        periodeLalu,
        periodeBaru,
        userId: validUserId,
        includeOnlyNolgs: targetNolgs,
        wilayahPelayananKode: singlePw,
      });

      return {
        periodeBaru: hasil.periodeBaru,
        totalDpmDiterbitkan: hasil.totalDpmDiterbitkan,
        dilewatiDicabut: hasil.dilewatiDicabut,
        message: `Jadwal bulan baru ${periodeBaru}${singlePw ? ` (${singlePw})` : ''} berhasil dibuka menggunakan roster PEL yang dikonfirmasi: ${hasil.totalDpmDiterbitkan.toLocaleString('id-ID')} rekening.`,
      };
    }

    let totalDpmDiterbitkan = 0;
    let dilewatiDicabut = 0;
    for (const pw of effectivePws) {
      const hasil = await carryForwardPeriode({
        periodeLalu,
        periodeBaru,
        userId: validUserId,
        includeOnlyNolgs: targetNolgs,
        wilayahPelayananKode: pw,
      });
      totalDpmDiterbitkan += hasil.totalDpmDiterbitkan;
      dilewatiDicabut += hasil.dilewatiDicabut;
    }

    return {
      periodeBaru,
      totalDpmDiterbitkan,
      dilewatiDicabut,
      message: `Jadwal bulan baru ${periodeBaru} (${effectivePws.join(', ')}) berhasil dibuka menggunakan roster PEL yang dikonfirmasi: ${totalDpmDiterbitkan.toLocaleString('id-ID')} rekening.`,
    };
  }
}

export const bulanBaruService = new BulanBaruService();

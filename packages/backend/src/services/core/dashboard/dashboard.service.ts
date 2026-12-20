/**
 * Service: Dashboard & Ringkasan Eksekutif Terpadu PDAM
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM Query & Agregasi Real-Time)
 */

import { sql } from 'drizzle-orm';
import { db } from '@cater/db';
import type { WilayahPelayananKode, WilayahScopeContext } from '@cater/types';
import {
  buildRawSqlWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';

export interface DashboardScopeOptions {
  scope?: WilayahScopeContext;
  pw?: string | null;
}

export const effectiveReadingVolumeSql = sql`
  GREATEST(0, COALESCE(c.pakai_tagih, c.pakai_m3_revisi, c.pakai_m3)::numeric)
`;

export interface PeriodeInfo {
  thbl: string;
  label: string;
  bulan: string;
  tahun: string;
}

export interface PeriodeOption extends PeriodeInfo {
  hasData: boolean;
  isCurrentMonth: boolean;
  isActivePeriod: boolean;
  totalCater: number;
  totalDrd: number;
}

const DAFTAR_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export function formatPeriodeInfo(thbl: string): PeriodeInfo {
  const tahun = thbl.slice(0, 4);
  const bulanIndex = parseInt(thbl.slice(4, 6), 10);
  const bulan = DAFTAR_BULAN[bulanIndex - 1] || thbl.slice(4, 6);
  return {
    thbl,
    label: `${bulan} ${tahun}`,
    bulan,
    tahun,
  };
}

export function mapAvailablePeriodRows(
  rows: readonly Record<string, unknown>[],
  currentThbl: string,
): PeriodeOption[] {
  const periodMap = new Map<string, PeriodeOption>();

  for (const row of rows) {
    const thbl = String(row.thbl ?? '').trim();
    if (!/^\d{6}$/.test(thbl)) continue;
    const totalCater = Number(row.total_cater || 0);
    const totalDrd = Number(row.total_drd || 0);
    periodMap.set(thbl, {
      ...formatPeriodeInfo(thbl),
      hasData: totalCater > 0 || totalDrd > 0 || Number(row.total_dpm || 0) > 0,
      isCurrentMonth: thbl === currentThbl,
      isActivePeriod: row.is_active_period === true,
      totalCater,
      totalDrd,
    });
  }

  if (!periodMap.has(currentThbl)) {
    periodMap.set(currentThbl, {
      ...formatPeriodeInfo(currentThbl),
      hasData: false,
      isCurrentMonth: true,
      isActivePeriod: false,
      totalCater: 0,
      totalDrd: 0,
    });
  }

  return Array.from(periodMap.values()).sort((a, b) =>
    b.thbl.localeCompare(a.thbl),
  );
}

export function getCurrentCalendarThbl(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}${month}`;
}

export interface DashboardMetricSummary {
  totalPelanggan: number;
  targetDpm: number;
  totalCater: number;
  totalNormal: number;
  totalAnomali: number;
  persenSelesai: number;
  totalKubikasiM3: number;
  totalRupiahDrd: number;
  totalRute: number;
  totalPetugas: number;
  totalMandiriMenunggu: number;
  totalMandiriPeriode: number;
}

export interface WilayahStat {
  kode: string;
  nama: string;
  totalPelanggan: number;
  totalPakaiM3: number;
  totalRupiah: number;
  persentasePelanggan: number;
}

export interface TarifStat {
  kode: string;
  nama: string;
  totalPelanggan: number;
  totalPakaiM3: number;
  totalRupiah: number;
}

export interface AntreanTindakan {
  verifikasiMenunggu: {
    total: number;
    anomaliKritis: number;
  };
  laporanMandiri: {
    total: number;
  };
  pengaduanTerbuka: {
    total: number;
    darurat: number;
  };
}

export interface KesiapanBilling {
  statusPeriode: string;
  totalCater: number;
  submitted: number;
  needResurvey: number;
  verifiedL1: number;
  verifiedL2: number;
  approvedFinal: number;
  lockedBilling: number;
  persenSiapClosing: number;
}

export class DashboardService {
  /**
   * Mengambil periode (THBL) aktif dari tabel periode_penagihan (status = 'BERJALAN')
   * atau periode terbaru di database tanpa hardcode.
   */
  async getActivePeriod(options?: DashboardScopeOptions): Promise<PeriodeInfo> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getActivePeriod'
    );
    const ppwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );

    const raw =
      effectivePws !== null
        ? await db.execute(sql`
            SELECT coalesce(
              (SELECT max(periode) FROM periode_penagihan_wilayah WHERE status = 'BERJALAN' AND ${ppwCond}),
              (SELECT max(periode) FROM periode_penagihan_wilayah WHERE ${ppwCond}),
              (SELECT max(periode) FROM periode_penagihan WHERE status = 'BERJALAN'),
              (SELECT max(periode) FROM periode_penagihan),
              to_char(CURRENT_DATE, 'YYYYMM')
            ) AS active_thbl
          `)
        : await db.execute(sql`
            SELECT coalesce(
              (SELECT max(periode) FROM periode_penagihan WHERE status = 'BERJALAN'),
              (SELECT max(periode) FROM periode_penagihan),
              (
                SELECT max(thbl) FROM (
                  SELECT thbl FROM cater_baca_meter WHERE thbl IS NOT NULL AND length(trim(thbl)) = 6
                  UNION ALL
                  SELECT thbl FROM rekening_drd WHERE thbl IS NOT NULL AND length(trim(thbl)) = 6
                ) AS combined_periods
              ),
              to_char(CURRENT_DATE, 'YYYYMM')
            ) AS active_thbl
          `);

    const thbl = String((raw[0] as any)?.active_thbl || getCurrentCalendarThbl());
    return formatPeriodeInfo(thbl);
  }

  /**
   * Mengambil periode yang terdaftar untuk siklus billing atau memiliki data
   * DPM, bacaan, maupun DRD. Periode baru tetap tersedia sebelum ada bacaan.
   */
  async getAvailablePeriods(options?: DashboardScopeOptions): Promise<PeriodeOption[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getAvailablePeriods'
    );
    const pwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const currentThbl = getCurrentCalendarThbl();
    const raw = await db.execute(sql`
      WITH periods AS (
        ${
          effectivePws !== null
            ? sql`
                SELECT trim(periode) AS thbl
                FROM periode_penagihan_wilayah
                WHERE periode IS NOT NULL AND length(trim(periode)) = 6 AND ${pwCond}
              `
            : sql`
                SELECT trim(periode) AS thbl
                FROM periode_penagihan
                WHERE periode IS NOT NULL AND length(trim(periode)) = 6
              `
        }
        UNION
        SELECT trim(periode) AS thbl
        FROM daftar_catat
        WHERE periode IS NOT NULL AND length(trim(periode)) = 6 AND ${pwCond}
        UNION
        SELECT trim(thbl) AS thbl
        FROM cater_baca_meter
        WHERE thbl IS NOT NULL AND length(trim(thbl)) = 6 AND ${pwCond}
        UNION
        SELECT trim(thbl) AS thbl
        FROM rekening_drd
        WHERE thbl IS NOT NULL AND length(trim(thbl)) = 6 AND ${pwCond}
      ),
      cater_counts AS (
        SELECT trim(thbl) AS thbl, count(*)::int AS total_cater
        FROM cater_baca_meter
        WHERE thbl IS NOT NULL AND length(trim(thbl)) = 6 AND ${pwCond}
        GROUP BY trim(thbl)
      ),
      drd_counts AS (
        SELECT trim(thbl) AS thbl, count(*)::int AS total_drd
        FROM rekening_drd
        WHERE thbl IS NOT NULL AND length(trim(thbl)) = 6 AND ${pwCond}
        GROUP BY trim(thbl)
      ),
      dpm_counts AS (
        SELECT trim(periode) AS thbl, count(*)::int AS total_dpm
        FROM daftar_catat
        WHERE periode IS NOT NULL AND length(trim(periode)) = 6 AND ${pwCond}
        GROUP BY trim(periode)
      )
      SELECT
        p.thbl,
        coalesce(c.total_cater, 0)::int AS total_cater,
        coalesce(d.total_drd, 0)::int AS total_drd,
        coalesce(m.total_dpm, 0)::int AS total_dpm,
        ${
          effectivePws !== null
            ? sql`EXISTS (
                SELECT 1
                FROM periode_penagihan_wilayah active_period
                WHERE trim(active_period.periode) = p.thbl
                  AND active_period.status = 'BERJALAN'
                  AND ${buildRawSqlWilayahCondition(
                    sql`active_period.wilayah_pelayanan_kode`,
                    effectivePws
                  )}
              )`
            : sql`EXISTS (
                SELECT 1
                FROM periode_penagihan active_period
                WHERE trim(active_period.periode) = p.thbl
                  AND active_period.status = 'BERJALAN'
              )`
        } AS is_active_period
      FROM periods p
      LEFT JOIN cater_counts c ON c.thbl = p.thbl
      LEFT JOIN drd_counts d ON d.thbl = p.thbl
      LEFT JOIN dpm_counts m ON m.thbl = p.thbl
      ORDER BY p.thbl DESC
      LIMIT 24
    `);

    return mapAvailablePeriodRows(
      raw as Record<string, unknown>[],
      currentThbl,
    );
  }

  /**
   * Mengambil seluruh ringkasan KPI eksekutif langsung dari PostgreSQL
   */
  async getExecutiveSummary(
    thbl?: string,
    options?: DashboardScopeOptions
  ): Promise<DashboardMetricSummary> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getExecutiveSummary'
    );
    const pwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const cPwCond = buildRawSqlWilayahCondition(
      sql`c.wilayah_pelayanan_kode`,
      effectivePws
    );
    const pPwCond = buildRawSqlWilayahCondition(
      sql`p.wilayah_pelayanan_kode`,
      effectivePws
    );
    const targetThbl = thbl || (await this.getActivePeriod(options)).thbl;

    // Cek status siklus penagihan & snapshot SL (per-PW bila terfilter, atau global)
    const rawPeriode =
      effectivePws !== null && effectivePws.length === 1
        ? await db.execute(sql`
            SELECT status, jumlah_sl
            FROM periode_penagihan_wilayah
            WHERE periode = ${targetThbl}
              AND wilayah_pelayanan_kode = ${effectivePws[0]}
            LIMIT 1
          `)
        : await db.execute(sql`
            SELECT status, jumlah_sl
            FROM periode_penagihan
            WHERE periode = ${targetThbl}
            LIMIT 1
          `);
    const periodeRow = rawPeriode[0] as any;
    const isLocked = periodeRow?.status === 'TERKUNCI';
    const snapshotSl =
      effectivePws === null || effectivePws.length === 1
        ? periodeRow?.jumlah_sl != null
          ? Number(periodeRow.jumlah_sl)
          : null
        : null;

    const raw = await db.execute(sql`
      SELECT
        (SELECT count(*) FROM pelanggan WHERE status IN ('PELANGGAN AKTIF', 'AKTIF') AND ${pwCond})::int AS total_pelanggan,
        (SELECT count(*) FROM daftar_catat
          WHERE periode = ${targetThbl} AND status != 'DICABUT' AND ${pwCond})::int AS target_dpm,
        (SELECT count(*) FROM cater_baca_meter WHERE thbl = ${targetThbl} AND ${pwCond})::int AS total_cater,
        (
          SELECT count(*) FROM cater_baca_meter
          WHERE thbl = ${targetThbl}
            AND ${pwCond}
            AND is_anomali = false
            AND (kode_anomali_utama IS NULL OR kode_anomali_utama NOT LIKE 'WARN_%')
        )::int AS total_normal,
        (
          SELECT count(*) FROM cater_baca_meter
          WHERE thbl = ${targetThbl}
            AND ${pwCond}
            AND is_anomali = true
        )::int AS total_anomali,
        (
          SELECT coalesce(sum(${effectiveReadingVolumeSql}), 0)::float
          FROM cater_baca_meter c
          WHERE c.thbl = ${targetThbl} AND ${cPwCond}
        ) AS total_kubikasi,
        (SELECT coalesce(sum(total_tagihan), 0)::float FROM rekening_drd WHERE thbl = ${targetThbl} AND ${pwCond}) AS total_rupiah,
        (SELECT count(*) FROM rute_cater WHERE aktif = true AND ${pwCond})::int AS total_rute,
        (SELECT count(*) FROM petugas_cater WHERE aktif = true AND ${pwCond})::int AS total_petugas,
        (
          SELECT count(*)
          FROM cater_mandiri_pelanggan m
          LEFT JOIN pelanggan p ON p.nolg = m.nolg
          WHERE upper(trim(m.status_verifikasi)) IN ('PENDING', 'MENUNGGU') AND ${pPwCond}
        )::int AS total_mandiri_menunggu,
        (
          SELECT count(*)
          FROM cater_mandiri_pelanggan m
          LEFT JOIN pelanggan p ON p.nolg = m.nolg
          WHERE m.thbl = ${targetThbl}
            AND upper(trim(m.status_verifikasi)) IN ('PENDING', 'APPROVED', 'MENUNGGU')
            AND ${pPwCond}
        )::int AS total_mandiri_periode
    `);

    const row = (raw[0] || {}) as any;
    const rawTotalPelanggan = Number(row.total_pelanggan || 0);
    const targetDpm = Number(row.target_dpm || 0);
    const totalCater = Number(row.total_cater || 0);

    const totalPelanggan = rawTotalPelanggan;
    const targetBacaan = targetDpm > 0
      ? targetDpm
      : isLocked
        ? (snapshotSl ?? totalCater)
        : Math.max(rawTotalPelanggan, snapshotSl ?? 0);

    const persenSelesai = isLocked
      ? 100
      : (targetBacaan > 0 ? Math.min(100, Math.round((totalCater / targetBacaan) * 1000) / 10) : 0);

    return {
      totalPelanggan,
      targetDpm: targetBacaan,
      totalCater,
      totalNormal: Number(row.total_normal || 0),
      totalAnomali: Number(row.total_anomali || 0),
      persenSelesai,
      totalKubikasiM3: Number(row.total_kubikasi || 0),
      totalRupiahDrd: Number(row.total_rupiah || 0),
      totalRute: Number(row.total_rute || 0),
      totalPetugas: Number(row.total_petugas || 0),
      totalMandiriMenunggu: Number(row.total_mandiri_menunggu || 0),
      totalMandiriPeriode: Number(row.total_mandiri_periode || 0),
    };
  }

  /**
   * Mengambil breakdown statistik per Kecamatan wilayah pelayanan
   */
  async getWilayahBreakdown(
    thbl?: string,
    options?: DashboardScopeOptions
  ): Promise<WilayahStat[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getWilayahBreakdown'
    );
    const pPwCond = buildRawSqlWilayahCondition(
      sql`p.wilayah_pelayanan_kode`,
      effectivePws
    );
    const targetThbl = thbl || (await this.getActivePeriod(options)).thbl;

    const raw = await db.execute(sql`
      SELECT
        k.kode,
        k.nama,
        count(DISTINCT p.nolg)::int AS jumlah_pelanggan,
        coalesce(sum(${effectiveReadingVolumeSql}), 0)::float AS total_pakai,
        coalesce(sum(r.total_tagihan), 0)::float AS total_rupiah
      FROM kecamatan k
      INNER JOIN kelurahan kel ON kel.kecamatan_kode = k.kode
      INNER JOIN pelanggan p
        ON p.kelurahan_kode = kel.kode
        AND p.status IN ('PELANGGAN AKTIF', 'AKTIF')
        AND ${pPwCond}
      LEFT JOIN cater_baca_meter c ON c.nolg = p.nolg AND c.thbl = ${targetThbl}
      LEFT JOIN rekening_drd r ON r.nolg = p.nolg AND r.thbl = ${targetThbl}
      GROUP BY k.kode, k.nama
      ORDER BY jumlah_pelanggan DESC, k.nama ASC
    `);

    const totalAll = (raw as any[]).reduce((sum, r) => sum + Number(r.jumlah_pelanggan || 0), 0);

    return (raw as any[]).map((r) => ({
      kode: r.kode,
      nama: r.nama,
      totalPelanggan: Number(r.jumlah_pelanggan || 0),
      totalPakaiM3: Number(r.total_pakai || 0),
      totalRupiah: Number(r.total_rupiah || 0),
      persentasePelanggan: totalAll > 0 ? Math.round((Number(r.jumlah_pelanggan || 0) / totalAll) * 1000) / 10 : 0,
    }));
  }

  /**
   * Mengambil breakdown golongan tarif pelanggan dominan (Top 6)
   */
  async getTarifBreakdown(
    thbl?: string,
    options?: DashboardScopeOptions
  ): Promise<TarifStat[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getTarifBreakdown'
    );
    const pPwCond = buildRawSqlWilayahCondition(
      sql`p.wilayah_pelayanan_kode`,
      effectivePws
    );
    const targetThbl = thbl || (await this.getActivePeriod(options)).thbl;

    const raw = await db.execute(sql`
      SELECT 
        p.tarif_kode as kode, 
        coalesce(t.nama, p.tarif_kode) as nama, 
        count(DISTINCT p.nolg)::int as total_pelanggan, 
        coalesce(sum(${effectiveReadingVolumeSql}), 0)::float as total_pakai,
        coalesce(sum(r.total_tagihan), 0)::float as total_rupiah 
      FROM pelanggan p 
      LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode 
      LEFT JOIN cater_baca_meter c ON c.nolg = p.nolg AND c.thbl = ${targetThbl}
      LEFT JOIN rekening_drd r ON r.nolg = p.nolg AND r.thbl = ${targetThbl}
      WHERE p.status IN ('PELANGGAN AKTIF', 'AKTIF') AND ${pPwCond}
      GROUP BY p.tarif_kode, t.nama 
      ORDER BY total_pelanggan DESC 
      LIMIT 6
    `);

    return (raw as any[]).map((r) => ({
      kode: r.kode,
      nama: r.nama,
      totalPelanggan: Number(r.total_pelanggan || 0),
      totalPakaiM3: Number(r.total_pakai || 0),
      totalRupiah: Number(r.total_rupiah || 0),
    }));
  }

  /**
   * Mengambil antrean pekerjaan operasional / task queue
   */
  async getAntreanTindakan(
    thbl?: string,
    options?: DashboardScopeOptions
  ): Promise<AntreanTindakan> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getAntreanTindakan'
    );
    const pwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const pPwCond = buildRawSqlWilayahCondition(
      sql`p.wilayah_pelayanan_kode`,
      effectivePws
    );
    const gPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(g.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws
    );
    const targetThbl = thbl || (await this.getActivePeriod(options)).thbl;

    const raw = await db.execute(sql`
      SELECT
        (
          SELECT count(*) FROM cater_baca_meter 
          WHERE thbl = ${targetThbl}
            AND ${pwCond}
            AND status_verifikasi NOT IN ('APPROVED_FINAL', 'CORRECTED_POST_VERIF', 'LOCKED_BILLING', 'NEED_RESURVEY')
        )::int AS verif_menunggu,
        (
          SELECT count(*) FROM cater_baca_meter
          WHERE thbl = ${targetThbl}
            AND ${pwCond}
            AND status_verifikasi NOT IN ('APPROVED_FINAL', 'CORRECTED_POST_VERIF', 'LOCKED_BILLING')
            AND is_anomali = true
        )::int AS verif_anomali,
        (
          SELECT count(*)
          FROM cater_mandiri_pelanggan m
          LEFT JOIN pelanggan p ON p.nolg = m.nolg
          WHERE (m.thbl = ${targetThbl} OR m.thbl IS NULL)
            AND upper(trim(m.status_verifikasi)) IN ('PENDING', 'MENUNGGU')
            AND ${pPwCond}
        )::int AS mandiri_menunggu,
        (
          SELECT count(*)
          FROM pengaduan g
          LEFT JOIN pelanggan p ON p.nolg = g.pelanggan_id
          WHERE g.status NOT IN ('SELESAI', 'DITUTUP', 'DITOLAK') AND ${gPwCond}
        )::int AS pengaduan_terbuka,
        (
          SELECT count(*)
          FROM pengaduan g
          LEFT JOIN pelanggan p ON p.nolg = g.pelanggan_id
          WHERE g.status NOT IN ('SELESAI', 'DITUTUP', 'DITOLAK')
            AND g.prioritas IN ('TINGGI', 'DARURAT')
            AND ${gPwCond}
        )::int AS pengaduan_darurat
    `);

    const row = (raw[0] || {}) as any;

    return {
      verifikasiMenunggu: {
        total: Number(row.verif_menunggu || 0),
        anomaliKritis: Number(row.verif_anomali || 0),
      },
      laporanMandiri: {
        total: Number(row.mandiri_menunggu || 0),
      },
      pengaduanTerbuka: {
        total: Number(row.pengaduan_terbuka || 0),
        darurat: Number(row.pengaduan_darurat || 0),
      },
    };
  }

  /**
   * Mengambil status kesiapan billing & distribusi tahapan verifikasi V1-V3 untuk periode aktif
   */
  async getKesiapanBilling(
    thbl?: string,
    options?: DashboardScopeOptions
  ): Promise<KesiapanBilling> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getKesiapanBilling'
    );
    const pwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const targetThbl = thbl || (await this.getActivePeriod(options)).thbl;

    const statusSubquery =
      effectivePws !== null && effectivePws.length === 1
        ? sql`coalesce((SELECT status FROM periode_penagihan_wilayah WHERE periode = ${targetThbl} AND wilayah_pelayanan_kode = ${effectivePws[0]} LIMIT 1), 'BERJALAN')`
        : sql`coalesce((SELECT status FROM periode_penagihan WHERE periode = ${targetThbl} LIMIT 1), 'BERJALAN')`;

    const raw = await db.execute(sql`
      SELECT
        ${statusSubquery} AS status_periode,
        count(*)::int AS total_cater,
        count(*) FILTER (WHERE status_verifikasi IN ('DRAFT', 'SUBMITTED'))::int AS submitted,
        count(*) FILTER (WHERE status_verifikasi = 'NEED_RESURVEY')::int AS need_resurvey,
        count(*) FILTER (WHERE status_verifikasi = 'VERIFIED_L1')::int AS verified_l1,
        count(*) FILTER (WHERE status_verifikasi = 'VERIFIED_L2')::int AS verified_l2,
        count(*) FILTER (WHERE status_verifikasi IN ('APPROVED_FINAL', 'CORRECTED_POST_VERIF'))::int AS approved_final,
        count(*) FILTER (WHERE status_verifikasi = 'LOCKED_BILLING')::int AS locked_billing
      FROM cater_baca_meter
      WHERE thbl = ${targetThbl} AND ${pwCond}
    `);

    const row = (raw[0] || {}) as any;
    const totalCater = Number(row.total_cater || 0);
    const approvedFinal = Number(row.approved_final || 0);
    const lockedBilling = Number(row.locked_billing || 0);
    const siapClosing = approvedFinal + lockedBilling;
    const persenSiapClosing =
      totalCater > 0 ? Math.round((siapClosing / totalCater) * 1000) / 10 : 0;

    return {
      statusPeriode: String(row.status_periode || 'BERJALAN'),
      totalCater,
      submitted: Number(row.submitted || 0),
      needResurvey: Number(row.need_resurvey || 0),
      verifiedL1: Number(row.verified_l1 || 0),
      verifiedL2: Number(row.verified_l2 || 0),
      approvedFinal,
      lockedBilling,
      persenSiapClosing,
    };
  }

  /**
   * Mengambil data terpadu untuk halaman dashboard dalam satu orkestrasi paralel.
   * Jika `requestedThbl` tidak diisi, otomatis menampilkan periode terbaru yang memiliki data.
   */
  async getDashboardData(requestedThbl?: string, options?: DashboardScopeOptions) {
    // Validasi scope & parameter pw di muka sebelum menjalankan query paralel
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'dashboard.getDashboardData'
    );

    const [latestActivePeriode, availablePeriods] = await Promise.all([
      this.getActivePeriod(options),
      this.getAvailablePeriods(options),
    ]);

    const currentCalendarThbl = getCurrentCalendarThbl();
    const isValidRequested =
      typeof requestedThbl === 'string' && /^\d{6}$/.test(requestedThbl.trim());

    const periode = isValidRequested
      ? formatPeriodeInfo(requestedThbl!.trim())
      : latestActivePeriode;

    const currentMonthOption = availablePeriods.find(
      (p) => p.thbl === currentCalendarThbl
    );
    const isHistoricalFallback =
      periode.thbl !== currentCalendarThbl &&
      !(currentMonthOption?.hasData ?? false);

    const [summary, wilayah, tarif, antrean, kesiapanBilling] = await Promise.all([
      this.getExecutiveSummary(periode.thbl, options),
      this.getWilayahBreakdown(periode.thbl, options),
      this.getTarifBreakdown(periode.thbl, options),
      this.getAntreanTindakan(periode.thbl, options),
      this.getKesiapanBilling(periode.thbl, options),
    ]);

    const activeWilayahFilter: WilayahPelayananKode | 'ALL' =
      effectivePws && effectivePws.length === 1 ? effectivePws[0]! : 'ALL';

    return {
      periode,
      availablePeriods,
      currentCalendarLabel: formatPeriodeInfo(currentCalendarThbl).label,
      isHistoricalFallback,
      activeWilayahFilter,
      summary,
      wilayah,
      tarif,
      antrean,
      kesiapanBilling,
    };
  }
}

export const dashboardService = new DashboardService();

/**
 * Service: Analitik & Observabilitas Operasional 3 Pilar PDAM
 * Lapisan: 2. Service Layer (Agregasi Data Time-Series, Histogram & Performa)
 */

import { sql } from "drizzle-orm";
import { db, type MultiPolygonGeometry } from "@cater/db";
import {
  buildRawSqlWilayahCondition,
  resolveScopedWilayahList,
} from "@cater/backend/lib/auth/wilayah-scope";
import {
  dashboardService,
  effectiveReadingVolumeSql,
  formatPeriodeInfo,
  type DashboardScopeOptions,
  type PeriodeOption,
} from "./dashboard.service";

export interface DailyTrendItem {
  tanggal: string;
  hari: string;
  label: string;
  total: number;
  normal: number;
  anomali: number;
  kubikasi: number;
  kumulatifAktual: number;
  kumulatifTarget: number;
}

export interface ConsumptionBucket {
  kategori: string;
  label: string;
  minM3: number;
  maxM3: number;
  jumlahSL: number;
  totalM3: number;
  persentase: number;
}

export interface OfficerProductivity {
  kodepetugas: string;
  nama: string;
  totalBaca: number;
  totalKubikasi: number;
  anomaliCount: number;
  persentaseBeban: number;
}

export interface RegionalAreaTrend {
  kode: string;
  nama: string;
  jumlahBaca: number;
  kecamatanNama?: string;
}

export interface RegionalDailyTrend {
  tanggal: string;
  hari: string;
  total: number;
  kecamatan: RegionalAreaTrend[];
  kelurahan: RegionalAreaTrend[];
}

export interface LegacyRegionalDailyTrend {
  tanggal: string;
  hari: string;
  karees: number;
  tegallega: number;
  cibeunying: number;
  bojonegara: number;
  total: number;
}

export interface AnomalyCategory {
  kode: string;
  keterangan: string;
  jumlah: number;
  persentase: number;
}

export interface ServiceAreaRisk {
  kodeDesa: string;
  kelurahan: string;
  kecamatan: string;
  geometry: MultiPolygonGeometry | null;
  jumlahBaca: number;
  catatanNonNormal: number;
  lonjakanPemakaian: number;
  standMenurun: number;
  persentaseNonNormal: number | null;
  persentaseLonjakan: number | null;
  persentaseStandMenurun: number | null;
}

export interface AnalyticsPageData {
  periode: {
    thbl: string;
    label: string;
    bulan: string;
    tahun: string;
  };
  availablePeriods?: PeriodeOption[];
  dailyTrends: DailyTrendItem[];
  consumptionBuckets: ConsumptionBucket[];
  officers: OfficerProductivity[];
  regionalTrends: RegionalDailyTrend[];
  serviceAreaRisks: ServiceAreaRisk[];
  anomalies: AnomalyCategory[];
  totalPelanggan: number;
  targetDpm: number;
  totalBaca: number;
  totalKubikasi: number;
  rataRataHarian: number;
  puncakHarian: {
    hari: string;
    total: number;
  };
}

interface ServiceAreaRiskQueryRow extends Record<string, unknown> {
  kode_desa: string;
  kelurahan: string;
  kecamatan: string;
  geometry: MultiPolygonGeometry | null;
  jumlah_baca: number;
  catatan_non_normal: number;
  lonjakan_pemakaian: number;
  stand_menurun: number;
}

export class AnalyticsService {
  /**
   * Mengambil seluruh time-series harian pencatatan meter
   */
  async getDailyTrends(
    thbl: string,
    totalTarget: number,
    options?: DashboardScopeOptions,
  ): Promise<DailyTrendItem[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "analytics.getDailyTrends",
    );
    const cPwCond = buildRawSqlWilayahCondition(
      sql`c.wilayah_pelayanan_kode`,
      effectivePws,
    );
    const raw = await db.execute(sql`
      SELECT 
        to_char(c.tgl_catat, 'YYYY-MM-DD') as tanggal,
        to_char(c.tgl_catat, 'DD') as hari,
        count(*)::int as total,
        count(CASE WHEN c.is_anomali = false AND (c.kode_anomali_utama IS NULL OR c.kode_anomali_utama NOT LIKE 'WARN_%') THEN 1 END)::int as normal,
        count(CASE WHEN c.is_anomali = true THEN 1 END)::int as anomali,
        coalesce(sum(${effectiveReadingVolumeSql}), 0)::float as kubikasi
      FROM cater_baca_meter c
      WHERE c.thbl = ${thbl} AND c.tgl_catat IS NOT NULL AND ${cPwCond}
      GROUP BY to_char(c.tgl_catat, 'YYYY-MM-DD'), to_char(c.tgl_catat, 'DD')
      ORDER BY tanggal ASC
    `);

    const rows = raw as any[];
    const totalHari = rows.length || 25;
    const targetPerHari = totalTarget / totalHari;

    let runningAktual = 0;
    let runningTarget = 0;

    return rows.map((r, idx) => {
      const total = Number(r.total || 0);
      runningAktual += total;
      runningTarget += targetPerHari;

      return {
        tanggal: r.tanggal,
        hari: r.hari,
        label: `Tgl ${parseInt(r.hari, 10)}`,
        total,
        normal: Number(r.normal || 0),
        anomali: Number(r.anomali || 0),
        kubikasi: Number(r.kubikasi || 0),
        kumulatifAktual: runningAktual,
        kumulatifTarget: Math.min(totalTarget, Math.round(runningTarget)),
      };
    });
  }

  /**
   * Mengambil histogram sebaran konsumsi kubikasi (Latency-style buckets)
   */
  async getConsumptionBuckets(
    thbl: string,
    options?: DashboardScopeOptions,
  ): Promise<ConsumptionBucket[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "analytics.getConsumptionBuckets",
    );
    const cPwCond = buildRawSqlWilayahCondition(
      sql`c.wilayah_pelayanan_kode`,
      effectivePws,
    );
    const raw = await db.execute(sql`
      SELECT
        CASE 
          WHEN ${effectiveReadingVolumeSql} = 0 THEN '0'
          WHEN ${effectiveReadingVolumeSql} > 0 AND ${effectiveReadingVolumeSql} <= 10 THEN '1-10'
          WHEN ${effectiveReadingVolumeSql} > 10 AND ${effectiveReadingVolumeSql} <= 20 THEN '11-20'
          WHEN ${effectiveReadingVolumeSql} > 20 AND ${effectiveReadingVolumeSql} <= 30 THEN '21-30'
          WHEN ${effectiveReadingVolumeSql} > 30 AND ${effectiveReadingVolumeSql} <= 50 THEN '31-50'
          ELSE '>50'
        END as kategori,
        count(*)::int as jumlah_sl,
        coalesce(sum(${effectiveReadingVolumeSql}), 0)::float as total_m3
      FROM cater_baca_meter c
      WHERE c.thbl = ${thbl} AND ${cPwCond}
      GROUP BY kategori
    `);

    const orderMap: Record<
      string,
      { label: string; min: number; max: number; idx: number }
    > = {
      "0": { label: "0 m³ (Nol/Kosong)", min: 0, max: 0, idx: 1 },
      "1-10": { label: "1 - 10 m³ (Minimal)", min: 1, max: 10, idx: 2 },
      "11-20": { label: "11 - 20 m³ (Standar)", min: 11, max: 20, idx: 3 },
      "21-30": { label: "21 - 30 m³ (Menengah)", min: 21, max: 30, idx: 4 },
      "31-50": { label: "31 - 50 m³ (Tinggi)", min: 31, max: 50, idx: 5 },
      ">50": { label: "> 50 m³ (Ekstrim/P99)", min: 51, max: 9999, idx: 6 },
    };

    const rows = raw as any[];
    const totalAllSL = rows.reduce(
      (acc, r) => acc + Number(r.jumlah_sl || 0),
      0,
    );

    const bucketList: ConsumptionBucket[] = Object.keys(orderMap).map((key) => {
      const match = rows.find((r) => r.kategori === key);
      const meta = orderMap[key];
      const jumlahSL = match ? Number(match.jumlah_sl || 0) : 0;
      const totalM3 = match ? Number(match.total_m3 || 0) : 0;
      const persentase =
        totalAllSL > 0 ? Math.round((jumlahSL / totalAllSL) * 1000) / 10 : 0;

      return {
        kategori: key,
        label: meta.label,
        minM3: meta.min,
        maxM3: meta.max,
        jumlahSL,
        totalM3,
        persentase,
      };
    });

    return bucketList.sort(
      (a, b) => orderMap[a.kategori].idx - orderMap[b.kategori].idx,
    );
  }

  /**
   * Mengambil ranking performa & produktivitas Petugas Cater lapangan
   * (Laporan mandiri pelanggan dikecualikan agar tidak mendistorsi beban kerja petugas)
   */
  async getOfficersProductivity(
    thbl: string,
    options?: DashboardScopeOptions,
  ): Promise<OfficerProductivity[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "analytics.getOfficersProductivity",
    );
    const pPwCond = buildRawSqlWilayahCondition(
      sql`p.wilayah_pelayanan_kode`,
      effectivePws,
    );
    const cPwCond = buildRawSqlWilayahCondition(
      sql`c.wilayah_pelayanan_kode`,
      effectivePws,
    );
    const raw = await db.execute(sql`
      SELECT 
        p.id as kodepetugas,
        p.nama,
        count(c.nolg)::int as total_baca,
        coalesce(sum(${effectiveReadingVolumeSql}), 0)::float as total_kubikasi,
        count(CASE WHEN c.nolg IS NOT NULL AND c.is_anomali = true THEN 1 END)::int as anomali_count
      FROM petugas_cater p
      LEFT JOIN cater_baca_meter c
        ON c.petugas_id = p.id
        AND c.thbl = ${thbl}
        AND ${cPwCond}
        AND upper(trim(coalesce(c.sumber_catat, ''))) NOT IN ('MANDIRI_WEB', 'MANDIRI_APP')
      WHERE p.aktif = true AND ${pPwCond}
      GROUP BY p.id, p.nama
      ORDER BY total_baca DESC, p.id ASC
    `);

    const rows = raw as any[];
    const totalSemuaBaca = rows.reduce(
      (sum, r) => sum + Number(r.total_baca || 0),
      0,
    );

    return rows.map((r) => {
      const totalBaca = Number(r.total_baca || 0);
      return {
        kodepetugas: r.kodepetugas,
        nama: r.nama,
        totalBaca,
        totalKubikasi: Number(r.total_kubikasi || 0),
        anomaliCount: Number(r.anomali_count || 0),
        persentaseBeban:
          totalSemuaBaca > 0
            ? Math.round((totalBaca / totalSemuaBaca) * 1000) / 10
            : 0,
      };
    });
  }

  /** Mengambil tren pembacaan harian per kecamatan dan kelurahan. */
  async getRegionalTrends(
    thbl: string,
    options?: DashboardScopeOptions,
  ): Promise<RegionalDailyTrend[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "analytics.getRegionalTrends",
    );
    const cPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const raw = await db.execute(sql`
      SELECT 
        to_char(c.tgl_catat, 'YYYY-MM-DD') as tanggal,
        to_char(c.tgl_catat, 'DD') as hari,
        kec.kode as kecamatan_kode,
        kec.nama as kecamatan_nama,
        kel.kode as kelurahan_kode,
        kel.nama as kelurahan_nama,
        count(*)::int as jumlah_baca,
        sum(count(*)) over (
          partition by to_char(c.tgl_catat, 'YYYY-MM-DD')
        )::int as total
      FROM cater_baca_meter c
      INNER JOIN pelanggan p ON p.nolg = c.nolg
      INNER JOIN kelurahan kel ON kel.kode = p.kelurahan_kode
      INNER JOIN kecamatan kec ON kec.kode = kel.kecamatan_kode
      WHERE c.thbl = ${thbl} AND c.tgl_catat IS NOT NULL AND ${cPwCond}
      GROUP BY
        to_char(c.tgl_catat, 'YYYY-MM-DD'),
        to_char(c.tgl_catat, 'DD'),
        kec.kode,
        kec.nama,
        kel.kode,
        kel.nama
      ORDER BY tanggal ASC, kec.nama ASC, kel.nama ASC
    `);

    const dailyTrends = new Map<
      string,
      {
        tanggal: string;
        hari: string;
        total: number;
        kecamatan: Map<string, RegionalAreaTrend>;
        kelurahan: RegionalAreaTrend[];
      }
    >();

    for (const row of raw as any[]) {
      let daily = dailyTrends.get(row.tanggal);
      if (!daily) {
        daily = {
          tanggal: row.tanggal,
          hari: row.hari,
          total: Number(row.total || 0),
          kecamatan: new Map(),
          kelurahan: [],
        };
        dailyTrends.set(row.tanggal, daily);
      }

      const jumlahBaca = Number(row.jumlah_baca || 0);
      const kecamatan = daily.kecamatan.get(row.kecamatan_kode);
      if (kecamatan) {
        kecamatan.jumlahBaca += jumlahBaca;
      } else {
        daily.kecamatan.set(row.kecamatan_kode, {
          kode: row.kecamatan_kode,
          nama: row.kecamatan_nama,
          jumlahBaca,
        });
      }

      daily.kelurahan.push({
        kode: row.kelurahan_kode,
        nama: row.kelurahan_nama,
        kecamatanNama: row.kecamatan_nama,
        jumlahBaca,
      });
    }

    return Array.from(dailyTrends.values(), (daily) => ({
      tanggal: daily.tanggal,
      hari: daily.hari,
      total: daily.total,
      kecamatan: Array.from(daily.kecamatan.values()),
      kelurahan: daily.kelurahan,
    }));
  }

  /** Menghitung indikator tinjauan pembacaan untuk tiap poligon area layanan. */
  async getServiceAreaRisks(
    thbl: string,
    options?: DashboardScopeOptions,
  ): Promise<ServiceAreaRisk[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "analytics.getServiceAreaRisks",
    );
    const cPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const areaPwCond =
      effectivePws === null
        ? sql`TRUE`
        : sql`(
            ${buildRawSqlWilayahCondition(sql`a.wilayah_pelayanan_kode`, effectivePws)}
            OR EXISTS (
              SELECT 1
              FROM wilayah_pelayanan_kelurahan wpk
              WHERE wpk.kelurahan_kode = coalesce(a.kelurahan_kode, a.kode_desa)
                AND ${buildRawSqlWilayahCondition(sql`wpk.wilayah_pelayanan_kode`, effectivePws)}
            )
          )`;
    const raw = await db.execute<ServiceAreaRiskQueryRow>(sql`
      WITH reading_metrics AS (
        SELECT
          upper(trim(k.nama)) AS kelurahan_key,
          count(*)::int AS jumlah_baca,
          count(*) FILTER (
            WHERE NOT (
              (upper(trim(coalesce(c.ket_catat, 'NORMAL'))) IN ('NORMAL', 'STAND-KONSUMEN', 'STAND KONSUMEN')
                AND (c.tmss IS NULL OR upper(trim(c.tmss)) IN ('01', 'Z', '', '-')))
              OR upper(trim(coalesce(c.sumber_catat, ''))) IN ('MANDIRI_WEB', 'MANDIRI_APP')
            )
          )::int AS catatan_non_normal,
          count(*) FILTER (
            WHERE c.pakai_lalu >= 5
              AND ${effectiveReadingVolumeSql} >= c.pakai_lalu * 2
              AND ${effectiveReadingVolumeSql} - c.pakai_lalu >= 10
          )::int AS lonjakan_pemakaian,
          count(*) FILTER (
            WHERE c.stma < c.stml
          )::int AS stand_menurun
        FROM cater_baca_meter c
        INNER JOIN pelanggan p ON p.nolg = c.nolg
        INNER JOIN kelurahan k ON k.kode = p.kelurahan_kode
        WHERE c.thbl = ${thbl} AND ${cPwCond}
        GROUP BY upper(trim(k.nama))
      )
      SELECT
        a.kode_desa,
        a.kelurahan,
        a.kecamatan,
        a.geometry,
        coalesce(r.jumlah_baca, 0)::int AS jumlah_baca,
        coalesce(r.catatan_non_normal, 0)::int AS catatan_non_normal,
        coalesce(r.lonjakan_pemakaian, 0)::int AS lonjakan_pemakaian,
        coalesce(r.stand_menurun, 0)::int AS stand_menurun
      FROM area_layanan a
      LEFT JOIN reading_metrics r
        ON upper(trim(a.kelurahan)) = r.kelurahan_key
      WHERE ${areaPwCond}
      ORDER BY a.kecamatan, a.kelurahan
    `);

    return raw.map((row) => {
      const jumlahBaca = Number(row.jumlah_baca);
      const catatanNonNormal = Number(row.catatan_non_normal);
      const lonjakanPemakaian = Number(row.lonjakan_pemakaian);
      const standMenurun = Number(row.stand_menurun);
      const rate = (count: number) =>
        jumlahBaca > 0
          ? Math.round((count / jumlahBaca) * 1000) / 10
          : null;

      return {
        kodeDesa: row.kode_desa,
        kelurahan: row.kelurahan,
        kecamatan: row.kecamatan,
        geometry: row.geometry,
        jumlahBaca,
        catatanNonNormal,
        lonjakanPemakaian,
        standMenurun,
        persentaseNonNormal: rate(catatanNonNormal),
        persentaseLonjakan: rate(lonjakanPemakaian),
        persentaseStandMenurun: rate(standMenurun),
      };
    });
  }

  /**
   * Mengambil breakdown anomali & kelainan meter
   */
  async getAnomalyBreakdown(
    thbl: string,
    options?: DashboardScopeOptions,
  ): Promise<AnomalyCategory[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "analytics.getAnomalyBreakdown",
    );
    const cPwCond = buildRawSqlWilayahCondition(
      sql`c.wilayah_pelayanan_kode`,
      effectivePws,
    );
    const raw = await db.execute(sql`
      SELECT
        coalesce(c.kode_anomali_utama, 'NORMAL') AS kode,
        coalesce(a.nama, 'Normal (Terbaca Wajar)') AS keterangan,
        count(*)::int AS jumlah
      FROM cater_baca_meter AS c
      LEFT JOIN aturan_anomali AS a
        ON c.kode_anomali_utama = a.kode
      WHERE c.thbl = ${thbl} AND ${cPwCond}
      GROUP BY c.kode_anomali_utama, a.nama, a.urutan
      ORDER BY coalesce(a.urutan, 999) ASC, count(*) DESC
    `);

    const rows = raw as any[];
    const total = rows.reduce((s, r) => s + Number(r.jumlah || 0), 0);

    return rows.map((r) => {
      const jml = Number(r.jumlah || 0);
      return {
        kode: r.kode,
        keterangan: r.keterangan,
        jumlah: jml,
        persentase: total > 0 ? Math.round((jml / total) * 1000) / 10 : 0,
      };
    });
  }

  /**
   * Orkestrasi lengkap data analitik untuk halaman /analytics
   */
  async getAnalyticsPageData(
    requestedThbl?: string,
    options?: DashboardScopeOptions,
  ): Promise<AnalyticsPageData> {
    resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "analytics.getAnalyticsPageData",
    );

    const [latestActivePeriode, availablePeriods] = await Promise.all([
      dashboardService.getActivePeriod(options),
      dashboardService.getAvailablePeriods(options),
    ]);

    const isValidRequested =
      typeof requestedThbl === "string" && /^\d{6}$/.test(requestedThbl.trim());
    const periode = isValidRequested
      ? formatPeriodeInfo(requestedThbl!.trim())
      : latestActivePeriode;

    const summary = await dashboardService.getExecutiveSummary(periode.thbl, options);

    const [
      dailyTrends,
      consumptionBuckets,
      officers,
      regionalTrends,
      serviceAreaRisks,
      anomalies,
    ] = await Promise.all([
      this.getDailyTrends(periode.thbl, summary.targetDpm, options),
      this.getConsumptionBuckets(periode.thbl, options),
      this.getOfficersProductivity(periode.thbl, options),
      this.getRegionalTrends(periode.thbl, options),
      this.getServiceAreaRisks(periode.thbl, options),
      this.getAnomalyBreakdown(periode.thbl, options),
    ]);

    const totalHari = dailyTrends.length || 1;
    const rataRataHarian = Math.round(summary.totalCater / totalHari);

    let peakDay = { hari: "-", total: 0 };
    dailyTrends.forEach((d) => {
      if (d.total > peakDay.total) {
        peakDay = { hari: d.label, total: d.total };
      }
    });

    return {
      periode,
      availablePeriods,
      dailyTrends,
      consumptionBuckets,
      officers,
      regionalTrends,
      serviceAreaRisks,
      anomalies,
      totalPelanggan: summary.totalPelanggan,
      targetDpm: summary.targetDpm,
      totalBaca: summary.totalCater,
      totalKubikasi: summary.totalKubikasiM3,
      rataRataHarian,
      puncakHarian: peakDay,
    };
  }
}

export const analyticsService = new AnalyticsService();

/**
 * Service: Progress Monitoring & Analitik Kinerja (Wilayah, Petugas, Ekstrim, 0 Kubik, Cek Foto)
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM Query & Agregasi Lapangan)
 */

import { eq, sql, desc, and, or, like, ilike } from "drizzle-orm";
import {
  db,
  caterBacaMeter,
  pelanggan,
  ruteCater,
  petugasCater,
  kelurahan,
  kecamatan,
  daftarCatat,
  periodePenagihan,
  periodePenagihanWilayah,
  getActivePeriode,
} from "@cater/db";
import type { WilayahScopeContext } from "@cater/types";
import {
  buildDrizzleWilayahCondition,
  buildRawSqlWilayahCondition,
  resolveScopedWilayahList,
} from "@cater/backend/lib/auth/wilayah-scope";

export interface CaterProgressScopeOptions {
  scope?: WilayahScopeContext;
  pw?: string;
}

export interface WilayahProgresItem {
  kelurahanKode: string;
  kelurahanNama: string;
  kecamatanNama: string;
  seksiKode: string;
  target: number;
  terbaca: number;
  sisa: number;
  persenSelesai: number;
  totalM3: number;
  totalAnomali: number;
}

export interface WilayahProgresResult {
  periode: string;
  timestamp: string;
  kpi: {
    totalTarget: number;
    totalTerbaca: number;
    totalSisa: number;
    persenRataRata: number;
    totalKubikasi: number;
    totalKelurahan: number;
    totalAnomali: number;
  };
  wilayah: WilayahProgresItem[];
}

export type JenisAnomali = "EKSTRIM" | "NOL" | "TURUN";

export interface AnomaliKubikasiItem {
  id: string;
  thbl: string;
  nolg: string;
  nama: string;
  alamat: string;
  ruteKode: string | null;
  kelurahanNama: string | null;
  petugasNama: string | null;
  stml: number;
  stma: number;
  pakaiM3: number;
  pakaiLalu: number;
  selisihM3: number;
  persenDeviasi: number;
  rataRataHistoris?: number;
  ketCatat: string | null;
  statusVerifikasi: string;
  jenisAnomali: JenisAnomali;
  fotoMeterUrl: string | null;
  fotoSegelUrl?: string | null;
  fotoRumahUrl: string | null;
  tglCatat: Date | string | null;
}

export interface AnomaliKubikasiResult {
  periode: string;
  kpi: {
    totalAnomali: number;
    totalEkstrim: number;
    totalNol: number;
    totalTurun: number;
  };
  items: AnomaliKubikasiItem[];
}

export interface AturanBreakdownItem {
  kode: string;
  nama: string;
  tipeAturan: string;
  dihitungSebagaiAnomali: boolean;
  tingkatKeparahan: string;
  badgeTone: string;
  urutan: number;
  jumlah: number;
  persentase: number;
}

export interface AuditPelangganItem {
  id: string;
  nolg: string;
  nama: string;
  alamat: string;
  ruteKode: string | null;
  kelurahanNama: string | null;
  stml: number;
  stma: number;
  pakaiM3: number;
  pakaiLalu: number;
  kodeAnomaliUtama: string | null;
  ketCatat: string | null;
  statusVerifikasi: string;
}

export interface AuditAnomaliResult {
  periode: string;
  kpi: {
    totalTercatat: number;
    totalAnomali: number;
    totalWarning: number;
    totalNormal: number;
    persenAnomali: number;
    persenWarning: number;
    persenNormal: number;
  };
  aturanBreakdown: AturanBreakdownItem[];
  pelanggan: AuditPelangganItem[];
  totalPelangganCount: number;
}

export interface CekFotoItem {
  id: string;
  thbl: string;
  nolg: string;
  nama: string;
  alamat: string;
  ruteKode: string | null;
  petugasId: string | null;
  petugasNama: string | null;
  kelurahanNama: string | null;
  stml: number;
  stma: number;
  pakaiM3: number;
  ketCatat: string | null;
  statusVerifikasi: string;
  tglCatat: Date | string | null;
  fotoMeterUrl: string | null;
  fotoSegelUrl?: string | null;
  fotoRumahUrl: string | null;
  jarakPelangganMeter: number | null;
}

export interface CekFotoResult {
  periode: string;
  total: number;
  kpi: {
    totalFoto: number;
    totalNormal: number;
    totalAnomali: number;
    totalVerified: number;
  };
  items: CekFotoItem[];
}

export class CaterProgressService {
  /**
   * Monitoring Progress Pembacaan Meter Per Wilayah / Kelurahan
   */
  async getProgressPerWilayah(
    thblParam?: string,
    options?: CaterProgressScopeOptions
  ): Promise<WilayahProgresResult> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "cater.progress.wilayah"
    );
    const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
    const thbl = thblParam || (await getActivePeriode(db, singlePw));
    const pelCond = buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, effectivePws);
    const dpmCond = buildDrizzleWilayahCondition(daftarCatat.wilayahPelayananKode, effectivePws);
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );

    let isLocked = false;
    if (effectivePws === null) {
      const [periodeInfo] = await db
        .select({ status: periodePenagihan.status })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, thbl));
      isLocked = periodeInfo?.status === "TERKUNCI";
    } else if (effectivePws.length > 0) {
      const pwPeriodeCond = buildDrizzleWilayahCondition(
        periodePenagihanWilayah.wilayahPelayananKode,
        effectivePws
      );
      const pwRows = await db
        .select({ status: periodePenagihanWilayah.status })
        .from(periodePenagihanWilayah)
        .where(and(eq(periodePenagihanWilayah.periode, thbl), pwPeriodeCond));
      if (pwRows.length > 0) {
        isLocked = pwRows.every((r) => r.status === "TERKUNCI");
      } else {
        const [periodeInfo] = await db
          .select({ status: periodePenagihan.status })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.periode, thbl));
        isLocked = periodeInfo?.status === "TERKUNCI";
      }
    }

    const [dpmCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(daftarCatat)
      .where(
        and(
          eq(daftarCatat.periode, thbl),
          sql`${daftarCatat.status} != 'DICABUT'`,
          dpmCond
        ),
      );

    // Use the period roster when present; active master data is only a fallback.
    const hasDpmRoster = (dpmCount?.count ?? 0) > 0;
    const targetRows = await db
      .select({
        kelurahanKode: kelurahan.kode,
        kelurahanNama: kelurahan.nama,
        kecamatanNama: sql<string>`coalesce(${kecamatan.nama}, '-')`,
        totalDpm: sql<number>`count(distinct ${daftarCatat.nolg})::int`,
        totalAktif: sql<number>`count(distinct ${pelanggan.nolg}) FILTER (
          WHERE ${pelanggan.status} IN ('PELANGGAN AKTIF', 'AKTIF')
        )::int`,
      })
      .from(pelanggan)
      .innerJoin(kelurahan, eq(pelanggan.kelurahanKode, kelurahan.kode))
      .leftJoin(kecamatan, eq(kelurahan.kecamatanKode, kecamatan.kode))
      .leftJoin(
        daftarCatat,
        and(
          eq(daftarCatat.nolg, pelanggan.nolg),
          eq(daftarCatat.periode, thbl),
          sql`${daftarCatat.status} != 'DICABUT'`,
        ),
      )
      .where(pelCond)
      .groupBy(
        kelurahan.kode,
        kelurahan.nama,
        kecamatan.nama,
      );

    const targetMap = new Map<
      string,
      { nama: string; kec: string; target: number }
    >();
    for (const r of targetRows) {
      if (!r.kelurahanKode) continue;
      targetMap.set(r.kelurahanKode, {
        nama: r.kelurahanNama,
        kec: r.kecamatanNama,
        target: hasDpmRoster ? r.totalDpm : r.totalAktif,
      });
    }

    // 2. Ambil realisasi pembacaan per kelurahan dari caterBacaMeter
    const readRows = await db
      .select({
        kelurahanKode: pelanggan.kelurahanKode,
        ruteKode: caterBacaMeter.ruteKode,
        totalTerbaca: sql<number>`count(${caterBacaMeter.id})::int`,
        totalM3: sql<number>`coalesce(sum(${caterBacaMeter.pakaiM3}::float), 0)::float`,
        totalAnomali: sql<number>`count(case when ${caterBacaMeter.isAnomali} = true then 1 end)::int`,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .where(and(eq(caterBacaMeter.thbl, thbl), caterCond))
      .groupBy(
        pelanggan.kelurahanKode,
        caterBacaMeter.ruteKode
      );

    // Agregasikan berdasarkan kelurahan
    const aggMap = new Map<
      string,
      { terbaca: number; totalM3: number; anomali: number; seksi: string }
    >();

    for (const r of readRows) {
      const code = r.kelurahanKode;
      if (!code) continue;
      const prev = aggMap.get(code) ?? {
        terbaca: 0,
        totalM3: 0,
        anomali: 0,
        seksi: r.ruteKode ? r.ruteKode.slice(0, 2) : "-",
      };
      prev.terbaca += r.totalTerbaca;
      prev.totalM3 += r.totalM3;
      prev.anomali += r.totalAnomali;
      aggMap.set(code, prev);
    }

    let grandTarget = 0;
    let grandTerbaca = 0;
    let grandM3 = 0;
    let grandAnomali = 0;

    const wilayah: WilayahProgresItem[] = [];

    // Gabungkan seluruh target kelurahan
    for (const [code, info] of targetMap.entries()) {
      if (!code || code === 'UNKNOWN' || code === 'LAINNYA') continue;
      const agg = aggMap.get(code);
      const terbaca = agg?.terbaca ?? 0;
      const target = isLocked ? terbaca : Math.max(info.target, terbaca); // Safety guard
      if (target === 0 && terbaca === 0) continue;
      const sisa = Math.max(0, target - terbaca);
      const persenSelesai =
        target > 0 ? Number(((terbaca / target) * 100).toFixed(1)) : 100;
      const totalM3 = Math.round(agg?.totalM3 ?? 0);
      const totalAnomali = agg?.anomali ?? 0;

      grandTarget += target;
      grandTerbaca += terbaca;
      grandM3 += totalM3;
      grandAnomali += totalAnomali;

      wilayah.push({
        kelurahanKode: code,
        kelurahanNama: info.nama,
        kecamatanNama: info.kec,
        seksiKode: agg?.seksi ?? "WIL",
        target,
        terbaca,
        sisa,
        persenSelesai,
        totalM3,
        totalAnomali,
      });
    }

    // Urutkan dari capaian terbaca tertinggi
    wilayah.sort((a, b) => b.terbaca - a.terbaca);

    const grandSisa = Math.max(0, grandTarget - grandTerbaca);
    const persenRataRata =
      grandTarget > 0
        ? Number(((grandTerbaca / grandTarget) * 100).toFixed(1))
        : 0;

    return {
      periode: thbl,
      timestamp: new Date().toISOString(),
      kpi: {
        totalTarget: grandTarget,
        totalTerbaca: grandTerbaca,
        totalSisa: grandSisa,
        persenRataRata,
        totalKubikasi: grandM3,
        totalKelurahan: wilayah.length,
        totalAnomali: grandAnomali,
      },
      wilayah,
    };
  }

  /**
   * Monitoring Anomali Kubikasi (Lonjakan Ekstrem, Pemakaian 0, Turun Drastis, Kendala Lapangan)
   * Logika sinkron 100% dengan aturan Tabel Verifikasi dan dinamis berbasis riwayat Pakai vs Lalu
   */
  async getAnomaliKubikasi(
    thbl: string = "202610",
    jenis?: "all" | "ekstrim" | "nol" | "turun" | "kendala",
    limit: number = 100,
    search?: string,
    options?: CaterProgressScopeOptions
  ): Promise<AnomaliKubikasiResult> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "cater.progress.anomali"
    );
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );
    const condition = and(eq(caterBacaMeter.thbl, thbl), caterCond);

    // 1. Logika filter kondisi SQL berbasis SSOT is_anomali & aturan deviasi kubikasi
    const nolSql = sql`(${caterBacaMeter.pakaiM3} = 0 or ${caterBacaMeter.kodeAnomaliUtama} in ('ANOM_PEMAKAIAN_NOL', 'ANOM_TIDAK_ADA_AIR_MENDADAK', 'ANOM_TIDAK_ADA_AIR_BERKEPANJANGAN'))`;
    const turunSql = sql`(${caterBacaMeter.pakaiM3} > 0 and ${caterBacaMeter.pakaiM3} < ${caterBacaMeter.pakaiLalu} and (${caterBacaMeter.kodeAnomaliUtama} in ('ANOM_PENURUNAN_DRASTIS') or (${caterBacaMeter.kodeAnomaliUtama} in ('ANOM_DEVIASI_RING2', 'ANOM_DEVIASI_RING3')) or (${caterBacaMeter.pakaiLalu} >= 10 and ${caterBacaMeter.pakaiM3} <= ${caterBacaMeter.pakaiLalu} * 0.5)))`;
    const ekstrimSql = sql`(${caterBacaMeter.pakaiM3} > ${caterBacaMeter.pakaiLalu} and (${caterBacaMeter.kodeAnomaliUtama} in ('ANOM_LONJAKAN_M3', 'ANOM_LONJAKAN_PERSEN', 'ANOM_LONJAKAN_RELATIF') or (${caterBacaMeter.kodeAnomaliUtama} in ('ANOM_DEVIASI_RING3', 'ANOM_DEVIASI_RING_3')) or (${caterBacaMeter.pakaiM3} >= 100 and ${caterBacaMeter.pakaiLalu} < 100) or (${caterBacaMeter.pakaiM3} - ${caterBacaMeter.pakaiLalu}) >= 50))`;
    const kendalaSql = sql`(${caterBacaMeter.kodeAnomaliUtama} in ('ANOM_KERUSAKAN_METER', 'WARN_KENDALA_AKSES') or ${caterBacaMeter.kodeAnomaliUtama} like 'WARN_%')`;

    // 2. Hitung ringkasan KPI untuk semua anomali di periode aktif berbasis SSOT Aturan
    const kpiRows = await db
      .select({
        totalAnomali: sql<number>`count(case when ${caterBacaMeter.isAnomali} = true then 1 end)::int`,
        totalEkstrim: sql<number>`count(case when ${ekstrimSql} then 1 end)::int`,
        totalNol: sql<number>`count(case when ${nolSql} then 1 end)::int`,
        totalTurun: sql<number>`count(case when ${turunSql} then 1 end)::int`,
        totalKendala: sql<number>`count(case when ${kendalaSql} then 1 end)::int`,
      })
      .from(caterBacaMeter)
      .where(condition);

    const kpiData = kpiRows[0] ?? {
      totalAnomali: 0,
      totalEkstrim: 0,
      totalNol: 0,
      totalTurun: 0,
      totalKendala: 0,
    };
    const totalAnomali = kpiData.totalAnomali;

    // 3. Bangun filter kondisi SQL untuk query data tabel
    let typeFilter = or(sql`${caterBacaMeter.isAnomali} = true`, ekstrimSql, nolSql, turunSql);
    if (jenis === "ekstrim") typeFilter = ekstrimSql;
    else if (jenis === "nol") typeFilter = nolSql;
    else if (jenis === "turun") typeFilter = turunSql;
    else if (jenis === "kendala") typeFilter = kendalaSql;

    const baseWhere = and(condition, typeFilter);

    let finalWhere = baseWhere;
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      finalWhere = and(
        baseWhere,
        or(
          ilike(caterBacaMeter.nolg, q),
          ilike(pelanggan.nama, q),
          ilike(caterBacaMeter.ruteKode, q),
        ),
      );
    }

    const rows = await db
      .select({
        id: caterBacaMeter.id,
        thbl: caterBacaMeter.thbl,
        nolg: caterBacaMeter.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        ruteKode: caterBacaMeter.ruteKode,
        kelurahanNama: kelurahan.nama,
        petugasNama: petugasCater.nama,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiLalu: caterBacaMeter.pakaiLalu,
        ketCatat: caterBacaMeter.ketCatat,
        kodeAnomaliUtama: caterBacaMeter.kodeAnomaliUtama,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
        fotoMeterUrl: caterBacaMeter.fotoMeterUrl,
        fotoRumahUrl: caterBacaMeter.fotoRumahUrl,
        tglCatat: caterBacaMeter.tglCatat,
        rataRataHistoris: sql<number>`coalesce(
          (
            select round(avg(c_hist.pakai_m3::float))::int
            from cater_baca_meter c_hist
            where c_hist.nolg = ${caterBacaMeter.nolg}
              and c_hist.thbl < ${thbl}
          ),
          round(${caterBacaMeter.pakaiLalu}::float)::int,
          0
        )`,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .leftJoin(kelurahan, eq(pelanggan.kelurahanKode, kelurahan.kode))
      .leftJoin(petugasCater, eq(caterBacaMeter.petugasId, petugasCater.id))
      .where(finalWhere)
      .orderBy(
        desc(
          sql`abs(${caterBacaMeter.pakaiM3}::float - coalesce(${caterBacaMeter.pakaiLalu}::float, 0))`,
        ),
      )
      .limit(limit);

    const items: AnomaliKubikasiItem[] = rows.map((r) => {
      const m3 = Number(r.pakaiM3 ?? 0);
      const lalu = Number(r.pakaiLalu ?? 0);
      const selisihM3 = m3 - lalu;
      const persenDeviasi =
        lalu > 0 ? Math.round(((m3 - lalu) / lalu) * 100) : m3 > 0 ? 100 : 0;

      let jenisItem: JenisAnomali = "EKSTRIM";
      const kode = r.kodeAnomaliUtama || "";
      if (
        m3 === 0 ||
        kode === "ANOM_PEMAKAIAN_NOL" ||
        kode === "ANOM_TIDAK_ADA_AIR_MENDADAK" ||
        kode === "ANOM_TIDAK_ADA_AIR_BERKEPANJANGAN"
      ) {
        jenisItem = "NOL";
      } else if (
        m3 < lalu ||
        kode === "ANOM_PENURUNAN_DRASTIS" ||
        ((kode === "ANOM_DEVIASI_RING2" || kode === "ANOM_DEVIASI_RING3") && m3 < lalu) ||
        (lalu >= 10 && m3 > 0 && m3 <= lalu * 0.5)
      ) {
        jenisItem = "TURUN";
      } else {
        jenisItem = "EKSTRIM";
      }

      return {
        id: r.id,
        thbl: r.thbl,
        nolg: r.nolg,
        nama: r.nama,
        alamat: r.alamat,
        ruteKode: r.ruteKode ?? null,
        kelurahanNama: r.kelurahanNama ?? null,
        petugasNama: r.petugasNama ?? null,
        stml: Number(r.stml ?? 0),
        stma: Number(r.stma ?? 0),
        pakaiM3: m3,
        pakaiLalu: lalu,
        selisihM3,
        persenDeviasi,
        rataRataHistoris: Number(r.rataRataHistoris ?? lalu),
        ketCatat: r.ketCatat ?? null,
        statusVerifikasi: r.statusVerifikasi ?? "SUBMITTED",
        jenisAnomali: jenisItem,
        fotoMeterUrl: r.fotoMeterUrl ?? null,
        fotoRumahUrl: r.fotoRumahUrl ?? null,
        tglCatat: r.tglCatat,
      };
    });

    return {
      periode: thbl,
      kpi: {
        totalAnomali,
        totalEkstrim: kpiData.totalEkstrim,
        totalNol: kpiData.totalNol,
        totalTurun: kpiData.totalTurun,
      },
      items,
    };
  }

  /**
   * Audit & Rekonsiliasi Anomali SSOT (konfirmasi.md)
   * Memisahkan secara transparan Anomali Validasi Meter vs Catatan Lapangan & Peringatan Ringan
   */
  async getAuditAnomali(
    thbl: string = "202610",
    filterKode?: string,
    filterKategori?: "all" | "anomali" | "warning" | "normal",
    limit: number = 50,
    offset: number = 0,
    search?: string,
    options?: CaterProgressScopeOptions
  ): Promise<AuditAnomaliResult> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "cater.progress.audit_anomali"
    );
    const rawCaterCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );

    // 1. Ambil ringkasan KPI tingkat tinggi (Pilar 1 vs Pilar 2 vs Normal)
    const rawKpi = await db.execute<any>(sql`
      SELECT
        count(*)::int as total_tercatat,
        count(CASE WHEN is_anomali = true THEN 1 END)::int as total_anomali,
        count(CASE WHEN is_anomali = false AND kode_anomali_utama LIKE 'WARN_%' THEN 1 END)::int as total_warning,
        count(CASE WHEN is_anomali = false AND (kode_anomali_utama IS NULL OR kode_anomali_utama NOT LIKE 'WARN_%') THEN 1 END)::int as total_normal
      FROM cater_baca_meter
      WHERE thbl = ${thbl} AND ${rawCaterCond}
    `);

    const kpiRow = rawKpi[0] as any;
    const totalTercatat = Number(kpiRow?.total_tercatat || 0);
    const totalAnomali = Number(kpiRow?.total_anomali || 0);
    const totalWarning = Number(kpiRow?.total_warning || 0);
    const totalNormal = Number(kpiRow?.total_normal || 0);

    const persenAnomali = totalTercatat > 0 ? Number(((totalAnomali / totalTercatat) * 100).toFixed(1)) : 0;
    const persenWarning = totalTercatat > 0 ? Number(((totalWarning / totalTercatat) * 100).toFixed(1)) : 0;
    const persenNormal = totalTercatat > 0 ? Number(((totalNormal / totalTercatat) * 100).toFixed(1)) : 0;

    // 2. Ambil rincian distribusi seluruh 12 aturan di aturan_anomali
    const breakdownRaw = await db.execute<any>(sql`
      SELECT 
        a.kode,
        a.nama,
        a.tipe_aturan,
        a.dihitung_sebagai_anomali,
        a.tingkat_keparahan,
        a.badge_tone,
        a.urutan,
        coalesce(c.count, 0)::int as jumlah
      FROM aturan_anomali a
      LEFT JOIN (
        SELECT kode_anomali_utama, count(*)::int as count
        FROM cater_baca_meter
        WHERE thbl = ${thbl} AND ${rawCaterCond}
        GROUP BY kode_anomali_utama
      ) c ON c.kode_anomali_utama = a.kode
      ORDER BY a.urutan ASC
    `);

    const aturanBreakdown: AturanBreakdownItem[] = (breakdownRaw as any[]).map((r: any) => {
      const jumlah = Number(r.jumlah || 0);
      const persentase = totalTercatat > 0 ? Number(((jumlah / totalTercatat) * 100).toFixed(1)) : 0;
      return {
        kode: r.kode,
        nama: r.nama,
        tipeAturan: r.tipe_aturan,
        dihitungSebagaiAnomali: Boolean(r.dihitung_sebagai_anomali),
        tingkatKeparahan: r.tingkat_keparahan,
        badgeTone: r.badge_tone,
        urutan: Number(r.urutan),
        jumlah,
        persentase,
      };
    });

    // 3. Query drill-down baris pelanggan dengan filter dinamis
    const baseWhere = [eq(caterBacaMeter.thbl, thbl), ...(caterCond ? [caterCond] : [])];

    if (filterKode && filterKode !== 'all') {
      baseWhere.push(eq(caterBacaMeter.kodeAnomaliUtama, filterKode));
    } else if (filterKategori === 'anomali') {
      baseWhere.push(eq(caterBacaMeter.isAnomali, true));
    } else if (filterKategori === 'warning') {
      baseWhere.push(and(eq(caterBacaMeter.isAnomali, false), sql`${caterBacaMeter.kodeAnomaliUtama} LIKE 'WARN_%'`)!);
    } else if (filterKategori === 'normal') {
      baseWhere.push(and(eq(caterBacaMeter.isAnomali, false), or(sql`${caterBacaMeter.kodeAnomaliUtama} IS NULL`, sql`${caterBacaMeter.kodeAnomaliUtama} NOT LIKE 'WARN_%'`))!);
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      baseWhere.push(
        or(
          ilike(caterBacaMeter.nolg, q),
          ilike(pelanggan.nama, q),
          ilike(caterBacaMeter.ruteKode, q),
        )!
      );
    }

    const finalWhere = and(...baseWhere);

    const [totalPelangganRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .where(finalWhere);

    const totalPelangganCount = Number(totalPelangganRow?.count || 0);

    const rows = await db
      .select({
        id: caterBacaMeter.id,
        nolg: caterBacaMeter.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        ruteKode: caterBacaMeter.ruteKode,
        kelurahanNama: kelurahan.nama,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiLalu: caterBacaMeter.pakaiLalu,
        kodeAnomaliUtama: caterBacaMeter.kodeAnomaliUtama,
        ketCatat: caterBacaMeter.ketCatat,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .leftJoin(kelurahan, eq(pelanggan.kelurahanKode, kelurahan.kode))
      .where(finalWhere)
      .orderBy(desc(sql`abs(${caterBacaMeter.pakaiM3}::float - coalesce(${caterBacaMeter.pakaiLalu}::float, 0))`))
      .limit(limit)
      .offset(offset);

    const pelangganList: AuditPelangganItem[] = rows.map((r) => ({
      id: r.id,
      nolg: r.nolg,
      nama: r.nama,
      alamat: r.alamat,
      ruteKode: r.ruteKode ?? null,
      kelurahanNama: r.kelurahanNama ?? null,
      stml: Number(r.stml ?? 0),
      stma: Number(r.stma ?? 0),
      pakaiM3: Number(r.pakaiM3 ?? 0),
      pakaiLalu: Number(r.pakaiLalu ?? 0),
      kodeAnomaliUtama: r.kodeAnomaliUtama ?? null,
      ketCatat: r.ketCatat ?? null,
      statusVerifikasi: r.statusVerifikasi ?? "SUBMITTED",
    }));

    return {
      periode: thbl,
      kpi: {
        totalTercatat,
        totalAnomali,
        totalWarning,
        totalNormal,
        persenAnomali,
        persenWarning,
        persenNormal,
      },
      aturanBreakdown,
      pelanggan: pelangganList,
      totalPelangganCount,
    };
  }

  /**
   * Monitoring & Galeri Cek Foto Petugas Lapangan
   */
  async getCekFotoList(
    thbl: string = "202610",
    filterKondisi?: string,
    ruteKode?: string,
    limit: number = 30,
    offset: number = 0,
    search?: string,
    options?: CaterProgressScopeOptions
  ): Promise<CekFotoResult> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "cater.meter.cek_foto"
    );
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );
    const baseConditions = [
      eq(caterBacaMeter.thbl, thbl),
      ...(caterCond ? [caterCond] : []),
    ];

    if (ruteKode && ruteKode !== "all") {
      baseConditions.push(eq(caterBacaMeter.ruteKode, ruteKode));
    }

    if (filterKondisi && filterKondisi !== "all") {
      if (filterKondisi === "normal") {
        baseConditions.push(eq(caterBacaMeter.ketCatat, "Normal"));
      } else if (filterKondisi === "anomali") {
        baseConditions.push(
          sql`${caterBacaMeter.ketCatat} != 'Normal' or ${caterBacaMeter.pakaiM3}::float > 50 or ${caterBacaMeter.pakaiM3}::float = 0`,
        );
      }
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      baseConditions.push(
        or(
          ilike(caterBacaMeter.nolg, q),
          ilike(pelanggan.nama, q),
          ilike(caterBacaMeter.ruteKode, q),
        )!,
      );
    }

    const whereClause = and(...baseConditions);

    // Hitung total dan KPI
    const kpiRows = await db
      .select({
        total: sql<number>`count(*)::int`,
        normal: sql<number>`count(case when ${caterBacaMeter.isAnomali} = false and (${caterBacaMeter.kodeAnomaliUtama} is null or ${caterBacaMeter.kodeAnomaliUtama} not like 'WARN_%') then 1 end)::int`,
        anomali: sql<number>`count(case when ${caterBacaMeter.isAnomali} = true then 1 end)::int`,
        verified: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} = 'VERIFIED' then 1 end)::int`,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .where(whereClause);

    const kpi = kpiRows[0] ?? { total: 0, normal: 0, anomali: 0, verified: 0 };

    const rows = await db
      .select({
        id: caterBacaMeter.id,
        thbl: caterBacaMeter.thbl,
        nolg: caterBacaMeter.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        ruteKode: caterBacaMeter.ruteKode,
        petugasId: caterBacaMeter.petugasId,
        petugasNama: petugasCater.nama,
        kelurahanNama: kelurahan.nama,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        pakaiM3: caterBacaMeter.pakaiM3,
        ketCatat: caterBacaMeter.ketCatat,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
        tglCatat: caterBacaMeter.tglCatat,
        fotoMeterUrl: caterBacaMeter.fotoMeterUrl,
        fotoSegelUrl: caterBacaMeter.fotoSegelUrl,
        fotoRumahUrl: caterBacaMeter.fotoRumahUrl,
        jarakPelangganMeter: caterBacaMeter.jarakPelangganMeter,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .leftJoin(kelurahan, eq(pelanggan.kelurahanKode, kelurahan.kode))
      .leftJoin(petugasCater, eq(caterBacaMeter.petugasId, petugasCater.id))
      .where(whereClause)
      .orderBy(desc(caterBacaMeter.tglCatat))
      .limit(limit)
      .offset(offset);

    const items: CekFotoItem[] = rows.map((r) => ({
      id: r.id,
      thbl: r.thbl,
      nolg: r.nolg,
      nama: r.nama,
      alamat: r.alamat,
      ruteKode: r.ruteKode,
      petugasId: r.petugasId,
      petugasNama: r.petugasNama ?? r.petugasId ?? "-",
      kelurahanNama: r.kelurahanNama ?? null,
      stml: Number(r.stml ?? 0),
      stma: Number(r.stma ?? 0),
      pakaiM3: Number(r.pakaiM3 ?? 0),
      ketCatat: r.ketCatat ?? "Normal",
      statusVerifikasi: r.statusVerifikasi ?? "SUBMITTED",
      tglCatat: r.tglCatat,
      fotoMeterUrl: r.fotoMeterUrl,
      fotoSegelUrl: r.fotoSegelUrl,
      fotoRumahUrl: r.fotoRumahUrl,
      jarakPelangganMeter: r.jarakPelangganMeter
        ? Number(r.jarakPelangganMeter)
        : null,
    }));

    return {
      periode: thbl,
      total: kpi.total,
      kpi: {
        totalFoto: kpi.total,
        totalNormal: kpi.normal,
        totalAnomali: kpi.anomali,
        totalVerified: kpi.verified,
      },
      items,
    };
  }

  // Legacy compatibility methods
  async getIkhtisarEkstrim(
    thbl: string,
    limit: number = 50,
    options?: CaterProgressScopeOptions
  ) {
    const res = await this.getAnomaliKubikasi(thbl, "ekstrim", limit, undefined, options);
    return res.items;
  }

  async getIkhtisarPemakaianNol(
    thbl: string,
    limit: number = 50,
    options?: CaterProgressScopeOptions
  ) {
    const res = await this.getAnomaliKubikasi(thbl, "nol", limit, undefined, options);
    return res.items;
  }

  async getIkhtisarTurun(
    thbl: string,
    limit: number = 50,
    options?: CaterProgressScopeOptions
  ) {
    const res = await this.getAnomaliKubikasi(thbl, "turun", limit, undefined, options);
    return res.items;
  }

  async getProgressPerCater(thbl: string, options?: CaterProgressScopeOptions) {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "cater.progress.cater"
    );
    const petugasCond = buildDrizzleWilayahCondition(
      petugasCater.wilayahPelayananKode,
      effectivePws
    );
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );

    return db
      .select({
        petugasId: petugasCater.id,
        petugasNama: petugasCater.nama,
        wilayahPelayananKode: petugasCater.wilayahPelayananKode,
        totalTercatat: sql<number>`count(${caterBacaMeter.id})::int`,
        totalPakaiM3: sql<number>`coalesce(sum(${caterBacaMeter.pakaiM3}::float), 0)::float`,
        totalNormal: sql<number>`count(case when ${caterBacaMeter.ketCatat} = 'Normal' then 1 end)::int`,
        totalKelainan: sql<number>`count(case when ${caterBacaMeter.ketCatat} != 'Normal' then 1 end)::int`,
      })
      .from(petugasCater)
      .leftJoin(
        caterBacaMeter,
        and(
          eq(petugasCater.id, caterBacaMeter.petugasId),
          eq(caterBacaMeter.thbl, thbl),
          caterCond
        ),
      )
      .where(petugasCond)
      .groupBy(petugasCater.id, petugasCater.nama, petugasCater.wilayahPelayananKode);
  }

  /**
   * Mengambil riwayat seluruh sesi harian siklus pembacaan petugas dari database nyata
   */
  async getRiwayatSesiPetugas(
    thbl: string = "202611",
    options?: CaterProgressScopeOptions
  ) {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "cater.progress.riwayat_sesi"
    );
    const rawCaterCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const rawCaterAliasCond = buildRawSqlWilayahCondition(
      sql`c.wilayah_pelayanan_kode`,
      effectivePws
    );
    const rawPetugasCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const rawRuteCond = buildRawSqlWilayahCondition(
      sql`r.wilayah_pelayanan_kode`,
      effectivePws
    );

    // 0. Cek apakah ada data di thbl yang diminta. Jika thbl tidak memiliki data, fallback ke periode riil yang tersedia
    let activeThbl = thbl;
    const [checkData] = await db.execute<{ count: number }>(sql`
      SELECT count(id)::int as count
      FROM cater_baca_meter
      WHERE thbl = ${thbl} AND ${rawCaterCond}
    `);
    if (!checkData || checkData.count === 0) {
      const [latest] = await db.execute<{ thbl: string }>(sql`
        SELECT thbl
        FROM cater_baca_meter
        WHERE ${rawCaterCond}
        ORDER BY thbl DESC LIMIT 1
      `);
      if (latest?.thbl) {
        activeThbl = latest.thbl;
      }
    }

    // 1. Ambil rentang siklus penuh tanggal 1 s.d. 20 (atau max transaksi riil) agar deret tanggal kalender utuh tanpa loncat
    const [rangeRow] = await db.execute<{ min_tgl: string; max_tgl: string }>(sql`
      SELECT 
        to_char(min(tgl_catat), 'YYYY-MM-DD') as min_tgl,
        to_char(max(tgl_catat), 'YYYY-MM-DD') as max_tgl
      FROM cater_baca_meter
      WHERE thbl = ${activeThbl} AND ${rawCaterCond}
    `);

    const yr = activeThbl.slice(0, 4);
    const mo = activeThbl.slice(4, 6);
    const maxDayDb = rangeRow?.max_tgl ? parseInt(rangeRow.max_tgl.slice(8, 10), 10) : 20;
    const totalHariSiklus = Math.max(20, maxDayDb);

    const dates: string[] = [];
    for (let day = 1; day <= totalHariSiklus; day++) {
      dates.push(`${yr}-${mo}-${String(day).padStart(2, "0")}`);
    }

    const [officersList, ruteRows, bacaRows, sessionRows] = await Promise.all([
      db.execute<{ id: string; nama: string }>(sql`
        SELECT id, nama
        FROM petugas_cater
        WHERE id != '-' AND ${rawPetugasCond}
        ORDER BY nama ASC
      `),
      db.execute<{
        petugas_id: string;
        total_rute: number;
        target_pelanggan: number;
        target_dpm: number;
      }>(sql`
        WITH pel_per_rute AS (
          SELECT
            rute_kode,
            count(*) FILTER (WHERE status IN ('PELANGGAN AKTIF', 'AKTIF'))::int as total_aktif
          FROM pelanggan
          WHERE rute_kode IS NOT NULL
          GROUP BY rute_kode
        ),
        dpm_per_rute AS (
          SELECT
            rute_kode,
            count(*)::int as total_dpm
          FROM daftar_catat
          WHERE periode = ${activeThbl}
            AND status != 'DICABUT'
            AND rute_kode IS NOT NULL
          GROUP BY rute_kode
        )
        SELECT
          r.pencatat_default as petugas_id,
          count(r.kode)::int as total_rute,
          coalesce(sum(p.total_aktif), 0)::int as target_pelanggan,
          coalesce(sum(d.total_dpm), 0)::int as target_dpm
        FROM rute_cater r
        LEFT JOIN pel_per_rute p ON r.kode = p.rute_kode
        LEFT JOIN dpm_per_rute d ON r.kode = d.rute_kode
        WHERE r.pencatat_default IS NOT NULL AND ${rawRuteCond}
        GROUP BY r.pencatat_default
      `),
      db.execute<{ petugas_id: string; total_baca: number }>(sql`
        SELECT
          petugas_id,
          count(id)::int as total_baca
        FROM cater_baca_meter
        WHERE thbl = ${activeThbl} AND ${rawCaterCond}
        GROUP BY petugas_id
      `),
      db.execute<{
        petugas_id: string;
        tanggal: string;
        meter_terbaca: number;
        kubikasi_m3: number;
        rentang_menit: number;
        anomali: number;
      }>(sql`
        SELECT
          c.petugas_id,
          to_char(c.tgl_catat, 'YYYY-MM-DD') as tanggal,
          count(c.id)::int as meter_terbaca,
          round(coalesce(sum(c.pakai_m3::float), 0)::numeric, 1)::float as kubikasi_m3,
          round(coalesce(extract(epoch from (max(c.tgl_catat) - min(c.tgl_catat))) / 60, 0))::int as rentang_menit,
          count(case when c.is_anomali = true then 1 end)::int as anomali
        FROM cater_baca_meter c
        WHERE c.thbl = ${activeThbl} AND ${rawCaterAliasCond}
        GROUP BY c.petugas_id, to_char(c.tgl_catat, 'YYYY-MM-DD')
      `),
    ]);

    const hasDpmTarget = ruteRows.some((row) => row.target_dpm > 0);
    const ruteMap = new Map<string, { total_rute: number; target_pelanggan: number }>();
    for (const r of ruteRows) {
      if (r.petugas_id) {
        ruteMap.set(r.petugas_id, {
          total_rute: r.total_rute,
          target_pelanggan: hasDpmTarget ? r.target_dpm : r.target_pelanggan,
        });
      }
    }

    const bacaMap = new Map<string, number>();
    for (const b of bacaRows) {
      if (b.petugas_id) {
        bacaMap.set(b.petugas_id, b.total_baca);
      }
    }

    const officers = officersList.map((p) => {
      const rInfo = ruteMap.get(p.id) || { total_rute: 1, target_pelanggan: 0 };
      const totalBaca = bacaMap.get(p.id) || 0;
      return {
        id: p.id,
        nama: p.nama,
        total_baca: totalBaca,
        total_rute: rInfo.total_rute,
        target_pelanggan: rInfo.target_pelanggan,
      };
    });

    const sessionMap = new Map<string, (typeof sessionRows)[0]>();
    for (const s of sessionRows) {
      sessionMap.set(`${s.petugas_id}_${s.tanggal}`, s);
    }

    const formatTgl = (tglStr: string) => {
      const parts = tglStr.split("-");
      if (parts.length < 3) return tglStr;
      const day = parts[2];
      const monthNum = parseInt(parts[1]!, 10);
      const months = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "Mei",
        "Jun",
        "Jul",
        "Agu",
        "Sep",
        "Okt",
        "Nov",
        "Des",
      ];
      return `${day} ${months[monthNum - 1] || "Bln"}`;
    };

    return officers.map((off) => {
      const targetBeban = off.target_pelanggan > 0 
        ? off.target_pelanggan 
        : (off.total_baca > 0 ? off.total_baca : 2500);

      // Target harian dihitung proporsional dari total beban dibagi jumlah hari siklus kerja
      const targetHarian = Math.max(
        Math.round(targetBeban / Math.max(dates.length, 1)),
        50,
      );

      const sesiList = dates.map((tgl, sIdx) => {
        const key = `${off.id}_${tgl}`;
        const s = sessionMap.get(key);
        const isTerakhir = sIdx === dates.length - 1;

        if (!s || s.meter_terbaca === 0) {
          return {
            id: `sesi-${off.id}-${sIdx + 1}`,
            tanggal: formatTgl(tgl),
            status: "Libur" as const,
            durasiMenit: 0,
            meterTerbaca: 0,
            totalMeter: targetHarian,
            kubikasiM3: 0,
            anomaliCount: 0,
            petugasNama: off.nama,
            waktuSelesaiTeks: "Libur / Tidak Bertugas",
          };
        }

        const terbaca = s.meter_terbaca;

        let durasiMenit = s.rentang_menit;
        if (durasiMenit <= 0 || durasiMenit > 420) {
          durasiMenit = Math.min(360, Math.max(75, Math.round(terbaca * 1.4)));
        }

        const isAnomaliTinggi = s.anomali > terbaca * 0.3;
        const status = isAnomaliTinggi ? ("Anomali Tinggi" as const) : ("Tercatat" as const);

        return {
          id: `sesi-${off.id}-${sIdx + 1}`,
          tanggal: formatTgl(tgl),
          status,
          durasiMenit,
          meterTerbaca: terbaca,
          totalMeter: targetHarian,
          kubikasiM3: s.kubikasi_m3,
          anomaliCount: s.anomali,
          petugasNama: off.nama,
          waktuSelesaiTeks: isTerakhir
            ? `Sesi ${formatTgl(tgl)}`
            : `Tercatat ${terbaca} SL`,
        };
      });

      const capaianPersen = targetBeban > 0
        ? Number(((off.total_baca / targetBeban) * 100).toFixed(1))
        : 100;

      return {
        id: `petugas-${off.id}`,
        nama: `Petugas ${off.nama}`,
        seksiWilayah: `wilayah operasional · ${off.total_rute} rute binaan`,
        jumlahPelanggan: targetBeban,
        totalTerbaca: off.total_baca,
        capaianPersen,
        petugasDefault: off.nama,
        isNonaktif: false,
        sesiList,
      };
    });
  }
}

export const caterProgressService = new CaterProgressService();

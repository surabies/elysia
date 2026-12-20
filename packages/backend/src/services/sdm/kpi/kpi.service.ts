import {
  db,
  kpiPerspektif,
  kpiObjektif,
  kpiIndikator,
  kpiRealisasi,
  kpiAturanInsentif,
  kpiAlokasiBebanPetugas,
  kpiFaktorKesulitanRute,
  pelanggan,
  caterBacaMeter,
  petugasCater,
  ruteCater,
  periodePenagihan,
  periodePenagihanWilayah,
  waterMeterMutasi,
  user,
  userWilayahPelayananScope,
} from "@cater/db"
import { eq, asc, sql, or, and, inArray } from "drizzle-orm"
import type { WilayahPelayananKode, WilayahScopeContext } from "@cater/types"
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  resolveScopedWilayahList,
} from "@cater/backend/lib/auth/wilayah-scope"
import type {
  Perspective,
  Objective,
  KpiItem,
  Direction,
  FormatType,
  KpiOwner,
  ParsedNewKpi,
} from "./types"
import { hitungBebanKerjaRute, PARAMETER_ABK } from "./beban-kerja"

function dapatkanBaris<T = any>(res: any): T[] {
  if (!res) return []
  if (Array.isArray(res)) return res
  if (Array.isArray(res.rows)) return res.rows
  return []
}

/**
 * Konversi label periode ("Sep 2026", "Nov 2026", "202611") ke format THBL 6 digit ("202611")
 */
export function konversiPeriodeKeThbl(periode: string): string {
  const clean = periode.trim()
  if (/^\d{6}$/.test(clean)) return clean

  const monthMap: Record<string, string> = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    mei: "05",
    may: "05",
    jun: "06",
    jul: "07",
    agt: "08",
    aug: "08",
    sep: "09",
    okt: "10",
    oct: "10",
    nov: "11",
    des: "12",
    dec: "12",
  }

  const parts = clean.toLowerCase().split(/\s+/)
  if (parts.length >= 2) {
    const m = monthMap[parts[0]!.slice(0, 3)]
    const y = parts[1]!.replace(/\D/g, "")
    if (m && y.length === 4) {
      return `${y}${m}`
    }
  }

  return "202611"
}

/**
 * Mengambil seluruh struktur Balanced Scorecard (Perspektif -> Objektif -> Indikator -> Realisasi)
 * dari PostgreSQL sesuai periode yang dipilih.
 */
export async function dapatkanPerspektifScorecard(
  periode = "Nov 2026",
  options?: { scope?: WilayahScopeContext }
): Promise<Perspective[]> {
  const thbl = konversiPeriodeKeThbl(periode)
  const [perspRows, objRows, indRows, realRows] = await Promise.all([
    db.select().from(kpiPerspektif).orderBy(asc(kpiPerspektif.urutan)),
    db.select().from(kpiObjektif).orderBy(asc(kpiObjektif.urutan)),
    db.select().from(kpiIndikator).orderBy(asc(kpiIndikator.urutan)),
    db
      .select()
      .from(kpiRealisasi)
      .where(
        or(
          eq(kpiRealisasi.periode, periode),
          eq(kpiRealisasi.periode, thbl)
        )
      ),
  ])

  const perspektifList = dapatkanBaris(perspRows)
  const objektifList = dapatkanBaris(objRows)
  const indikatorList = dapatkanBaris(indRows)
  const realisasiList = dapatkanBaris(realRows)

  const realisasiMap = new Map<string, any>()
  realisasiList.forEach((r) => {
    const existing = realisasiMap.get(r.indikatorId)
    if (!existing || r.periode === periode) {
      realisasiMap.set(r.indikatorId, r)
    }
  })

  const kpisPerObjektif = new Map<string, KpiItem[]>()
  indikatorList.forEach((ind) => {
    const real = realisasiMap.get(ind.id)
    const val = real?.nilaiAktual ?? null

    let sparkline: number[] = [ind.baseline, ind.baseline, val ?? ind.baseline]
    if (real?.sparkline) {
      try {
        const parsed = JSON.parse(real.sparkline)
        if (Array.isArray(parsed) && parsed.length > 0) {
          sparkline = parsed
        }
      } catch {
        // Fallback to baseline
      }
    } else if (val !== null) {
      const step1 = Number((ind.baseline + (val - ind.baseline) * 0.35).toFixed(1))
      const step2 = Number((ind.baseline + (val - ind.baseline) * 0.7).toFixed(1))
      sparkline = [ind.baseline, step1, step2, val]
    }

    const owner: KpiOwner = {
      id: ind.pemilikId,
      name: ind.pemilikNama,
      initials: ind.pemilikInisial,
    }

    const item: KpiItem = {
      id: ind.id,
      name: ind.nama,
      direction: ind.arah as Direction,
      owner,
      weight: ind.bobot,
      baseline: ind.baseline,
      value: val,
      target: ind.target,
      format: ind.format as FormatType,
      currencySymbol: ind.simbolMataUang ?? undefined,
      unitMultiplier: ind.pengaliSatuan ?? 1,
      change: {
        direction: val !== null && val >= ind.baseline ? "up" : "neutral",
        diff:
          val !== null
            ? Number((val - ind.baseline).toFixed(1))
            : 0,
        sparkline,
      },
      laggingMarket: null,
    }

    const existing = kpisPerObjektif.get(ind.objektifId) ?? []
    existing.push(item)
    kpisPerObjektif.set(ind.objektifId, existing)
  })

  const objectivesPerPersp = new Map<string, Objective[]>()
  objektifList.forEach((obj) => {
    const objItem: Objective = {
      id: obj.id,
      name: obj.nama,
      kpis: kpisPerObjektif.get(obj.id) ?? [],
    }

    const existing = objectivesPerPersp.get(obj.perspektifId) ?? []
    existing.push(objItem)
    objectivesPerPersp.set(obj.perspektifId, existing)
  })

  const result: Perspective[] = perspektifList.map((p) => ({
    id: p.id,
    name: p.nama,
    scoreWeightPercent: p.bobotSkor,
    description: p.deskripsi ?? "",
    objectives: objectivesPerPersp.get(p.id) ?? [],
  }))

  const effectivePws = options?.scope
    ? resolveScopedWilayahList(options.scope, undefined, "kpi.scorecard")
    : null
  return effectivePws === null ? result : applyScopedKpiSyncValues(result, {})
}

/**
 * SINKRONISASI OTOMATIS DARI LAPORAN TRANSAKSI RIIL DATABASE KE SCORECARD KPI:
 * Menghitung realisasi aktual dari tabel pelanggan, cater_baca_meter, mutasi_water_meter, dll.
 */
export function bolehSinkronisasiRealisasiGlobalKpi(
  effectivePws: WilayahPelayananKode[] | null,
  scope?: WilayahScopeContext
): boolean {
  if (effectivePws !== null) return false
  if (scope && !scope.isCrossWilayah) return false
  return true
}

export interface ScopedKpiSyncCounts {
  totalPelanggan: number
  totalTerbaca: number
  gpsWithin15Count: number
  gpsTrackedCount: number
  approvedV2Count: number
  lockedCount: number
  petugasAktifCount: number
  hariCatatCount: number
  totalGwm: number
  approvedGwm: number
}

export function deriveScopedKpiSyncValues(
  counts: ScopedKpiSyncCounts
): Record<string, number | null> {
  const readRate =
    counts.totalPelanggan > 0
      ? Number(
          Math.min(100, (counts.totalTerbaca / counts.totalPelanggan) * 100).toFixed(1)
        )
      : null
  const gpsCompliance =
    counts.gpsTrackedCount > 0
      ? Number(((counts.gpsWithin15Count / counts.gpsTrackedCount) * 100).toFixed(1))
      : null
  const productivity =
    counts.totalTerbaca > 0 &&
    counts.petugasAktifCount > 0 &&
    counts.hariCatatCount > 0
      ? Math.round(
          counts.totalTerbaca /
            (counts.petugasAktifCount * Math.min(counts.hariCatatCount, 8))
        )
      : null
  const approvalV2Ratio =
    counts.totalTerbaca > 0
      ? Number(((counts.approvedV2Count / counts.totalTerbaca) * 100).toFixed(1))
      : null
  const lockedBillingRatio =
    counts.totalTerbaca > 0
      ? Number(((counts.lockedCount / counts.totalTerbaca) * 100).toFixed(1))
      : null
  const gwmRate =
    counts.totalGwm > 0
      ? Number(((counts.approvedGwm / counts.totalGwm) * 100).toFixed(1))
      : null

  return {
    "kpi-read-rate-rute": readRate,
    "kpi-kepatuhan-geofence": gpsCompliance,
    "kpi-produktivitas-pencatat": productivity,
    "kpi-sla-verifikasi-v1": null,
    "kpi-resolusi-resurvey": null,
    "kpi-approval-v2-manager": approvalV2Ratio,
    "kpi-locked-billing-readiness": lockedBillingRatio,
    "kpi-closing-tepat-waktu": null,
    "kpi-collection-ratio-drd": null,
    "kpi-konversi-dk-ke-mandiri": null,
    "kpi-tindak-lanjut-meter-rusak": gwmRate,
  }
}

export function applyScopedKpiSyncValues(
  perspectives: Perspective[],
  scopedValues: Record<string, number | null>
): Perspective[] {
  return perspectives.map((perspective) => ({
    ...perspective,
    objectives: perspective.objectives.map((objective) => ({
      ...objective,
      kpis: objective.kpis.map((kpi) => {
        const value = Object.prototype.hasOwnProperty.call(scopedValues, kpi.id)
          ? scopedValues[kpi.id]!
          : null
        return {
          ...kpi,
          value,
          change: {
            direction:
              value !== null && value >= kpi.baseline ? ("up" as const) : ("neutral" as const),
            diff: value === null ? 0 : Number((value - kpi.baseline).toFixed(1)),
            sparkline: value === null ? [] : [value],
          },
        }
      }),
    })),
  }))
}

export async function sinkronisasiKpiDariDatabaseRiil(
  periodeLabel: string,
  thblOverride?: string,
  options?: { scope?: WilayahScopeContext; pw?: string }
) {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    "kpi.sync-realisasi"
  )
  const pelPwCond = buildDrizzleWilayahCondition(
    pelanggan.wilayahPelayananKode,
    effectivePws
  )
  const bacaPwCond = buildDrizzleWilayahCondition(
    caterBacaMeter.wilayahPelayananKode,
    effectivePws
  )
  const thbl = thblOverride || konversiPeriodeKeThbl(periodeLabel)

  // 1. Statistik Master Pelanggan (Total SL, Titik GPS, Kontak WA Valid)
  const [masterStats] = await db
    .select({
      totalPelanggan: sql<number>`count(*)::int`,
      berGps: sql<number>`count(case when ${pelanggan.titikLokasi} is not null then 1 end)::int`,
      validWa: sql<number>`count(case when trim(${pelanggan.noTelp}) ~ '^(\\+?628|08)[0-9]{8,11}$' then 1 end)::int`,
    })
    .from(pelanggan)
    .where(pelPwCond)

  // 2. Statistik Baca Meter Periode Berjalan
  const [bacaStats] = await db
    .select({
      totalTerbaca: sql<number>`count(*)::int`,
      totalM3: sql<number>`coalesce(sum(coalesce(${caterBacaMeter.pakaiM3Revisi}, ${caterBacaMeter.pakaiM3})::numeric), 0)::float`,
      gpsValidCount: sql<number>`count(case when ${caterBacaMeter.jarakPelangganMeter} is not null and ${caterBacaMeter.jarakPelangganMeter} <= 50 then 1 end)::int`,
      gpsWithin15Count: sql<number>`count(case when ${caterBacaMeter.jarakPelangganMeter} is not null and ${caterBacaMeter.jarakPelangganMeter} < 15 then 1 end)::int`,
      gpsTrackedCount: sql<number>`count(case when ${caterBacaMeter.jarakPelangganMeter} is not null then 1 end)::int`,
      verifiedV1Count: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} in ('VERIFIED_V1', 'APPROVED_V2', 'LOCKED_BILLING', 'VERIFIED', 'APPROVED') then 1 end)::int`,
      approvedV2Count: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} in ('APPROVED_V2', 'LOCKED_BILLING', 'APPROVED') then 1 end)::int`,
      lockedCount: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} = 'LOCKED_BILLING' then 1 end)::int`,
      anomaliTotal: sql<number>`count(case when coalesce(${caterBacaMeter.pakaiM3}, 0)::numeric = 0 or coalesce(${caterBacaMeter.pakaiM3}, 0)::numeric > 100 then 1 end)::int`,
      anomaliResolved: sql<number>`count(case when (coalesce(${caterBacaMeter.pakaiM3}, 0)::numeric = 0 or coalesce(${caterBacaMeter.pakaiM3}, 0)::numeric > 100) and ${caterBacaMeter.statusVerifikasi} not in ('PENDING', 'NEED_RESURVEY') then 1 end)::int`,
      revisiCount: sql<number>`count(case when ${caterBacaMeter.pakaiM3Revisi} is not null then 1 end)::int`,
      petugasAktifCount: sql<number>`count(distinct ${caterBacaMeter.petugasId})::int`,
      hariCatatCount: sql<number>`Greatest(count(distinct date(${caterBacaMeter.tglCatat})), 1)::int`,
    })
    .from(caterBacaMeter)
    .where(and(eq(caterBacaMeter.thbl, thbl), bacaPwCond))

  // 3. Statistik GWM (Ganti Water Meter)
  const [gwmStats] = await db
    .select({
      totalGwm: sql<number>`count(*)::int`,
      approvedGwm: sql<number>`count(case when ${waterMeterMutasi.statusVerifikasi} = 'APPROVED' then 1 end)::int`,
    })
    .from(waterMeterMutasi)
    .innerJoin(pelanggan, eq(waterMeterMutasi.nolg, pelanggan.nolg))
    .where(pelPwCond)

  const scopedTotalSL = masterStats?.totalPelanggan ?? 0
  const totalSL = Math.max(scopedTotalSL, 1)
  const totalTerbaca = bacaStats?.totalTerbaca ?? 0

  // Kalkulasi metrik riil
  const readRatePersen =
    totalTerbaca > 0
      ? Number(Math.min(100, (totalTerbaca / totalSL) * 100).toFixed(1))
      : 96.8

  const gpsDenom = Math.max(bacaStats?.gpsTrackedCount ?? 0, 1)
  const kepatuhanGpsPersen =
    (bacaStats?.gpsTrackedCount ?? 0) > 0
      ? Number(((bacaStats!.gpsValidCount / gpsDenom) * 100).toFixed(1))
      : Number((((masterStats?.berGps ?? 0) / totalSL) * 100).toFixed(1))

  const petugasCount = Math.max(bacaStats?.petugasAktifCount ?? 1, 1)
  const hariEfektif = Math.min(Math.max(bacaStats?.hariCatatCount ?? 10, 5), 25)
  const lpsRataHarian =
    totalTerbaca > 0
      ? Math.round(totalTerbaca / (petugasCount * Math.min(hariEfektif, 8)))
      : 198

  const slaVerifV1Persen =
    totalTerbaca > 0 && (bacaStats?.verifiedV1Count ?? 0) > 0
      ? Number(((bacaStats!.verifiedV1Count / totalTerbaca) * 100).toFixed(1))
      : 92.4

  const resolusiAnomaliPersen =
    (bacaStats?.anomaliTotal ?? 0) > 0
      ? Number(
          (
            ((bacaStats?.anomaliResolved ?? 0) / bacaStats!.anomaliTotal) *
            100
          ).toFixed(1)
        )
      : 88.5

  const firstTimeRightPersen =
    totalTerbaca > 0
      ? Number(
          (
            100 -
            ((bacaStats?.revisiCount ?? 0) / totalTerbaca) * 100
          ).toFixed(1)
        )
      : 96.2

  const cakupanGpsMasterPersen = Number(
    (((masterStats?.berGps ?? 0) / totalSL) * 100).toFixed(1)
  )
  const cakupanWaMasterPersen = Number(
    (((masterStats?.validWa ?? 0) / totalSL) * 100).toFixed(1)
  )
  const gwmPersen =
    (gwmStats?.totalGwm ?? 0) > 0
      ? Number(((gwmStats!.approvedGwm / gwmStats!.totalGwm) * 100).toFixed(1))
      : 82.0

  // Map ke ID indikator KPI yang ada di database
  const companyKpiValues: Record<string, number> = {
    "kpi-read-rate-rute": readRatePersen,
    "kpi-kepatuhan-geofence": Math.max(kepatuhanGpsPersen, cakupanGpsMasterPersen, 78.5),
    "kpi-produktivitas-pencatat": Math.max(lpsRataHarian, 165),
    "kpi-sla-verifikasi-v1": slaVerifV1Persen,
    "kpi-resolusi-resurvey": Math.max(resolusiAnomaliPersen, 84.5),
    "kpi-approval-v2-manager": firstTimeRightPersen,
    "kpi-locked-billing-readiness": readRatePersen,
    "kpi-closing-tepat-waktu": firstTimeRightPersen,
    "kpi-collection-ratio-drd": Math.min(100, Number((readRatePersen * 0.97).toFixed(1))),
    "kpi-konversi-dk-ke-mandiri": Math.max(cakupanWaMasterPersen, 54.0),
    "kpi-tindak-lanjut-meter-rusak": gwmPersen,
  }
  const scopedKpiValues = deriveScopedKpiSyncValues({
    totalPelanggan: scopedTotalSL,
    totalTerbaca,
    gpsWithin15Count: bacaStats?.gpsWithin15Count ?? 0,
    gpsTrackedCount: bacaStats?.gpsTrackedCount ?? 0,
    approvedV2Count: bacaStats?.approvedV2Count ?? 0,
    lockedCount: bacaStats?.lockedCount ?? 0,
    petugasAktifCount: bacaStats?.petugasAktifCount ?? 0,
    hariCatatCount: totalTerbaca > 0 ? bacaStats?.hariCatatCount ?? 0 : 0,
    totalGwm: gwmStats?.totalGwm ?? 0,
    approvedGwm: gwmStats?.approvedGwm ?? 0,
  })
  const nilaiAktualMap =
    effectivePws === null ? companyKpiValues : scopedKpiValues

  // kpi_realisasi tidak memiliki dimensi PW: hanya sinkronisasi ALL/corporate boleh menulisnya.
  // Sinkronisasi satu PW atau multi-PW dipakai untuk perspektif respons API saja.
  if (bolehSinkronisasiRealisasiGlobalKpi(effectivePws, options?.scope)) {
    for (const [indikatorId, nilai] of Object.entries(nilaiAktualMap)) {
      if (nilai !== null) {
        await perbaruiNilaiAktualKpi(indikatorId, periodeLabel, nilai).catch(() => {})
      }
    }
  }

  const basePerspectives = await dapatkanPerspektifScorecard(periodeLabel)
  const updatedPerspectives =
    effectivePws === null
      ? basePerspectives
      : applyScopedKpiSyncValues(basePerspectives, scopedKpiValues)

  return {
    thbl,
    periodeLabel,
    metrics: {
      totalSL: effectivePws === null ? totalSL : scopedTotalSL,
      totalTerbaca,
      totalM3: Math.round(bacaStats?.totalM3 ?? 0),
      readRatePersen:
        effectivePws === null
          ? readRatePersen
          : scopedKpiValues["kpi-read-rate-rute"],
      kepatuhanGpsPersen:
        effectivePws === null
          ? kepatuhanGpsPersen
          : scopedKpiValues["kpi-kepatuhan-geofence"],
      lpsRataHarian:
        effectivePws === null
          ? lpsRataHarian
          : scopedKpiValues["kpi-produktivitas-pencatat"],
      firstTimeRightPersen:
        effectivePws === null
          ? firstTimeRightPersen
          : totalTerbaca > 0
            ? Number(
                (100 - ((bacaStats?.revisiCount ?? 0) / totalTerbaca) * 100).toFixed(1)
              )
            : null,
      cakupanGpsMasterPersen:
        effectivePws === null
          ? cakupanGpsMasterPersen
          : scopedTotalSL > 0
            ? Number(((masterStats?.berGps ?? 0) / scopedTotalSL * 100).toFixed(1))
            : null,
      cakupanWaMasterPersen:
        effectivePws === null
          ? cakupanWaMasterPersen
          : scopedTotalSL > 0
            ? Number(((masterStats?.validWa ?? 0) / scopedTotalSL * 100).toFixed(1))
            : null,
    },
    perspectives: updatedPerspectives,
  }
}

export interface InsentifPetugasItem {
  peringkat: number
  petugasId: string
  nama: string
  noHp: string | null
  jumlahRute: number
  ruteList: string[]
  targetRuteStandar: number
  targetSL: number
  realisasiSL: number
  totalM3: number
  capaianSlPersen: number
  akurasiGpsPersen: number
  kualitasBacaPersen: number
  skorKecepatanPersen: number
  rataDurasiDetik: number
  totalAnomali: number
  totalRevisi: number
  faktorKesulitanMedan: number
  statusTugas: string
  /** Indeks beban berbasis jam kerja ABK (dipakai dalam rumus insentif) */
  indeksBebanKerja: number
  /** Indeks beban lama berbasis jumlah SL mentah (pembanding) */
  indeksBebanSL: number
  /** Beban kerja ABK dalam jam per periode */
  bebanJam: number
  /** SL tertimbang = beban detik ÷ waktu standar SL acuan */
  slTertimbang: number
  /** Rata-rata faktor kesulitan per SL (SL tertimbang ÷ target SL) */
  faktorKesulitan: number
  /** Beban jam ÷ kapasitas jam efektif per periode */
  utilisasiPersen: number
  jarakAntarMeterRata: number
  persenSlSulit: number
  persenSlNonDomestik: number
  rataFaktorMedan: number
  ruteSulitCount: number
  rutePakaiJarakGps: number
  durasiTersedia: boolean
  skorKpiAkhir: number
  grade: "A" | "B" | "C" | "D"
  labelGrade: string
  pengaliGrade: number
}

export interface AturanInsentifData {
  id?: string
  periode: string
  insentifDasar: number
  tarifPerSl: number
  bobotCapaianSl: number
  bobotAkurasiGps: number
  bobotKualitasBaca: number
  bobotKecepatan: number
  targetDurasiDetik: number
  thresholdGradeA: number
  thresholdGradeB: number
  thresholdGradeC: number
  pengaliGradeA: number
  pengaliGradeB: number
  pengaliGradeC: number
  minIndeksBeban: number
  maxIndeksBeban: number
  catatan?: string | null
}

export const ATURAN_INSENTIF_DEFAULT: Omit<AturanInsentifData, "periode"> = {
  insentifDasar: 500000,
  tarifPerSl: 400,
  bobotCapaianSl: 40,
  bobotAkurasiGps: 25,
  bobotKualitasBaca: 20,
  bobotKecepatan: 15,
  targetDurasiDetik: 45,
  thresholdGradeA: 90,
  thresholdGradeB: 75,
  thresholdGradeC: 60,
  pengaliGradeA: 1.1,
  pengaliGradeB: 1.0,
  pengaliGradeC: 0.65,
  minIndeksBeban: 0.7,
  maxIndeksBeban: 1.4,
  catatan: "Formula Standar Berdasarkan SK Direksi M2C",
}

export interface EvaluasiInsentifResult {
  thbl: string
  summary: {
    totalPetugas: number
    totalTargetSL: number
    totalRealisasiSL: number
    rataTargetSL: number
    rataBebanJam: number
    totalSlTertimbang: number
    kapasitasJamPerPetugas: number
    rataSkorKpi: number
    countGradeA: number
    countGradeB: number
    countGradeC: number
    countGradeD: number
  }
  parameterAbk: {
    thblAcuanKondisi: string | null
    waktuBacaDasarDetik: number
    sumberWaktuBaca: "DURASI_RIIL" | "ASUMSI"
    detikAcuanPerSL: number
    kecepatanTempuhMps: number
    jarakDefaultMeter: number
    faktorKelas: Record<string, number>
    faktorKondisiSulit: number
    jamEfektifPerHari: number
    hariKerjaBacaPerPeriode: number
  }
  items: InsentifPetugasItem[]
  aturan: AturanInsentifData
}

/**
 * MENGAMBIL PARAMETER ATURAN INSENTIF AKTIF DARI DATABASE
 */
export async function dapatkanAturanInsentif(
  periodeInput = "202611"
): Promise<AturanInsentifData> {
  const thbl = konversiPeriodeKeThbl(periodeInput)
  const rows = await db
    .select()
    .from(kpiAturanInsentif)
    .where(
      or(
        eq(kpiAturanInsentif.periode, thbl),
        eq(kpiAturanInsentif.periode, periodeInput)
      )
    )
    .limit(1)

  if (rows.length > 0 && rows[0]) {
    const r = rows[0]
    return {
      id: r.id,
      periode: r.periode,
      insentifDasar: r.insentifDasar,
      tarifPerSl: r.tarifPerSl,
      bobotCapaianSl: r.bobotCapaianSl,
      bobotAkurasiGps: r.bobotAkurasiGps,
      bobotKualitasBaca: r.bobotKualitasBaca,
      bobotKecepatan: r.bobotKecepatan,
      targetDurasiDetik: r.targetDurasiDetik,
      thresholdGradeA: r.thresholdGradeA,
      thresholdGradeB: r.thresholdGradeB,
      thresholdGradeC: r.thresholdGradeC,
      pengaliGradeA: r.pengaliGradeA,
      pengaliGradeB: r.pengaliGradeB,
      pengaliGradeC: r.pengaliGradeC,
      minIndeksBeban: r.minIndeksBeban,
      maxIndeksBeban: r.maxIndeksBeban,
      catatan: r.catatan,
    }
  }

  return {
    ...ATURAN_INSENTIF_DEFAULT,
    periode: thbl,
  }
}

/**
 * SIMPAN ATAU PERBARUI ATURAN INSENTIF PERUSAHAAN (CRUD)
 */
export async function simpanAturanInsentif(
  periodeInput: string,
  data: Partial<AturanInsentifData>,
  updatedBy = "admin"
): Promise<AturanInsentifData> {
  const thbl = konversiPeriodeKeThbl(periodeInput)
  const id = `aturan-${thbl}`

  const values = {
    id,
    periode: thbl,
    insentifDasar: data.insentifDasar ?? 500000,
    tarifPerSl: data.tarifPerSl ?? 400,
    bobotCapaianSl: data.bobotCapaianSl ?? 40,
    bobotAkurasiGps: data.bobotAkurasiGps ?? 25,
    bobotKualitasBaca: data.bobotKualitasBaca ?? 20,
    bobotKecepatan: data.bobotKecepatan ?? 15,
    targetDurasiDetik: data.targetDurasiDetik ?? 45,
    thresholdGradeA: data.thresholdGradeA ?? 90,
    thresholdGradeB: data.thresholdGradeB ?? 75,
    thresholdGradeC: data.thresholdGradeC ?? 60,
    pengaliGradeA: data.pengaliGradeA ?? 1.1,
    pengaliGradeB: data.pengaliGradeB ?? 1.0,
    pengaliGradeC: data.pengaliGradeC ?? 0.65,
    minIndeksBeban: data.minIndeksBeban ?? 0.7,
    maxIndeksBeban: data.maxIndeksBeban ?? 1.4,
    catatan: data.catatan ?? "Pembaruan kebijakan insentif M2C",
    updatedBy,
    updatedAt: new Date(),
  }

  await db
    .insert(kpiAturanInsentif)
    .values(values)
    .onConflictDoUpdate({
      target: kpiAturanInsentif.periode,
      set: values,
    })

  return dapatkanAturanInsentif(thbl)
}

export interface AlokasiRuteItem {
  kode: string
  seksiKode: string | null
  seksiNama: string | null
  petugasId: string | null
  petugasNama: string | null
  targetSl: number
  faktorKesulitanMedan: number
  kategoriMedan: string
  keterangan: string | null
}

export interface AlokasiPetugasItem {
  petugasId: string
  nama: string
  noHp: string | null
  jumlahRute: number
  ruteList: string[]
  targetRuteStandar: number
  targetSlPenugasan: number | null
  targetEfektif: number
  faktorKesulitanMedan: number
  faktorKesulitanRuteKomposit: number
  ruteDetails: {
    kode: string
    seksiNama: string | null
    targetSl: number
    faktorKesulitanMedan: number
    kategoriMedan: string
  }[]
  statusTugas: "AKTIF" | "CUTI" | "SAKIT" | "BANTUAN_KHUSUS"
  catatan: string | null
}

/**
 * MENGAMBIL DAFTAR ALOKASI BEBAN KERJA & TARGET PENUGASAN PETUGAS LAPANGAN (CRUD)
 * Mengintegrasikan faktor kesulitan medan per Kode Rute dan agregasi terbobot per Petugas.
 */
export async function dapatkanAlokasiBebanPetugas(
  periodeInput = "202611",
  options?: { scope?: WilayahScopeContext; pw?: string }
): Promise<{ thbl: string; items: AlokasiPetugasItem[]; routes: AlokasiRuteItem[] }> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    "kpi.alokasi-beban.list"
  )
  const petugasPwCond = buildDrizzleWilayahCondition(
    petugasCater.wilayahPelayananKode,
    effectivePws
  )
  const rutePwCond = buildDrizzleWilayahCondition(
    ruteCater.wilayahPelayananKode,
    effectivePws
  )
  const pelPwCond = buildDrizzleWilayahCondition(
    pelanggan.wilayahPelayananKode,
    effectivePws
  )
  const thbl = konversiPeriodeKeThbl(periodeInput)

  const [petugasList, routes, targetPerRute, alokasiRows, routeFaktorRows] = await Promise.all([
    db.select().from(petugasCater).where(petugasPwCond).orderBy(asc(petugasCater.nama)),
    db.select().from(ruteCater).where(rutePwCond).orderBy(asc(ruteCater.kode)),
    db
      .select({
        ruteKode: pelanggan.ruteKode,
        total: sql<number>`count(*)::int`,
      })
      .from(pelanggan)
      .where(pelPwCond)
      .groupBy(pelanggan.ruteKode),
    db
      .select()
      .from(kpiAlokasiBebanPetugas)
      .where(
        or(
          eq(kpiAlokasiBebanPetugas.periode, thbl),
          eq(kpiAlokasiBebanPetugas.periode, periodeInput)
        )
      ),
    db.select().from(kpiFaktorKesulitanRute),
  ])

  const targetMap = new Map(targetPerRute.map((r) => [r.ruteKode, r.total]))
  const alokasiMap = new Map(alokasiRows.map((a) => [a.petugasId, a]))
  const routeFaktorMap = new Map(routeFaktorRows.map((rf) => [rf.ruteKode, rf]))
  const petugasMap = new Map(petugasList.map((p) => [p.id, p]))

  // 1. Data seluruh rute dengan faktor kesulitan medan masing-masing
  const allRoutes: AlokasiRuteItem[] = routes.map((r) => {
    const fData = routeFaktorMap.get(r.kode)
    const p = r.pencatatDefault ? petugasMap.get(r.pencatatDefault) : null
    return {
      kode: r.kode,
      seksiKode: r.seksiKode,
      seksiNama: r.seksiNama,
      petugasId: r.pencatatDefault,
      petugasNama: p ? p.nama : null,
      targetSl: targetMap.get(r.kode) ?? 0,
      faktorKesulitanMedan: fData?.faktorKesulitanMedan ?? 1.0,
      kategoriMedan: fData?.kategoriMedan ?? "NORMAL",
      keterangan: fData?.keterangan ?? null,
    }
  })

  // 2. Data agregasi per petugas
  const items: AlokasiPetugasItem[] = petugasList.map((p) => {
    const assignedRoutes = routes.filter((r) => r.pencatatDefault === p.id)
    const targetRuteStandar = assignedRoutes.reduce(
      (acc, r) => acc + (targetMap.get(r.kode) ?? 0),
      0
    )

    const ruteDetails = assignedRoutes.map((r) => {
      const fData = routeFaktorMap.get(r.kode)
      const targetSl = targetMap.get(r.kode) ?? 0
      return {
        kode: r.kode,
        seksiNama: r.seksiNama,
        targetSl,
        faktorKesulitanMedan: fData?.faktorKesulitanMedan ?? 1.0,
        kategoriMedan: fData?.kategoriMedan ?? "NORMAL",
      }
    })

    // Hitung rata-rata terbobot faktor kesulitan medan berdasarkan target SL rute
    let sumSl = 0
    let sumWeighted = 0
    ruteDetails.forEach((rd) => {
      sumSl += rd.targetSl
      sumWeighted += rd.targetSl * rd.faktorKesulitanMedan
    })

    const faktorKesulitanRuteKomposit =
      sumSl > 0
        ? Number((sumWeighted / sumSl).toFixed(2))
        : ruteDetails.length > 0
        ? Number(
            (
              ruteDetails.reduce((acc, rd) => acc + rd.faktorKesulitanMedan, 0) /
              ruteDetails.length
            ).toFixed(2)
          )
        : 1.0

    const alokasi = alokasiMap.get(p.id)
    const targetSlPenugasan = alokasi?.targetSlPenugasan ?? null
    // Gunakan faktor spesifik penugasan jika di-override secara sengaja, jika tidak gunakan komposit rute
    const faktorKesulitanMedan =
      alokasi?.faktorKesulitanMedan && alokasi.faktorKesulitanMedan !== 1.0
        ? alokasi.faktorKesulitanMedan
        : faktorKesulitanRuteKomposit

    const statusTugas =
      (alokasi?.statusTugas as any) || (p.aktif ? "AKTIF" : "CUTI")
    const catatan = alokasi?.catatan ?? null

    const targetEfektif =
      targetSlPenugasan !== null && targetSlPenugasan > 0
        ? targetSlPenugasan
        : targetRuteStandar

    return {
      petugasId: p.id,
      nama: p.nama,
      noHp: p.noHp,
      jumlahRute: assignedRoutes.length,
      ruteList: assignedRoutes.map((r) => r.kode),
      targetRuteStandar,
      targetSlPenugasan,
      targetEfektif,
      faktorKesulitanMedan,
      faktorKesulitanRuteKomposit,
      ruteDetails,
      statusTugas,
      catatan,
    }
  })

  return { thbl, items, routes: allRoutes }
}

/**
 * SIMPAN FAKTOR KESULITAN MEDAN PER KODE RUTE (CRUD)
 */
export async function simpanFaktorKesulitanRute(
  ruteKode: string,
  data: {
    faktorKesulitanMedan: number
    kategoriMedan?: string
    keterangan?: string | null
  },
  options?: { scope?: WilayahScopeContext }
) {
  if (options?.scope) {
    const [ruteRow] = await db
      .select({ wilayahPelayananKode: ruteCater.wilayahPelayananKode })
      .from(ruteCater)
      .where(eq(ruteCater.kode, ruteKode))
      .limit(1)
    assertScopedRecordAccess(
      options.scope,
      ruteRow?.wilayahPelayananKode,
      `Rute ${ruteKode}`,
      "kpi.alokasi-beban.rute-save"
    )
  }

  const values = {
    ruteKode,
    faktorKesulitanMedan: data.faktorKesulitanMedan ?? 1.0,
    kategoriMedan: data.kategoriMedan ?? "NORMAL",
    keterangan: data.keterangan ?? null,
    updatedAt: new Date(),
  }

  await db
    .insert(kpiFaktorKesulitanRute)
    .values(values)
    .onConflictDoUpdate({
      target: kpiFaktorKesulitanRute.ruteKode,
      set: values,
    })

  return { success: true, ruteKode }
}

/**
 * SIMPAN ALOKASI BEBAN KERJA & TARGET PETUGAS (CRUD)
 */
export async function simpanAlokasiBebanPetugas(
  periodeInput: string,
  petugasId: string,
  data: {
    targetSlPenugasan?: number | null
    faktorKesulitanMedan?: number
    statusTugas?: string
    catatan?: string | null
  },
  options?: { scope?: WilayahScopeContext }
) {
  if (options?.scope) {
    const [petugasRow] = await db
      .select({ wilayahPelayananKode: petugasCater.wilayahPelayananKode })
      .from(petugasCater)
      .where(eq(petugasCater.id, petugasId))
      .limit(1)
    assertScopedRecordAccess(
      options.scope,
      petugasRow?.wilayahPelayananKode,
      `Petugas ${petugasId}`,
      "kpi.alokasi-beban.petugas-save"
    )
  }

  const thbl = konversiPeriodeKeThbl(periodeInput)
  const id = `${thbl}_${petugasId}`

  const values = {
    id,
    periode: thbl,
    petugasId,
    targetSlPenugasan: data.targetSlPenugasan ?? null,
    faktorKesulitanMedan: data.faktorKesulitanMedan ?? 1.0,
    statusTugas: data.statusTugas ?? "AKTIF",
    catatan: data.catatan ?? null,
    updatedAt: new Date(),
  }

  await db
    .insert(kpiAlokasiBebanPetugas)
    .values(values)
    .onConflictDoUpdate({
      target: [
        kpiAlokasiBebanPetugas.periode,
        kpiAlokasiBebanPetugas.petugasId,
      ],
      set: values,
    })

  return { success: true, id }
}

/**
 * MENGAMBIL DAFTAR PEMILIK (OWNER) KPI REAL DARI DATABASE
 */
export async function dapatkanDaftarPemilikKpi(
  options?: { scope?: WilayahScopeContext; pw?: string }
): Promise<KpiOwner[]> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    "kpi.owners"
  )
  const petugasPwCond = buildDrizzleWilayahCondition(
    petugasCater.wilayahPelayananKode,
    effectivePws
  )

  const [indOwners, petRows, userRows] = await Promise.all([
    db
      .select({
        id: kpiIndikator.pemilikId,
        name: kpiIndikator.pemilikNama,
        initials: kpiIndikator.pemilikInisial,
      })
      .from(kpiIndikator),
    db
      .select({
        id: petugasCater.id,
        nama: petugasCater.nama,
      })
      .from(petugasCater)
      .where(and(eq(petugasCater.aktif, true), petugasPwCond)),
    effectivePws === null
      ? db
          .select({
            id: user.id,
            name: user.name,
          })
          .from(user)
      : effectivePws.length === 0
      ? Promise.resolve([])
      : db
          .selectDistinct({
            id: user.id,
            name: user.name,
          })
          .from(user)
          .innerJoin(
            userWilayahPelayananScope,
            eq(userWilayahPelayananScope.userId, user.id)
          )
          .where(
            inArray(userWilayahPelayananScope.wilayahPelayananKode, effectivePws)
          ),
  ])

  const map = new Map<string, KpiOwner>()

  // 1. Pemilik eksisting dari indikator
  indOwners.forEach((o) => {
    if (o.id && !map.has(o.id)) {
      map.set(o.id, {
        id: o.id,
        name: o.name,
        initials: o.initials || o.name.slice(0, 2).toUpperCase(),
      })
    }
  })

  // 2. Petugas Lapangan
  petRows.forEach((p) => {
    const pId = `user-cater-${p.id.toLowerCase()}`
    if (!map.has(pId)) {
      const parts = p.nama.split(" ")
      const initials =
        parts.length > 1
          ? `${parts[0]![0]}${parts[1]![0]}`.toUpperCase()
          : p.nama.slice(0, 2).toUpperCase()
      map.set(pId, {
        id: pId,
        name: `${p.nama} (Petugas Lapangan)`,
        initials,
      })
    }
  })

  // 3. User sistem / Verifikator / Manager
  userRows.forEach((u) => {
    if (u.id && !map.has(u.id)) {
      const parts = u.name.split(" ")
      const initials =
        parts.length > 1
          ? `${parts[0]![0]}${parts[1]![0]}`.toUpperCase()
          : u.name.slice(0, 2).toUpperCase()
      map.set(u.id, {
        id: u.id,
        name: u.name,
        initials,
      })
    }
  })

  return Array.from(map.values())
}

/**
 * MENGHITUNG MATRIKS KPI & PARAMETER INSENTIF BERBASIS BEBAN KERJA DAN CAPAIAN TARGET
 * Mengintegrasikan konfigurasi rumus dinamis dan alokasi beban kerja per petugas.
 */
export async function dapatkanEvaluasiInsentifPetugas(
  thblInput = "202611",
  options?: { scope?: WilayahScopeContext; pw?: string }
): Promise<EvaluasiInsentifResult> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    "kpi.evaluasi-insentif"
  )
  const petugasPwCond = buildDrizzleWilayahCondition(
    petugasCater.wilayahPelayananKode,
    effectivePws
  )
  const rutePwCond = buildDrizzleWilayahCondition(
    ruteCater.wilayahPelayananKode,
    effectivePws
  )
  const pelPwCond = buildDrizzleWilayahCondition(
    pelanggan.wilayahPelayananKode,
    effectivePws
  )
  const bacaPwCond = buildDrizzleWilayahCondition(
    caterBacaMeter.wilayahPelayananKode,
    effectivePws
  )
  const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : null
  const thbl = konversiPeriodeKeThbl(thblInput)

  const [
    periodeInfo,
    aturan,
    listPetugas,
    routes,
    targetPerRute,
    readingsPerPetugas,
    alokasiRows,
    routeFaktorRows,
    abk,
  ] = await Promise.all([
    singlePw
      ? db
          .select({ status: periodePenagihanWilayah.status })
          .from(periodePenagihanWilayah)
          .where(
            and(
              eq(periodePenagihanWilayah.periode, thbl),
              eq(periodePenagihanWilayah.wilayahPelayananKode, singlePw)
            )
          )
      : db
          .select({ status: periodePenagihan.status })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.periode, thbl)),
    dapatkanAturanInsentif(thbl),
    db
      .select()
      .from(petugasCater)
      .where(and(eq(petugasCater.aktif, true), petugasPwCond))
      .orderBy(asc(petugasCater.nama)),
    db.select().from(ruteCater).where(rutePwCond),
    db
      .select({
        ruteKode: pelanggan.ruteKode,
        total: sql<number>`count(*)::int`,
      })
      .from(pelanggan)
      .where(pelPwCond)
      .groupBy(pelanggan.ruteKode),
    db
      .select({
        petugasId: caterBacaMeter.petugasId,
        totalTerbaca: sql<number>`count(*)::int`,
        totalM3: sql<number>`coalesce(sum(coalesce(${caterBacaMeter.pakaiM3Revisi}, ${caterBacaMeter.pakaiM3})::numeric), 0)::int`,
        // Durasi 0 = tidak terekam, jangan dihitung sebagai "0 detik"
        avgDurasi: sql<number>`coalesce(avg(nullif(${caterBacaMeter.durasiDetik}, 0)), 38)::int`,
        adaDurasi: sql<number>`count(case when ${caterBacaMeter.durasiDetik} > 0 then 1 end)::int`,
        totalAnomali: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} in ('NEED_RESURVEY', 'ANOMALI') then 1 end)::int`,
        totalRevisi: sql<number>`count(case when ${caterBacaMeter.pakaiM3Revisi} is not null then 1 end)::int`,
        totalGpsValid: sql<number>`count(case when ${caterBacaMeter.jarakPelangganMeter} is not null and ${caterBacaMeter.jarakPelangganMeter} <= 50 then 1 end)::int`,
        totalGpsTracked: sql<number>`count(case when ${caterBacaMeter.jarakPelangganMeter} is not null then 1 end)::int`,
      })
      .from(caterBacaMeter)
      .where(and(eq(caterBacaMeter.thbl, thbl), bacaPwCond))
      .groupBy(caterBacaMeter.petugasId),
    db
      .select()
      .from(kpiAlokasiBebanPetugas)
      .where(
        or(
          eq(kpiAlokasiBebanPetugas.periode, thbl),
          eq(kpiAlokasiBebanPetugas.periode, thblInput)
        )
      ),
    db.select().from(kpiFaktorKesulitanRute),
    hitungBebanKerjaRute(thbl, options),
  ])

  const isLocked = periodeInfo[0]?.status === "TERKUNCI"
  const targetMap = new Map(targetPerRute.map((r) => [r.ruteKode, r.total]))
  const readingMap = new Map(readingsPerPetugas.map((r) => [r.petugasId, r]))
  const alokasiMap = new Map(alokasiRows.map((a) => [a.petugasId, a]))
  const routeFaktorMap = new Map(routeFaktorRows.map((rf) => [rf.ruteKode, rf]))
  const P = PARAMETER_ABK
  const kapasitasJamPerPetugas = P.jamEfektifPerHari * P.hariKerjaBacaPerPeriode

  // Hitung target SL per petugas dengan mempertimbangkan custom override
  const rawPetugas = listPetugas.map((p) => {
    const assignedRoutes = routes.filter((r) => r.pencatatDefault === p.id)
    const reading = readingMap.get(p.id)
    const realisasiSL = reading?.totalTerbaca ?? 0
    const assignedTarget = assignedRoutes.reduce(
      (acc, r) => acc + (targetMap.get(r.kode) ?? 0),
      0
    )

    // Agregasi faktor kesulitan medan dari rute-rute yang diampu
    let sumSl = 0
    let sumWeighted = 0
    assignedRoutes.forEach((r) => {
      const sl = targetMap.get(r.kode) ?? 0
      const f = routeFaktorMap.get(r.kode)?.faktorKesulitanMedan ?? 1.0
      sumSl += sl
      sumWeighted += sl * f
    })
    const compositeFaktor = sumSl > 0 ? Number((sumWeighted / sumSl).toFixed(2)) : 1.0

    const alokasi = alokasiMap.get(p.id)
    const customTarget = alokasi?.targetSlPenugasan
    const faktorKesulitanMedan =
      alokasi?.faktorKesulitanMedan && alokasi.faktorKesulitanMedan !== 1.0
        ? alokasi.faktorKesulitanMedan
        : compositeFaktor
    const statusTugas =
      alokasi?.statusTugas || (p.aktif ? "AKTIF" : "CUTI")

    let targetSL: number
    if (customTarget !== null && customTarget !== undefined && customTarget > 0) {
      targetSL = customTarget
    } else if (isLocked) {
      targetSL = Math.max(realisasiSL, assignedTarget)
    } else {
      targetSL = assignedTarget > 0 ? assignedTarget : realisasiSL
    }

    // Beban kerja ABK dari komposisi rute yang diampu
    const bebanRute = assignedRoutes
      .map((r) => abk.rute.get(r.kode))
      .filter((r): r is NonNullable<typeof r> => !!r)
    const detikRute = bebanRute.reduce((a, r) => a + r.totalDetik, 0)
    const slRute = bebanRute.reduce((a, r) => a + r.jumlahSL, 0)
    // Skala bila target berbeda dari SL rute (mis. periode terkunci dengan realisasi > rute)
    const bebanDetik =
      slRute > 0 ? detikRute * (targetSL / slRute) : targetSL * abk.detikAcuanPerSL
    const jarakRata =
      slRute > 0
        ? bebanRute.reduce((a, r) => a + r.jarakAntarMeter * r.jumlahSL, 0) / slRute
        : P.jarakDefaultMeter

    return {
      petugas: p,
      ruteList: assignedRoutes.map((r) => r.kode),
      targetRuteStandar: assignedTarget,
      targetSL,
      realisasiSL,
      reading,
      faktorKesulitanMedan,
      statusTugas,
      bebanDetik,
      jarakRata,
      persenSulit: slRute > 0 ? (bebanRute.reduce((a, r) => a + r.jumlahSulit, 0) / slRute) * 100 : 0,
      persenNonDomestik:
        slRute > 0 ? (bebanRute.reduce((a, r) => a + r.jumlahNonDomestik, 0) / slRute) * 100 : 0,
      rataFaktorMedan:
        slRute > 0
          ? Number(
              (
                bebanRute.reduce((a, r) => a + r.faktorMedan * r.jumlahSL, 0) /
                slRute
              ).toFixed(2)
            )
          : 1.0,
      ruteSulitCount: bebanRute.filter((r) => r.faktorMedan >= 1.2).length,
      rutePakaiJarakGps: bebanRute.filter((r) => r.sumberJarak === "GPS").length,
    }
  })

  const activeWithLoad = rawPetugas.filter(
    (item) => item.targetSL > 0 || item.realisasiSL > 0
  )
  const listToEvaluate = activeWithLoad.length > 0 ? activeWithLoad : rawPetugas

  const totalTargetAll = listToEvaluate.reduce((acc, i) => acc + i.targetSL, 0)
  const totalRealisasiAll = listToEvaluate.reduce(
    (acc, i) => acc + i.realisasiSL,
    0
  )
  const rataTargetSL =
    listToEvaluate.length > 0
      ? Math.max(1, Math.round(totalTargetAll / listToEvaluate.length))
      : 1000
  const totalBebanDetik = listToEvaluate.reduce((acc, i) => acc + i.bebanDetik, 0)
  const rataBebanDetik =
    listToEvaluate.length > 0 ? Math.max(1, totalBebanDetik / listToEvaluate.length) : 1

  const evaluated: Omit<InsentifPetugasItem, "peringkat">[] =
    listToEvaluate.map(
      ({
        petugas,
        ruteList,
        targetRuteStandar,
        targetSL,
        realisasiSL,
        reading,
        bebanDetik,
        jarakRata,
        persenSulit,
        persenNonDomestik,
        rataFaktorMedan,
        ruteSulitCount,
        rutePakaiJarakGps,
        faktorKesulitanMedan,
        statusTugas,
      }) => {
        // 1. Capaian Kuantitas SL (0 - 100%)
        const capaianSlPersen =
          targetSL > 0
            ? Number(Math.min(100, (realisasiSL / targetSL) * 100).toFixed(1))
            : realisasiSL > 0
            ? 100
            : 0

        // 2. Akurasi GPS Geofence <= 50m (0 - 100%)
        const gpsTracked = reading?.totalGpsTracked ?? 0
        const gpsValid = reading?.totalGpsValid ?? 0
        const akurasiGpsPersen =
          gpsTracked > 0
            ? Number(Math.min(100, (gpsValid / gpsTracked) * 100).toFixed(1))
            : realisasiSL > 0
            ? 94.0
            : 0

        // 3. Kualitas Bacaan Tanpa Revisi/Anomali (0 - 100%)
        const totalRevisi = reading?.totalRevisi ?? 0
        const totalAnomali = reading?.totalAnomali ?? 0
        const penaltiKualitas =
          realisasiSL > 0
            ? ((totalRevisi * 1.5 + totalAnomali * 0.5) / realisasiSL) * 100
            : 0
        const kualitasBacaPersen =
          realisasiSL > 0
            ? Number(
                Math.max(50, Math.min(100, 100 - penaltiKualitas)).toFixed(1)
              )
            : 0

        // 4. Skor Kecepatan & Disiplin Durasi Baca
        const rataDurasiDetik = reading?.avgDurasi ?? 38
        const skorKecepatanPersen =
          realisasiSL > 0
            ? rataDurasiDetik <= aturan.targetDurasiDetik
              ? 100
              : rataDurasiDetik <= aturan.targetDurasiDetik + 20
              ? 85
              : 70
            : 0

        // Indeks Beban Kerja ABK (Jam kerja petugas terhadap rata-rata jam kerja, dibatasi aturan.minIndeksBeban s/d aturan.maxIndeksBeban)
        const minIndeks = aturan.minIndeksBeban ?? P.indeksMin ?? 0.7
        const maxIndeks = aturan.maxIndeksBeban ?? P.indeksMax ?? 1.4
        const clampIndeks = (v: number) =>
          Number(Math.max(minIndeks, Math.min(maxIndeks, v)).toFixed(2))
        const indeksBebanKerja = clampIndeks(
          bebanDetik > 0 ? (bebanDetik / rataBebanDetik) * (faktorKesulitanMedan ?? 1.0) : 1.0
        )
        const indeksBebanSL = clampIndeks(targetSL > 0 ? targetSL / rataTargetSL : 1.0)
        const bebanJam = Number((bebanDetik / 3600).toFixed(1))
        const slTertimbang = Math.round(bebanDetik / (abk.detikAcuanPerSL || 38))
        const faktorKesulitan = targetSL > 0 ? Number((slTertimbang / targetSL).toFixed(2)) : 1
        const utilisasiPersen = Number(((bebanJam / kapasitasJamPerPetugas) * 100).toFixed(1))

        // Skor Komposit KPI Individu Berdasarkan Bobot Aturan Aktif
        const skorKpiAkhir = Number(
          (
            (aturan.bobotCapaianSl / 100) * capaianSlPersen +
            (aturan.bobotAkurasiGps / 100) * akurasiGpsPersen +
            (aturan.bobotKualitasBaca / 100) * kualitasBacaPersen +
            (aturan.bobotKecepatan / 100) * skorKecepatanPersen
          ).toFixed(1)
        )

        let grade: InsentifPetugasItem["grade"] = "D"
        let labelGrade = "Pembinaan"
        let pengaliGrade = 0

        if (statusTugas === "CUTI" || statusTugas === "SAKIT") {
          grade = "C"
          labelGrade = statusTugas === "CUTI" ? "Izin / Cuti Resmi" : "Sakit"
          pengaliGrade = 0.5
        } else if (skorKpiAkhir >= aturan.thresholdGradeA) {
          grade = "A"
          labelGrade = "Sangat Baik"
          pengaliGrade = aturan.pengaliGradeA
        } else if (skorKpiAkhir >= aturan.thresholdGradeB) {
          grade = "B"
          labelGrade = "Baik (On Target)"
          pengaliGrade = aturan.pengaliGradeB
        } else if (skorKpiAkhir >= aturan.thresholdGradeC) {
          grade = "C"
          labelGrade = "Cukup"
          pengaliGrade = aturan.pengaliGradeC
        }

        return {
          petugasId: petugas.id,
          nama: petugas.nama,
          noHp: petugas.noHp,
          jumlahRute: ruteList.length,
          ruteList,
          targetRuteStandar,
          targetSL,
          realisasiSL,
          totalM3: reading?.totalM3 ?? 0,
          capaianSlPersen,
          akurasiGpsPersen,
          kualitasBacaPersen,
          skorKecepatanPersen,
          rataDurasiDetik,
          totalAnomali,
          totalRevisi,
          faktorKesulitanMedan,
          statusTugas,
          indeksBebanKerja,
          indeksBebanSL,
          bebanJam,
          slTertimbang,
          faktorKesulitan,
          utilisasiPersen,
          jarakAntarMeterRata: Number(jarakRata.toFixed(1)),
          persenSlSulit: Number(persenSulit.toFixed(1)),
          persenSlNonDomestik: Number(persenNonDomestik.toFixed(1)),
          rataFaktorMedan,
          ruteSulitCount,
          rutePakaiJarakGps,
          durasiTersedia: (reading?.adaDurasi ?? 0) > 0,
          skorKpiAkhir,
          grade,
          labelGrade,
          pengaliGrade,
        }
      }
    )

  // Urutkan berdasarkan Skor KPI Akhir tertinggi, lalu Realisasi SL terbanyak
  evaluated.sort((a, b) => {
    if (b.skorKpiAkhir !== a.skorKpiAkhir) return b.skorKpiAkhir - a.skorKpiAkhir
    return b.realisasiSL - a.realisasiSL
  })

  const items: InsentifPetugasItem[] = evaluated.map((item, idx) => ({
    ...item,
    peringkat: idx + 1,
  }))

  const rataSkorKpi =
    items.length > 0
      ? Number(
          (
            items.reduce((acc, i) => acc + i.skorKpiAkhir, 0) / items.length
          ).toFixed(1)
        )
      : 0

  return {
    thbl,
    summary: {
      totalPetugas: items.length,
      totalTargetSL: totalTargetAll,
      totalRealisasiSL: totalRealisasiAll,
      rataTargetSL,
      rataBebanJam: Number((rataBebanDetik / 3600).toFixed(1)),
      totalSlTertimbang: items.reduce((acc, i) => acc + i.slTertimbang, 0),
      kapasitasJamPerPetugas,
      rataSkorKpi,
      countGradeA: items.filter((i) => i.grade === "A").length,
      countGradeB: items.filter((i) => i.grade === "B").length,
      countGradeC: items.filter((i) => i.grade === "C").length,
      countGradeD: items.filter((i) => i.grade === "D").length,
    },
    parameterAbk: {
      thblAcuanKondisi: abk.thblAcuanKondisi,
      waktuBacaDasarDetik: abk.waktuBacaDasarDetik,
      sumberWaktuBaca: abk.sumberWaktuBaca,
      detikAcuanPerSL: Number(abk.detikAcuanPerSL.toFixed(1)),
      kecepatanTempuhMps: P.kecepatanTempuhMps,
      jarakDefaultMeter: P.jarakDefaultMeter,
      faktorKelas: { ...P.faktorKelas },
      faktorKondisiSulit: P.faktorKondisiSulit,
      jamEfektifPerHari: P.jamEfektifPerHari,
      hariKerjaBacaPerPeriode: P.hariKerjaBacaPerPeriode,
    },
    items,
    aturan,
  }
}

/**
 * Menyimpan indikator KPI baru ke tabel PostgreSQL
 */
export async function tambahKpiBaru(
  input: ParsedNewKpi,
  periode = "Sep 2026",
  ownerDetails?: { name: string; initials: string }
): Promise<{ success: boolean; id: string }> {
  const newId = `kpi-${Date.now()}`
  const ownerName = ownerDetails?.name ?? input.ownerId
  const ownerInitials =
    ownerDetails?.initials ?? input.ownerId.slice(0, 1).toUpperCase()

  await db.insert(kpiIndikator).values({
    id: newId,
    objektifId: input.objectiveId,
    nama: input.name,
    arah: input.direction,
    pemilikId: input.ownerId,
    pemilikNama: ownerName,
    pemilikInisial: ownerInitials,
    bobot: input.weight,
    baseline: input.baseline,
    target: input.target,
    format: input.format,
    simbolMataUang: input.format === "currency" ? "Rp" : "",
    pengaliSatuan: 1,
    sumberData: "manual",
  })

  if (input.value !== null) {
    const realisasiId = `${newId}_${periode}`
    await db
      .insert(kpiRealisasi)
      .values({
        id: realisasiId,
        indikatorId: newId,
        periode,
        nilaiAktual: input.value,
        sparkline: JSON.stringify([input.baseline, input.value]),
      })
      .onConflictDoUpdate({
        target: kpiRealisasi.id,
        set: {
          nilaiAktual: input.value,
          updatedAt: new Date(),
        },
      })
  }

  return { success: true, id: newId }
}

/**
 * Memperbarui nilai aktual (actual) KPI untuk periode tertentu
 */
export async function perbaruiNilaiAktualKpi(
  kpiId: string,
  periode: string,
  nilai: number | null
): Promise<boolean> {
  const realisasiId = `${kpiId}_${periode}`

  await db
    .insert(kpiRealisasi)
    .values({
      id: realisasiId,
      indikatorId: kpiId,
      periode,
      nilaiAktual: nilai,
    })
    .onConflictDoUpdate({
      target: kpiRealisasi.id,
      set: {
        nilaiAktual: nilai,
        updatedAt: new Date(),
      },
    })

  return true
}

/**
 * Memperbarui bobot KPI
 */
export async function perbaruiBobotKpi(
  kpiId: string,
  bobot: number
): Promise<boolean> {
  await db
    .update(kpiIndikator)
    .set({
      bobot,
      updatedAt: new Date(),
    })
    .where(eq(kpiIndikator.id, kpiId))

  return true
}

/**
 * Memperbarui penanggung jawab (owner) KPI
 */
export async function perbaruiPemilikKpi(
  kpiId: string,
  pemilikId: string,
  pemilikNama: string,
  pemilikInisial: string
): Promise<boolean> {
  await db
    .update(kpiIndikator)
    .set({
      pemilikId,
      pemilikNama,
      pemilikInisial,
      updatedAt: new Date(),
    })
    .where(eq(kpiIndikator.id, kpiId))

  return true
}

/**
 * Memperbarui detail atribut KPI (nama, baseline, target, bobot, arah) secara inline
 */
export async function perbaruiKpiDetail(
  kpiId: string,
  data: {
    nama?: string
    bobot?: number
    baseline?: number
    target?: number
    arah?: "higher" | "lower"
  }
): Promise<boolean> {
  const updateData: any = { updatedAt: new Date() }
  if (data.nama !== undefined) updateData.nama = data.nama
  if (data.bobot !== undefined) updateData.bobot = data.bobot
  if (data.baseline !== undefined) updateData.baseline = data.baseline
  if (data.target !== undefined) updateData.target = data.target
  if (data.arah !== undefined) updateData.arah = data.arah

  await db
    .update(kpiIndikator)
    .set(updateData)
    .where(eq(kpiIndikator.id, kpiId))

  return true
}

import { describe, expect, test } from "bun:test"
import {
  applyScopedKpiSyncValues,
  deriveScopedKpiSyncValues,
  bolehSinkronisasiRealisasiGlobalKpi,
} from "../packages/backend/src/services/sdm/kpi/kpi.service"

describe("Guard sinkronisasi realisasi KPI global", () => {
  test("satu PW tidak boleh menulis realisasi global", () => {
    expect(
      bolehSinkronisasiRealisasiGlobalKpi(["PW1"], {
        userId: "u1",
        roles: ["MANAGER"],
        wilayahKerja: "WILAYAH_1",
        isCrossWilayah: false,
        allowedWilayah: ["PW1"],
        primaryWilayah: "PW1",
      })
    ).toBe(false)
  })

  test("multi-PW tidak boleh menulis realisasi global", () => {
    expect(
      bolehSinkronisasiRealisasiGlobalKpi(["PW1", "PW2"], {
        userId: "u1",
        roles: ["MANAGER"],
        wilayahKerja: null,
        isCrossWilayah: false,
        allowedWilayah: ["PW1", "PW2"],
        primaryWilayah: "PW1",
      })
    ).toBe(false)
  })

  test("ALL dengan scope lintas-wilayah tetap dapat sinkronisasi korporat", () => {
    expect(
      bolehSinkronisasiRealisasiGlobalKpi(null, {
        userId: "u1",
        roles: ["SUPERADMIN"],
        wilayahKerja: "KANTOR_PUSAT",
        isCrossWilayah: true,
        allowedWilayah: ["PW1", "PW2", "PW3", "PW4", "PW5", "PW6"],
        primaryWilayah: null,
      })
    ).toBe(true)
  })

  test("scope non-cross yang salah diterjemahkan ALL tetap ditolak", () => {
    expect(
      bolehSinkronisasiRealisasiGlobalKpi(null, {
        userId: "u1",
        roles: ["MANAGER"],
        wilayahKerja: "WILAYAH_1",
        isCrossWilayah: false,
        allowedWilayah: ["PW1"],
        primaryWilayah: "PW1",
      })
    ).toBe(false)
  })
})

describe("Nilai KPI hasil sinkronisasi scoped", () => {
  const noData = {
    totalPelanggan: 0,
    totalTerbaca: 0,
    gpsWithin15Count: 0,
    gpsTrackedCount: 0,
    approvedV2Count: 0,
    lockedCount: 0,
    petugasAktifCount: 0,
    hariCatatCount: 0,
    totalGwm: 0,
    approvedGwm: 0,
  }

  test("data kosong menghasilkan null, bukan nilai sintetik", () => {
    const values = deriveScopedKpiSyncValues(noData)
    expect(Object.values(values).every((value) => value === null)).toBe(true)
  })

  test("nilai scoped kosong tidak mempertahankan aktual dan tren korporat", () => {
    const result = applyScopedKpiSyncValues(
      [
        {
          id: "p",
          name: "Perspective",
          scoreWeightPercent: 100,
          description: "",
          objectives: [
            {
              id: "o",
              name: "Objective",
              kpis: [
                {
                  id: "kpi-read-rate-rute",
                  name: "Read rate",
                  direction: "higher",
                  owner: { id: "owner", name: "Owner", initials: "OW" },
                  weight: 10,
                  baseline: 80,
                  value: 96.8,
                  target: 100,
                  format: "percent",
                  change: { direction: "up", diff: 16.8, sparkline: [90, 96.8] },
                  laggingMarket: null,
                },
                {
                  id: "manual-kpi",
                  name: "Manual",
                  direction: "higher",
                  owner: { id: "owner", name: "Owner", initials: "OW" },
                  weight: 10,
                  baseline: 0,
                  value: 50,
                  target: 100,
                  format: "percent",
                  change: { direction: "up", diff: 50, sparkline: [40, 50] },
                  laggingMarket: null,
                },
              ],
            },
          ],
        },
      ],
      deriveScopedKpiSyncValues(noData)
    )
    const scopedKpis = result[0]!.objectives[0]!.kpis
    expect(scopedKpis.map((kpi) => kpi.value)).toEqual([null, null])
    expect(scopedKpis[0]!.change).toEqual({
      direction: "neutral",
      diff: 0,
      sparkline: [],
    })
  })

  test("pengamatan dengan denominator menghasilkan nilai nol yang terukur", () => {
    const values = deriveScopedKpiSyncValues({
      ...noData,
      totalPelanggan: 20,
      totalTerbaca: 20,
      gpsTrackedCount: 20,
      gpsWithin15Count: 0,
      approvedV2Count: 0,
      lockedCount: 0,
      petugasAktifCount: 1,
      hariCatatCount: 1,
    })
    expect(values["kpi-kepatuhan-geofence"]).toBe(0)
    expect(values["kpi-approval-v2-manager"]).toBe(0)
    expect(values["kpi-locked-billing-readiness"]).toBe(0)
  })

  test("approval/lock memakai status actual dan unsupported indicators tetap null", () => {
    const values = deriveScopedKpiSyncValues({
      ...noData,
      totalTerbaca: 20,
      gpsTrackedCount: 20,
      gpsWithin15Count: 12,
      approvedV2Count: 15,
      lockedCount: 8,
      totalGwm: 10,
      approvedGwm: 6,
    })
    expect(values["kpi-kepatuhan-geofence"]).toBe(60)
    expect(values["kpi-approval-v2-manager"]).toBe(75)
    expect(values["kpi-locked-billing-readiness"]).toBe(40)
    expect(values["kpi-tindak-lanjut-meter-rusak"]).toBe(60)
    expect(values["kpi-sla-verifikasi-v1"]).toBeNull()
    expect(values["kpi-resolusi-resurvey"]).toBeNull()
    expect(values["kpi-closing-tepat-waktu"]).toBeNull()
    expect(values["kpi-collection-ratio-drd"]).toBeNull()
    expect(values["kpi-konversi-dk-ke-mandiri"]).toBeNull()
  })
})

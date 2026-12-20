import { describe, expect, it } from "bun:test";
import {
  parseGisMonitoringResponse,
  type GisPointItem,
} from "./gis-monitoring-response";

const summary = {
  totalTitik: 0,
  tercatat: 0,
  belumTercatat: 0,
  anomali: 0,
  geofenceAlert: 0,
};

describe("parseGisMonitoringResponse", () => {
  it("accepts a valid empty response without inventing map points", () => {
    expect(
      parseGisMonitoringResponse({
        success: true,
        data: { items: [], summary },
      }),
    ).toEqual({ items: [], summary });
  });

  it("surfaces API errors instead of treating them as empty data", () => {
    expect(() =>
      parseGisMonitoringResponse({
        success: false,
        error: "Wilayah tidak diizinkan",
      }),
    ).toThrow("Wilayah tidak diizinkan");
  });

  it("accepts valid customer points and their coordinates", () => {
    const point: GisPointItem = {
      nolg: "00A00101132",
      nama: "Pelanggan",
      alamat: null,
      tarifKode: "A1",
      ruteKode: "CC208",
      pelangganCoord: [107.6, -6.9],
      caterCoord: null,
      jarakMeter: null,
      isGeofenceAlert: false,
      isTercatat: false,
      isAnomali: false,
      stml: null,
      stma: null,
      pakaiM3: null,
      ketCatat: "BELUM_DIBACA",
      statusVerifikasi: "BELUM_DIBACA",
      fotoMeterUrl: null,
      petugasId: null,
      namaPetugas: "—",
      tglCatat: null,
    };

    expect(
      parseGisMonitoringResponse({
        success: true,
        data: { items: [point], summary: { ...summary, totalTitik: 1 } },
      }).items,
    ).toEqual([point]);
  });

  it("rejects malformed success payloads", () => {
    expect(() =>
      parseGisMonitoringResponse({
        success: true,
        data: { items: [], summary: { ...summary, totalTitik: "0" } },
      }),
    ).toThrow("Format data pemetaan dari server tidak valid.");
  });
});

import { describe, expect, it } from "bun:test";
import { turunkanBaris } from "./turunan-baris";
import type { BarisVerifikasi } from "../types";

describe("turunkanBaris", () => {
  it("uses final approval for the V3 row stage and falls back to actual usage", () => {
    const row: BarisVerifikasi = {
      id: "cater-202611-00000000001",
      isVerified: true,
      pemakaian: 17,
      pemakaianTagihVerif: null,
      pembacaan: {
        standAkhir: 117,
        pemakaianM3: 17,
      },
    };

    const result = turunkanBaris(row);

    expect(result.tahap).toBe("V3");
    expect(result.hasilTagihan).toBe(17);
  });

  it("keeps a self-verified reading distinct from V3", () => {
    const row: BarisVerifikasi = {
      id: "cater-202611-00000000002",
      isVerified: true,
      laporanMandiriTerverifikasi: true,
    };

    expect(turunkanBaris(row).tahap).toBe("TERVERIFIKASI");
  });
});

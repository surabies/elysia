import { afterEach, describe, expect, it } from "bun:test"
import { cariPelanggan, kirimPengaduan } from "./api"
import { samarkanNamaPublik, samarkanNomorLangganan } from "./format"

const originalFetch = globalThis.fetch

afterEach(() => {
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: originalFetch,
  })
})

describe("sensor identitas publik", () => {
  it("menyamarkan nama dan nomor pelanggan tanpa membuka seluruh identitas", () => {
    expect(samarkanNamaPublik("Ahmad Dani")).toBe("AXXXXX DXXXXX")
    expect(samarkanNomorLangganan("00401700010")).toBe("004XXXXX010")
    expect(samarkanNomorLangganan("00904620080")).toBe("009XXXXX080")
  })
})

describe("cariPelanggan", () => {
  it("checks report status with the subscriber number alone", async () => {
    let requestUrl = ""
    let requestInit: RequestInit | undefined
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: async (input: RequestInfo | URL, init?: RequestInit) => {
        requestUrl = String(input)
        requestInit = init
        return Response.json({
          success: true,
          data: {
            pelanggan: {
              nolg: "00401700010",
              nama: "Pelanggan Uji",
              alamat: "Bandung",
              status: "AKTIF",
            },
            thbl: 202612,
            laporan: null,
          },
        })
      },
    })

    const hasil = await cariPelanggan("00401700010", 202612)

    expect(requestUrl).toBe(
      "/api/cater/mandiri/public/status/00401700010?thbl=202612&includeCustomer=true"
    )
    expect(requestInit).toBeUndefined()
    expect(hasil).toMatchObject({
      nomorLangganan: "00401700010",
      nama: "Pelanggan Uji",
      alamat: "Bandung",
      status: "AKTIF",
    })
  })
})

describe("kirimPengaduan", () => {
  it("sends the required idempotency key and coordinates using the public API schema", async () => {
    let requestBody = ""
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: async (_input: RequestInfo | URL, init?: RequestInit) => {
        requestBody = String(init?.body)
        return Response.json({
          success: true,
          data: {
            nomorTiket: "TKT-20261222-0001",
            targetSelesaiAt: null,
          },
        })
      },
    })

    await kirimPengaduan({
      clientRequestId: "test-request-123",
      klasifikasi: "BUKAN_NILAI_TAGIHAN_REKENING",
      jenis: "BOCOR_PIPA_DINAS",
      deskripsi: "Terjadi kebocoran pipa di depan rumah.",
      pelapor: "Pelanggan Uji",
      kontakPelapor: "081234567890",
      koordinat: { lat: -6.9, lng: 107.6 },
    })

    expect(JSON.parse(requestBody)).toMatchObject({
      clientRequestId: "test-request-123",
      klasifikasi: "BUKAN_NILAI_TAGIHAN_REKENING",
      koordinat: { x: 107.6, y: -6.9 },
    })
    expect(JSON.parse(requestBody)).not.toHaveProperty("lokasiGps")
  })
})

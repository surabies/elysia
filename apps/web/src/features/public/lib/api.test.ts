import { afterEach, describe, expect, it } from "bun:test"
import { cariPelanggan } from "./api"

const originalFetch = globalThis.fetch

afterEach(() => {
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: originalFetch,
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

    await cariPelanggan("00401700010", 202612)

    expect(requestUrl).toBe(
      "/api/cater/mandiri/public/status/00401700010?thbl=202612&includeCustomer=true"
    )
    expect(requestInit).toBeUndefined()
  })
})

import { describe, expect, test } from "bun:test"
import { getWilayahScopeDisplay } from "../apps/web/src/features/pengaturan/pengaturan/wilayah-scope-display"

describe("Scope wilayah pada profil akun", () => {
  test("menampilkan scope PW1 resmi dari server", () => {
    expect(
      getWilayahScopeDisplay({
        isCrossWilayah: false,
        allowedWilayah: ["PW1"],
      })
    ).toEqual({
      profileValue: "WILAYAH_1",
      label: "Scope data: PW1",
    })
  })

  test("tidak mengubah scope multi-wilayah atau lintas wilayah menjadi PW1", () => {
    expect(
      getWilayahScopeDisplay({
        isCrossWilayah: false,
        allowedWilayah: ["PW2", "PW4"],
      })
    ).toEqual({
      profileValue: "MULTI_WILAYAH",
      label: "Scope data: PW2, PW4",
    })
    expect(
      getWilayahScopeDisplay({
        isCrossWilayah: true,
        allowedWilayah: ["PW1", "PW2"],
      }).profileValue
    ).toBe("KANTOR_PUSAT")
  })

  test("scope hilang fail-closed dan tidak mengklaim default wilayah", () => {
    expect(getWilayahScopeDisplay()).toEqual({
      profileValue: "TANPA_PENUGASAN",
      label: "Scope wilayah tidak tersedia",
    })
  })
})

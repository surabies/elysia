import type { WilayahPelayananId } from "./types"

export interface WilayahScopeDisplayInput {
  isCrossWilayah: boolean
  allowedWilayah: readonly string[]
}

export function getWilayahScopeDisplay(scope?: WilayahScopeDisplayInput): {
  profileValue: WilayahPelayananId
  label: string
} {
  if (!scope) {
    return {
      profileValue: "TANPA_PENUGASAN",
      label: "Scope wilayah tidak tersedia",
    }
  }
  if (scope.isCrossWilayah) {
    return {
      profileValue: "KANTOR_PUSAT",
      label: "Lintas wilayah (otorisasi akun)",
    }
  }

  const allowed = [...new Set(scope.allowedWilayah)]
  if (allowed.length === 0) {
    return {
      profileValue: "TANPA_PENUGASAN",
      label: "Belum ada penugasan wilayah",
    }
  }
  if (allowed.length > 1) {
    return {
      profileValue: "MULTI_WILAYAH",
      label: `Scope data: ${allowed.join(", ")}`,
    }
  }

  const code = allowed[0]
  if (!code) {
    return {
      profileValue: "TANPA_PENUGASAN",
      label: "Kode scope wilayah tidak dikenali",
    }
  }
  if (/^PW[1-9][0-9]*$/.test(code)) {
    return {
      profileValue: `WILAYAH_${code.slice(2)}` as WilayahPelayananId,
      label: `Scope data: ${code}`,
    }
  }
  return {
    profileValue: `WILAYAH_${code}` as WilayahPelayananId,
    label: `Scope data: ${code}`,
  }
}

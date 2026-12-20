import { describe, expect, test } from "bun:test"
import {
  assertBroadcastGlobalMutationAllowed,
  assertBroadcastReadableInScope,
} from "../packages/backend/src/services/core/broadcast/broadcast-scope"
import { assertScopedRecordAccess } from "../packages/backend/src/lib/auth/wilayah-scope"
import type { WilayahScopeContext } from "../packages/types/src/wilayah-pelayanan"

const pw1Scope: WilayahScopeContext = {
  userId: "test-user",
  roles: ["MANAGER"],
  wilayahKerja: "WILAYAH_1",
  isCrossWilayah: false,
  allowedWilayah: ["PW1"],
  primaryWilayah: "PW1",
}

describe("Akses detail siaran berdasarkan scope", () => {
  test("baris global tanpa PW dapat dibaca seperti pada daftar", () => {
    expect(() => assertBroadcastReadableInScope(pw1Scope, null)).not.toThrow()
    expect(() => assertBroadcastReadableInScope(pw1Scope, undefined)).not.toThrow()
  })

  test("baris global tetap tidak dapat dimutasi oleh scope PW", () => {
    expect(() => assertScopedRecordAccess(pw1Scope, null, "Siaran")).toThrow()
  })

  test("baris per-PW hanya dapat dibaca dalam scope yang diizinkan", () => {
    expect(() => assertBroadcastReadableInScope(pw1Scope, "PW1")).not.toThrow()
    expect(() => assertBroadcastReadableInScope(pw1Scope, "PW2")).toThrow()
  })
})

describe("Akses mutasi konten broadcast global", () => {
  test("menolak mutasi konten landing global untuk scope satu PW", () => {
    expect(() =>
      assertBroadcastGlobalMutationAllowed(pw1Scope, "broadcast.landing.update")
    ).toThrow()
  })

  test("mengizinkan mutasi konten landing global untuk pengguna lintas wilayah", () => {
    const hqScope: WilayahScopeContext = {
      ...pw1Scope,
      wilayahKerja: "KANTOR_PUSAT",
      isCrossWilayah: true,
      allowedWilayah: ["PW1", "PW2", "PW3", "PW4", "PW5", "PW6"],
    }
    expect(() =>
      assertBroadcastGlobalMutationAllowed(hqScope, "broadcast.landing.update")
    ).not.toThrow()
  })
})

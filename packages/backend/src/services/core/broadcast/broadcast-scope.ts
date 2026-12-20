import { assertScopedRecordAccess } from "@cater/backend/lib/auth/wilayah-scope"
import type { WilayahScopeContext } from "@cater/types"

export function assertBroadcastReadableInScope(
  scope: WilayahScopeContext | undefined,
  wilayahPelayananKode: string | null | undefined
): void {
  if (wilayahPelayananKode == null) return
  assertScopedRecordAccess(
    scope,
    wilayahPelayananKode,
    "Siaran",
    "broadcast.detail"
  )
}

export function assertBroadcastGlobalMutationAllowed(
  scope: WilayahScopeContext | undefined,
  contextLabel = "broadcast.global.update"
): void {
  assertScopedRecordAccess(
    scope,
    null,
    "Konten global",
    contextLabel
  )
}

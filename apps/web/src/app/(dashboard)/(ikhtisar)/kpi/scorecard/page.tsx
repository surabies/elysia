import type { Metadata } from "next"
import { KpiCorporateScorecardView } from "@/features/dashboard/kpi"
import {
  dapatkanPerspektifScorecard,
  dapatkanDaftarPemilikKpi,
} from "@/server/services/kpi/kpi.service"
import { auth } from "@/lib/auth/index"
import { cookies } from "next/headers"
import {
  applyWilayahSelection,
  resolveScopedWilayahList,
} from "@cater/backend/lib/auth/wilayah-scope"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Balanced Scorecard Perusahaan (M2C) | Tirtawening",
  description:
    "Executive Balanced Scorecard, 4 perspektif kinerja unit berbasis data transaksi riil sistem.",
}

export default async function KpiCorporateScorecardPage() {
  const [session, cookieStore] = await Promise.all([auth(), cookies()])
  if (!session?.user) redirect("/login")
  const scope = applyWilayahSelection(
    session.user.wilayahScope,
    cookieStore.get("cater_pw")?.value,
  )
  const [initialPerspectives, initialOwners] = await Promise.all([
    dapatkanPerspektifScorecard("Nov 2026", { scope }),
    dapatkanDaftarPemilikKpi({ scope }),
  ])

  return (
    <div className="h-full w-full flex-1 min-h-0 flex flex-col overflow-hidden p-3.5 sm:p-4">
      <KpiCorporateScorecardView
        initialPerspectives={initialPerspectives}
        initialOwners={initialOwners}
        initialPeriod="Nov 2026"
        isScoped={resolveScopedWilayahList(scope) !== null}
      />
    </div>
  )
}

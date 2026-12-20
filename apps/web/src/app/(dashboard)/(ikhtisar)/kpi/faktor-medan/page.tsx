import type { Metadata } from "next"
import { KpiScorecardView } from "@/features/dashboard/kpi"
import { dapatkanPerspektifScorecard } from "@/server/services/kpi/kpi.service"
import { auth } from "@/lib/auth/index"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { applyWilayahSelection } from "@cater/backend/lib/auth/wilayah-scope"

export const metadata: Metadata = {
  title: "Konfigurasi Faktor Medan Rute (ABK) | KPI M2C Tirtawening",
  description:
    "Manajemen klasifikasi topografi lereng/tebing, moda akses, dan faktor medan pembobotan beban kerja 125 rute catat meter.",
}

export default async function KpiFaktorMedanPage() {
  const [session, cookieStore] = await Promise.all([auth(), cookies()])
  if (!session?.user) redirect("/login")
  const scope = applyWilayahSelection(
    session.user.wilayahScope,
    cookieStore.get("cater_pw")?.value,
  )
  const initialPerspectives = await dapatkanPerspektifScorecard("Nov 2026", {
    scope,
  })
  return (
    <KpiScorecardView
      initialPerspectives={initialPerspectives}
      initialPeriod="Nov 2026"
      initialTab="medan"
    />
  )
}

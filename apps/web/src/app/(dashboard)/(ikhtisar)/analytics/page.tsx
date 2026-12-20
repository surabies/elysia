import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { applyWilayahSelection } from "@cater/backend/lib/auth/wilayah-scope";
import { auth } from "@/lib/auth/index";
import { analyticsService } from "@/server/services/dashboard/analytics.service";
import { AnalyticsDashboard } from "@/features/dashboard/analytics";

export const metadata: Metadata = {
  title: "Analytics & Observabilitas Operasional — PDAM Tirtawening",
  description:
    "Pusat metrik performa, time-series pembacaan meter, distribusi kubikasi, dan produktivitas petugas.",
};

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const [session, cookieStore] = await Promise.all([auth(), cookies()]);
  if (!session?.user) redirect("/login");
  const scope = applyWilayahSelection(
    session.user.wilayahScope,
    cookieStore.get("cater_pw")?.value,
  );

  const { periode: requestedPeriode } = await searchParams;
  const data = await analyticsService.getAnalyticsPageData(requestedPeriode, {
    scope,
  });

  return <AnalyticsDashboard data={data} generatedAt={new Date()} />;
}

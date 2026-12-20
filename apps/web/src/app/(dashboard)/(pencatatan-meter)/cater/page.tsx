import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { applyWilayahSelection } from "@cater/backend/lib/auth/wilayah-scope";
import { auth } from "@/lib/auth/index";
import { caterProgressService } from "@/server/services/cater/cater-progress.service";
import { caterKueriService } from "@/server/services/cater/cater-kueri.service";
import { closingService } from "@/server/services/closing/closing.service";
import { dashboardService } from "@/server/services/dashboard/dashboard.service";
import { MonitoringBacaMeter } from "@/features/cater-monitoring";

export const metadata = {
  title: "Monitoring Baca | PDAM Tirtawening",
  description: "Monitoring operasional rute dan riwayat sesi harian pencatat meter.",
};

export default async function CaterPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const [session, cookieStore, { periode: requestedPeriode }] = await Promise.all([
    auth(),
    cookies(),
    searchParams,
  ]);
  if (!session?.user) redirect("/login");

  const scope = applyWilayahSelection(
    session.user.wilayahScope,
    cookieStore.get("cater_pw")?.value,
  );

  const [periodeInfo, availablePeriods] = await Promise.all([
    closingService.getPeriodeKerja().catch(() => null),
    dashboardService.getAvailablePeriods().catch(() => []),
  ]);

  const activeThbl =
    requestedPeriode && /^\d{6}$/.test(requestedPeriode)
      ? requestedPeriode
      : periodeInfo?.periodeAktif || periodeInfo?.saranPeriode || "202611";

  const activeMonth = `${activeThbl.slice(0, 4)}-${activeThbl.slice(4)}`;

  const [stats, routes, initialRiwayatSesi, initialEkstrim, initialNol] = await Promise.all([
    caterKueriService.getStats(activeThbl, { scope }).catch(() => null),
    caterKueriService.getRoutes(500, 0, { scope }).catch(() => []),
    caterProgressService.getRiwayatSesiPetugas(activeThbl, { scope }).catch(() => []),
    caterProgressService.getIkhtisarEkstrim(activeThbl, 200, { scope }).catch(() => []),
    caterProgressService.getIkhtisarPemakaianNol(activeThbl, 200, { scope }).catch(() => []),
  ]);

  return (
    <MonitoringBacaMeter
      initialStats={stats}
      initialRoutes={routes}
      initialRiwayatSesi={initialRiwayatSesi}
      initialExtremeReadings={initialEkstrim as any}
      initialZeroReadings={initialNol as any}
      initialMonth={activeMonth}
      availablePeriods={availablePeriods}
    />
  );
}

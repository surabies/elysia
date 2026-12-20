import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { applyWilayahSelection } from '@cater/backend/lib/auth/wilayah-scope';
import { auth } from '@/lib/auth/index';
import { dashboardService } from '@/server/services/dashboard/dashboard.service';
import { closingService } from '@/server/services/closing/closing.service';
import { MonitoringKoreksiStand } from '@/features/dashboard/progres';

export const metadata: Metadata = {
  title: 'Koreksi Stand | PDAM Tirtawening',
  description:
    'Riwayat resmi penyesuaian angka meter, Meter Baru (MB), Muda Kembali, dan perubahan kubikasi dengan audit log',
};

export default async function KoreksiStandPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const [session, cookieStore, { periode: requestedPeriode }] =
    await Promise.all([auth(), cookies(), searchParams]);
  if (!session?.user) redirect('/login');

  const scope = applyWilayahSelection(
    session.user.wilayahScope,
    cookieStore.get('cater_pw')?.value,
  );
  const [periodeInfo, availablePeriods] = await Promise.all([
    closingService.getPeriodeKerja({ scope }).catch(() => null),
    dashboardService.getAvailablePeriods({ scope }).catch(() => []),
  ]);

  const activeThbl =
    requestedPeriode && /^\d{6}$/.test(requestedPeriode)
      ? requestedPeriode
      : periodeInfo?.periodeAktif || periodeInfo?.saranPeriode || '202611';

  return (
    <MonitoringKoreksiStand
      initialPeriode={activeThbl}
      availablePeriods={availablePeriods}
    />
  );
}

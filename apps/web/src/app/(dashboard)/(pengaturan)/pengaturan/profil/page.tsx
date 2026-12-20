import type { Metadata } from 'next';
import { PengaturanAkunView } from '@/features/dashboard/pengaturan';
import { auth } from '@/lib/auth/index';
import { getWilayahScopeDisplay } from '@/features/pengaturan/pengaturan/wilayah-scope-display';

export const metadata: Metadata = {
  title: 'Pengaturan Profil Akun & Operator | PERUMDA Tirtawening',
  description: 'Konfigurasi profil petugas, NPP, foto identitas avatar, penugasan wilayah pelayanan, dan kata sandi akun.',
};

export default async function PengaturanAkunPage() {
  const session = await auth();
  const scope = getWilayahScopeDisplay(
    session?.user?.wilayahScope
      ? {
          isCrossWilayah: session.user.wilayahScope.isCrossWilayah,
          allowedWilayah: session.user.wilayahScope.allowedWilayah,
        }
      : undefined,
  );
  return (
    <PengaturanAkunView
      initialWilayahValue={scope.profileValue}
      initialWilayahLabel={scope.label}
      initialRoles={session?.user?.roles ?? []}
    />
  );
}

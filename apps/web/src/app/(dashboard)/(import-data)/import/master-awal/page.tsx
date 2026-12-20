import type { Metadata } from 'next';
import { PageContainer } from '@/components/layout';
import { InitialMasterImport } from '@/features/pengaturan/pengaturan/components/InitialMasterImport';

export const metadata: Metadata = {
  title: 'Impor & Pembaruan Data Master',
  description:
    'Validasi, pratinjau, dan terapkan pembaruan master pelanggan, wilayah layanan, dan jaringan pipa GIS.',
};

export default function InitialMasterImportPage() {
  return (
    <PageContainer>
      <InitialMasterImport />
    </PageContainer>
  );
}

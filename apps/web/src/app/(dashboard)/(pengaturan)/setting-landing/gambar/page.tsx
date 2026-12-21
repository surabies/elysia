import type { Metadata } from 'next';
import { LandingImagesSettingsView } from '@/features/pengaturan/setting-landing';

export const metadata: Metadata = {
  title: 'Gambar Konten Landing Page | PERUMDA Tirtawening',
  description:
    'Kelola gambar bagian manfaat dan fitur utama pada halaman landing PERUMDA Tirtawening.',
};

export default function LandingImagesPage() {
  return <LandingImagesSettingsView />;
}

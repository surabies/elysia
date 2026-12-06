import type { Metadata } from 'next';
import { DaftarRuteView } from '@/features/dashboard/rute';

export const metadata: Metadata = {
  title: 'Daftar Rute | PDAM Tirtawening',
  description: 'Lihat rute terdaftar dan buat rute pencatatan baru.',
};

export default function DaftarRutePage() {
  return <DaftarRuteView />;
}

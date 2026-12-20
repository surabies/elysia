// features/dashboard/setting-landing/components/ProfilKontakView.tsx
// Halaman Mandiri Pengaturan Profil Perusahaan & Kantor Pelayanan Wilayah 1-6

'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { PageContainer } from '@/components/layout/page/PageContainer';
import { SettingLandingHeader } from './SettingLandingHeader';
import { TabPerusahaanProfil } from '@/features/dashboard/pengaturan/components/TabPerusahaanProfil';
import { assertCmsSaveResponsesSucceeded } from '../cms-save-response';
import type {
  ProfilPerusahaanData,
  KontakLayananData,
} from '@/types/pengaturan-konten';

const DEFAULT_PROFIL: ProfilPerusahaanData = {
  nama: 'PERUMDA Tirtawening Kota Bandung',
  singkatan: 'PERUMDA Tirtawening',
  tagline: 'Layanan Air Bersih & Sanitasi Berkelanjutan untuk Warga Kota Bandung',
  tentang:
    'PERUSAHAAN UMUM DAERAH TIRTAWENING KOTA BANDUNG adalah Badan Usaha Milik Daerah (BUMD) yang bertugas menyelenggarakan kemanfaatan umum di bidang penyediaan air minum dan pengelolaan air limbah bagi masyarakat Kota Bandung secara profesional, mandiri, dan berkeadilan sosial.',
  visi: 'Menjadi Perusahaan Air Minum yang Maju, Mandiri, dan Terpercaya dengan Pelayanan Prima bagi Warga Kota Bandung.',
  misi: [
    'Memberikan pelayanan air minum yang memenuhi standar kualitas kesehatan, kontinuitas aliran, dan kecukupan kuantitas.',
    'Meningkatkan cakupan layanan perpipaan secara merata bagi seluruh masyarakat Kota Bandung.',
    'Menerapkan tata kelola perusahaan yang baik (Good Corporate Governance) berbasis teknologi digital terintegrasi.',
    'Mendukung pelestarian sumber daya air baku dan lingkungan hidup berkelanjutan.',
  ],
  sejarah:
    'Bermula dari Stadswaterwerk Bandoeng yang didirikan pada masa pemerintahan Hindia Belanda tahun 1916, institusi ini bertransformasi menjadi Perusahaan Daerah Air Minum (PDAM) Kota Bandung pada tahun 1974, dan kini ditetapkan sebagai PERUMDA Tirtawening Kota Bandung berdasarkan Peraturan Daerah Kota Bandung.',
  alamatPusat: 'Jl. Badaksinga No. 10, Kel. Lebak Siliwangi, Kec. Coblong, Kota Bandung 40132',
  callCenter: '(022) 2509030 / (022) 2509032',
  whatsapp: '0811-200-0020',
  email: 'sekretariat@tirtawening.co.id',
  jamLayanan: 'Senin – Jumat: 08.00 – 15.00 WIB',
  website: 'https://tirtawening.co.id',
};

const DEFAULT_KONTAK: KontakLayananData = {
  kantorPusat: {
    alamat: 'Jl. Badaksinga No. 10, Kel. Lebak Siliwangi, Kec. Coblong, Kota Bandung 40132',
    callCenter: '(022) 2509030 / (022) 2509032',
    whatsapp: '0811-200-0020',
    email: 'sekretariat@tirtawening.co.id',
    jamLayanan: 'Senin – Jumat: 08.00 – 15.00 WIB',
  },
  kantorCabang: [],
  daruratPipa: 'Hubungi Call Center 24 Jam di (022) 2509030 atau lapor melalui menu Pengaduan Online.',
};

export function ProfilKontakView() {
  const router = useRouter();
  const [profil, setProfil] = React.useState<ProfilPerusahaanData>(DEFAULT_PROFIL);
  const [kontak, setKontak] = React.useState<KontakLayananData>(DEFAULT_KONTAK);
  const [sedangMenyimpan, setSedangMenyimpan] = React.useState(false);
  const [sedangMemuat, setSedangMemuat] = React.useState(true);
  const [gagalMemuat, setGagalMemuat] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState<{ title: string; desc: string; type?: 'success' | 'error' } | null>(null);

  React.useEffect(() => {
    let aktif = true;
    async function muatData() {
      try {
        const res = await fetch('/api/pengaturan');
        if (!res.ok) {
          throw new Error(`Pengaturan request failed with status ${res.status}`);
        }
        const json = await res.json();
        if (
          !json.success ||
          !json.data?.profilPerusahaan ||
          !json.data?.kontakLayanan
        ) {
          throw new Error('Respons pengaturan profil dan kontak tidak valid.');
        }
        if (aktif) {
          setProfil(json.data.profilPerusahaan);
          setKontak(json.data.kontakLayanan);
          setGagalMemuat(false);
        }
      } catch (err) {
        console.warn('[PROFIL_KONTAK_VIEW] Gagal mengambil konfigurasi backend:', err);
        if (aktif) setGagalMemuat(true);
      } finally {
        if (aktif) setSedangMemuat(false);
      }
    }
    muatData();
    return () => {
      aktif = false;
    };
  }, []);

  const triggerToast = (title: string, desc: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ title, desc, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleSimpan = async () => {
    if (sedangMemuat || gagalMemuat) return;
    setSedangMenyimpan(true);
    try {
      const items = [
        { kunci: 'profil_perusahaan', nilai: profil, kategori: 'cms' },
        { kunci: 'kontak_layanan', nilai: kontak, kategori: 'cms' },
      ];

      const responses = await Promise.all(
        items.map((item) =>
          fetch('/api/pengaturan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item),
          })
        )
      );
      await assertCmsSaveResponsesSucceeded(responses);

      triggerToast(
        'Profil & Kontak Berhasil Disimpan',
        'Data identitas perusahaan dan kantor pelayanan telah diperbarui secara publik.'
      );
      router.refresh();
    } catch (err: any) {
      console.error('[SIMPAN_PROFIL_KONTAK_ERROR]', err);
      triggerToast('Gagal Menyimpan', err.message || 'Terjadi gangguan saat menyimpan ke basis data.', 'error');
    } finally {
      setSedangMenyimpan(false);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        <SettingLandingHeader
          title="Pengaturan Profil Perusahaan & Kontak Cabang"
          description="Konfigurasi identitas resmi PERUMDA Tirtawening, sejarah, visi misi, kontak call center, serta alamat dan nomor kantor pelayanan cabang Wilayah 1–6."
          badge="Modul Mandiri Profil"
        />

        {sedangMemuat ? (
          <p role="status" className="text-sm text-muted-foreground">
            Memuat profil dan data kantor pelayanan...
          </p>
        ) : gagalMemuat ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-sm text-rose-800 dark:text-rose-300"
          >
            Data profil dan kantor pelayanan gagal dimuat. Simpan dinonaktifkan
            agar nilai cadangan tidak menimpa data yang tersimpan.
          </div>
        ) : null}

        {toastMessage && (
          <div className="animate-in fade-in slide-in-from-top-2">
            <div
              className={`flex items-center gap-3 p-3.5 rounded-xl border shadow-sm ${
                toastMessage.type === 'error'
                  ? 'bg-rose-500/10 text-rose-800 border-rose-500/25 dark:text-rose-300'
                  : 'bg-emerald-500/10 text-emerald-800 border-emerald-500/25 dark:text-emerald-300'
              }`}
            >
              {toastMessage.type === 'error' ? (
                <AlertCircle className="size-4.5 text-rose-600 dark:text-rose-400 shrink-0" />
              ) : (
                <CheckCircle2 className="size-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <div className="flex flex-col">
                <span className="text-xs font-semibold">{toastMessage.title}</span>
                <span className="text-xs opacity-90">{toastMessage.desc}</span>
              </div>
            </div>
          </div>
        )}

        <TabPerusahaanProfil
          profil={profil}
          kontak={kontak}
          onChangeProfil={setProfil}
          onChangeKontak={setKontak}
          onSimpanSemua={handleSimpan}
          sedangMenyimpan={sedangMenyimpan}
          disableSimpan={sedangMemuat || gagalMemuat}
        />
      </div>
    </PageContainer>
  );
}

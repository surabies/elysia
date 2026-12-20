// apps/web/src/app/api/public/pengaturan/route.ts
// Endpoint Publik untuk Mengakses Profil Perusahaan dan Konten CMS Dinamis

import { NextResponse } from 'next/server';
import { pengaturanService } from '@/server/services/pengaturan/pengaturan.service';
import { filterPublishedNews } from '@/features/public/lib/publikasi';

export const dynamic = 'force-dynamic';

const PUBLIC_PENGATURAN_KEYS = new Set([
  'profil_perusahaan',
  'kontak_layanan',
  'syarat_pasang_baru',
  'cara_pembayaran',
  'struktur_tarif',
  'berita_pengumuman',
  'info_gangguan',
]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key')?.trim();

    if (key) {
      if (!PUBLIC_PENGATURAN_KEYS.has(key)) {
        return NextResponse.json(
          { success: false, error: 'Pengaturan tidak tersedia untuk akses publik' },
          { status: 404 }
        );
      }
      const data = await pengaturanService.getPengaturan(key, null);
      if (!data) {
        return NextResponse.json(
          { success: false, error: 'Pengaturan tidak ditemukan' },
          { status: 404 }
        );
      }
      const publicData =
        key === 'berita_pengumuman' && data && typeof data === 'object'
          ? {
              ...(data as object),
              daftarBerita: filterPublishedNews(
                Array.isArray((data as { daftarBerita?: unknown }).daftarBerita)
                  ? ((data as { daftarBerita: Array<{ aktif?: boolean }> }).daftarBerita)
                  : []
              ),
            }
          : data;
      return NextResponse.json({ success: true, data: publicData });
    }

    const semuaData = await pengaturanService.getSemuaPengaturan();
    return NextResponse.json({
      success: true,
      data: {
        ...semuaData,
        beritaPengumuman: {
          ...semuaData.beritaPengumuman,
          daftarBerita: filterPublishedNews(
            semuaData.beritaPengumuman.daftarBerita ?? []
          ),
        },
      },
    });
  } catch (error) {
    console.error('[API_PUBLIC_PENGATURAN_ERROR]', error);
    return NextResponse.json(
      { success: false, error: 'Gagal mengambil pengaturan publik' },
      { status: 500 }
    );
  }
}

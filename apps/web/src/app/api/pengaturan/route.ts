// apps/web/src/app/api/pengaturan/route.ts
// Endpoint Terproteksi Pengaturan Dashboard untuk Profil Perusahaan & CMS Dinamis

import { NextResponse } from 'next/server';
import { auth as resolveAuthSession } from '@/lib/auth/index';
import { isInternalUser } from '@cater/backend/lib/auth/access-control';
import { pengaturanService } from '@/server/services/pengaturan/pengaturan.service';
import type { AppRole } from '@cater/db';

export const dynamic = 'force-dynamic';

const PENGATURAN_WRITE_ROLES: readonly AppRole[] = [
  'SUPERADMIN',
  'DIREKSI',
  'EXECUTIVE',
  'SENIOR_MANAGER',
  'MANAGER',
  'STAFF_ADMIN_BILLING',
];

export async function GET() {
  try {
    const authData = await resolveAuthSession();

    if (!authData?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Tidak terotentikasi. Silakan login kembali.' },
        { status: 401 }
      );
    }

    if (!isInternalUser(authData.user.roles)) {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak: hanya pengguna internal yang diizinkan.' },
        { status: 403 }
      );
    }

    const data = await pengaturanService.getSemuaPengaturan();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[API_PENGATURAN_GET_ERROR]', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memuat pengaturan sistem' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const authData = await resolveAuthSession();

    if (!authData?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Tidak terotentikasi. Silakan login kembali.' },
        { status: 401 }
      );
    }

    const canWrite = authData.user.roles.some((r) =>
      PENGATURAN_WRITE_ROLES.includes(r)
    );
    if (!canWrite) {
      return NextResponse.json(
        {
          success: false,
          error: 'Akses ditolak: Anda tidak memiliki izin untuk mengubah pengaturan sistem.',
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { kunci, nilai, kategori } = body;

    if (!kunci || nilai === undefined) {
      return NextResponse.json(
        { success: false, error: 'Parameter "kunci" dan "nilai" wajib disertakan.' },
        { status: 400 }
      );
    }

    const success = await pengaturanService.updatePengaturan(
      kunci,
      nilai,
      kategori || 'umum',
      authData.user.name || authData.user.email || 'OPERATOR'
    );

    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Gagal menyimpan ke basis data.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Pengaturan "${kunci}" berhasil diperbarui.`,
    });
  } catch (error) {
    console.error('[API_PENGATURAN_POST_ERROR]', error);
    return NextResponse.json(
      { success: false, error: 'Terjadi kesalahan server internal saat menyimpan pengaturan.' },
      { status: 500 }
    );
  }
}

import { Elysia } from 'elysia';
import type { AppRole } from '@cater/db';
import { authPlugin } from "@cater/backend/plugins/auth";
import { closingService } from "@/server/services/closing/closing.service";
import { bulanBaruService } from "@/server/services/closing/bulan-baru.service";
import { pbpkService } from "@/server/services/closing/pbpk.service";
import {
  pratinjauParamsSchema,
  eksekusiClosingBodySchema,
  bukaBulanBaruBodySchema,
  postingDatameterBodySchema,
  verifikasiStandAngkatBodySchema,
  uploadMasterPelangganBodySchema,
  inputPasangBaruBodySchema,
  inputPerubahanKategoriBodySchema,
  simpanBacaanPbpkBodySchema,
  pbpkPelangganParamsSchema,
} from './closing.schema';

const CLOSING_ROLES: AppRole[] = [
  'SUPERADMIN',
  'EXECUTIVE',
  'VERIFIKATOR_3',
  'VERIFIKATOR_2',
  'VERIFIKATOR_1',
  'STAFF_ADMIN_BILLING',
];

const CLOSING_EXECUTE_ROLES: ReadonlySet<AppRole> = new Set<AppRole>([
  'SUPERADMIN',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_3',
]);

function verifyClosingPermission(userRoles: AppRole[] | undefined): void {
  if (!userRoles || userRoles.length === 0) {
    throw new Error(
      'AKSES_DITOLAK: Akun Anda tidak memiliki wewenang untuk menjalankan proses tutup buku.'
    );
  }
  const hasPermission = userRoles.some((r) => CLOSING_EXECUTE_ROLES.has(r));
  if (!hasPermission) {
    throw new Error(
      'AKSES_DITOLAK: Hanya Admin Billing, Supervisor Verifikasi (V3), atau Superadmin yang berwenang mengeksekusi tutup buku. Data tetap aman dan tidak berubah.'
    );
  }
}

export const closingRouter = new Elysia({ prefix: '/closing' })
  .use(authPlugin)
  .guard({
    requireRole: CLOSING_ROLES,
  })

  // 0. Info Periode Kerja Aktif & Daftar Periode
  .get('/periode-kerja', async ({ set }) => {
    try {
      const result = await closingService.getPeriodeKerja();
      return { success: true, data: result };
    } catch (err: any) {
      set.status = 500;
      return { success: false, error: err.message };
    }
  })

  // 1. Evaluasi Status 12 Tahapan Alur Tutup Bulan
  .get(
    '/workflow-status/:periode',
    async ({ params: { periode }, set }) => {
      try {
        const result = await closingService.getWorkflowStages(periode);
        return { success: true, data: result };
      } catch (err: any) {
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      params: pratinjauParamsSchema,
    }
  )

  // 2. Pratinjau Kesiapan Closing Periode (Read-only simulation)
  .get(
    '/pratinjau/:periode',
    async ({ params: { periode }, set }) => {
      try {
        const preview = await closingService.pratinjauClosing(periode);
        return { success: true, data: preview };
      } catch (err: any) {
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireAuth: true,
      params: pratinjauParamsSchema,
    }
  )

  // 3. Eksekusi Penutupan Periode & Batch Penerbitan DRD
  .post(
    '/eksekusi',
    async ({ body, user, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const tanggalJatuhTempo = new Date(body.tanggalJatuhTempo);
        const result = await closingService.eksekusiClosing({
          periode: body.periode,
          tanggalJatuhTempo,
          userId: user?.id ?? null,
        });

        return {
          success: true,
          message: `Tutup buku periode ${body.periode} berhasil diselesaikan dan dikunci.`,
          data: result,
        };
      } catch (err: any) {
        if (err.message?.startsWith('AKSES_DITOLAK:')) {
          set.status = 403;
        } else if (err.message?.includes('sudah ditutup')) {
          set.status = 409;
        } else {
          set.status = 400;
        }
        return { success: false, error: err.message };
      }
    },
    {
      requireAuth: true,
      body: eksekusiClosingBodySchema,
    }
  )

  // 4. Buka Bulan Baru (Inisialisasi DPM Periode N+1)
  .post(
    '/bulan-baru',
    async ({ body, user, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await bulanBaruService.bukaBulanBaru({
          periodeLalu: body.periodeLalu,
          periodeBaru: body.periodeBaru,
          userId: user?.id ?? null,
        });

        return {
          success: true,
          ...result,
        };
      } catch (err: any) {
        if (err.message?.startsWith('AKSES_DITOLAK:')) {
          set.status = 403;
        } else if (err.message?.includes('sudah pernah ditutup')) {
          set.status = 409;
        } else {
          set.status = 400;
        }
        return { success: false, error: err.message };
      }
    },
    {
      requireAuth: true,
      body: bukaBulanBaruBodySchema,
    }
  )

  // 5. Tahap 4: Posting Datameter Massal (Approve Final)
  .post(
    '/posting-datameter',
    async ({ body, user, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await closingService.postingDatameterMassal(
          body.periode,
          user?.id ?? null
        );
        return { success: true, data: result };
      } catch (err: any) {
        set.status = err.message?.startsWith('AKSES_DITOLAK:') ? 403 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireAuth: true,
      body: postingDatameterBodySchema,
    }
  )

  // 6. Tahap 11: Cek Selisih Pelanggan (Rekonsiliasi 4 Pilar)
  .get(
    '/cek-selisih/:periode',
    async ({ params: { periode }, set }) => {
      try {
        const result = await closingService.getCekSelisihPelanggan(periode);
        return { success: true, data: result };
      } catch (err: any) {
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      params: pratinjauParamsSchema,
    }
  )

  // 7. Tahap 6: Create Perbandingan Periode
  .get(
    '/perbandingan/:periode',
    async ({ params: { periode }, set }) => {
      try {
        const result = await closingService.getPerbandinganPeriode(periode);
        return { success: true, data: result };
      } catch (err: any) {
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      params: pratinjauParamsSchema,
    }
  )

  // 8. Tahap 2: Stand Angkat Mutasi List
  .get(
    '/stand-angkat/:periode',
    async ({ params: { periode }, set }) => {
      try {
        const result = await closingService.getStandAngkatMutasi(periode);
        return { success: true, data: result };
      } catch (err: any) {
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      params: pratinjauParamsSchema,
    }
  )

  // 9. Tahap 2: Verifikasi Mutasi Stand Angkat
  .post(
    '/stand-angkat/verifikasi',
    async ({ body, user, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await closingService.verifikasiStandAngkat(
          body.id,
          user?.id ?? null,
          body.status,
          body.catatan
        );
        return { success: true, data: result };
      } catch (err: any) {
        set.status = err.message?.startsWith('AKSES_DITOLAK:') ? 403 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: verifikasiStandAngkatBodySchema,
    }
  )

  // 10. Tahap 1: PBPK Rekap Data
  .get(
    '/pbpk/:periode',
    async ({ params: { periode }, set }) => {
      try {
        const result = await pbpkService.getRekapPbpk(periode);
        return { success: true, data: result };
      } catch (err: any) {
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      params: pratinjauParamsSchema,
    }
  )

  // 11. Tahap 1: Input Pasang Baru (PB)
  .post(
    '/pbpk/pasang-baru',
    async ({ body, user, set }: any) => {
      try {
        const result = await pbpkService.inputPasangBaru({
          ...body,
          userId: user?.id ?? 'ADMIN_SYSTEM',
        });
        return { ...result, data: result };
      } catch (err: any) {
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: inputPasangBaruBodySchema,
    }
  )

  // 12. Tahap 1: Input Perubahan Kategori (PK)
  .post(
    '/pbpk/perubahan-kategori',
    async ({ body, user, set }: any) => {
      try {
        const result = await pbpkService.inputPerubahanKategori({
          ...body,
          userId: user?.id ?? 'ADMIN_SYSTEM',
        });
        return { ...result, data: result };
      } catch (err: any) {
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: inputPerubahanKategoriBodySchema,
    }
  )

  // 12a. Ambil Data Pelanggan Lama untuk Pemasangan Kembali (PK)
  .get(
    '/pbpk/pelanggan/:nolg',
    async ({ params: { nolg }, set }) => {
      try {
        const result = await pbpkService.getDetailPelangganUntukPk(nolg);
        return { success: true, data: result };
      } catch (err: any) {
        set.status = err.message?.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      params: pbpkPelangganParamsSchema,
    }
  )

  // 12b. Simpan Stand Awal & Stand Akhir = Pemakaian untuk Pelanggan PBPK
  .post(
    '/pbpk/baca-meter',
    async ({ body, user, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await pbpkService.simpanBacaanPbpk({
          periode: body.periode,
          items: body.items,
          userId: user?.id ?? 'ADMIN_SYSTEM',
          userName: user?.name,
        });
        return { ...result, data: result };
      } catch (err: any) {
        set.status = err.message?.startsWith('AKSES_DITOLAK:') ? 403 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: simpanBacaanPbpkBodySchema,
    }
  )

  // 13. Tahap 3: Update Zonasi & Pemetaan Rute Otomatis
  .post(
    '/update-zonasi',
    async ({ body, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await closingService.sinkronZonasiRute(body.periode);
        return { success: true, ...result, data: result };
      } catch (err: any) {
        set.status = err.message?.startsWith('AKSES_DITOLAK:') ? 403 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: postingDatameterBodySchema,
    }
  )

  // 14. Tahap 8: Upload & Validasi Master Pelanggan
  .post(
    '/upload-master-pelanggan',
    async ({ body, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await closingService.validasiUploadMasterPelanggan(
          body.periode,
          body.csvText,
          body.konfirmasi === true
        );
        return { success: true, ...result, data: result };
      } catch (err: any) {
        set.status = err.message?.startsWith('AKSES_DITOLAK:') ? 403 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: uploadMasterPelangganBodySchema,
    }
  )

  // 15. Tahap 9: Sync Pelanggan Baru ke Rute DPM
  .post(
    '/sync-pelanggan-baru',
    async ({ body, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await closingService.syncPelangganBaruKeDpm(body.periode);
        return { success: true, ...result, data: result };
      } catch (err: any) {
        set.status = err.message?.startsWith('AKSES_DITOLAK:') ? 403 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: postingDatameterBodySchema,
    }
  )

  // 16. Tahap 10: Update Data Pelanggan (Sequencing Urutan Rute)
  .post(
    '/update-data-pelanggan',
    async ({ body, userRoles, set }: any) => {
      try {
        verifyClosingPermission(userRoles);
        const result = await closingService.sequencingUrutanPelanggan(body.periode);
        return { success: true, ...result, data: result };
      } catch (err: any) {
        set.status = err.message?.startsWith('AKSES_DITOLAK:') ? 403 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: postingDatameterBodySchema,
    }
  );

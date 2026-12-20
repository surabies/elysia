/**
 * Router: Modul Manajemen Rute & Mutasi Pelanggan
 * Lapisan: 1. API Gateway / Route Handler (Elysia + TypeBox)
 */

import { Elysia, t } from 'elysia';
import type { AppRole } from '@cater/db';
import { WilayahValidationError } from '@cater/types';
import { authPlugin } from "@cater/backend/plugins/auth";
import { mutasiRuteService } from "@/server/services/rute/mutasi-rute.service";
import {
  ruteKatalogService,
  RuteKatalogError,
} from "@/server/services/rute/rute-katalog.service";

const RUTE_READ_ROLES: AppRole[] = [
  'SUPERADMIN',
  'EXECUTIVE',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_1',
  'VERIFIKATOR_2',
  'VERIFIKATOR_3',
  'DIREKSI',
  'SENIOR_MANAGER',
  'MANAGER',
  'SUPERVISOR',
  'STAFF',
];

const RUTE_WRITE_ROLES: AppRole[] = [
  'SUPERADMIN',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_1',
  'VERIFIKATOR_2',
  'VERIFIKATOR_3',
  'DIREKSI',
  'SENIOR_MANAGER',
  'MANAGER',
  'SUPERVISOR',
  'STAFF',
];

export const ruteRouter = new Elysia({ prefix: '/rute' })
  .use(authPlugin)

  // 0. Katalog dan pembuatan rute
  .get(
    '/katalog',
    async ({ query, wilayahScope, set }) => {
      try {
        const data = await ruteKatalogService.getDaftarRute({
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, data };
      } catch (error) {
        if (error instanceof WilayahValidationError) throw error;
        console.error('Gagal memuat katalog rute:', error);
        set.status = 500;
        return { success: false, error: 'Gagal memuat daftar rute.' };
      }
    },
    {
      requireRole: RUTE_READ_ROLES,
      query: t.Object({
        pw: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/katalog',
    async ({ body, wilayahScope, set }) => {
      try {
        const data = await ruteKatalogService.buatRute(body, { scope: wilayahScope });
        set.status = 201;
        return { success: true, data };
      } catch (error) {
        if (error instanceof WilayahValidationError) throw error;
        if (error instanceof RuteKatalogError) {
          set.status = error.statusCode;
          return { success: false, error: error.message };
        }

        console.error('Gagal membuat rute:', error);
        set.status = 500;
        return { success: false, error: 'Gagal membuat rute.' };
      }
    },
    {
      requireRole: RUTE_WRITE_ROLES,
      body: t.Object({
        kode: t.String({ minLength: 1, maxLength: 20 }),
        wilayahPelayananKode: t.Optional(t.String({ maxLength: 20 })),
        seksiKode: t.Optional(t.String({ maxLength: 20 })),
        seksiNama: t.Optional(t.String({ maxLength: 100 })),
        pencatatDefault: t.Optional(t.String({ maxLength: 50 })),
        statusSementara: t.Optional(t.Boolean()),
        noUrut: t.Optional(t.Integer({ minimum: 1 })),
      }),
    }
  )
  .get(
    '/katalog/:kode/dpm',
    async ({ params, wilayahScope, set }) => {
      try {
        const data = await ruteKatalogService.getAlamatDpm(params.kode, {
          scope: wilayahScope,
        });
        return { success: true, data };
      } catch (error) {
        if (error instanceof WilayahValidationError) throw error;
        if (error instanceof RuteKatalogError) {
          set.status = error.statusCode;
          return { success: false, error: error.message };
        }

        console.error('Gagal memuat DPM rute:', error);
        set.status = 500;
        return { success: false, error: 'Gagal memuat daftar pelanggan DPM.' };
      }
    },
    {
      requireRole: RUTE_READ_ROLES,
      params: t.Object({
        kode: t.String({ minLength: 1, maxLength: 20 }),
      }),
    }
  )
  .delete(
    '/katalog/:kode',
    async ({ params, wilayahScope, set }) => {
      try {
        const data = await ruteKatalogService.arsipkanRute(params.kode, {
          scope: wilayahScope,
        });
        return { success: true, data };
      } catch (error) {
        if (error instanceof WilayahValidationError) throw error;
        if (error instanceof RuteKatalogError) {
          set.status = error.statusCode;
          return { success: false, error: error.message };
        }

        console.error('Gagal mengarsipkan rute:', error);
        set.status = 500;
        return { success: false, error: 'Gagal mengarsipkan rute.' };
      }
    },
    {
      requireRole: RUTE_WRITE_ROLES,
      params: t.Object({
        kode: t.String({ minLength: 1, maxLength: 20 }),
      }),
    }
  )
  .post(
    '/katalog/:kode/restore',
    async ({ params, wilayahScope, set }) => {
      try {
        const data = await ruteKatalogService.pulihkanRute(params.kode, {
          scope: wilayahScope,
        });
        return { success: true, data };
      } catch (error) {
        if (error instanceof WilayahValidationError) throw error;
        if (error instanceof RuteKatalogError) {
          set.status = error.statusCode;
          return { success: false, error: error.message };
        }

        console.error('Gagal memulihkan rute:', error);
        set.status = 500;
        return { success: false, error: 'Gagal memulihkan rute.' };
      }
    },
    {
      requireRole: RUTE_WRITE_ROLES,
      params: t.Object({
        kode: t.String({ minLength: 1, maxLength: 20 }),
      }),
    }
  )

  // 1. Ambil opsi wilayah pelayanan sesuai scope pengguna
  .get(
    '/wilayah',
    async ({ wilayahScope }) => {
      const data = await mutasiRuteService.getWilayahOpsi(wilayahScope);
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
    }
  )

  // 2. Ambil opsi zona teknis
  .get(
    '/zona',
    async () => {
      const data = await mutasiRuteService.getZonaOpsi();
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
    }
  )

  // 3. Ambil daftar petugas per wilayah
  .get(
    '/petugas',
    async ({ query, wilayahScope }) => {
      const data = await mutasiRuteService.getPetugasOpsi(
        query.pw ?? query.wilayahId,
        wilayahScope
      );
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
      query: t.Object({
        wilayahId: t.Optional(t.String()),
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 4. Ambil daftar rute milik petugas
  .get(
    '/daftar',
    async ({ query, wilayahScope }) => {
      const data = await mutasiRuteService.getRuteByPetugas(
        query.petugasId,
        wilayahScope,
        query.pw
      );
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
      query: t.Object({
        petugasId: t.String(),
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 5. Ambil daftar rute tujuan transfer (selain rute tertentu)
  .get(
    '/tujuan',
    async ({ query, wilayahScope }) => {
      const data = await mutasiRuteService.getRuteTujuan(
        query.kecuali,
        wilayahScope,
        query.pw
      );
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
      query: t.Object({
        kecuali: t.Optional(t.String()),
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 6. Ambil pelanggan di suatu rute
  .get(
    '/pelanggan',
    async ({ query, wilayahScope, set }) => {
      const ruteKode = query.ruteId || query.rute;
      if (!ruteKode) {
        set.status = 422;
        return { success: false, error: 'Parameter ruteId atau rute wajib disertakan' };
      }
      const data = await mutasiRuteService.getPelangganByRute(ruteKode, wilayahScope);
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
      query: t.Object({
        ruteId: t.Optional(t.String()),
        rute: t.Optional(t.String()),
      }),
    }
  )

  // 7. Cari detail pelanggan berdasarkan nomor pelanggan (nolg / noPel)
  .get(
    '/pelanggan/:noPel',
    async ({ params, wilayahScope, set }) => {
      const data = await mutasiRuteService.cariPelanggan(params.noPel, wilayahScope);
      if (!data) {
        set.status = 404;
        return { success: false, error: `Pelanggan ${params.noPel} tidak ditemukan` };
      }
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
      params: t.Object({
        noPel: t.String(),
      }),
    }
  )

  // 8. Mutasi satu pelanggan ke rute dan nomor urut baru
  .post(
    '/mutasi',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const currentUser = user || { id: 'SUPERVISOR', name: 'SUPERVISOR' };
        const data = await mutasiRuteService.mutasiPelanggan(
          {
            noPel: body.noPel,
            wilayahId: body.wilayahId,
            ruteKode: body.ruteKode,
            noUrut: body.noUrut,
            zona: body.zona,
          },
          currentUser,
          wilayahScope
        );
        return { success: true, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.status || 500;
        return {
          success: false,
          error: err.message || 'Terjadi kesalahan sistem saat memproses mutasi rute pelanggan',
        };
      }
    },
    {
      requireRole: RUTE_WRITE_ROLES,
      body: t.Object({
        noPel: t.String(),
        wilayahId: t.String(),
        ruteKode: t.String(),
        noUrut: t.Number({ minimum: 1 }),
        zona: t.Optional(t.String()),
      }),
    }
  )

  // 9. Penggabungan banyak pelanggan ke rute lain
  .post(
    '/penggabungan',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const currentUser = user || { id: 'SUPERVISOR', name: 'SUPERVISOR' };
        const ruteTarget = body.ruteTujuan || (body as any).ruteTujuanId;
        if (!ruteTarget) {
          set.status = 422;
          return { success: false, error: 'Rute tujuan wajib diisi.' };
        }

        const data = await mutasiRuteService.penggabunganRute(
          {
            noPelList: body.noPelList,
            ruteTujuan: ruteTarget,
          },
          currentUser,
          wilayahScope
        );
        return { success: true, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.status || 500;
        return {
          success: false,
          error: err.message || 'Terjadi kesalahan sistem saat memproses penggabungan rute',
        };
      }
    },
    {
      requireRole: RUTE_WRITE_ROLES,
      body: t.Object({
        noPelList: t.Array(t.String(), { minItems: 1, maxItems: 500 }),
        ruteTujuan: t.Optional(t.String()),
        ruteTujuanId: t.Optional(t.String()),
      }),
    }
  )

  // 10. Ambil riwayat audit log mutasi rute
  .get(
    '/riwayat',
    async ({ query, wilayahScope }) => {
      const limit = query.limit ? parseInt(query.limit, 10) : 50;
      const data = await mutasiRuteService.getRiwayat(
        limit,
        query.cursor,
        wilayahScope,
        query.pw
      );
      return { success: true, data };
    },
    {
      requireRole: RUTE_READ_ROLES,
      query: t.Object({
        limit: t.Optional(t.String()),
        cursor: t.Optional(t.String()),
        pw: t.Optional(t.String()),
      }),
    }
  );

export const ruteModule = ruteRouter;

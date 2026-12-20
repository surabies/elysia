import { Elysia, t } from 'elysia';
import type { AppRole } from '@cater/db';
import { authPlugin } from '@cater/backend/plugins/auth';
import { CapaianService } from "@/server/services/cater/capaian.service";

const CAPAIAN_READ_ROLES: AppRole[] = [
  'SUPERADMIN',
  'DIREKSI',
  'EXECUTIVE',
  'SENIOR_MANAGER',
  'MANAGER',
  'SUPERVISOR',
  'STAFF',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_1',
  'VERIFIKATOR_2',
  'VERIFIKATOR_3',
];

const CAPAIAN_WRITE_ROLES: AppRole[] = [
  'SUPERADMIN',
  'DIREKSI',
  'EXECUTIVE',
  'SENIOR_MANAGER',
  'MANAGER',
  'SUPERVISOR',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_2',
  'VERIFIKATOR_3',
];

export const capaianRouter = new Elysia({ prefix: '/capaian' })
  .use(authPlugin)
  // 1. Ambil Keseluruhan Data Capaian (Tabel 1, Tabel 2, Ringkasan, Grafik)
  .get(
    '/',
    async ({ query, wilayahScope, set }) => {
      set.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0';
      set.headers['Pragma'] = 'no-cache';
      try {
        const wilayahId = ((query as any)?.pw ?? (query as any)?.wilayah) as string | undefined;
        const tahun = (query as any)?.tahun ? parseInt((query as any).tahun as string, 10) : 2026;
        const data = await CapaianService.getCapaian(wilayahId, tahun, wilayahScope);
        return { success: true, data };
      } catch (err: any) {
        if (err?.name === 'WilayahValidationError') throw err;
        set.status = err.statusCode || 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CAPAIAN_READ_ROLES,
    }
  )

  // 2. Update Target Bulanan Individual (Inline Cell Edit)
  .put(
    '/target',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const data = await CapaianService.updateTarget(
          {
            ...body,
            diubahOleh: user?.name || user?.email || 'OPERATOR',
          },
          wilayahScope
        );
        return { success: true, data };
      } catch (err: any) {
        if (err?.name === 'WilayahValidationError') throw err;
        set.status = err.statusCode || 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CAPAIAN_WRITE_ROLES,
      body: t.Object({
        wilayahId: t.String(),
        tahun: t.Number(),
        bulan: t.Number({ minimum: 1, maximum: 12 }),
        targetSl: t.Number(),
        targetM3: t.Number(),
        versi: t.Optional(t.Number()),
        catatan: t.Optional(t.String()),
      }),
    }
  )

  // 3. Bulk Update Target Bulanan (Paste dari Excel)
  .put(
    '/target/bulk',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const data = await CapaianService.bulkUpdateTarget(
          {
            ...body,
            diubahOleh: user?.name || user?.email || 'OPERATOR',
          },
          wilayahScope
        );
        return { success: true, data };
      } catch (err: any) {
        if (err?.name === 'WilayahValidationError') throw err;
        set.status = err.statusCode || 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CAPAIAN_WRITE_ROLES,
      body: t.Object({
        wilayahId: t.String(),
        tahun: t.Number(),
        items: t.Array(
          t.Object({
            bulan: t.Number({ minimum: 1, maximum: 12 }),
            targetSl: t.Number(),
            targetM3: t.Number(),
          })
        ),
      }),
    }
  )

  // 4. Update Realisasi Bulanan Manual
  .put(
    '/realisasi',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const data = await CapaianService.updateRealisasi(
          {
            ...body,
            diubahOleh: user?.name || user?.email || 'OPERATOR',
          },
          wilayahScope
        );
        return { success: true, data };
      } catch (err: any) {
        if (err?.name === 'WilayahValidationError') throw err;
        set.status = err.statusCode || 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CAPAIAN_WRITE_ROLES,
      body: t.Object({
        wilayahId: t.String(),
        tahun: t.Number(),
        bulan: t.Number({ minimum: 0, maximum: 12 }),
        realisasiSl: t.Number(),
        realisasiM3: t.Number(),
        sumber: t.Optional(t.Union([t.Literal('MANUAL'), t.Literal('OTOMATIS')])),
        dikunci: t.Optional(t.Boolean()),
      }),
    }
  )

  // 5. Sinkronisasi Ulang Otomatis dari Database Transaksi
  .post(
    '/sync',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const payload = (body as { wilayahId?: string; tahun?: number } | undefined) ?? {};
        const tahun = payload.tahun || 2026;
        const data = await CapaianService.syncOtomatis(
          payload.wilayahId,
          tahun,
          user?.name || user?.email || 'OPERATOR',
          wilayahScope
        );
        return { success: true, data };
      } catch (err: any) {
        if (err?.name === 'WilayahValidationError') throw err;
        set.status = err.statusCode || 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CAPAIAN_WRITE_ROLES,
      body: t.Optional(
        t.Object({
          wilayahId: t.Optional(t.String()),
          tahun: t.Optional(t.Number()),
        })
      ),
    }
  )

  // 6. Update Pengaturan (e.g. Hari Acuan LPS)
  .put(
    '/pengaturan',
    async ({ body, wilayahScope, set }) => {
      try {
        const data = await CapaianService.updatePengaturan(body, wilayahScope);
        return { success: true, data };
      } catch (err: any) {
        if (err?.name === 'WilayahValidationError') throw err;
        set.status = err.statusCode || 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CAPAIAN_WRITE_ROLES,
      body: t.Object({
        wilayahId: t.String(),
        tahun: t.Number(),
        hariAcuanLps: t.Number({ minimum: 1, maximum: 365 }),
      }),
    }
  )

  // 7. Ambil Riwayat Perubahan (Audit Log)
  .get(
    '/riwayat',
    async ({ query, wilayahScope, set }) => {
      set.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0';
      set.headers['Pragma'] = 'no-cache';
      try {
        const wilayahId = ((query as any)?.pw ?? (query as any)?.wilayah) as string | undefined;
        const tahun = (query as any)?.tahun ? parseInt((query as any).tahun as string, 10) : 2026;
        const data = await CapaianService.getRiwayat(wilayahId, tahun, wilayahScope);
        return { success: true, data };
      } catch (err: any) {
        if (err?.name === 'WilayahValidationError') throw err;
        set.status = err.statusCode || 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CAPAIAN_READ_ROLES,
    }
  );

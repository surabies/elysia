import { Elysia, t } from 'elysia';
import { eq, desc } from 'drizzle-orm';
import { db, periodePenagihan } from '@cater/db';
import { WilayahValidationError } from '@cater/types';
import { authPlugin } from "@cater/backend/plugins/auth";
import { PublicLookupError } from "@cater/backend/lib/public-rate-limiter";
import { mandiriService } from "@/server/services/mandiri/mandiri.service";
import { submitMandiriPublicBodySchema, verifikasiMandiriBodySchema } from './mandiri.schema';

export const mandiriRouter = new Elysia({ prefix: '/cater/mandiri' })
  .use(authPlugin)

  /**
   * MODUL SEMENTARA TESTING (DAPAT DIHAPUS SETELAH UAT LULUS)
   * Menyediakan daftar periode uji yang dapat dipilih warga/tester di frontend
   * karena data seed database saat ini berada pada periode 202601 (Januari 2026).
   */
  .get('/public/periode-uji', async () => {
    return {
      success: true,
      data: {
        aktif: false,
        periodes: [202610, 202611],
        periodeDatabase: 202611,
        catatan:
          'Fitur periode uji dinonaktifkan karena tahap pengujian/UAT telah selesai.',
      },
    };
  })

  /**
   * MODUL SEMENTARA TESTING & STATUS
   * Mengambil status pelaporan mandiri pelanggan untuk periode tertentu.
   */
  .get(
    '/public/status/:nolg',
    async ({ params: { nolg }, query, request, set }) => {
      let thbl = query.thbl;
      if (!thbl) {
        const [periodeAktif] = await db
          .select({ periode: periodePenagihan.periode })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.status, 'BERJALAN'))
          .orderBy(desc(periodePenagihan.periode))
          .limit(1);
        const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
        thbl =
          periodeAktif?.periode ??
          `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, '0')}`;
      }

      try {
        const ip = (request.headers.get('x-forwarded-for') ?? '127.0.0.1')
          .split(',')[0]
          .trim();
        const data = await mandiriService.cekStatusLaporanPublic(
          nolg,
          thbl,
          request.headers.get('x-verifikasi-kontak') ?? '',
          ip,
          query.includeCustomer === 'true'
        );
        return { success: true, data };
      } catch (err: any) {
        set.status = err.statusCode ?? 500;
        return {
          success: false,
          error: err.statusCode
            ? err.message
            : 'Gagal memuat status laporan meter.',
        };
      }
    },
    {
      params: t.Object({ nolg: t.String() }),
      query: t.Object({
        thbl: t.Optional(t.String()),
        includeCustomer: t.Optional(t.String()),
      }),
    }
  )

  // 1. Submit Lapor Mandiri oleh Pelanggan (Public Warga - Jendela 1-25 WIB)
  .post(
    '/public',
    async ({ body, set, request }) => {
      try {
        const ipAddress = (request.headers.get('x-forwarded-for') ?? '127.0.0.1')
          .split(',')[0]
          .trim();
        const userAgent = request.headers.get('user-agent') ?? undefined;

        const result = await mandiriService.submitLaporanMandiri({
          ...body,
          ipAddress,
          userAgent,
        });

        set.status = 201;
        return { success: true, data: result };
      } catch (err: any) {
        set.status =
          err instanceof PublicLookupError
            ? err.statusCode
            : err.message.includes('ditutup')
              ? 403
              : 400;
        return {
          success: false,
          error:
            err instanceof PublicLookupError
              ? err.message
              : err.message,
        };
      }
    },
    {
      body: submitMandiriPublicBodySchema,
    }
  )

  // 2. Verifikasi Laporan Mandiri oleh Petugas (Override DK -> Stand Konsumen)
  .post(
    '/verify',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const result = await mandiriService.verifikasiLaporanMandiri(
          {
            ...body,
            userId: user!.id,
          },
          { scope: wilayahScope }
        );

        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['VERIFIKATOR_1', 'VERIFIKATOR_2', 'STAFF_ADMIN_BILLING'],
      body: verifikasiMandiriBodySchema,
    }
  );

import { Elysia, t } from 'elysia';
import type { AppRole } from '@cater/db';
import { authPlugin } from "@cater/backend/plugins/auth";
import { broadcastService } from "@/server/services/broadcast/broadcast.service";
import {
  assertBroadcastGlobalMutationAllowed,
  assertBroadcastReadableInScope,
} from "@/server/services/broadcast/broadcast-scope";
import { InvalidLandingImageOverridesError } from "@/lib/landing-cms-content";

const BROADCAST_ADMIN_ROLES: AppRole[] = [
  'SUPERADMIN',
  'EXECUTIVE',
  'STAFF_ADMIN_BILLING',
];

const LandingImageOverrideSchema = t.Union([
  t.Object({
    src: t.String({ minLength: 1, maxLength: 2048 }),
    alt: t.String({ minLength: 1, maxLength: 300 }),
    publicId: t.String({ minLength: 1, maxLength: 512 }),
  }),
  t.Null(),
]);

const LandingImageOverridesSchema = t.Object({
  benefits: t.Record(t.String(), LandingImageOverrideSchema),
  features: t.Record(t.String(), LandingImageOverrideSchema),
});

export const broadcastRouter = new Elysia({ prefix: '/broadcast' })
  .use(authPlugin)

  // === ENDPOINT PUBLIK (Read-only untuk tampilan Landing Page) ===

  // 1. Ambil siaran aktif untuk konsumsi publik
  .get('/public', async ({ query }) => {
    const data = await broadcastService.getPublicBroadcasts(
      (query as { pw?: string })?.pw
    );
    return {
      success: true,
      data,
    };
  })

  // 2. Ambil Konten Seksi Landing Page (CMS Dinamis publik)
  .get('/landing-sections', async () => {
    const data = await broadcastService.getLandingCMS();
    return {
      success: true,
      data,
    };
  })

  // === ENDPOINT TERPROTEKSI (Hanya Admin / Staf Berwenang) ===
  .guard({
    requireRole: BROADCAST_ADMIN_ROLES,
  })

  .get('/landing-sections/images', async ({ set }) => {
    try {
      const data = await broadcastService.getLandingCMSStrict();
      return { success: true, data };
    } catch (err: unknown) {
      console.error('[LANDING_CMS_IMAGES_GET_ERR]', err);
      set.status = 500;
      return {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal memuat data gambar landing page.',
      };
    }
  })

  .put(
    '/landing-sections/images',
    async ({ body, set, wilayahScope }) => {
      try {
        assertBroadcastGlobalMutationAllowed(
          wilayahScope,
          'broadcast.landing.images.update'
        );
        const data = await broadcastService.updateLandingImages(body);
        return {
          success: true,
          message: 'Gambar landing page berhasil disimpan.',
          data,
        };
      } catch (err: unknown) {
        const statusCode =
          err instanceof InvalidLandingImageOverridesError
            ? 400
            : typeof err === 'object' &&
                err !== null &&
                'statusCode' in err &&
                typeof err.statusCode === 'number'
              ? err.statusCode
              : 500;
        set.status = statusCode;
        return {
          success: false,
          error:
            err instanceof Error
              ? err.message
              : 'Gagal menyimpan gambar landing page.',
        };
      }
    },
    {
      body: LandingImageOverridesSchema,
    }
  )

  // 3. Ambil semua siaran (Dashboard Admin)
  .get('/', async ({ query, wilayahScope }) => {
    const data = await broadcastService.getAllBroadcasts({
      scope: wilayahScope,
      pw: (query as { pw?: string })?.pw,
    });
    return {
      success: true,
      data,
    };
  })

  // 4. Simpan & Reset Konten Seksi Landing Page
  .put(
    '/landing-sections',
    async ({ body, set, wilayahScope }) => {
      try {
        assertBroadcastGlobalMutationAllowed(
          wilayahScope,
          'broadcast.landing.update'
        );
        const data = await broadcastService.updateLandingCMS(body as any);
        return {
          success: true,
          message: 'Konten seksi Landing Page berhasil disimpan ke database',
          data,
        };
      } catch (err: any) {
        set.status = err?.statusCode ?? 500;
        return {
          success: false,
          error: err.message || 'Gagal menyimpan konten seksi Landing Page',
        };
      }
    },
    {
      body: t.Any(),
    }
  )
  .post('/landing-sections/reset', async ({ set, wilayahScope }) => {
    try {
      assertBroadcastGlobalMutationAllowed(
        wilayahScope,
        'broadcast.landing.reset'
      );
      const data = await broadcastService.resetLandingCMS();
      return {
        success: true,
        message: 'Konten seksi Landing Page berhasil di-reset ke default',
        data,
      };
    } catch (err: any) {
      set.status = err?.statusCode ?? 500;
      return {
        success: false,
        error: err.message || 'Gagal mereset konten seksi Landing Page',
      };
    }
  })

  // 3. Detail broadcast spesifik
  .get('/:id', async ({ params: { id }, set, wilayahScope }) => {
    const item = await broadcastService.getBroadcastById(id);
    if (!item) {
      set.status = 404;
      return { success: false, error: 'Broadcast tidak ditemukan' };
    }
    assertBroadcastReadableInScope(
      wilayahScope,
      item.wilayahPelayananKode
    );
    return { success: true, data: item };
  })

  // 4. Tambah broadcast baru
  .post(
    '/',
    async ({ body, set, wilayahScope }) => {
      try {
        const item = await broadcastService.createBroadcast(body as any, {
          scope: wilayahScope,
        });
        set.status = 201;
        return {
          success: true,
          message: 'Siaran berhasil diterbitkan',
          data: item,
        };
      } catch (err: any) {
        set.status = err?.statusCode ?? 500;
        return { success: false, error: err.message || 'Gagal membuat siaran' };
      }
    },
    {
      body: t.Object({
        id: t.Optional(t.String()),
        judul: t.String(),
        ringkasan: t.String(),
        kategori: t.Union([
          t.Literal('DARURAT'),
          t.Literal('PEMELIHARAAN'),
          t.Literal('EVENT'),
          t.Literal('INFORMASI'),
          t.Literal('KEGIATAN'),
        ]),
        status: t.Union([
          t.Literal('DALAM_PENGERJAAN'),
          t.Literal('SELESAI'),
          t.Literal('TERJADWAL'),
        ]),
        progresPersen: t.Number(),
        prioritas: t.Union([
          t.Literal('TINGGI'),
          t.Literal('SEDANG'),
          t.Literal('NORMAL'),
        ]),
        waktuMulai: t.String(),
        estimasiSelesai: t.String(),
        penyebab: t.Optional(t.String()),
        dampak: t.Optional(t.String()),
        tindakanPenanganan: t.Optional(t.String()),
        wilayahTerdampak: t.Optional(t.Any()),
        kontakBantuan: t.Optional(t.Any()),
        gambarUtama: t.Optional(t.String()),
        gambarUtamaPublicId: t.Optional(t.String()),
        tipeGambarUtama: t.Optional(t.String()),
        galeriMedia: t.Optional(t.Any()),
        promoDetails: t.Optional(t.Any()),
        wilayahPelayananKode: t.Optional(t.Nullable(t.String())),
        lokasiWilayah: t.Optional(t.String()),
        aktif: t.Optional(t.Boolean()),
        tampilkanDiTicker: t.Optional(t.Boolean()),
        tampilkanDiSpotlight: t.Optional(t.Boolean()),
        urutan: t.Optional(t.Number()),
      }),
    }
  )

  // 5. Update broadcast
  .put(
    '/:id',
    async ({ params: { id }, body, set, wilayahScope }) => {
      try {
        const item = await broadcastService.updateBroadcast(id, body as any, {
          scope: wilayahScope,
        });
        return {
          success: true,
          message: 'Siaran berhasil diperbarui',
          data: item,
        };
      } catch (err: any) {
        set.status = err?.statusCode ?? 500;
        return { success: false, error: err.message || 'Gagal memperbarui siaran' };
      }
    },
    {
      body: t.Object({
        judul: t.Optional(t.String()),
        ringkasan: t.Optional(t.String()),
        kategori: t.Optional(
          t.Union([
            t.Literal('DARURAT'),
            t.Literal('PEMELIHARAAN'),
            t.Literal('EVENT'),
            t.Literal('INFORMASI'),
            t.Literal('KEGIATAN'),
          ])
        ),
        status: t.Optional(
          t.Union([
            t.Literal('DALAM_PENGERJAAN'),
            t.Literal('SELESAI'),
            t.Literal('TERJADWAL'),
          ])
        ),
        progresPersen: t.Optional(t.Number()),
        prioritas: t.Optional(
          t.Union([
            t.Literal('TINGGI'),
            t.Literal('SEDANG'),
            t.Literal('NORMAL'),
          ])
        ),
        waktuMulai: t.Optional(t.String()),
        estimasiSelesai: t.Optional(t.String()),
        penyebab: t.Optional(t.String()),
        dampak: t.Optional(t.String()),
        tindakanPenanganan: t.Optional(t.String()),
        wilayahTerdampak: t.Optional(t.Any()),
        kontakBantuan: t.Optional(t.Any()),
        gambarUtama: t.Optional(t.String()),
        gambarUtamaPublicId: t.Optional(t.String()),
        tipeGambarUtama: t.Optional(t.String()),
        galeriMedia: t.Optional(t.Any()),
        promoDetails: t.Optional(t.Any()),
        wilayahPelayananKode: t.Optional(t.Nullable(t.String())),
        lokasiWilayah: t.Optional(t.String()),
        aktif: t.Optional(t.Boolean()),
        tampilkanDiTicker: t.Optional(t.Boolean()),
        tampilkanDiSpotlight: t.Optional(t.Boolean()),
        urutan: t.Optional(t.Number()),
      }),
    }
  )

  // 6. Saklar Cepat Toggle Status Aktif
  .patch('/:id/toggle', async ({ params: { id }, set, wilayahScope }) => {
    try {
      const item = await broadcastService.toggleAktif(id, {
        scope: wilayahScope,
      });
      return {
        success: true,
        message: `Status siaran diubah menjadi ${item.aktif ? 'AKTIF' : 'NONAKTIF'}`,
        data: item,
      };
    } catch (err: any) {
      set.status = err?.statusCode ?? 500;
      return { success: false, error: err.message || 'Gagal mengubah status siaran' };
    }
  })

  // 7. Reset template lama dinonaktifkan; endpoint lama tidak boleh menulis data demo kembali.
  .post('/reset', async ({ set }) => {
    set.status = 410;
    return {
      success: false,
      error: {
        code: 'BROADCAST_RESET_REMOVED',
        message: 'Reset ke template siaran lama telah dinonaktifkan.',
      },
    };
  })

  // 8. Hapus broadcast
  .delete('/:id', async ({ params: { id }, set, wilayahScope }) => {
    try {
      const success = await broadcastService.deleteBroadcast(id, {
        scope: wilayahScope,
      });
      if (!success) {
        set.status = 404;
        return { success: false, error: 'Broadcast tidak ditemukan' };
      }
      return { success: true, message: 'Siaran berhasil dihapus' };
    } catch (err: any) {
      set.status = 500;
      return { success: false, error: err.message || 'Gagal menghapus siaran' };
    }
  });

export const broadcastModule = broadcastRouter;

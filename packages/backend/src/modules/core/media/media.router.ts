import { Elysia, t } from 'elysia';
import { authPlugin } from "@cater/backend/plugins/auth";
import { isInternalUser } from "@cater/backend/lib/auth/access-control";
import {
  uploadToCloudinary,
  isCloudinaryConfigured,
  generatePhotoPublicId,
  type ModulFoto,
  type JenisFoto,
} from "@cater/backend/lib/cloudinary";
import type { AppRole } from "@cater/db";

const INTERNAL_ONLY_MEDIA_MODULS: ReadonlySet<string> = new Set([
  'cater',
  'gwm',
  'broadcast',
  'landing',
]);

const LANDING_MEDIA_UPLOAD_ROLES: ReadonlySet<AppRole> = new Set([
  'SUPERADMIN',
  'EXECUTIVE',
  'STAFF_ADMIN_BILLING',
]);

/**
 * Media Router: Menangani endpoint unggah foto & media terstandar Cloudinary
 * Format file: ({THBL}_{JENIS}_{IDENTIFIER}.jpg)
 */
export const mediaRouter = new Elysia({ prefix: '/media' })
  .use(authPlugin)

  // Status Koneksi Cloudinary (khusus staf internal)
  .get(
    '/status',
    () => {
      return {
        success: true,
        configured: isCloudinaryConfigured(),
        message: isCloudinaryConfigured()
          ? 'Cloudinary CDN terhubung dan siap digunakan.'
          : 'Cloudinary belum dikonfigurasi di .env.local',
      };
    },
    {
      requireRole: [
        'SUPERADMIN',
        'EXECUTIVE',
        'STAFF_ADMIN_BILLING',
        'VERIFIKATOR_1',
        'VERIFIKATOR_2',
        'VERIFIKATOR_3',
      ],
    }
  )

  // Upload Foto Media (wajib login; modul internal hanya untuk staf)
  .post(
    '/upload',
    async ({ body, userRoles, set }) => {
      if (
        INTERNAL_ONLY_MEDIA_MODULS.has(body.modul) &&
        !isInternalUser(userRoles)
      ) {
        set.status = 403;
        return {
          success: false,
          error: 'Forbidden: modul media ini khusus petugas internal.',
        };
      }
      if (
        body.modul === 'landing' &&
        !userRoles.some((role) => LANDING_MEDIA_UPLOAD_ROLES.has(role))
      ) {
        set.status = 403;
        return {
          success: false,
          error: 'Forbidden: unggah gambar landing khusus administrator.',
        };
      }

      try {
        if (!isCloudinaryConfigured()) {
          set.status = 503;
          return {
            success: false,
            error: 'Layanan Cloudinary belum aktif / kredensial belum dikonfigurasi.',
          };
        }

        const result = await uploadToCloudinary({
          file: body.file,
          modul: body.modul as ModulFoto,
          jenis: body.jenis as JenisFoto,
          identifier: body.identifier,
          thbl: body.thbl,
        });

        const filename = `${generatePhotoPublicId({
          thbl: body.thbl,
          jenis: body.jenis as JenisFoto,
          identifier: body.identifier,
        })}.${result.format || 'jpg'}`;

        set.status = 201;
        return {
          success: true,
          data: {
            ...result,
            filename,
          },
        };
      } catch (err: any) {
        set.status = 500;
        return {
          success: false,
          error: err.message || 'Gagal mengunggah foto ke Cloudinary.',
        };
      }
    },
    {
      requireAuth: true,
      body: t.Object({
        file: t.String({ description: 'Base64 DataURL gambar' }),
        modul: t.Union([
          t.Literal('cater'),
          t.Literal('mandiri'),
          t.Literal('gwm'),
          t.Literal('pengaduan'),
          t.Literal('avatars'),
          t.Literal('broadcast'),
          t.Literal('landing'),
        ]),
        jenis: t.Union([
          t.Literal('stand'),
          t.Literal('segel'),
          t.Literal('rumah'),
          t.Literal('aduan'),
          t.Literal('selesai'),
          t.Literal('angkat'),
          t.Literal('pasang'),
          t.Literal('avatar'),
          t.Literal('banner'),
          t.Literal('brosur'),
          t.Literal('kegiatan'),
          t.Literal('peta'),
          t.Literal('konten'),
        ]),
        identifier: t.String({ description: 'NOLG / Nomor Tiket / User ID' }),
        thbl: t.Optional(t.String({ description: 'THBL 6 digit, contoh: 202610' })),
      }),
    }
  );

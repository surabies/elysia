import { Elysia } from 'elysia';
import type { AppRole } from '@cater/db';
import { authPlugin } from "@cater/backend/plugins/auth";
import { closingService } from "@/server/services/closing/closing.service";
import { bulanBaruService } from "@/server/services/closing/bulan-baru.service";
import { pbpkService } from "@/server/services/closing/pbpk.service";
import {
  ClosingError,
  toClosingErrorResponse,
} from "@/server/services/closing/closing-errors";
import { parseTanggalJatuhTempo } from "@/server/services/closing/closing-validation";
import {
  pratinjauParamsSchema,
  closingWilayahQuerySchema,
  readingDpmReconciliationBodySchema,
  eksekusiClosingBodySchema,
  bukaBulanBaruBodySchema,
  periodeBodySchema,
  verifikasiStandAngkatBodySchema,
  uploadMasterPelangganBodySchema,
  inputPasangBaruBodySchema,
  inputPerubahanKategoriBodySchema,
  simpanBacaanPbpkBodySchema,
  pbpkPelangganParamsSchema,
} from './closing.schema';

/** Peran yang boleh MELIHAT konsol tutup bulan. */
const CLOSING_VIEW_ROLES: AppRole[] = [
  'SUPERADMIN',
  'EXECUTIVE',
  'DIREKSI',
  'VERIFIKATOR_3',
  'VERIFIKATOR_2',
  'VERIFIKATOR_1',
  'STAFF_ADMIN_BILLING',
];

const CLOSING_VIEW_ROLE_SET: ReadonlySet<AppRole> = new Set<AppRole>(
  CLOSING_VIEW_ROLES,
);

/** Peran gabungan (Penagihan + Bagian Langganan) untuk akses layanan PBPK & periode kerja. */
const PBPK_SHARED_VIEW_ROLES: AppRole[] = [
  ...CLOSING_VIEW_ROLES,
  'SENIOR_MANAGER',
  'MANAGER',
  'STAFF',
  'PELAKSANA',
];

/** Peran yang boleh MENGUBAH data / mengeksekusi tahapan tutup bulan. */
const CLOSING_EXECUTE_ROLES: ReadonlySet<AppRole> = new Set<AppRole>([
  'SUPERADMIN',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_3',
]);

/** Peran yang boleh menginput pendaftaran mutasi PBPK (Bagian Langganan & Eksekutor Billing). */
const PBPK_LANGGANAN_WRITE_ROLES: ReadonlySet<AppRole> = new Set<AppRole>([
  'SUPERADMIN',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_3',
  'MANAGER',
  'STAFF',
  'PELAKSANA',
]);

function requireClosingViewer({
  userRoles,
}: {
  userRoles?: readonly AppRole[];
}): void {
  if (!userRoles?.some((role) => CLOSING_VIEW_ROLE_SET.has(role))) {
    throw new ClosingError(
      'FORBIDDEN',
      'Anda tidak memiliki wewenang untuk mengakses konsol tutup bulan.',
    );
  }
}

/** `beforeHandle` untuk semua rute tulis tutup bulan: hanya peran eksekutor. */
function requireClosingExecutor({
  userRoles,
}: {
  userRoles?: readonly AppRole[];
}): void {
  if (!userRoles?.some((role) => CLOSING_EXECUTE_ROLES.has(role))) {
    throw new ClosingError(
      'FORBIDDEN',
      'Hanya Admin Billing, Supervisor Verifikasi (V3), atau Superadmin yang berwenang mengubah data tutup bulan. Data tetap aman dan tidak berubah.',
    );
  }
}

/** `beforeHandle` untuk pendaftaran mutasi PBPK (PB & PK) oleh Bagian Langganan maupun Admin Billing. */
function requirePbpkMutasiWriter({
  userRoles,
}: {
  userRoles?: readonly AppRole[];
}): void {
  if (!userRoles?.some((role) => PBPK_LANGGANAN_WRITE_ROLES.has(role))) {
    throw new ClosingError(
      'FORBIDDEN',
      'Hanya Bagian Langganan, Admin Billing, Supervisor Verifikasi (V3), atau Superadmin yang berwenang mendaftarkan mutasi PBPK.',
    );
  }
}

/** Pelaku tindakan untuk jejak audit; tidak pernah memalsukan identitas. */
function actorId(user: { id?: string } | null | undefined): string {
  if (!user?.id) {
    throw new ClosingError(
      'FORBIDDEN',
      'Sesi pengguna tidak valid. Silakan masuk kembali.',
    );
  }
  return user.id;
}

const closingViewOnlyGuard = { beforeHandle: requireClosingViewer } as const;
const writeGuard = { beforeHandle: requireClosingExecutor } as const;
const pbpkMutasiWriteGuard = { beforeHandle: requirePbpkMutasiWriter } as const;

export const closingRouter = new Elysia({ prefix: '/closing' })
  .use(authPlugin)
  .guard({ requireRole: PBPK_SHARED_VIEW_ROLES })
  // Satu-satunya titik pemetaan galat -> HTTP untuk seluruh rute konsol tutup bulan.
  .onError({ as: 'scoped' }, ({ code, error, set, request }) => {
    // Validasi/parse/404 ditangani handler global agar bentuk responsnya seragam.
    if (code === 'VALIDATION' || code === 'PARSE' || code === 'NOT_FOUND') return;
    const { status, body } = toClosingErrorResponse(error, request.method);
    set.status = status;
    return body;
  })

  // --- Baca -------------------------------------------------------------

  .get(
    '/periode-kerja',
    async ({ query, wilayahScope }) => ({
      success: true,
      data: await closingService.getPeriodeKerja({
        scope: wilayahScope,
        pw: query.pw,
      }),
    }),
    { query: closingWilayahQuerySchema },
  )

  .get(
    '/workflow-status/:periode',
    async ({ params: { periode }, query, wilayahScope }) => ({
      success: true,
      data: await closingService.getWorkflowStages(periode, {
        scope: wilayahScope,
        pw: query.pw,
      }),
    }),
    {
      params: pratinjauParamsSchema,
      query: closingWilayahQuerySchema,
      ...closingViewOnlyGuard,
    },
  )

  .get(
    '/pratinjau/:periode',
    async ({ params: { periode }, query, wilayahScope }) => ({
      success: true,
      data: await closingService.pratinjauClosing(periode, {
        scope: wilayahScope,
        pw: query.pw,
      }),
    }),
    {
      requireAuth: true,
      params: pratinjauParamsSchema,
      query: closingWilayahQuerySchema,
      ...closingViewOnlyGuard,
    },
  )

  .get(
    '/cek-selisih/:periode',
    async ({ params: { periode }, query, wilayahScope }) => ({
      success: true,
      data: await closingService.getCekSelisihPelanggan(periode, {
        scope: wilayahScope,
        pw: query.pw,
      }),
    }),
    {
      params: pratinjauParamsSchema,
      query: closingWilayahQuerySchema,
      ...closingViewOnlyGuard,
    },
  )

  .get(
    '/perbandingan/:periode',
    async ({ params: { periode }, query, wilayahScope }) => ({
      success: true,
      data: await closingService.getPerbandinganPeriode(periode, {
        scope: wilayahScope,
        pw: query.pw,
      }),
    }),
    {
      params: pratinjauParamsSchema,
      query: closingWilayahQuerySchema,
      ...closingViewOnlyGuard,
    },
  )

  .get(
    '/stand-angkat/:periode',
    async ({ params: { periode }, query, wilayahScope }) => ({
      success: true,
      data: await closingService.getStandAngkatMutasi(periode, {
        scope: wilayahScope,
        pw: query.pw,
      }),
    }),
    {
      params: pratinjauParamsSchema,
      query: closingWilayahQuerySchema,
      ...closingViewOnlyGuard,
    },
  )

  .get(
    '/pbpk/:periode',
    async ({ params: { periode }, query, wilayahScope }) => ({
      success: true,
      data: await pbpkService.getRekapPbpk(periode, {
        scope: wilayahScope,
        pw: query.pw,
      }),
    }),
    { params: pratinjauParamsSchema, query: closingWilayahQuerySchema },
  )

  .get(
    '/pbpk/pelanggan/:nolg',
    async ({ params: { nolg }, wilayahScope }) => ({
      success: true,
      data: await pbpkService.getDetailPelangganUntukPk(nolg, {
        scope: wilayahScope,
      }),
    }),
    { params: pbpkPelangganParamsSchema },
  )

  // --- Tulis (khusus eksekutor) -----------------------------------------

  .post(
    '/pratinjau/reconcile-readings',
    async ({ body, wilayahScope }) => ({
      success: true,
      data: await closingService.reconcilePratinjauReadings(body.periode, {
        scope: wilayahScope,
        pw: body.pw,
      }),
    }),
    {
      requireAuth: true,
      body: readingDpmReconciliationBodySchema,
      ...writeGuard,
    },
  )

  .post(
    '/pbpk/reconcile-readings',
    async ({ body, wilayahScope }) => ({
      success: true,
      data: await pbpkService.reconcileReadingBackedDpm(body.periode, {
        scope: wilayahScope,
        pw: body.pw,
      }),
    }),
    {
      requireAuth: true,
      body: readingDpmReconciliationBodySchema,
      ...writeGuard,
    },
  )

  .post(
    '/eksekusi',
    async ({ body, user, wilayahScope }) => {
      const result = await closingService.eksekusiClosing({
        periode: body.periode,
        tanggalJatuhTempo: parseTanggalJatuhTempo(body.tanggalJatuhTempo),
        userId: actorId(user),
        scope: wilayahScope,
        pw: body.pw,
      });
      return {
        success: true,
        message: `Tutup buku periode ${body.periode} berhasil diselesaikan dan dikunci.`,
        data: result,
      };
    },
    { requireAuth: true, body: eksekusiClosingBodySchema, ...writeGuard },
  )

  .post(
    '/bulan-baru',
    async ({ body, user, wilayahScope }) => ({
      success: true,
      ...(await bulanBaruService.bukaBulanBaru({
        periodeLalu: body.periodeLalu,
        periodeBaru: body.periodeBaru,
        userId: actorId(user),
        scope: wilayahScope,
        pw: body.pw,
      })),
    }),
    { requireAuth: true, body: bukaBulanBaruBodySchema, ...writeGuard },
  )

  .post(
    '/posting-datameter',
    async ({ body, user, wilayahScope }) => ({
      success: true,
      data: await closingService.postingDatameterMassal(
        body.periode,
        actorId(user),
        { scope: wilayahScope, pw: body.pw },
      ),
    }),
    { requireAuth: true, body: periodeBodySchema, ...writeGuard },
  )

  .post(
    '/stand-angkat/verifikasi',
    async ({ body, user, wilayahScope }) => ({
      success: true,
      data: await closingService.verifikasiStandAngkat(
        body.id,
        actorId(user),
        body.status,
        body.catatan,
        { scope: wilayahScope },
      ),
    }),
    { body: verifikasiStandAngkatBodySchema, ...writeGuard },
  )

  .post(
    '/pbpk/pasang-baru',
    async ({ body, user, wilayahScope }) => {
      const result = await pbpkService.inputPasangBaru({
        ...body,
        userId: actorId(user),
        scope: wilayahScope,
      });
      return { ...result, data: result };
    },
    { body: inputPasangBaruBodySchema, ...pbpkMutasiWriteGuard },
  )

  .post(
    '/pbpk/perubahan-kategori',
    async ({ body, user, wilayahScope }) => {
      const result = await pbpkService.inputPerubahanKategori({
        ...body,
        userId: actorId(user),
        scope: wilayahScope,
      });
      return { ...result, data: result };
    },
    { body: inputPerubahanKategoriBodySchema, ...pbpkMutasiWriteGuard },
  )

  .post(
    '/pbpk/baca-meter',
    async ({ body, user, wilayahScope }) => {
      const result = await pbpkService.simpanBacaanPbpk({
        periode: body.periode,
        items: body.items,
        userId: actorId(user),
        userName: user?.name,
        scope: wilayahScope,
        pw: body.pw,
      });
      return { ...result, data: result };
    },
    { body: simpanBacaanPbpkBodySchema, ...writeGuard },
  )

  .post(
    '/update-zonasi',
    async ({ body, wilayahScope }) => {
      const result = await closingService.sinkronZonasiRute(body.periode, {
        scope: wilayahScope,
        pw: body.pw,
      });
      return { success: true, ...result, data: result };
    },
    { body: periodeBodySchema, ...writeGuard },
  )

  .post(
    '/upload-master-pelanggan',
    async ({ body, wilayahScope }) => {
      const result = await closingService.validasiUploadMasterPelanggan(
        body.periode,
        body.csvText,
        body.konfirmasi === true,
        { scope: wilayahScope, pw: body.pw },
      );
      return { success: true, ...result, data: result };
    },
    { body: uploadMasterPelangganBodySchema, ...writeGuard },
  )

  .post(
    '/sync-pelanggan-baru',
    async ({ body, wilayahScope }) => {
      const result = await closingService.syncPelangganBaruKeDpm(body.periode, {
        scope: wilayahScope,
        pw: body.pw,
      });
      return { success: true, ...result, data: result };
    },
    { body: periodeBodySchema, ...writeGuard },
  )

  .post(
    '/update-data-pelanggan',
    async ({ body, wilayahScope }) => {
      const result = await closingService.sequencingUrutanPelanggan(
        body.periode,
        { scope: wilayahScope, pw: body.pw },
      );
      return { success: true, ...result, data: result };
    },
    { body: periodeBodySchema, ...writeGuard },
  );

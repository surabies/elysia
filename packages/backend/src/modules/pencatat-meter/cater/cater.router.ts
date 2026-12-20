import { Elysia, t } from 'elysia';
import { capaianRouter } from './capaian.router';
import { db, getActivePeriode, type AppRole } from '@cater/db';
import { WilayahValidationError } from '@cater/types';
import { authPlugin } from "@cater/backend/plugins/auth";
import { isInternalUser } from "@cater/backend/lib/auth/access-control";
import { resolveScopedWilayahList } from "@cater/backend/lib/auth/wilayah-scope";
import { caterKueriService } from "@/server/services/cater/cater-kueri.service";
import { daftarAntreanAkumulasi } from "@/server/services/cater/antrean-akumulasi.service";
import { caterVerifikasiService } from "@/server/services/cater/cater-verifikasi.service";
import { caterRuteService } from "@/server/services/cater/cater-rute.service";
import { pelangganService } from "@/server/services/pelanggan/pelanggan.service";
import { caterProgressService } from "@/server/services/cater/cater-progress.service";
import { caterProgresService } from "@/server/services/cater/cater-progres.service";
import { laporanKoreksiService } from "@/server/services/laporan/laporan-koreksi.service";
import { laporanKelainanService } from "@/server/services/laporan/laporan-kelainan.service";
import { laporanEvaluasiService } from "@/server/services/laporan/laporan-evaluasi.service";
import { laporanStandAwalAkhirService } from "@/server/services/laporan/laporan-stand.service";
import { mapService } from "@/server/services/geo/map.service";
import {
  routesQuerySchema,
  routePelangganParamsSchema,
  routePelangganQuerySchema,
  submitReadingBodySchema,
  anomaliesQuerySchema,
  historyParamsSchema,
  verifyV1BodySchema,
  verifyV2BodySchema,
  verifyV3BodySchema,
  staffCorrectionBodySchema,
  pindahRuteBodySchema,
  urutkanRuteBodySchema,
  gabungRuteBodySchema,
  cariPelangganQuerySchema,
  daftarKontakQuerySchema,
  detailPelangganParamsSchema,
  updateKontakPelangganBodySchema,
  updateTarifPelangganBodySchema,
  mutasiPelangganBodySchema,
  daftarGpsQuerySchema,
  updateGpsBodySchema,
  thblParamsSchema,
  ikhtisarQuerySchema,
  mapGeoJsonQuerySchema,
} from './cater.schema';

const CATER_INTERNAL_READ_ROLES: AppRole[] = [
  'SUPERADMIN',
  'EXECUTIVE',
  'DIREKSI',
  'SENIOR_MANAGER',
  'MANAGER',
  'SUPERVISOR',
  'STAFF',
  'PELAKSANA',
  'PENCATAT',
  'STAFF_ADMIN_BILLING',
  'VERIFIKATOR_1',
  'VERIFIKATOR_2',
  'VERIFIKATOR_3',
];

/**
 * Cater Router: Menangani endpoint HTTP /api/cater/*
 * Menerapkan Separation of Concerns: Hanya validasi TypeBox, RBAC + Wilayah Scope guard, dan delegasi ke Service.
 */
export const caterRouter = new Elysia({ prefix: '/cater' })
  .use(authPlugin)
  .use(capaianRouter)

  // 1. Dashboard Overview Stats
  .get(
    '/stats',
    async ({ query, wilayahScope }) => {
      try {
        const stats = await caterKueriService.getStats(query?.thbl, {
          scope: wilayahScope,
          pw: query?.pw,
        });
        return { success: true, data: stats };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      query: t.Object({
        thbl: t.Optional(t.String()),
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 2. Daftar Rute Petugas
  .get(
    '/routes',
    async ({ query, wilayahScope }) => {
      try {
        const routes = await caterKueriService.getRoutes(query.limit, query.offset, {
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, data: routes };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      query: routesQuerySchema,
    }
  )

  // 3. Unduh Beban Kerja Rute (Mobile Offline Sync)
  .get(
    '/routes/:kode/pelanggan',
    async ({ params, query, wilayahScope }) => {
      try {
        const result = await caterKueriService.getRoutePelanggan(
          params.kode,
          query.limit,
          query.thbl,
          { scope: wilayahScope, pw: query.pw }
        );
        return { success: true, ...result, data: result.list };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: [
        'PENCATAT',
        'STAFF_ADMIN_BILLING',
        'VERIFIKATOR_1',
        'VERIFIKATOR_2',
        'VERIFIKATOR_3',
        'EXECUTIVE',
      ],
      params: routePelangganParamsSchema,
      query: routePelangganQuerySchema,
    }
  )

  // 4. Submit Pembacaan Meter (Aplikasi Mobile Petugas)
  .post(
    '/readings',
    async ({ body, set, user, wilayahScope }) => {
      try {
        const result = await caterVerifikasiService.submitReading(
          { ...body, operatorUserId: user?.id },
          { scope: wilayahScope }
        );
        set.status = 201;
        return {
          success: true,
          message: 'Meter reading recorded successfully',
          data: result,
        };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['PENCATAT'],
      body: submitReadingBodySchema,
    }
  )

  .post(
    '/readings/simulate',
    async ({ body, set, user, wilayahScope }) => {
      try {
        const note = body.catatan?.trim();
        const result = await caterVerifikasiService.submitReading(
          {
            ...body,
            operatorUserId: user?.id,
            catatan: note?.startsWith('[SIMULASI]')
              ? note
              : `[SIMULASI] ${note || 'Pembacaan uji melalui simulator'}`,
          },
          { scope: wilayahScope }
        );
        set.status = 201;
        return {
          success: true,
          message: 'Simulasi tersimpan ke database operasional',
          data: result,
          simulation: { saved: true, mode: 'WRITE' as const },
        };
      } catch (err) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan pembacaan simulasi.',
        };
      }
    },
    {
      requireRole: [
        'PENCATAT',
        'STAFF_ADMIN_BILLING',
        'VERIFIKATOR_1',
        'VERIFIKATOR_2',
        'VERIFIKATOR_3',
        'EXECUTIVE',
      ],
      body: submitReadingBodySchema,
    }
  )

  // 4c. Antrean khusus akumulasi_perlu_verifikasi (disaring & diurutkan berdasarkan risiko)
  .get(
    '/antrean-akumulasi',
    async ({ query, wilayahScope, set }) => {
      try {
        const result = await daftarAntreanAkumulasi({
          periode: query.periode,
          ruteKode: query.ruteKode,
          petugasId: query.petugasId,
          sudahDibaca: query.sudahDibaca === undefined ? undefined : query.sudahDibaca === 'true',
          minAkumulasiM3: query.minAkumulasiM3 !== undefined ? Number(query.minAkumulasiM3) : undefined,
          urut: query.urut as 'RISIKO' | 'AKUMULASI' | 'NOLG' | undefined,
          limit: query.limit !== undefined ? Number(query.limit) : undefined,
          offset: query.offset !== undefined ? Number(query.offset) : undefined,
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['VERIFIKATOR_1', 'VERIFIKATOR_2', 'VERIFIKATOR_3', 'STAFF_ADMIN_BILLING'],
      query: t.Object({
        periode: t.String({ pattern: '^\\d{6}$' }),
        ruteKode: t.Optional(t.String()),
        petugasId: t.Optional(t.String()),
        sudahDibaca: t.Optional(t.Union([t.Literal('true'), t.Literal('false')])),
        minAkumulasiM3: t.Optional(t.String()),
        urut: t.Optional(t.Union([t.Literal('RISIKO'), t.Literal('AKUMULASI'), t.Literal('NOLG')])),
        limit: t.Optional(t.String()),
        offset: t.Optional(t.String()),
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 5. Daftar Anomali untuk Supervisor
  .get(
    '/anomalies',
    async ({ query, wilayahScope }) => {
      try {
        const anomalies = await caterKueriService.getAnomalies(query.limit, {
          scope: wilayahScope,
          pw: query.pw,
          thbl: query.thbl,
        });
        return { success: true, count: anomalies.length, data: anomalies };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: [
        'STAFF_ADMIN_BILLING',
        'VERIFIKATOR_1',
        'VERIFIKATOR_2',
        'VERIFIKATOR_3',
        'EXECUTIVE',
      ],
      query: anomaliesQuerySchema,
    }
  )

  // 6. Riwayat Audit Log Verifikasi
  .get(
    '/history/:caterId',
    async ({ params, wilayahScope, set }) => {
      try {
        const logs = await caterKueriService.getAuditHistory(params.caterId, {
          scope: wilayahScope,
        });
        return { success: true, data: logs };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: [
        'STAFF_ADMIN_BILLING',
        'VERIFIKATOR_1',
        'VERIFIKATOR_2',
        'VERIFIKATOR_3',
        'EXECUTIVE',
      ],
      params: historyParamsSchema,
    }
  )

  // 7. Verifikasi V1 - Supervisor Seksi / Rute
  .post(
    '/verify/v1',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const result = await caterVerifikasiService.verifikasiV1(body, user!.id, {
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['VERIFIKATOR_1'],
      body: verifyV1BodySchema,
    }
  )

  // 8. Verifikasi V2 - Manager Cabang / Wilayah
  .post(
    '/verify/v2',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const result = await caterVerifikasiService.verifikasiV2(body, user!.id, {
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('wajib diisi') ? 400 : err.message.includes('tidak ditemukan') ? 404 : 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['VERIFIKATOR_2'],
      body: verifyV2BodySchema,
    }
  )

  // 9. Verifikasi V3 - Senior Manager / Direksi (Final Approval)
  .post(
    '/verify/v3',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const result = await caterVerifikasiService.verifikasiV3(body, user!.id, {
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['VERIFIKATOR_3', 'EXECUTIVE'],
      body: verifyV3BodySchema,
    }
  )

  // 10. Koreksi Administratif Pasca-Verifikasi oleh Staff
  .post(
    '/staff/correct',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const result = await caterVerifikasiService.koreksiStaff(body, user!.id, {
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        if (err.message.includes('tidak aktif') || err.message.includes('belum pernah diverifikasi')) {
          set.status = 400;
        } else if (err.message.includes('terkunci')) {
          set.status = 403;
        } else if (err.message.includes('tidak ditemukan')) {
          set.status = 404;
        } else {
          set.status = 500;
        }
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['STAFF_ADMIN_BILLING'],
      body: staffCorrectionBodySchema,
    }
  )

  // 11. Manajemen Rute - Pindah Rute Pelanggan (Menu 2.8)
  .post(
    '/rute/pindah',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const result = await caterRuteService.pindahRute(body, {
          scope: wilayahScope,
          actorUserId: user?.id,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['STAFF_ADMIN_BILLING', 'VERIFIKATOR_1', 'VERIFIKATOR_2'],
      body: pindahRuteBodySchema,
    }
  )

  // 12. Manajemen Rute - Urutkan Sekuensial Pembacaan Rute (Menu 2.6)
  .post(
    '/rute/urutkan',
    async ({ body, wilayahScope, set }) => {
      try {
        const result = await caterRuteService.urutkanRute(body, {
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['STAFF_ADMIN_BILLING', 'VERIFIKATOR_1', 'VERIFIKATOR_2'],
      body: urutkanRuteBodySchema,
    }
  )

  // 13. Manajemen Rute - Penggabungan Rute (Menu 2.7)
  .post(
    '/rute/gabung',
    async ({ body, user, wilayahScope, set }) => {
      try {
        const result = await caterRuteService.gabungRute(body, {
          scope: wilayahScope,
          actorUserId: user?.id,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['STAFF_ADMIN_BILLING', 'VERIFIKATOR_1', 'VERIFIKATOR_2'],
      body: gabungRuteBodySchema,
    }
  )

  // 14. Pelanggan - Cari Cepat Pelanggan (Menu 3.2 - Internal Only)
  .get(
    '/pelanggan/search',
    async ({ query, wilayahScope, set }) => {
      try {
        const data = await pelangganService.searchPelanggan(query.q, query.limit, {
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, count: data.length, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      query: cariPelangganQuerySchema,
    }
  )

  // 14b. Pelanggan - Daftar & KPI Validasi Kontak (Menu 3.4 No HP Pel - Internal Only)
  .get(
    '/pelanggan/kontak',
    async ({ query, wilayahScope, set }) => {
      try {
        const result = await pelangganService.getDaftarValidasiKontak({
          q: query.q,
          status: query.status as any,
          ruteKode: query.ruteKode,
          page: query.page,
          limit: query.limit,
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      query: daftarKontakQuerySchema,
    }
  )

  // 15. Pelanggan - Detail Profil & Histori (Menu 3.3)
  .get(
    '/pelanggan/:nolg',
    async ({ params: { nolg }, user, userRoles: roles, wilayahScope, set }) => {
      try {
        const internal = isInternalUser(roles);
        if (!internal) {
          const userNolg = String((user as any)?.nolg ?? '').trim();
          if (!userNolg || userNolg.toUpperCase() !== nolg.trim().toUpperCase()) {
            set.status = 403;
            return {
              success: false,
              error: 'Akun pelanggan hanya dapat mengakses nomor langganan miliknya sendiri.',
              code: 'FORBIDDEN_NOLG_OWNERSHIP',
            };
          }
        }
        const data = await pelangganService.getDetailPelanggan(
          nolg,
          internal ? { scope: wilayahScope } : undefined
        );
        return { success: true, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: [...CATER_INTERNAL_READ_ROLES, 'USER'],
      params: detailPelangganParamsSchema,
    }
  )

  // 16. Pelanggan - Update Nomor Kontak / WhatsApp (Menu 3.4)
  .patch(
    '/pelanggan/:nolg/kontak',
    async ({ params: { nolg }, body, wilayahScope, set }) => {
      try {
        const result = await pelangganService.updateKontak(nolg, body.noTelp, {
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['STAFF_ADMIN_BILLING', 'VERIFIKATOR_1', 'VERIFIKATOR_2'],
      params: detailPelangganParamsSchema,
      body: updateKontakPelangganBodySchema,
    }
  )

  // 17. Pelanggan - Mutasi Golongan Tarif (Menu 3.5)
  .patch(
    '/pelanggan/:nolg/tarif',
    async ({ params: { nolg }, body, wilayahScope, set }) => {
      try {
        const { tarifKode, ...options } = body;
        const result = await pelangganService.updateGolonganTarif(nolg, tarifKode, {
          ...options,
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: [
        'SUPERADMIN',
        'MANAGER',
        'STAFF',
        'PELAKSANA',
        'STAFF_ADMIN_BILLING',
        'VERIFIKATOR_2',
        'VERIFIKATOR_3',
      ],
      params: detailPelangganParamsSchema,
      body: updateTarifPelangganBodySchema,
    }
  )

  // 17b. Pelanggan - Mutasi Data Master Pelanggan (Menu 3.1)
  .patch(
    '/pelanggan/:nolg/mutasi',
    async ({ params: { nolg }, body, user, wilayahScope, set }) => {
      try {
        const result = await pelangganService.mutasiPelanggan({
          nolg,
          operatorNama: user?.name ?? 'Admin Langganan',
          actorUserId: user?.id ?? null,
          scope: wilayahScope,
          ...body,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['SUPERADMIN', 'MANAGER', 'STAFF', 'PELAKSANA', 'STAFF_ADMIN_BILLING'],
      params: detailPelangganParamsSchema,
      body: mutasiPelangganBodySchema,
    }
  )

  // 17c. Pelanggan - Daftar Validasi Koordinat GPS / Geotagging
  .get(
    '/pelanggan/geotag',
    async ({ query, wilayahScope, set }) => {
      try {
        const data = await pelangganService.getDaftarValidasiGps({
          ...query,
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, ...data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      query: daftarGpsQuerySchema,
    }
  )

  // 17d. Pelanggan - Pemutakhiran Titik Koordinat GPS (Quick Geotag)
  .patch(
    '/pelanggan/:nolg/geotag',
    async ({ params: { nolg }, body, user, wilayahScope, set }) => {
      try {
        const result = await pelangganService.updateTitikGps(nolg, body.lat, body.lng, {
          operatorNama: user?.name ?? 'Petugas Geotag',
          catatan: body.catatan,
          scope: wilayahScope,
        });
        return { success: true, ...result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = err.message.includes('tidak ditemukan') ? 404 : 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: [
        'SUPERADMIN',
        'MANAGER',
        'SUPERVISOR',
        'STAFF',
        'PELAKSANA',
        'PENCATAT',
        'STAFF_ADMIN_BILLING',
        'VERIFIKATOR_1',
      ],
      params: detailPelangganParamsSchema,
      body: updateGpsBodySchema,
    }
  )

  // 18. Progress - Monitoring Per Wilayah / Seksi (Menu 5.2)
  .get(
    '/progress/wilayah/:thbl',
    async ({ params: { thbl }, query, wilayahScope, set }) => {
      try {
        const data = await caterProgressService.getProgressPerWilayah(thbl, {
          scope: wilayahScope,
          pw: query?.pw,
        });
        return { success: true, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      params: thblParamsSchema,
      query: t.Object({ pw: t.Optional(t.String()) }),
    }
  )

  // 19. Progress - Monitoring Produktivitas Cater (Menu 5.3)
  .get(
    '/progress/cater/:thbl',
    async ({ params: { thbl }, query, wilayahScope, set }) => {
      try {
        const data = await caterProgressService.getProgressPerCater(thbl, {
          scope: wilayahScope,
          pw: query?.pw,
        });
        return { success: true, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      params: thblParamsSchema,
      query: t.Object({ pw: t.Optional(t.String()) }),
    }
  )

  // 19b. Progress - Riwayat Sesi Harian Petugas Lapangan
  .get(
    '/progress/riwayat-sesi/:thbl',
    async ({ params: { thbl }, query, wilayahScope, set }) => {
      try {
        const data = await caterProgressService.getRiwayatSesiPetugas(thbl, {
          scope: wilayahScope,
          pw: query?.pw,
        });
        return { success: true, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      params: thblParamsSchema,
      query: t.Object({ pw: t.Optional(t.String()) }),
    }
  )

  // 20. Progress - Ikhtisar Pemakaian Ekstrim > 100 m3 (Menu 5.5)
  .get(
    '/progress/ekstrim/:thbl',
    async ({ params: { thbl }, query, wilayahScope, set }) => {
      try {
        const data = await caterProgressService.getIkhtisarEkstrim(thbl, query.limit, {
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, count: data.length, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      params: thblParamsSchema,
      query: ikhtisarQuerySchema,
    }
  )

  // 21. Progress - Ikhtisar Pemakaian 0 Kubik (Menu 5.7)
  .get(
    '/progress/pemakaian-nol/:thbl',
    async ({ params: { thbl }, query, wilayahScope, set }) => {
      try {
        const data = await caterProgressService.getIkhtisarPemakaianNol(thbl, query.limit, {
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, count: data.length, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      params: thblParamsSchema,
      query: ikhtisarQuerySchema,
    }
  )

  // 21b. Progress - Ikhtisar Pemakaian Turun Drastis (Menu 5.8)
  .get(
    '/progress/turun/:thbl',
    async ({ params: { thbl }, query, wilayahScope, set }) => {
      try {
        const data = await caterProgressService.getIkhtisarTurun(thbl, query.limit, {
          scope: wilayahScope,
          pw: query.pw,
        });
        return { success: true, count: data.length, data };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      params: thblParamsSchema,
      query: ikhtisarQuerySchema,
    }
  )

  // 22. Spasial - Visualisasi GeoJSON Peta Cater (Menu 6.1 - Internal Only)
  .get(
    '/map/geojson',
    async ({ query, wilayahScope, set }) => {
      try {
        const data = await mapService.getPelangganGeoJson(query.ruteKode, query.thbl, {
          scope: wilayahScope,
          pw: query.pw,
        });
        return data;
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
      query: mapGeoJsonQuerySchema,
    }
  )

  // 23. Progress - Live Monitoring Real-Time Lapangan
  .get(
    '/progress/monitoring-lapangan',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.monitoring.lapangan');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const result = await caterProgresService.getMonitoringProgres(thbl, {
          scope: wilayahScope,
          pw,
        });
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 24. Laporan - Monitoring Kubikasi Koreksi & Audit Trail
  .get(
    '/laporan/monitoring-koreksi',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.laporan.koreksi');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const result = await laporanKoreksiService.getLaporanKoreksi(thbl, {
          scope: wilayahScope,
          pw,
        });
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 24b. Laporan - Rekapitulasi Kelainan Meter
  .get(
    '/laporan/kelainan-meter',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.laporan.kelainan');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const result = await laporanKelainanService.getLaporanKelainan(thbl, {
          scope: wilayahScope,
          pw,
        });
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 24c. Laporan - Evaluasi Produktivitas Petugas
  .get(
    '/laporan/evaluasi-petugas',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.laporan.evaluasi');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const result = await laporanEvaluasiService.getEvaluasiPetugas(thbl, {
          scope: wilayahScope,
          pw,
        });
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 24d. Laporan - Rekap Stand Awal & Akhir
  .get(
    '/laporan/stand-awal-akhir',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.laporan.stand');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const limit = Number((query as any)?.limit ?? 100);
        const result = await laporanStandAwalAkhirService.getStandAwalAkhir(thbl, limit, {
          scope: wilayahScope,
          pw,
        });
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 25. Progress - Monitoring Per Wilayah
  .get(
    '/progress/monitoring-wilayah',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.progress.monitoring_wilayah');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const result = await caterProgressService.getProgressPerWilayah(thbl, {
          scope: wilayahScope,
          pw,
        });
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 26. Progress - Monitoring Anomali Kubikasi
  .get(
    '/progress/anomali',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.progress.anomali');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const jenis = (query as any)?.jenis;
        const limit = Number((query as any)?.limit ?? 100);
        const search = (query as any)?.search;
        const result = await caterProgressService.getAnomaliKubikasi(thbl, jenis, limit, search, {
          scope: wilayahScope,
          pw,
        });
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 27. Meter - Cek Foto Petugas Lapangan
  .get(
    '/meter/cek-foto',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.meter.cek_foto');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const filterKondisi = (query as any)?.filterKondisi;
        const ruteKode = (query as any)?.ruteKode;
        const limit = Number((query as any)?.limit ?? 30);
        const offset = Number((query as any)?.offset ?? 0);
        const search = (query as any)?.search;
        const result = await caterProgressService.getCekFotoList(
          thbl,
          filterKondisi,
          ruteKode,
          limit,
          offset,
          search,
          { scope: wilayahScope, pw }
        );
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  )

  // 28. Progress - Audit & Rekonsiliasi Anomali SSOT
  .get(
    '/progress/audit-anomali',
    async ({ query, wilayahScope, set }) => {
      try {
        const pw = (query as any)?.pw;
        const effectivePws = resolveScopedWilayahList(wilayahScope, pw, 'cater.progress.audit_anomali');
        const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
        const thbl = (query as any)?.thbl || (await getActivePeriode(db, singlePw));
        const kode = (query as any)?.kode;
        const kategori = (query as any)?.kategori;
        const limit = Number((query as any)?.limit ?? 50);
        const offset = Number((query as any)?.offset ?? 0);
        const search = (query as any)?.search;
        const result = await caterProgressService.getAuditAnomali(
          thbl,
          kode,
          kategori,
          limit,
          offset,
          search,
          { scope: wilayahScope, pw }
        );
        return { success: true, data: result };
      } catch (err: any) {
        if (err instanceof WilayahValidationError) throw err;
        set.status = 500;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: CATER_INTERNAL_READ_ROLES,
    }
  );

import { Elysia, t } from 'elysia';
import type { AppRole } from '@cater/db';
import { WilayahValidationError } from '@cater/types';
import { authPlugin } from "@cater/backend/plugins/auth";
import {
  createMasterWilayahPelayanan,
  listMasterWilayahPelayanan,
  updateMasterWilayahPelayanan,
} from "@cater/backend/lib/auth/wilayah-scope";
import { masterPetugasService } from "@/server/services/master/master-petugas.service";
import { masterExtendedService } from "@/server/services/master/master-extended.service";

function rethrowIfWilayahError(err: unknown): void {
  if (
    err instanceof WilayahValidationError ||
    (err as { name?: string })?.name === 'WilayahValidationError'
  ) {
    throw err;
  }
}

const MASTER_READ_ROLES: AppRole[] = [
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

const MASTER_WRITE_ROLES: AppRole[] = [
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

export const masterRouter = new Elysia({ prefix: '/master' })
  .use(authPlugin)

  // 0a. Daftar master wilayah pelayanan dinamis
  .get(
    '/wilayah-pelayanan',
    async ({ query, wilayahScope }) => {
      const data = await listMasterWilayahPelayanan({
        scope: wilayahScope,
        includeStats: query.includeStats === 'true',
        onlyAllowedForScope: query.onlyAllowed !== 'false',
      });
      return {
        success: true,
        data,
        scope: {
          allowedWilayah: wilayahScope.allowedWilayah,
          isCrossWilayah: wilayahScope.isCrossWilayah,
          primaryWilayah: wilayahScope.primaryWilayah,
          selectedWilayah: wilayahScope.selectedWilayah ?? null,
        },
      };
    },
    {
      requireAuth: true,
      query: t.Object({
        includeStats: t.Optional(t.String()),
        onlyAllowed: t.Optional(t.String()),
      }),
    }
  )

  // 0c. Tambah wilayah dari impor/master dinamis (PW7, PW12, dll.)
  .post(
    '/wilayah-pelayanan',
    async ({ body, set }) => {
      try {
        const created = await createMasterWilayahPelayanan(body);
        return { success: true, data: created };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message || 'Gagal menambah wilayah pelayanan.' };
      }
    },
    {
      requireRole: ['SUPERADMIN'],
      body: t.Object({
        kode: t.String({ minLength: 2, pattern: '^[A-Z][A-Z0-9_-]{1,19}$' }),
        nama: t.Optional(t.String({ minLength: 2 })),
        namaKantor: t.Optional(t.Nullable(t.String())),
        alamatKantor: t.Optional(t.Nullable(t.String())),
        teleponKantor: t.Optional(t.Nullable(t.String())),
        latitude: t.Optional(t.Nullable(t.Number())),
        longitude: t.Optional(t.Nullable(t.Number())),
        aktif: t.Optional(t.Boolean()),
        urutan: t.Optional(t.Number({ minimum: 1 })),
      }),
    }
  )

  // 0b. Update Metadata Kantor Wilayah Pelayanan (Hanya SUPERADMIN)
  .put(
    '/wilayah-pelayanan/:kode',
    async ({ params: { kode }, body, set }) => {
      const updated = await updateMasterWilayahPelayanan(kode, body);
      if (!updated) {
        set.status = 404;
        return {
          success: false,
          error: `Wilayah pelayanan ${kode} tidak ditemukan.`,
        };
      }
      return { success: true, data: updated };
    },
    {
      requireRole: ['SUPERADMIN'],
      params: t.Object({ kode: t.String() }),
      body: t.Object({
        nama: t.Optional(t.String({ minLength: 2 })),
        namaKantor: t.Optional(t.Nullable(t.String())),
        alamatKantor: t.Optional(t.Nullable(t.String())),
        teleponKantor: t.Optional(t.Nullable(t.String())),
        latitude: t.Optional(t.Nullable(t.Number())),
        longitude: t.Optional(t.Nullable(t.Number())),
        aktif: t.Optional(t.Boolean()),
      }),
    }
  )

  .guard({
    requireRole: MASTER_READ_ROLES,
  })

  // 1. Daftar seluruh petugas cater
  .get(
    '/petugas',
    async ({ query, wilayahScope }) => {
      const data = await masterPetugasService.getDaftarPetugas({
        scope: wilayahScope,
        pw: query.pw,
      });
      return { success: true, data };
    },
    {
      query: t.Object({
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 2. Tambah petugas baru
  .post(
    '/petugas',
    async ({ body, wilayahScope, set }) => {
      try {
        const result = await masterPetugasService.tambahPetugas(body, wilayahScope);
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: t.Object({
        id: t.String({ minLength: 2 }),
        nama: t.String({ minLength: 2 }),
        noHp: t.Optional(t.String()),
        aktif: t.Optional(t.Boolean()),
        wilayahPelayananKode: t.Optional(t.Nullable(t.String())),
      }),
    }
  )

  // 3. Update petugas
  .put(
    '/petugas/:id',
    async ({ params: { id }, body, wilayahScope, set }) => {
      try {
        const result = await masterPetugasService.updatePetugas(id, body, wilayahScope);
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      params: t.Object({ id: t.String() }),
      body: t.Object({
        nama: t.Optional(t.String()),
        noHp: t.Optional(t.String()),
        aktif: t.Optional(t.Boolean()),
        wilayahPelayananKode: t.Optional(t.Nullable(t.String())),
      }),
    }
  )

  // 4. Daftar rute dan pemetaan penugasan
  .get(
    '/pemetaan-petugas',
    async ({ query, wilayahScope }) => {
      const data = await masterPetugasService.getPemetaanRute({
        scope: wilayahScope,
        pw: query.pw,
      });
      return { success: true, data };
    },
    {
      query: t.Object({
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 5. Assign satu rute ke petugas
  .post(
    '/pemetaan-petugas/assign',
    async ({ body, wilayahScope, set }) => {
      try {
        const result = await masterPetugasService.assignRute(
          body.ruteKode,
          body.petugasId ?? null,
          body.statusSementara ?? false,
          wilayahScope
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: t.Object({
        ruteKode: t.String(),
        petugasId: t.Nullable(t.String()),
        statusSementara: t.Optional(t.Boolean()),
      }),
    }
  )

  // 5b. Update urutan rute baca petugas
  .post(
    '/pemetaan-petugas/urutan-rute',
    async ({ body, wilayahScope, set }) => {
      try {
        const result = await masterPetugasService.updateUrutanRutePetugas(
          body.items,
          wilayahScope
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: t.Object({
        items: t.Array(
          t.Object({
            ruteKode: t.String(),
            noUrut: t.Number(),
          })
        ),
      }),
    }
  )

  // 6. Batch assign rute ke petugas
  .post(
    '/pemetaan-petugas/batch-assign',
    async ({ body, wilayahScope, set }) => {
      try {
        const result = await masterPetugasService.batchAssignRute(
          body.ruteKodes,
          body.petugasId ?? null,
          wilayahScope
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: t.Object({
        ruteKodes: t.Array(t.String()),
        petugasId: t.Nullable(t.String()),
      }),
    }
  )

  // 7. Ambil urutan langkah jalan rute
  .get(
    '/urut',
    async ({ query, wilayahScope }) => {
      const data = await masterExtendedService.getUrutanRute(query.ruteKode, {
        scope: wilayahScope,
        pw: query.pw,
      });
      return { success: true, data };
    },
    {
      query: t.Object({
        ruteKode: t.Optional(t.String()),
        pw: t.Optional(t.String()),
      }),
    }
  )

  // 8. Simpan urutan langkah baru rute
  .post(
    '/urut',
    async ({ body, wilayahScope, set }) => {
      try {
        const result = await masterExtendedService.simpanUrutanRute(
          body.ruteKode,
          body.items,
          body.periode ?? '202611',
          wilayahScope
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      body: t.Object({
        ruteKode: t.String(),
        periode: t.Optional(t.String()),
        items: t.Array(
          t.Object({
            nolg: t.String(),
            urutan: t.Number(),
          })
        ),
      }),
    }
  )

  // 9. Master Kode Kelainan
  .get('/kelainan', async () => {
    const data = await masterExtendedService.getDaftarKelainan();
    return { success: true, data };
  })

  // 9b. Tambah Kode Kelainan Baru
  .post(
    '/kelainan',
    async ({ body, set }) => {
      try {
        const result = await masterExtendedService.tambahKelainan(body);
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: MASTER_WRITE_ROLES,
      body: t.Object({
        kodeTmss: t.String({ minLength: 1, maxLength: 10 }),
        nama: t.String({ minLength: 1, maxLength: 100 }),
        kategori: t.Union([
          t.Literal('TERBACA'),
          t.Literal('KENDALA_AKSES'),
          t.Literal('KENDALA_TEKNIS'),
          t.Literal('KERUSAKAN_FISIK'),
          t.Literal('PELANGGARAN'),
        ]),
        modeHitung: t.Union([
          t.Literal('SELISIH_FISIK'),
          t.Literal('TAKSASI_HISTORI'),
          t.Literal('NOL'),
          t.Literal('METER_BARU'),
          t.Literal('MUDA_KEMBALI'),
          t.Literal('KREDIT_TAKSASI'),
        ]),
        deskripsi: t.Optional(t.Nullable(t.String())),
        aktif: t.Optional(t.Boolean()),
        isKendalaAkses: t.Optional(t.Boolean()),
        triggerBacaMandiri: t.Optional(t.Boolean()),
      }),
    }
  )

  // 10. Update Kode Kelainan
  .put(
    '/kelainan/:kode',
    async ({ params: { kode }, body, set }) => {
      try {
        const result = await masterExtendedService.updateKelainan(kode, body);
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: MASTER_WRITE_ROLES,
      params: t.Object({ kode: t.String() }),
      body: t.Object({
        nama: t.Optional(t.String()),
        kategori: t.Optional(
          t.Union([
            t.Literal('TERBACA'),
            t.Literal('KENDALA_AKSES'),
            t.Literal('KENDALA_TEKNIS'),
            t.Literal('KERUSAKAN_FISIK'),
            t.Literal('PELANGGARAN'),
          ])
        ),
        modeHitung: t.Optional(
          t.Union([
            t.Literal('SELISIH_FISIK'),
            t.Literal('TAKSASI_HISTORI'),
            t.Literal('NOL'),
            t.Literal('METER_BARU'),
            t.Literal('MUDA_KEMBALI'),
            t.Literal('KREDIT_TAKSASI'),
          ])
        ),
        deskripsi: t.Optional(t.Nullable(t.String())),
        aktif: t.Optional(t.Boolean()),
        isKendalaAkses: t.Optional(t.Boolean()),
        triggerBacaMandiri: t.Optional(t.Boolean()),
      }),
    }
  )

  // 11. Manajemen User (Hanya Superadmin & Otoritas Berwenang)
  .get(
    '/users',
    async ({ query, wilayahScope }) => {
      const data = await masterExtendedService.getDaftarUsers({
        scope: wilayahScope,
        pw: query.pw,
        wilayahKerja: query.wilayahKerja,
      });
      return { success: true, data };
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'VERIFIKATOR_3', 'DIREKSI', 'SENIOR_MANAGER'],
      query: t.Object({
        pw: t.Optional(t.String()),
        wilayahKerja: t.Optional(t.String()),
      }),
    }
  )

  // 11b. Update Peran & Status User (Hanya Superadmin & Otoritas Berwenang)
  .put(
    '/users/:id/role',
    async ({ params, body, user, wilayahScope, set }: any) => {
      try {
        const result = await masterExtendedService.updateUserRoleAndStatus(
          params.id,
          body.role,
          body.status,
          {
            bagian: body.bagian,
            wilayahKerja: body.wilayahKerja,
            wilayahScopes: body.wilayahScopes,
            jabatanNama: body.jabatanNama,
            unitKerja: body.unitKerja,
            level: body.level,
            alasanMutasiWilayah: body.alasanMutasiWilayah,
          },
          {
            scope: wilayahScope,
            actorUserId: user?.id ?? null,
          }
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'VERIFIKATOR_3', 'DIREKSI', 'SENIOR_MANAGER'],
      body: t.Object({
        role: t.String(),
        status: t.Optional(t.Union([t.Literal('AKTIF'), t.Literal('NONAKTIF')])),
        bagian: t.Optional(t.String()),
        wilayahKerja: t.Optional(t.String()),
        wilayahScopes: t.Optional(t.Array(t.String())),
        jabatanNama: t.Optional(t.String()),
        unitKerja: t.Optional(t.String()),
        level: t.Optional(t.String()),
        alasanMutasiWilayah: t.Optional(t.String()),
      }),
    }
  )

  // 11c. Tambah Pengguna Baru (Hanya Superadmin & Direksi)
  .post(
    '/users',
    async ({ body, user, wilayahScope, set }: any) => {
      try {
        const result = await masterExtendedService.createUser(body, {
          scope: wilayahScope,
          actorUserId: user?.id ?? null,
        });
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'DIREKSI'],
      body: t.Object({
        name: t.String({ minLength: 2 }),
        email: t.String({ format: 'email' }),
        password: t.String({ minLength: 8 }),
        role: t.String(),
        roles: t.Optional(t.Array(t.String())),
        nip: t.Optional(t.String()),
        level: t.Optional(t.String()),
        bagian: t.Optional(t.String()),
        wilayahKerja: t.Optional(t.String()),
        wilayahScopes: t.Optional(t.Array(t.String())),
        jabatanNama: t.Optional(t.String()),
        unitKerja: t.Optional(t.String()),
        noHp: t.Optional(t.String()),
        wajibGantiPassword: t.Optional(t.Boolean()),
      }),
    }
  )

  // 12. Matriks Hak Akses RBAC
  .get(
    '/otorisasi',
    async () => {
      const data = await masterExtendedService.getMatriksOtorisasi();
      return { success: true, data };
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'VERIFIKATOR_3', 'DIREKSI', 'SENIOR_MANAGER'],
    }
  )

  // 13. Update Matriks Hak Akses RBAC (Hanya Superadmin & Otoritas Berwenang)
  .put(
    '/otorisasi',
    async ({ body, user, set }: any) => {
      try {
        const result = await masterExtendedService.updateMatriksOtorisasi(
          body.items,
          user?.id
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'VERIFIKATOR_3', 'DIREKSI', 'SENIOR_MANAGER'],
      body: t.Object({
        items: t.Array(
          t.Object({
            id: t.Optional(t.String()),
            modulKey: t.String(),
            modulNama: t.Optional(t.String()),
            modul: t.Optional(t.String()),
            kategori: t.Optional(t.String()),
            deskripsi: t.Optional(t.String()),
            urutan: t.Optional(t.Number()),
            superadmin: t.Optional(t.Boolean()),
            direksi: t.Optional(t.Boolean()),
            seniorManager: t.Optional(t.Boolean()),
            manager: t.Optional(t.Boolean()),
            supervisor: t.Optional(t.Boolean()),
            staff: t.Optional(t.Boolean()),
            pelaksana: t.Optional(t.Boolean()),
            // Legacy perizinan
            staffBilling: t.Optional(t.Boolean()),
            verifikator1: t.Optional(t.Boolean()),
            verifikator2: t.Optional(t.Boolean()),
            verifikator3: t.Optional(t.Boolean()),
            executive: t.Optional(t.Boolean()),
          })
        ),
      }),
    }
  )

  // 14. Ambil Izin Efektif Pengguna (Termasuk Custom Override Si A)
  .get(
    '/users/:id/hak-akses',
    async ({ params, wilayahScope, set }: any) => {
      try {
        await masterExtendedService.assertUserManagementScope(
          params.id,
          wilayahScope
        );
        const data = await masterExtendedService.getUserEffectivePermissions(params.id);
        return { success: true, data };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'VERIFIKATOR_3', 'DIREKSI', 'SENIOR_MANAGER'],
    }
  )

  // 15. Simpan / Perbarui Override Hak Akses Pengguna (Kustomisasi Si A)
  .put(
    '/users/:id/hak-akses',
    async ({ params, body, user, wilayahScope, set }: any) => {
      try {
        await masterExtendedService.assertUserManagementScope(
          params.id,
          wilayahScope
        );
        const result = await masterExtendedService.setUserPermissionOverrides(
          params.id,
          body.overrides,
          user?.id
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'VERIFIKATOR_3', 'DIREKSI', 'SENIOR_MANAGER'],
      body: t.Object({
        overrides: t.Array(
          t.Object({
            modulKey: t.String(),
            granted: t.Optional(t.Boolean()),
            canRead: t.Optional(t.Boolean()),
            canCreate: t.Optional(t.Boolean()),
            canUpdate: t.Optional(t.Boolean()),
            canDelete: t.Optional(t.Boolean()),
            canPost: t.Optional(t.Boolean()),
            catatan: t.Optional(t.String()),
          })
        ),
      }),
    }
  )

  // 16. Reset Override Hak Akses Pengguna ke Bawaan Role
  .delete(
    '/users/:id/hak-akses/:modulKey',
    async ({ params, wilayahScope, set }: any) => {
      try {
        await masterExtendedService.assertUserManagementScope(
          params.id,
          wilayahScope
        );
        const result = await masterExtendedService.resetUserPermissionOverride(
          params.id,
          params.modulKey
        );
        return { success: true, data: result };
      } catch (err: any) {
        rethrowIfWilayahError(err);
        set.status = 400;
        return { success: false, error: err.message };
      }
    },
    {
      requireRole: ['SUPERADMIN', 'EXECUTIVE', 'VERIFIKATOR_3', 'DIREKSI', 'SENIOR_MANAGER'],
    }
  );

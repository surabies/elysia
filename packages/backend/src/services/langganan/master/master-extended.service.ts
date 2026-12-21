/**
 * Service: Master Data Lanjutan (Urutan Rute, Kode Kelainan, User Management, Matriks Otorisasi)
 * Lapisan: 2. Service Layer (Drizzle ORM)
 */

import { eq, and, sql, asc, gt, isNull, lte, or } from 'drizzle-orm';
import {
  db,
  pelanggan,
  ruteCater,
  masterKondisiCatat,
  user,
  account,
  userRoles,
  userWilayahPelayananScope,
  pegawai,
  petugasCater,
  rolePermissions,
  userPermissionOverrides,
  type AppRole,
} from '@cater/db';
import { hashPassword } from 'better-auth/crypto';
import {
  DEFAULT_CROSS_WILAYAH_ROLES,
  WilayahValidationError,
  normalizeWilayahPelayananKode,
  parseWilayahPelayananKodeOrThrow,
  wilayahPelayananToWilayahKerja,
  type UserEffectivePermission,
  type WilayahKerjaPegawai,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from '@cater/types';
import type { ModeHitungKondisi } from '@cater/db';
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  recordMutasiWilayahAudit,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import { aturanAnomaliService } from '../../pencatat-meter/cater/aturan-anomali.service';
import { sinkronkanRuteDpmSemuaPeriode } from '../../pencatat-meter/rute/rute-dpm-sync.service';

function parseValidWilayahKerjaOrThrow(
  raw: unknown,
  fieldName = 'wilayahKerja'
): WilayahKerjaPegawai {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    throw new WilayahValidationError(
      `Parameter ${fieldName} wajib diisi dengan kode wilayah aktif atau KANTOR_PUSAT.`,
      'INVALID_WILAYAH_KODE',
      400
    );
  }
  const cleaned = String(raw).trim().toUpperCase();
  if (cleaned === 'KANTOR_PUSAT') return cleaned;
  const normalizedPw = normalizeWilayahPelayananKode(cleaned);
  if (normalizedPw) {
    return wilayahPelayananToWilayahKerja(normalizedPw);
  }
  throw new WilayahValidationError(
    `Parameter ${fieldName} tidak valid: "${String(raw)}". Gunakan kode wilayah aktif atau KANTOR_PUSAT.`,
    'INVALID_WILAYAH_KODE',
    400
  );
}

function resolveUserScopePws(
  wilayahKerja: WilayahKerjaPegawai,
  rawScopes?: string[]
): { targetPws: WilayahPelayananKode[]; primaryPw: WilayahPelayananKode | null } {
  const fromWk = normalizeWilayahPelayananKode(wilayahKerja);
  if (rawScopes !== undefined) {
    const parsed = Array.from(
      new Set(rawScopes.map((s) => parseWilayahPelayananKodeOrThrow(s, 'wilayahScopes')))
    );
    if (fromWk && !parsed.includes(fromWk)) {
      parsed.unshift(fromWk);
    }
    const primaryPw = fromWk ?? parsed[0] ?? null;
    return { targetPws: parsed, primaryPw };
  }
  if (fromWk) {
    return { targetPws: [fromWk], primaryPw: fromWk };
  }
  return { targetPws: [], primaryPw: null };
}

function assertTargetUserScopeAccessible(
  scope: WilayahScopeContext | undefined,
  wilayahKerja: string | null | undefined,
  targetPws: WilayahPelayananKode[],
  contextLabel: string,
  targetRoles: readonly string[] = []
): void {
  if (!scope) {
    assertScopedRecordAccess(scope, null, 'Pengguna target', contextLabel);
    return;
  }
  if (scope.isCrossWilayah) return;
  if (
    targetRoles.some((role) =>
      (DEFAULT_CROSS_WILAYAH_ROLES as readonly string[]).includes(role)
    )
  ) {
    throw new WilayahValidationError(
      'Akses ditolak: pengguna dengan wewenang lintas-wilayah hanya dapat dikelola oleh akun lintas-wilayah.',
      'FORBIDDEN_WILAYAH_SCOPE',
      403
    );
  }
  if (wilayahKerja?.toUpperCase() === 'KANTOR_PUSAT' || targetPws.length === 0) {
    assertScopedRecordAccess(scope, null, 'Pengguna target', contextLabel);
  }
  for (const pw of targetPws) {
    assertScopedRecordAccess(scope, pw, 'Pengguna target', contextLabel);
  }
}

export interface PelangganUrutanItem {
  nolg: string;
  nama: string;
  alamat: string | null;
  tarifKode: string | null;
  ruteKode: string | null;
  urutan: number;
  noMeter: string | null;
}

export interface KelainanMasterItem {
  kodeTmss: string;
  nama: string;
  kategori: string;
  modeHitung: ModeHitungKondisi | string;
  isKendalaAkses: boolean;
  triggerBacaMandiri: boolean;
  deskripsi: string | null;
  aktif: boolean;
}

export interface UserManagementItem {
  id: string;
  name: string | null;
  email: string;
  role: string;
  roles?: string[];
  jabatan: string | null;
  unitKerja: string | null;
  bagian?: string | null;
  wilayahKerja?: string | null;
  wilayahScopes?: WilayahPelayananKode[];
  level?: string | null;
  nip?: string | null;
  noHp?: string | null;
  status: 'AKTIF' | 'NONAKTIF';
  createdAt: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: AppRole | string;
  roles?: string[];
  nip?: string;
  level?: 'DIREKSI' | 'SENIOR_MANAGER' | 'MANAGER' | 'SUPERVISOR' | 'STAFF_PENYELIA' | 'PELAKSANA';
  bagian?: 'PENCATAT_METER' | 'LANGGANAN' | 'PENAGIHAN' | 'RPM' | 'DISTRIBUSI' | 'UMUM' | string;
  wilayahKerja?: string;
  wilayahScopes?: string[];
  jabatanNama?: string;
  unitKerja?: string;
  noHp?: string;
  wajibGantiPassword?: boolean;
}

export interface MatriksHakAksesItem {
  id?: string;
  modulKey: string;
  modulNama: string;
  modul?: string; // kompatibilitas label
  kategori: string;
  bagian: string; // 'PENCATAT_METER' | 'LANGGANAN' | 'DISTRIBUSI' | 'RPM' | 'PENAGIHAN' | 'UMUM'
  deskripsi: string;
  urutan?: number;
  superadmin: boolean;
  direksi: boolean;
  seniorManager: boolean;
  manager: boolean;
  supervisor: boolean;
  staff: boolean;
  pelaksana: boolean;
  // Legacy perizinan (backward-compatibility)
  staffBilling?: boolean;
  verifikator1?: boolean;
  verifikator2?: boolean;
  verifikator3?: boolean;
  executive?: boolean;
  updatedAt?: string | null;
}

const DEFAULT_MATRIKS_RBAC: Omit<MatriksHakAksesItem, 'id' | 'updatedAt'>[] = [
  // --- Modul Bagian Pencatat Meter (CATER) ---
  {
    modulKey: 'monitoring_gis',
    modulNama: 'GIS & Monitoring Cater',
    kategori: 'OPERASIONAL',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Live tracking & progres rute baca meter',
    urutan: 1,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: true,
    staffBilling: true,
    verifikator1: true,
    verifikator2: true,
    verifikator3: true,
    executive: true,
  },
  {
    modulKey: 'verif_ring1',
    modulNama: 'Verifikasi Ring 1',
    kategori: 'VERIFIKASI',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Screening anomali foto meter & instruksi cek ulang',
    urutan: 2,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: true,
    verifikator2: true,
    verifikator3: true,
    executive: false,
  },
  {
    modulKey: 'verif_ring2',
    modulNama: 'Verifikasi Ring 2',
    kategori: 'VERIFIKASI',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Approval deviasi pemakaian air tingkat cabang',
    urutan: 3,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: false,
    staff: false,
    pelaksana: false,
    staffBilling: false,
    verifikator1: false,
    verifikator2: true,
    verifikator3: true,
    executive: false,
  },
  {
    modulKey: 'verif_ring3',
    modulNama: 'Verifikasi Ring 3',
    kategori: 'VERIFIKASI',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Pengesahan final pelepasan data ke billing DRD',
    urutan: 4,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: false,
    supervisor: false,
    staff: false,
    pelaksana: false,
    staffBilling: false,
    verifikator1: false,
    verifikator2: false,
    verifikator3: true,
    executive: true,
  },
  {
    modulKey: 'verif_mandiri',
    modulNama: 'Verifikasi Mandiri',
    kategori: 'VERIFIKASI',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Validasi lapor angka meter mandiri warga',
    urutan: 5,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: true,
    verifikator2: true,
    verifikator3: true,
    executive: false,
  },
  {
    modulKey: 'manual_add',
    modulNama: 'Manual ADD & Taksasi',
    kategori: 'OPERASIONAL',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Input darurat angka meter & taksasi rute',
    urutan: 6,
    superadmin: true,
    direksi: false,
    seniorManager: false,
    manager: false,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: true,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  {
    modulKey: 'koreksi_stand',
    modulNama: 'Koreksi Stand Meter',
    kategori: 'OPERASIONAL',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Revisi angka stand pasca-verifikasi & audit trail',
    urutan: 7,
    superadmin: true,
    direksi: false,
    seniorManager: true,
    manager: true,
    supervisor: false,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: false,
    verifikator2: true,
    verifikator3: true,
    executive: false,
  },
  {
    modulKey: 'closing_drd',
    modulNama: 'Tutup Periode & DRD',
    kategori: 'BILLING',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Kunci periode pembacaan meter & pembentukan DRD',
    urutan: 8,
    superadmin: true,
    direksi: false,
    seniorManager: true,
    manager: false,
    supervisor: false,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: false,
    verifikator2: false,
    verifikator3: true,
    executive: false,
  },
  {
    modulKey: 'laporan_drd',
    modulNama: 'Laporan & Analitik',
    kategori: 'BILLING',
    bagian: 'PENCATAT_METER',
    deskripsi: 'Rekapitulasi pembacaan meter & performa petugas',
    urutan: 9,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: true,
    verifikator2: true,
    verifikator3: true,
    executive: true,
  },
  // --- Modul Bagian Hubungan Langganan (Hublang / Pemasaran) ---
  {
    modulKey: 'pengaduan_air',
    modulNama: 'Pengaduan & Tiket Layanan',
    kategori: 'LANGGANAN',
    bagian: 'LANGGANAN',
    deskripsi: 'Keluhan pelanggan, pipa bocor & tindak lanjut layanan',
    urutan: 10,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: true,
    staffBilling: true,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  {
    modulKey: 'langganan_pasang_baru',
    modulNama: 'Pasang Sambungan Baru (PB)',
    kategori: 'LANGGANAN',
    bagian: 'LANGGANAN',
    deskripsi: 'Survei teknis & persetujuan sambungan langganan baru',
    urutan: 11,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: false,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  {
    modulKey: 'langganan_mutasi_tarif',
    modulNama: 'Mutasi Golongan, Wilayah & Balik Nama',
    kategori: 'LANGGANAN',
    bagian: 'LANGGANAN',
    deskripsi: 'Perubahan tarif pelanggan, balik nama, mutasi wilayah & alur pemutusan',
    urutan: 12,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: false,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  // --- Modul Bagian Distribusi / Sub Zona ---
  {
    modulKey: 'distribusi_gis_pipa',
    modulNama: 'GIS Jaringan Pipa & Valve',
    kategori: 'DISTRIBUSI',
    bagian: 'DISTRIBUSI',
    deskripsi: 'Pemetaan pipa transmisi, katup & titik bocor',
    urutan: 13,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: true,
    staffBilling: false,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  {
    modulKey: 'distribusi_dma_tekanan',
    modulNama: 'Monitoring DMA & Tekanan Air',
    kategori: 'DISTRIBUSI',
    bagian: 'DISTRIBUSI',
    deskripsi: 'Logger tekanan air sub zona & indikasi anomali',
    urutan: 14,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: false,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  // --- Modul Bagian RPM (Rehabilitasi & Pemeliharaan Meter) ---
  {
    modulKey: 'rpm_ganti_meter',
    modulNama: 'Penggantian Meter (GWM)',
    kategori: 'RPM',
    bagian: 'RPM',
    deskripsi: 'Input & validasi fisik meter air baru/rusak',
    urutan: 15,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: true,
    staffBilling: true,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  {
    modulKey: 'rpm_tera_kalibrasi',
    modulNama: 'Uji Akurasi & Tera Meter',
    kategori: 'RPM',
    bagian: 'RPM',
    deskripsi: 'Pengujian meteran air & kalibrasi lab meter',
    urutan: 16,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: false,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  // --- Modul Bagian Penagihan ---
  {
    modulKey: 'penagihan_piutang_sp',
    modulNama: 'Piutang & Surat Peringatan (SP)',
    kategori: 'PENAGIHAN',
    bagian: 'PENAGIHAN',
    deskripsi: 'Monitoring tunggakan & penerbitan surat peringatan/segel',
    urutan: 17,
    superadmin: true,
    direksi: true,
    seniorManager: true,
    manager: true,
    supervisor: true,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
  // --- Modul Bagian Direksi & Umum (IT / Tata Kelola Pusat) ---
  {
    modulKey: 'master_konfigurasi',
    modulNama: 'Master Data & Pengguna',
    kategori: 'MASTER',
    bagian: 'UMUM',
    deskripsi: 'Kelola akun pegawai, master tarif & otorisasi sistem',
    urutan: 18,
    superadmin: true,
    direksi: true,
    seniorManager: false,
    manager: false,
    supervisor: false,
    staff: true,
    pelaksana: false,
    staffBilling: true,
    verifikator1: false,
    verifikator2: false,
    verifikator3: false,
    executive: false,
  },
];

export class MasterExtendedService {
  async assertUserManagementScope(
    userId: string,
    scope: WilayahScopeContext | undefined,
    contextLabel = 'master.users.permissions'
  ): Promise<void> {
    const now = new Date();
    const [pegawaiRows, scopeRows, targetRoleRows] = await Promise.all([
      db
        .select({ wilayahKerja: pegawai.wilayahKerja })
        .from(pegawai)
        .where(eq(pegawai.userId, userId))
        .limit(1),
      db
        .select({ kode: userWilayahPelayananScope.wilayahPelayananKode })
        .from(userWilayahPelayananScope)
        .where(
          and(
            eq(userWilayahPelayananScope.userId, userId),
            lte(userWilayahPelayananScope.validFrom, now),
            or(
              isNull(userWilayahPelayananScope.validTo),
              gt(userWilayahPelayananScope.validTo, now)
            )
          )
        ),
      db
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(eq(userRoles.userId, userId)),
    ]);
    const wilayahKerja = pegawaiRows[0]?.wilayahKerja ?? null;
    const explicitPws = Array.from(
      new Set(
        scopeRows
          .map((row) => normalizeWilayahPelayananKode(row.kode))
          .filter((pw): pw is WilayahPelayananKode => Boolean(pw))
      )
    );
    const derivedPw = normalizeWilayahPelayananKode(wilayahKerja);
    const targetPws = explicitPws.length > 0 ? explicitPws : derivedPw ? [derivedPw] : [];
    assertTargetUserScopeAccessible(
      scope,
      wilayahKerja,
      targetPws,
      contextLabel,
      targetRoleRows.map((row) => row.role)
    );
  }

  /**
   * 1. Mengambil urutan jalan pembacaan meter pelanggan dalam satu rute
   */
  async getUrutanRute(
    ruteKode?: string | null,
    options?: { scope?: WilayahScopeContext; pw?: string }
  ): Promise<{ ruteKode: string; items: PelangganUrutanItem[] }> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'master.urut.get'
    );
    if (effectivePws !== null && effectivePws.length === 0) {
      return { ruteKode: '', items: [] };
    }

    let targetRuteKode = ruteKode?.trim() || '';

    if (!targetRuteKode) {
      const rutePwCond = buildDrizzleWilayahCondition(
        ruteCater.wilayahPelayananKode,
        effectivePws
      );
      const [firstRoute] = await db
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(and(eq(ruteCater.aktif, true), rutePwCond))
        .orderBy(asc(ruteCater.noUrut), asc(ruteCater.kode))
        .limit(1);

      if (!firstRoute) {
        return { ruteKode: '', items: [] };
      }

      assertScopedRecordAccess(
        options?.scope,
        firstRoute.wilayahPelayananKode,
        `Rute ${firstRoute.kode}`,
        'master.urut.get'
      );
      targetRuteKode = firstRoute.kode;
    } else {
      const [routeRow] = await db
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(eq(ruteCater.kode, targetRuteKode))
        .limit(1);

      if (routeRow) {
        assertScopedRecordAccess(
          options?.scope,
          routeRow.wilayahPelayananKode,
          `Rute ${routeRow.kode}`,
          'master.urut.get'
        );
        if (
          effectivePws !== null &&
          (!routeRow.wilayahPelayananKode ||
            !effectivePws.includes(routeRow.wilayahPelayananKode as WilayahPelayananKode))
        ) {
          return { ruteKode: targetRuteKode, items: [] };
        }
      } else if (options?.scope && !options.scope.isCrossWilayah) {
        assertScopedRecordAccess(
          options.scope,
          null,
          `Rute ${targetRuteKode}`,
          'master.urut.get'
        );
      }
    }

    const pelPwCond = buildDrizzleWilayahCondition(
      pelanggan.wilayahPelayananKode,
      effectivePws
    );

    const rows = await db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        tarifKode: pelanggan.tarifKode,
        ruteKode: pelanggan.ruteKode,
        noUrutRute: pelanggan.noUrutRute,
        noMeter: pelanggan.noMeter,
      })
      .from(pelanggan)
      .where(and(eq(pelanggan.ruteKode, targetRuteKode), pelPwCond))
      .orderBy(asc(pelanggan.noUrutRute), asc(pelanggan.nolg))
      .limit(500);

    const items: PelangganUrutanItem[] = rows.map((r, idx) => ({
      nolg: r.nolg,
      nama: r.nama,
      alamat: r.alamat,
      tarifKode: r.tarifKode,
      ruteKode: r.ruteKode,
      urutan: r.noUrutRute && r.noUrutRute > 0 ? r.noUrutRute : idx + 1,
      noMeter: r.noMeter,
    }));

    items.sort((a, b) => a.urutan - b.urutan);

    return {
      ruteKode: targetRuteKode,
      items,
    };
  }

  /**
   * 2. Simpan urutan langkah baru rute secara permanen di master pelanggan dan semua periode DPM
   */
  async simpanUrutanRute(
    ruteKode: string,
    items: { nolg: string; urutan: number }[],
    _periode?: string,
    scope?: WilayahScopeContext
  ): Promise<{ success: boolean; totalUpdated: number }> {
    await db.transaction(async (tx) => {
      const [ruteAktif] = await tx
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(and(eq(ruteCater.kode, ruteKode), eq(ruteCater.aktif, true)))
        .for('share');
      if (!ruteAktif) {
        throw new Error(`Rute ${ruteKode} tidak ditemukan atau sudah diarsipkan.`);
      }

      assertScopedRecordAccess(
        scope,
        ruteAktif.wilayahPelayananKode,
        `Rute ${ruteKode}`,
        'master.urut.save'
      );

      const pelPwCond = scope && !scope.isCrossWilayah
        ? buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, scope.allowedWilayah)
        : undefined;

      for (const item of items) {
        // 1. Simpan permanen di master pelanggan.no_urut_rute
        await tx
          .update(pelanggan)
          .set({
            noUrutRute: item.urutan,
            ruteKode,
            updatedAt: new Date(),
          })
          .where(and(eq(pelanggan.nolg, item.nolg), pelPwCond));

        await sinkronkanRuteDpmSemuaPeriode(tx, item.nolg, ruteKode, item.urutan);
      }
    });

    return {
      success: true,
      totalUpdated: items.length,
    };
  }

  /**
   * 3. Ambil seluruh master kode kelainan
   */
  async getDaftarKelainan(): Promise<KelainanMasterItem[]> {
    const list = await db
      .select()
      .from(masterKondisiCatat)
      .orderBy(masterKondisiCatat.kodeTmss);

    return list.map((k) => ({
      kodeTmss: k.kodeTmss,
      nama: k.nama,
      kategori: k.kategori,
      modeHitung: k.modeHitung,
      isKendalaAkses: k.isKendalaAkses,
      triggerBacaMandiri: k.triggerBacaMandiri,
      deskripsi: k.deskripsi,
      aktif: k.aktif,
    }));
  }

  /**
   * 3b. Tambah kode kelainan / kondisi catat baru & sinkronkan pemetaan anomali SSOT
   */
  async tambahKelainan(input: {
    kodeTmss: string;
    nama: string;
    kategori: string;
    modeHitung: string;
    isKendalaAkses?: boolean;
    triggerBacaMandiri?: boolean;
    deskripsi?: string | null;
    aktif?: boolean;
  }): Promise<KelainanMasterItem> {
    const cleanKode = input.kodeTmss.trim().toUpperCase();
    const cleanNama = input.nama.trim();
    if (!cleanKode) {
      throw new Error('Kode kelainan (Kode STI/TMSS) wajib diisi dan tidak boleh berupa spasi kosong.');
    }
    if (!cleanNama) {
      throw new Error('Nama kondisi/kelainan wajib diisi.');
    }

    const [existing] = await db
      .select({ kodeTmss: masterKondisiCatat.kodeTmss })
      .from(masterKondisiCatat)
      .where(eq(masterKondisiCatat.kodeTmss, cleanKode));

    if (existing) {
      throw new Error(`Kode kelainan '${cleanKode}' sudah terdaftar. Gunakan menu Ubah untuk memperbarui.`);
    }

    const [inserted] = await db
      .insert(masterKondisiCatat)
      .values({
        kodeTmss: cleanKode,
        nama: cleanNama,
        kategori: input.kategori,
        modeHitung: input.modeHitung,
        isKendalaAkses: Boolean(input.isKendalaAkses),
        triggerBacaMandiri: Boolean(input.triggerBacaMandiri),
        deskripsi: input.deskripsi?.trim() || null,
        aktif: input.aktif ?? true,
      })
      .returning();

    await aturanAnomaliService.syncKondisiMeterMap(cleanKode, input.kategori);

    return {
      kodeTmss: inserted!.kodeTmss,
      nama: inserted!.nama,
      kategori: inserted!.kategori,
      modeHitung: inserted!.modeHitung,
      isKendalaAkses: inserted!.isKendalaAkses,
      triggerBacaMandiri: inserted!.triggerBacaMandiri,
      deskripsi: inserted!.deskripsi,
      aktif: inserted!.aktif,
    };
  }

  /**
   * 4. Update status atau data kelainan & sinkronkan pemetaan anomali SSOT bila kategori berubah
   */
  async updateKelainan(
    kodeTmss: string,
    input: Partial<Omit<KelainanMasterItem, 'kodeTmss'>>
  ): Promise<{ success: boolean }> {
    const cleanKode = decodeURIComponent(kodeTmss).trim();
    const [existing] = await db
      .select()
      .from(masterKondisiCatat)
      .where(eq(masterKondisiCatat.kodeTmss, cleanKode));

    if (!existing) {
      throw new Error(`Kode kelainan '${cleanKode}' tidak ditemukan.`);
    }

    const nextKategori = input.kategori ?? existing.kategori;

    await db
      .update(masterKondisiCatat)
      .set({
        ...(input.nama !== undefined ? { nama: input.nama.trim() } : {}),
        ...(input.kategori !== undefined ? { kategori: input.kategori } : {}),
        ...(input.modeHitung !== undefined ? { modeHitung: input.modeHitung } : {}),
        ...(input.isKendalaAkses !== undefined ? { isKendalaAkses: input.isKendalaAkses } : {}),
        ...(input.triggerBacaMandiri !== undefined
          ? { triggerBacaMandiri: input.triggerBacaMandiri }
          : {}),
        ...(input.deskripsi !== undefined
          ? { deskripsi: input.deskripsi?.trim() || null }
          : {}),
        ...(input.aktif !== undefined ? { aktif: input.aktif } : {}),
      })
      .where(eq(masterKondisiCatat.kodeTmss, cleanKode));

    await aturanAnomaliService.syncKondisiMeterMap(cleanKode, nextKategori);

    return { success: true };
  }

  /**
   * 5. Ambil daftar users & pegawai dengan penegakan scope wilayah pelayanan (tanpa silent fallback WILAYAH_5)
   */
  async getDaftarUsers(options?: {
    scope?: WilayahScopeContext;
    pw?: string;
    wilayahKerja?: string;
  }): Promise<UserManagementItem[]> {
    let effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'master.users.list'
    );

    let filterKantorPusatOnly = false;
    if (options?.wilayahKerja && options.wilayahKerja.trim()) {
      const rawWk = options.wilayahKerja.trim().toUpperCase();
      if (rawWk === 'KANTOR_PUSAT') {
        if (options?.scope && !options.scope.isCrossWilayah) {
          throw new WilayahValidationError(
            'Akses ditolak: akun wilayah tidak diizinkan mengakses pengguna Kantor Pusat.',
            'FORBIDDEN_WILAYAH_SCOPE',
            403
          );
        }
        filterKantorPusatOnly = true;
      } else if (rawWk !== 'ALL' && rawWk !== 'SEMUA') {
        const wkPw = parseWilayahPelayananKodeOrThrow(rawWk, 'wilayahKerja');
        const wkScoped = resolveScopedWilayahList(
          options?.scope,
          wkPw,
          'master.users.list'
        );
        if (effectivePws === null) {
          effectivePws = wkScoped;
        } else if (wkScoped !== null) {
          effectivePws = effectivePws.filter((p) => wkScoped.includes(p));
        }
      }
    }

    if (effectivePws !== null && effectivePws.length === 0) {
      return [];
    }

    const now = new Date();
    const [userList, rolesList, pegawaiList, scopeRows] = await Promise.all([
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        })
        .from(user)
        .orderBy(user.name),
      db.select().from(userRoles),
      db.select().from(pegawai),
      db
        .select({
          userId: userWilayahPelayananScope.userId,
          kode: userWilayahPelayananScope.wilayahPelayananKode,
          isPrimary: userWilayahPelayananScope.isPrimary,
        })
        .from(userWilayahPelayananScope)
        .where(
          and(
            lte(userWilayahPelayananScope.validFrom, now),
            or(
              isNull(userWilayahPelayananScope.validTo),
              gt(userWilayahPelayananScope.validTo, now)
            )
          )
        ),
    ]);

    const ROLE_PRIORITY: Record<string, number> = {
      SUPERADMIN: 100,
      DIREKSI: 95,
      EXECUTIVE: 90,
      VERIFIKATOR_3: 85,
      SENIOR_MANAGER: 80,
      VERIFIKATOR_2: 75,
      MANAGER: 70,
      VERIFIKATOR_1: 65,
      SUPERVISOR: 60,
      STAFF_ADMIN_BILLING: 55,
      STAFF: 50,
      PENCATAT: 45,
      PELAKSANA: 30,
      USER: 10,
    };

    const userRolesMap = new Map<string, string[]>();
    for (const r of rolesList) {
      const list = userRolesMap.get(r.userId) ?? [];
      list.push(r.role);
      userRolesMap.set(r.userId, list);
    }

    const roleMap = new Map<string, string>();
    for (const [userId, uRoles] of userRolesMap.entries()) {
      const sorted = [...uRoles].sort(
        (a, b) => (ROLE_PRIORITY[b] ?? 0) - (ROLE_PRIORITY[a] ?? 0)
      );
      roleMap.set(userId, sorted[0] ?? 'USER');
    }

    const userScopeMap = new Map<string, WilayahPelayananKode[]>();
    for (const s of scopeRows) {
      const pw = normalizeWilayahPelayananKode(s.kode);
      if (!pw) continue;
      const list = userScopeMap.get(s.userId) ?? [];
      if (!list.includes(pw)) {
        if (s.isPrimary) {
          list.unshift(pw);
        } else {
          list.push(pw);
        }
        userScopeMap.set(s.userId, list);
      }
    }

    const pegMap = new Map<
      string,
      {
        jabatan: string | null;
        unit: string | null;
        bagian: string | null;
        wilayahKerja: string | null;
        level: string | null;
        aktif: boolean;
        nip: string | null;
        noHp: string | null;
      }
    >();
    for (const p of pegawaiList) {
      if (p.userId) {
        pegMap.set(p.userId, {
          jabatan: p.jabatanNama,
          unit: p.unitKerja,
          bagian: p.bagian ?? 'UMUM',
          wilayahKerja: p.wilayahKerja ?? null,
          level: p.level,
          aktif: p.aktif,
          nip: p.nip,
          noHp: p.noHp,
        });
      }
    }

    const mapped: UserManagementItem[] = userList.map((u) => {
      const p = pegMap.get(u.id);
      const assignedRoles = userRolesMap.get(u.id) ?? ['USER'];
      const primaryRole = roleMap.get(u.id) ?? 'USER';
      const rawWilayahKerja = p?.wilayahKerja ?? null;
      const explicitPws = userScopeMap.get(u.id) ?? [];
      const derivedPw = normalizeWilayahPelayananKode(rawWilayahKerja);
      const wilayahScopes =
        explicitPws.length > 0 ? explicitPws : derivedPw ? [derivedPw] : [];

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: primaryRole,
        roles: assignedRoles,
        jabatan: p?.jabatan ?? 'Staf Operasional',
        unitKerja: p?.unit ?? 'Divisi Hubungan Langganan',
        bagian: p?.bagian ?? 'UMUM',
        wilayahKerja: rawWilayahKerja,
        wilayahScopes,
        level: p?.level ?? 'STAFF_PENYELIA',
        nip: p?.nip ?? null,
        noHp: p?.noHp ?? null,
        status: p?.aktif === false ? 'NONAKTIF' : 'AKTIF',
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
      };
    });

    return mapped.filter((item) => {
      if (
        !options?.scope?.isCrossWilayah &&
        item.wilayahKerja?.toUpperCase() === 'KANTOR_PUSAT'
      ) {
        return false;
      }
      if (
        !options?.scope?.isCrossWilayah &&
        (item.roles ?? []).some((role) =>
          (DEFAULT_CROSS_WILAYAH_ROLES as readonly string[]).includes(role)
        )
      ) {
        return false;
      }
      if (filterKantorPusatOnly) {
        return item.wilayahKerja?.toUpperCase() === 'KANTOR_PUSAT';
      }
      if (effectivePws !== null) {
        const pws = item.wilayahScopes ?? [];
        return pws.length > 0 && pws.every((pw) => effectivePws!.includes(pw));
      }
      return true;
    });
  }

  /**
   * 5b. Perbarui Peran Sistem (Role RBAC), Status, dan Scope Wilayah Pelayanan Pengguna
   */
  async updateUserRoleAndStatus(
    userId: string,
    newRole: AppRole | string,
    status?: 'AKTIF' | 'NONAKTIF',
    details?: {
      bagian?: string;
      wilayahKerja?: string;
      wilayahScopes?: string[];
      jabatanNama?: string;
      unitKerja?: string;
      level?: any;
      alasanMutasiWilayah?: string;
    },
    options?: {
      scope?: WilayahScopeContext;
      actorUserId?: string | null;
    }
  ) {
    const now = new Date();
    const [existingPegRows, existingScopeRows, existingRoleRows] = await Promise.all([
      db
        .select({
          id: pegawai.id,
          wilayahKerja: pegawai.wilayahKerja,
        })
        .from(pegawai)
        .where(eq(pegawai.userId, userId))
        .limit(1),
      db
        .select({
          kode: userWilayahPelayananScope.wilayahPelayananKode,
          isPrimary: userWilayahPelayananScope.isPrimary,
        })
        .from(userWilayahPelayananScope)
        .where(
          and(
            eq(userWilayahPelayananScope.userId, userId),
            lte(userWilayahPelayananScope.validFrom, now),
            or(
              isNull(userWilayahPelayananScope.validTo),
              gt(userWilayahPelayananScope.validTo, now)
            )
          )
        ),
      db
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(eq(userRoles.userId, userId)),
    ]);

    const existingPeg = existingPegRows[0] ?? null;
    const oldWilayahKerja = existingPeg?.wilayahKerja ?? null;
    const oldExplicitPws: WilayahPelayananKode[] = [];
    let oldPrimaryPw: WilayahPelayananKode | null = null;
    for (const s of existingScopeRows) {
      const pw = normalizeWilayahPelayananKode(s.kode);
      if (pw && !oldExplicitPws.includes(pw)) {
        oldExplicitPws.push(pw);
        if (s.isPrimary && !oldPrimaryPw) oldPrimaryPw = pw;
      }
    }
    const derivedOldPw = normalizeWilayahPelayananKode(oldWilayahKerja);
    const oldPws =
      oldExplicitPws.length > 0 ? oldExplicitPws : derivedOldPw ? [derivedOldPw] : [];
    oldPrimaryPw = oldPrimaryPw ?? oldPws[0] ?? null;

    assertTargetUserScopeAccessible(
      options?.scope,
      oldWilayahKerja,
      oldPws,
      'master.users.update',
      existingRoleRows.map((row) => row.role)
    );
    if (
      !options?.scope?.isCrossWilayah &&
      (DEFAULT_CROSS_WILAYAH_ROLES as readonly string[]).includes(newRole)
    ) {
      throw new WilayahValidationError(
        'Akses ditolak: hanya akun lintas-wilayah yang dapat memberikan role lintas-wilayah.',
        'FORBIDDEN_WILAYAH_SCOPE',
        403
      );
    }

    const shouldSyncWilayah =
      details?.wilayahKerja !== undefined || details?.wilayahScopes !== undefined;
    let validatedWilayahKerja: WilayahKerjaPegawai | undefined = undefined;
    let nextTargetPws: WilayahPelayananKode[] = oldPws;
    let nextPrimaryPw: WilayahPelayananKode | null = oldPrimaryPw;

    if (shouldSyncWilayah) {
      if (details?.wilayahKerja !== undefined) {
        validatedWilayahKerja = parseValidWilayahKerjaOrThrow(
          details.wilayahKerja,
          'wilayahKerja'
        );
      } else if (oldWilayahKerja) {
        validatedWilayahKerja = parseValidWilayahKerjaOrThrow(
          oldWilayahKerja,
          'wilayahKerja'
        );
      } else if (details?.wilayahScopes && details.wilayahScopes.length > 0) {
        const firstPw = parseWilayahPelayananKodeOrThrow(
          details.wilayahScopes[0],
          'wilayahScopes'
        );
        validatedWilayahKerja = wilayahPelayananToWilayahKerja(firstPw);
      } else {
        throw new WilayahValidationError(
          'Parameter wilayahKerja wajib diisi dengan kode wilayah aktif atau KANTOR_PUSAT.',
          'INVALID_WILAYAH_KODE',
          400
        );
      }

      if (options?.scope && !options.scope.isCrossWilayah) {
        if (validatedWilayahKerja === 'KANTOR_PUSAT') {
          throw new WilayahValidationError(
            'Akses ditolak: hanya otoritas lintas-wilayah yang dapat menetapkan wilayah kerja KANTOR_PUSAT.',
            'FORBIDDEN_WILAYAH_SCOPE',
            403
          );
        }
      }

      const resolved = resolveUserScopePws(validatedWilayahKerja, details?.wilayahScopes);
      nextTargetPws = resolved.targetPws;
      nextPrimaryPw = resolved.primaryPw;

      for (const pw of nextTargetPws) {
        assertScopedRecordAccess(
          options?.scope,
          pw,
          'Scope wilayah pengguna',
          'master.users.update'
        );
      }
    }

    // 1. Perbarui peran pada user_roles dengan bridging otomatis
    const rolesToAssign = new Set<string>();
    rolesToAssign.add(newRole);

    if (newRole === 'SUPERVISOR') rolesToAssign.add('VERIFIKATOR_1');
    else if (newRole === 'MANAGER') rolesToAssign.add('VERIFIKATOR_2');
    else if (newRole === 'SENIOR_MANAGER') rolesToAssign.add('VERIFIKATOR_3');
    else if (newRole === 'DIREKSI') rolesToAssign.add('EXECUTIVE');
    else if (newRole === 'STAFF') rolesToAssign.add('STAFF_ADMIN_BILLING');
    else if (newRole === 'VERIFIKATOR_1') rolesToAssign.add('SUPERVISOR');
    else if (newRole === 'VERIFIKATOR_2') rolesToAssign.add('MANAGER');
    else if (newRole === 'VERIFIKATOR_3') rolesToAssign.add('SENIOR_MANAGER');
    else if (newRole === 'EXECUTIVE') rolesToAssign.add('DIREKSI');
    else if (newRole === 'STAFF_ADMIN_BILLING') rolesToAssign.add('STAFF');

    const rawActorId = options?.actorUserId ?? options?.scope?.userId ?? null;

    await db.transaction(async (tx) => {
      let validActorId: string | null = null;
      if (rawActorId) {
        const [actorRow] = await tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.id, rawActorId))
          .limit(1);
        if (actorRow) validActorId = actorRow.id;
      }

      await tx.delete(userRoles).where(eq(userRoles.userId, userId));
      for (const r of rolesToAssign) {
        await tx
          .insert(userRoles)
          .values({
            userId,
            role: r as any,
            createdAt: now,
          })
          .onConflictDoNothing();
      }

      // 2. Sinkronkan status dan data pegawai jika akun tertaut profil pegawai
      const updatePayload: Record<string, any> = { updatedAt: now };
      if (status) {
        updatePayload.aktif = status === 'AKTIF';
      }
      if (details?.bagian) updatePayload.bagian = details.bagian;
      if (validatedWilayahKerja) updatePayload.wilayahKerja = validatedWilayahKerja;
      if (details?.jabatanNama) updatePayload.jabatanNama = details.jabatanNama;
      if (details?.unitKerja) updatePayload.unitKerja = details.unitKerja;
      if (details?.level) updatePayload.level = details.level;

      await tx.update(pegawai).set(updatePayload).where(eq(pegawai.userId, userId));

      // 3. Sinkronkan user_wilayah_pelayanan_scope & catat audit bila ada perubahan wilayah
      if (shouldSyncWilayah) {
        await tx
          .delete(userWilayahPelayananScope)
          .where(eq(userWilayahPelayananScope.userId, userId));

        for (const pw of nextTargetPws) {
          await tx.insert(userWilayahPelayananScope).values({
            userId,
            wilayahPelayananKode: pw,
            isPrimary: pw === nextPrimaryPw,
            validFrom: now,
            validTo: null,
            assignedBy: validActorId,
            catatan: details?.alasanMutasiWilayah ?? null,
            createdAt: now,
            updatedAt: now,
          });
        }

        const oldKey = `${oldWilayahKerja ?? ''}|${[...oldPws].sort().join(',')}`;
        const newKey = `${validatedWilayahKerja ?? ''}|${[...nextTargetPws].sort().join(',')}`;
        if (oldKey !== newKey) {
          await recordMutasiWilayahAudit(
            {
              entityType: 'USER_SCOPE',
              entityId: userId,
              wilayahLama: oldPrimaryPw,
              wilayahBaru: nextPrimaryPw,
              effectiveAt: now,
              alasan:
                details?.alasanMutasiWilayah?.trim() ||
                'Perubahan wilayah kerja / scope wilayah pelayanan pengguna',
              actorUserId: validActorId,
              metadata: {
                wilayahKerjaLama: oldWilayahKerja,
                wilayahKerjaBaru: validatedWilayahKerja ?? null,
                scopesLama: oldPws,
                scopesBaru: nextTargetPws,
              },
            },
            tx
          );
        }
      }
    });

    return {
      success: true,
      userId,
      role: newRole,
      status: status ?? 'AKTIF',
      wilayahKerja: validatedWilayahKerja ?? oldWilayahKerja,
      wilayahScopes: nextTargetPws,
      updatedAt: now.toISOString(),
    };
  }

  /**
   * 5c. Pembuatan Akun Baru (User, Credential Account, Role, Profil Pegawai & Wilayah Scope)
   */
  async createUser(
    input: CreateUserInput,
    options?: { scope?: WilayahScopeContext; actorUserId?: string | null }
  ) {
    const emailNorm = input.email.toLowerCase().trim();

    // 0. Validasi ketat wilayahKerja & wilayahScopes (tanpa silent default WILAYAH_5)
    const wilayahKerja = parseValidWilayahKerjaOrThrow(input.wilayahKerja, 'wilayahKerja');
    if (options?.scope && !options.scope.isCrossWilayah && wilayahKerja === 'KANTOR_PUSAT') {
      throw new WilayahValidationError(
        'Akses ditolak: hanya otoritas lintas-wilayah yang dapat membuat akun KANTOR_PUSAT.',
        'FORBIDDEN_WILAYAH_SCOPE',
        403
      );
    }

    const { targetPws, primaryPw } = resolveUserScopePws(wilayahKerja, input.wilayahScopes);
    const requestedRoles = new Set([input.role, ...(input.roles ?? [])]);
    if (
      !options?.scope?.isCrossWilayah &&
      Array.from(requestedRoles).some((role) =>
        (DEFAULT_CROSS_WILAYAH_ROLES as readonly string[]).includes(role)
      )
    ) {
      throw new WilayahValidationError(
        'Akses ditolak: hanya akun lintas-wilayah yang dapat membuat pengguna dengan role lintas-wilayah.',
        'FORBIDDEN_WILAYAH_SCOPE',
        403
      );
    }
    assertTargetUserScopeAccessible(
      options?.scope,
      wilayahKerja,
      targetPws,
      'master.users.create'
    );
    for (const pw of targetPws) {
      assertScopedRecordAccess(
        options?.scope,
        pw,
        'Scope wilayah pengguna baru',
        'master.users.create'
      );
    }

    // 1. Validasi Keunikan Email
    const [existingUser] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, emailNorm))
      .limit(1);

    if (existingUser) {
      throw new Error(`Email ${emailNorm} sudah terdaftar dalam sistem.`);
    }

    // 2. Validasi Keunikan NIP jika diisi
    if (input.nip && input.nip.trim()) {
      const [existingPeg] = await db
        .select({ id: pegawai.id })
        .from(pegawai)
        .where(eq(pegawai.nip, input.nip.trim()))
        .limit(1);

      if (existingPeg) {
        throw new Error(`NIP ${input.nip} sudah digunakan oleh pegawai lain.`);
      }
    }

    if (!input.password || input.password.length < 8) {
      throw new Error('Password minimal harus 8 karakter.');
    }

    const passwordHash = await hashPassword(input.password);
    const userId = crypto.randomUUID();
    const now = new Date();
    const rawActorId = options?.actorUserId ?? options?.scope?.userId ?? null;

    // 3. Eksekusi Atomic Transaction
    await db.transaction(async (tx) => {
      let validActorId: string | null = null;
      if (rawActorId) {
        const [actorRow] = await tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.id, rawActorId))
          .limit(1);
        if (actorRow) validActorId = actorRow.id;
      }

      // a. Insert User
      await tx.insert(user).values({
        id: userId,
        name: input.name.trim(),
        email: emailNorm,
        emailVerified: true,
        wajibGantiPassword: input.wajibGantiPassword ?? true,
        createdAt: now,
        updatedAt: now,
      });

      // b. Insert Credential Account
      await tx.insert(account).values({
        id: `account-${userId}`,
        userId,
        accountId: userId,
        providerId: 'credential',
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      });

      // c. Tentukan Roles & Bridging Otomatis
      const rolesToAssign = new Set<string>();
      if (input.role) rolesToAssign.add(input.role);
      if (input.roles && Array.isArray(input.roles)) {
        input.roles.forEach((r) => rolesToAssign.add(r));
      }

      // Bridging otomatis ke role fungsional verifikasi agar tidak 403 di legacy routes
      if (rolesToAssign.has('SUPERVISOR')) rolesToAssign.add('VERIFIKATOR_1');
      if (rolesToAssign.has('MANAGER')) rolesToAssign.add('VERIFIKATOR_2');
      if (rolesToAssign.has('SENIOR_MANAGER')) rolesToAssign.add('VERIFIKATOR_3');
      if (rolesToAssign.has('DIREKSI')) rolesToAssign.add('EXECUTIVE');
      if (rolesToAssign.has('STAFF')) rolesToAssign.add('STAFF_ADMIN_BILLING');

      if (rolesToAssign.has('VERIFIKATOR_1')) rolesToAssign.add('SUPERVISOR');
      if (rolesToAssign.has('VERIFIKATOR_2')) rolesToAssign.add('MANAGER');
      if (rolesToAssign.has('VERIFIKATOR_3')) rolesToAssign.add('SENIOR_MANAGER');
      if (rolesToAssign.has('EXECUTIVE')) rolesToAssign.add('DIREKSI');
      if (rolesToAssign.has('STAFF_ADMIN_BILLING')) rolesToAssign.add('STAFF');

      for (const roleName of rolesToAssign) {
        await tx.insert(userRoles).values({
          userId,
          role: roleName as any,
          createdAt: now,
        }).onConflictDoNothing();
      }

      // d. Tentukan Tingkat Pegawai
      let level: any = input.level;
      if (!level) {
        if (rolesToAssign.has('DIREKSI') || rolesToAssign.has('EXECUTIVE')) level = 'DIREKSI';
        else if (rolesToAssign.has('SENIOR_MANAGER') || rolesToAssign.has('VERIFIKATOR_3')) level = 'SENIOR_MANAGER';
        else if (rolesToAssign.has('MANAGER') || rolesToAssign.has('VERIFIKATOR_2')) level = 'MANAGER';
        else if (rolesToAssign.has('SUPERVISOR') || rolesToAssign.has('VERIFIKATOR_1')) level = 'SUPERVISOR';
        else if (rolesToAssign.has('STAFF') || rolesToAssign.has('STAFF_ADMIN_BILLING')) level = 'STAFF_PENYELIA';
        else level = 'PELAKSANA';
      }

      const bagian = input.bagian || 'UMUM';
      const nip = input.nip?.trim() || `PEG-${Date.now().toString().slice(-6)}`;
      const jabatanNama = input.jabatanNama || `${level} Bagian ${bagian} (${wilayahKerja})`;
      const unitKerja = input.unitKerja || `Pelayanan ${wilayahKerja} - Bagian ${bagian}`;

      // e. Insert Profil Pegawai
      await tx.insert(pegawai).values({
        id: crypto.randomUUID(),
        userId,
        nip,
        namaLengkap: input.name.trim(),
        level,
        jabatanNama,
        unitKerja,
        bagian,
        wilayahKerja,
        noHp: input.noHp?.trim() || null,
        aktif: true,
        createdAt: now,
        updatedAt: now,
      });

      // e2. Sinkronkan user_wilayah_pelayanan_scope & audit mutasi wilayah
      for (const pw of targetPws) {
        await tx.insert(userWilayahPelayananScope).values({
          userId,
          wilayahPelayananKode: pw,
          isPrimary: pw === primaryPw,
          validFrom: now,
          validTo: null,
          assignedBy: validActorId,
          catatan: 'Penetapan scope wilayah awal pengguna baru',
          createdAt: now,
          updatedAt: now,
        });
      }

      await recordMutasiWilayahAudit(
        {
          entityType: 'USER_SCOPE',
          entityId: userId,
          wilayahLama: null,
          wilayahBaru: primaryPw,
          effectiveAt: now,
          alasan: 'Penetapan scope wilayah pelayanan pengguna baru',
          actorUserId: validActorId,
          metadata: {
            wilayahKerja,
            wilayahScopes: targetPws,
          },
        },
        tx
      );

      // f. Hubungkan ke Petugas Cater jika bertugas sebagai Pencatat Lapangan
      if (rolesToAssign.has('PENCATAT') || level === 'PELAKSANA') {
        const petugasId = input.name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 50);
        if (petugasId) {
          await tx
            .insert(petugasCater)
            .values({
              id: petugasId,
              wilayahPelayananKode: primaryPw,
              nama: input.name.trim(),
              noHp: input.noHp?.trim() || null,
              aktif: true,
              createdAt: now,
            })
            .onConflictDoNothing();
        }
      }
    });

    return {
      success: true,
      userId,
      email: emailNorm,
      name: input.name.trim(),
      wilayahKerja,
      wilayahScopes: targetPws,
      message: 'Pengguna baru dan profil pegawai berhasil dibuat.',
    };
  }

  /**
   * Helper: Pastikan tabel role_permissions & user_permission_overrides tersedia di Postgres
   */
  private async ensureRolePermissionsTable() {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "role_permissions" (
        "id" text PRIMARY KEY,
        "modul_key" varchar(50) NOT NULL UNIQUE,
        "modul_nama" varchar(100) NOT NULL,
        "kategori" varchar(50) NOT NULL DEFAULT 'OPERASIONAL',
        "deskripsi" text,
        "urutan" numeric(4, 0) NOT NULL DEFAULT '0',
        "superadmin" boolean NOT NULL DEFAULT true,
        "direksi" boolean NOT NULL DEFAULT false,
        "senior_manager" boolean NOT NULL DEFAULT false,
        "manager" boolean NOT NULL DEFAULT false,
        "supervisor" boolean NOT NULL DEFAULT false,
        "staff" boolean NOT NULL DEFAULT false,
        "pelaksana" boolean NOT NULL DEFAULT false,
        "staff_billing" boolean NOT NULL DEFAULT false,
        "verifikator_1" boolean NOT NULL DEFAULT false,
        "verifikator_2" boolean NOT NULL DEFAULT false,
        "verifikator_3" boolean NOT NULL DEFAULT false,
        "executive" boolean NOT NULL DEFAULT false,
        "updated_by" text,
        "updated_at" timestamp NOT NULL DEFAULT now()
      );

      ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "direksi" boolean NOT NULL DEFAULT false;
      ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "senior_manager" boolean NOT NULL DEFAULT false;
      ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "manager" boolean NOT NULL DEFAULT false;
      ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "supervisor" boolean NOT NULL DEFAULT false;
      ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "staff" boolean NOT NULL DEFAULT false;
      ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "pelaksana" boolean NOT NULL DEFAULT false;
      ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "bagian" varchar(50) NOT NULL DEFAULT 'UMUM';

      -- Sinkronkan data awal dari kolom legacy jika kolom baru masih bernilai false semua
      UPDATE "role_permissions" SET
        "direksi" = "executive",
        "senior_manager" = "verifikator_3",
        "manager" = "verifikator_2",
        "supervisor" = "verifikator_1",
        "staff" = "staff_billing"
      WHERE "direksi" = false AND "senior_manager" = false AND "manager" = false AND "supervisor" = false;

      CREATE TABLE IF NOT EXISTS "user_permission_overrides" (
        "id" text PRIMARY KEY,
        "user_id" text NOT NULL,
        "modul_key" varchar(50) NOT NULL,
        "can_read" boolean NOT NULL DEFAULT true,
        "can_create" boolean NOT NULL DEFAULT false,
        "can_update" boolean NOT NULL DEFAULT false,
        "can_delete" boolean NOT NULL DEFAULT false,
        "can_post" boolean NOT NULL DEFAULT false,
        "granted" boolean NOT NULL DEFAULT true,
        "catatan" text,
        "updated_by" text,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      );
      ALTER TABLE "user_permission_overrides" ADD COLUMN IF NOT EXISTS "can_read" boolean NOT NULL DEFAULT true;
      ALTER TABLE "user_permission_overrides" ADD COLUMN IF NOT EXISTS "can_create" boolean NOT NULL DEFAULT false;
      ALTER TABLE "user_permission_overrides" ADD COLUMN IF NOT EXISTS "can_update" boolean NOT NULL DEFAULT false;
      ALTER TABLE "user_permission_overrides" ADD COLUMN IF NOT EXISTS "can_delete" boolean NOT NULL DEFAULT false;
      ALTER TABLE "user_permission_overrides" ADD COLUMN IF NOT EXISTS "can_post" boolean NOT NULL DEFAULT false;
      CREATE INDEX IF NOT EXISTS "user_permission_overrides_user_id_idx" ON "user_permission_overrides" ("user_id");
      CREATE INDEX IF NOT EXISTS "user_permission_overrides_modul_key_idx" ON "user_permission_overrides" ("modul_key");
    `);
  }

  /**
   * 6. Matriks Otorisasi RBAC Resmi PDAM (Persisten Database)
   */
  async getMatriksOtorisasi(): Promise<MatriksHakAksesItem[]> {
    await this.ensureRolePermissionsTable();

    // Selalu pastikan seluruh modul resmi dari DEFAULT_MATRIKS_RBAC terdaftar di database
    for (const item of DEFAULT_MATRIKS_RBAC) {
      await db
        .insert(rolePermissions)
        .values({
          id: `perm-${item.modulKey}`,
          modulKey: item.modulKey,
          modulNama: item.modulNama,
          kategori: item.kategori,
          bagian: item.bagian,
          deskripsi: item.deskripsi,
          urutan: String(item.urutan),
          superadmin: item.superadmin,
          direksi: item.direksi,
          seniorManager: item.seniorManager,
          manager: item.manager,
          supervisor: item.supervisor,
          staff: item.staff,
          pelaksana: item.pelaksana,
          staffBilling: item.staffBilling ?? item.staff,
          verifikator1: item.verifikator1 ?? item.supervisor,
          verifikator2: item.verifikator2 ?? item.manager,
          verifikator3: item.verifikator3 ?? item.seniorManager,
          executive: item.executive ?? item.direksi,
        })
        .onConflictDoUpdate({
          target: rolePermissions.modulKey,
          set: {
            bagian: item.bagian,
            kategori: item.kategori,
            modulNama: item.modulNama,
            deskripsi: item.deskripsi,
            urutan: String(item.urutan),
          },
        });
    }

    const rows = await db
      .select()
      .from(rolePermissions)
      .orderBy(asc(rolePermissions.urutan));

    return rows.map((r) => {
      const direksi = r.direksi ?? r.executive ?? false;
      const seniorManager = r.seniorManager ?? r.verifikator3 ?? false;
      const manager = r.manager ?? r.verifikator2 ?? false;
      const supervisor = r.supervisor ?? r.verifikator1 ?? false;
      const staff = r.staff ?? r.staffBilling ?? false;
      const pelaksana = r.pelaksana ?? false;

      return {
        id: r.id,
        modulKey: r.modulKey,
        modulNama: r.modulNama,
        modul: r.modulNama,
        kategori: r.kategori,
        bagian: r.bagian ?? 'UMUM',
        deskripsi: r.deskripsi ?? '',
        urutan: Number(r.urutan),
        superadmin: r.superadmin,
        direksi,
        seniorManager,
        manager,
        supervisor,
        staff,
        pelaksana,
        staffBilling: staff,
        verifikator1: supervisor,
        verifikator2: manager,
        verifikator3: seniorManager,
        executive: direksi,
        updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : null,
      };
    });
  }

  /**
   * 7. Simpan Modifikasi Matriks Otorisasi RBAC (6 Tingkatan Jabatan)
   */
  async updateMatriksOtorisasi(
    items: MatriksHakAksesItem[],
    userId?: string
  ): Promise<{ success: boolean; count: number }> {
    await this.ensureRolePermissionsTable();

    // Validasi apakah userId benar-benar ada di tabel user untuk mencegah FK constraint violation
    let validUserId: string | null = null;
    if (userId) {
      const [u] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.id, userId))
        .limit(1);
      if (u) validUserId = u.id;
    }

    for (const item of items) {
      let direksi = item.direksi ?? item.executive ?? false;
      if (item.executive !== undefined && item.direksi !== undefined && item.executive !== item.direksi) {
        direksi = item.executive;
      }

      let seniorManager = item.seniorManager ?? item.verifikator3 ?? false;
      if (item.verifikator3 !== undefined && item.seniorManager !== undefined && item.verifikator3 !== item.seniorManager) {
        seniorManager = item.verifikator3;
      }

      let manager = item.manager ?? item.verifikator2 ?? false;
      if (item.verifikator2 !== undefined && item.manager !== undefined && item.verifikator2 !== item.manager) {
        manager = item.verifikator2;
      }

      let supervisor = item.supervisor ?? item.verifikator1 ?? false;
      if (item.verifikator1 !== undefined && item.supervisor !== undefined && item.verifikator1 !== item.supervisor) {
        supervisor = item.verifikator1;
      }

      let staff = item.staff ?? item.staffBilling ?? false;
      if (item.staffBilling !== undefined && item.staff !== undefined && item.staffBilling !== item.staff) {
        staff = item.staffBilling;
      }

      const pelaksana = item.pelaksana ?? false;

      await db
        .insert(rolePermissions)
        .values({
          id: item.id || `perm-${item.modulKey}`,
          modulKey: item.modulKey,
          modulNama: item.modulNama || item.modul || item.modulKey,
          kategori: item.kategori || 'OPERASIONAL',
          deskripsi: item.deskripsi,
          urutan: String(item.urutan ?? 0),
          superadmin: item.superadmin ?? true,
          direksi,
          seniorManager,
          manager,
          supervisor,
          staff,
          pelaksana,
          staffBilling: staff,
          verifikator1: supervisor,
          verifikator2: manager,
          verifikator3: seniorManager,
          executive: direksi,
          updatedBy: validUserId,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: rolePermissions.modulKey,
          set: {
            superadmin: item.superadmin ?? true,
            direksi,
            seniorManager,
            manager,
            supervisor,
            staff,
            pelaksana,
            staffBilling: staff,
            verifikator1: supervisor,
            verifikator2: manager,
            verifikator3: seniorManager,
            executive: direksi,
            updatedBy: validUserId,
            updatedAt: new Date(),
          },
        });
    }

    return { success: true, count: items.length };
  }

  /**
   * 8. Ambil Riwayat Override Izin Khusus Pengguna (Si A)
   */
  async getUserPermissionOverrides(userId: string) {
    await this.ensureRolePermissionsTable();
    return await db
      .select()
      .from(userPermissionOverrides)
      .where(eq(userPermissionOverrides.userId, userId));
  }

  /**
   * 9. Simpan / Perbarui Override Izin Khusus Pengguna (Si A)
   * Mendukung granularitas 5 aksi: canRead, canCreate, canUpdate, canDelete, canPost
   */
  async setUserPermissionOverrides(
    userId: string,
    overrides: {
      modulKey: string;
      granted?: boolean;
      canRead?: boolean;
      canCreate?: boolean;
      canUpdate?: boolean;
      canDelete?: boolean;
      canPost?: boolean;
      catatan?: string;
    }[],
    updatedBy?: string
  ): Promise<{ success: boolean; count: number }> {
    await this.ensureRolePermissionsTable();

    let validUpdatedBy: string | null = null;
    if (updatedBy) {
      const [u] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.id, updatedBy))
        .limit(1);
      if (u) validUpdatedBy = u.id;
    }

    for (const ov of overrides) {
      // Hapus override lama jika ada untuk pasangan user_id & modul_key
      await db
        .delete(userPermissionOverrides)
        .where(
          and(
            eq(userPermissionOverrides.userId, userId),
            eq(userPermissionOverrides.modulKey, ov.modulKey)
          )
        );

      const canRead = ov.canRead ?? ov.granted ?? true;
      const canCreate = ov.canCreate ?? false;
      const canUpdate = ov.canUpdate ?? false;
      const canDelete = ov.canDelete ?? false;
      const canPost = ov.canPost ?? false;
      const granted = ov.granted ?? (canRead || canPost);

      await db.insert(userPermissionOverrides).values({
        userId,
        modulKey: ov.modulKey,
        canRead,
        canCreate,
        canUpdate,
        canDelete,
        canPost,
        granted,
        catatan: ov.catatan ?? null,
        updatedBy: validUpdatedBy,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    return { success: true, count: overrides.length };
  }

  /**
   * 10. Hapus Override Izin Khusus Pengguna (Kembalikan ke Default Role)
   */
  async resetUserPermissionOverride(userId: string, modulKey: string) {
    await this.ensureRolePermissionsTable();
    await db
      .delete(userPermissionOverrides)
      .where(
        and(
          eq(userPermissionOverrides.userId, userId),
          eq(userPermissionOverrides.modulKey, modulKey)
        )
      );
    return { success: true };
  }

  /**
   * 11. Dapatkan Daftar Izin Efektif Lengkap untuk Pengguna Tertentu (Si A)
   * Menggabungkan wewenang bawaan jabatannya dengan custom override perorangan (5 aksi operasional)
   */
  async getUserEffectivePermissions(userId: string): Promise<UserEffectivePermission[]> {
    await this.ensureRolePermissionsTable();

    // 1. Ambil seluruh modul perizinan master
    const matrix = await this.getMatriksOtorisasi();

    // 2. Ambil peran/role user
    const uRoles = await db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, userId));
    const roleSet = new Set(uRoles.map((r) => r.role));

    // 3. Ambil profil pegawai untuk level struktural, bagian, dan wilayah kerja
    const [peg] = await db
      .select({
        level: pegawai.level,
        bagian: pegawai.bagian,
        wilayahKerja: pegawai.wilayahKerja,
      })
      .from(pegawai)
      .where(eq(pegawai.userId, userId))
      .limit(1);
    const level = peg?.level;
    const userBagian = (peg?.bagian ?? 'UMUM').toUpperCase();

    const isSuperadmin = roleSet.has('SUPERADMIN');
    const isDireksi = roleSet.has('DIREKSI') || roleSet.has('EXECUTIVE') || level === 'DIREKSI';
    const isSeniorManager =
      roleSet.has('SENIOR_MANAGER') || roleSet.has('VERIFIKATOR_3') || level === 'SENIOR_MANAGER';
    const isManager =
      roleSet.has('MANAGER') || roleSet.has('VERIFIKATOR_2') || level === 'MANAGER';
    const isSupervisor =
      roleSet.has('SUPERVISOR') || roleSet.has('VERIFIKATOR_1') || level === 'SUPERVISOR';
    const isStaff =
      roleSet.has('STAFF') ||
      roleSet.has('STAFF_ADMIN_BILLING') ||
      level === 'STAFF_PENYELIA';
    const isPelaksana =
      roleSet.has('PELAKSANA') || roleSet.has('PENCATAT') || level === 'PELAKSANA';

    // 4. Ambil override izin khusus untuk user ini
    const overrides = await db
      .select()
      .from(userPermissionOverrides)
      .where(eq(userPermissionOverrides.userId, userId));
    const overrideMap = new Map(overrides.map((o) => [o.modulKey, o]));

    return matrix.map((m) => {
      // Deteksi kepemilikan bagian modul (Dapur Departemen)
      const modulBagian = m.bagian || 'UMUM';

      // Hitung kesesuaian bagian (sekat departemen)
      const cocokBagian =
        userBagian === 'UMUM' ||
        modulBagian === 'UMUM' ||
        userBagian === modulBagian;

      // 1. Tentukan hak aksi default jabatan jika berada dalam bagian yang cocok
      let defaultRead = false;
      let defaultCreate = false;
      let defaultUpdate = false;
      let defaultDelete = false;
      let defaultPost = false;

      if (isSuperadmin || isDireksi) {
        defaultRead = true;
        defaultCreate = true;
        defaultUpdate = true;
        defaultDelete = true;
        defaultPost = true;
      } else if (isSeniorManager) {
        if (m.seniorManager) {
          defaultRead = true;
          defaultCreate = true;
          defaultUpdate = true;
          defaultDelete = false;
          defaultPost = true;
        }
      } else if (cocokBagian) {
        if (isManager && m.manager) {
          defaultRead = true;
          defaultCreate = true;
          defaultUpdate = true;
          defaultDelete = true;
          defaultPost = true;
        } else if (isSupervisor && m.supervisor) {
          defaultRead = true;
          defaultCreate = true;
          defaultUpdate = true;
          defaultDelete = false;
          defaultPost = true;
        } else if (isStaff && m.staff) {
          defaultRead = true;
          defaultCreate = true;
          defaultUpdate = true;
          defaultDelete = false;
          defaultPost = false;
        } else if (isPelaksana && m.pelaksana) {
          defaultRead = true;
          defaultCreate = true;
          defaultUpdate = false;
          defaultDelete = false;
          defaultPost = false;
        }
      }

      const roleDefault = defaultRead || defaultPost;

      // 2. Evaluasi override khusus Si A (Kustomisasi Perorangan)
      const override = overrideMap.get(m.modulKey);
      const isOverridden = !!override;

      let canRead = isSuperadmin ? true : isOverridden ? override.canRead : defaultRead;
      let canCreate = isSuperadmin ? true : isOverridden ? override.canCreate : defaultCreate;
      let canUpdate = isSuperadmin ? true : isOverridden ? override.canUpdate : defaultUpdate;
      let canDelete = isSuperadmin ? true : isOverridden ? override.canDelete : defaultDelete;
      let canPost = isSuperadmin ? true : isOverridden ? override.canPost : defaultPost;

      // Kompatibilitas legacy: jika record lama hanya punya granted=true tapi semua can_* false
      if (isOverridden && override.granted && !canRead && !canCreate && !canUpdate && !canDelete && !canPost) {
        canRead = true;
      }

      const effectiveGranted = isSuperadmin
        ? true
        : isOverridden
        ? override.granted || canRead || canPost
        : roleDefault;

      return {
        modulKey: m.modulKey,
        modulNama: m.modulNama,
        bagian: modulBagian,
        kategori: m.kategori,
        deskripsi: m.deskripsi,
        urutan: m.urutan ?? 0,
        roleDefault,
        isOverridden,
        effectiveGranted,
        canRead,
        canCreate,
        canUpdate,
        canDelete,
        canPost,
        overrideCatatan: override?.catatan ?? null,
      };
    });
  }

  /**
   * 12. Helper Otorisasi Cepat: Cek apakah user punya izin pada modul tertentu
   */
  async hasUserPermission(userId: string, modulKey: string): Promise<boolean> {
    const permissions = await this.getUserEffectivePermissions(userId);
    const target = permissions.find((p) => p.modulKey === modulKey);
    return target?.effectiveGranted ?? false;
  }
}

export const masterExtendedService = new MasterExtendedService();

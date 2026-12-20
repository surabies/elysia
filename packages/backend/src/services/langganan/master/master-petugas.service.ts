/**
 * Service: Manajemen Master Petugas & Pemetaan Rute DPM
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM)
 */

import { and, eq, sql, inArray } from 'drizzle-orm';
import { db, petugasCater, ruteCater, pelanggan } from '@cater/db';
import {
  parseWilayahPelayananKodeOrThrow,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  listMasterWilayahPelayanan,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';

export interface PetugasMasterItem {
  id: string;
  wilayahPelayananKode: string | null;
  nama: string;
  noHp: string | null;
  aktif: boolean;
  totalRute: number;
  totalPelanggan: number;
  ruteList: string[];
  createdAt: string;
}

export interface RuteMappingItem {
  kode: string;
  wilayahPelayananKode: string | null;
  seksiKode: string | null;
  seksiNama: string | null;
  pencatatDefault: string | null;
  namaPetugas: string | null;
  totalPelanggan: number;
  statusSementara: boolean;
  noUrut: number;
}

export interface PetugasSummaryOption {
  id: string;
  nama: string;
  wilayahPelayananKode: string | null;
  totalRute: number;
  totalSl: number;
}

export function assertPetugasRuteWilayahMatch(
  ruteKode: string,
  ruteWilayah: string | null,
  petugasId: string,
  petugasWilayah: string | null
) {
  if (ruteWilayah && ruteWilayah !== petugasWilayah) {
    throw new Error(
      `Rute ${ruteKode} berada di ${ruteWilayah}, sedangkan petugas ${petugasId} terdaftar di ${petugasWilayah ?? 'tanpa wilayah'}. Penugasan harus berada pada PW yang sama.`
    );
  }
}

export class MasterPetugasService {
  /**
   * Mengambil daftar seluruh petugas cater beserta rute yang diampu & beban pelanggan
   */
  async getDaftarPetugas(options?: {
    scope?: WilayahScopeContext;
    pw?: string;
  }): Promise<PetugasMasterItem[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'master.petugas.list'
    );
    if (effectivePws !== null && effectivePws.length === 0) {
      return [];
    }

    const petugasPwCond = buildDrizzleWilayahCondition(
      petugasCater.wilayahPelayananKode,
      effectivePws
    );
    const rutePwCond = buildDrizzleWilayahCondition(
      ruteCater.wilayahPelayananKode,
      effectivePws
    );
    const pelPwCond = buildDrizzleWilayahCondition(
      pelanggan.wilayahPelayananKode,
      effectivePws
    );

    const [listPetugas, routes, pelangganPerRute] = await Promise.all([
      db
        .select()
        .from(petugasCater)
        .where(petugasPwCond)
        .orderBy(petugasCater.nama),
      db
        .select()
        .from(ruteCater)
        .where(and(eq(ruteCater.aktif, true), rutePwCond)),
      db
        .select({
          ruteKode: pelanggan.ruteKode,
          total: sql<number>`count(*)::int`,
        })
        .from(pelanggan)
        .where(and(inArray(pelanggan.status, ['PELANGGAN AKTIF', 'AKTIF']), pelPwCond))
        .groupBy(pelanggan.ruteKode),
    ]);

    const pelRuteMap = new Map(pelangganPerRute.map((r) => [r.ruteKode, r.total]));

    return listPetugas.map((p) => {
      const assignedRoutes = routes.filter((r) => r.pencatatDefault === p.id);
      const ruteList = assignedRoutes.map((r) => r.kode);
      const totalPelanggan = ruteList.reduce(
        (acc, ruteKode) => acc + (pelRuteMap.get(ruteKode) ?? 0),
        0
      );

      return {
        id: p.id,
        wilayahPelayananKode: p.wilayahPelayananKode ?? null,
        nama: p.nama,
        noHp: p.noHp,
        aktif: p.aktif,
        totalRute: ruteList.length,
        totalPelanggan,
        ruteList,
        createdAt: new Date(p.createdAt).toISOString(),
      };
    });
  }

  /**
   * Mengambil daftar rute dan petugas default yang ditugaskan sesuai scope wilayah pelayanan
   */
  async getPemetaanRute(options?: {
    scope?: WilayahScopeContext;
    pw?: string;
  }): Promise<{
    rute: RuteMappingItem[];
    petugasOptions: PetugasSummaryOption[];
    wilayahOptions: { kode: string; nama: string }[];
  }> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'master.pemetaan.list'
    );
    if (effectivePws !== null && effectivePws.length === 0) {
      return { rute: [], petugasOptions: [], wilayahOptions: [] };
    }

    const rutePwCond = buildDrizzleWilayahCondition(
      ruteCater.wilayahPelayananKode,
      effectivePws
    );
    const petugasPwCond = buildDrizzleWilayahCondition(
      petugasCater.wilayahPelayananKode,
      effectivePws
    );
    const pelPwCond = buildDrizzleWilayahCondition(
      pelanggan.wilayahPelayananKode,
      effectivePws
    );

    const [routes, listPetugas, pelangganPerRute, masterWilayah] = await Promise.all([
      db
        .select()
        .from(ruteCater)
        .where(and(eq(ruteCater.aktif, true), rutePwCond))
        .orderBy(ruteCater.noUrut, ruteCater.kode),
      db
        .select({
          id: petugasCater.id,
          nama: petugasCater.nama,
          wilayahPelayananKode: petugasCater.wilayahPelayananKode,
        })
        .from(petugasCater)
        .where(and(eq(petugasCater.aktif, true), petugasPwCond))
        .orderBy(petugasCater.nama),
      db
        .select({
          ruteKode: pelanggan.ruteKode,
          total: sql<number>`count(*)::int`,
        })
        .from(pelanggan)
        .where(and(inArray(pelanggan.status, ['PELANGGAN AKTIF', 'AKTIF']), pelPwCond))
        .groupBy(pelanggan.ruteKode),
      effectivePws === null
        ? listMasterWilayahPelayanan({
            scope: options?.scope,
            onlyAllowedForScope: true,
          })
        : Promise.resolve(effectivePws.map((kode) => ({ kode, nama: kode }))),
    ]);

    const pelMap = new Map(pelangganPerRute.map((p) => [p.ruteKode, p.total]));
    const petMap = new Map(listPetugas.map((p) => [p.id, p.nama]));

    const ruteItems: RuteMappingItem[] = routes.map((r) => ({
      kode: r.kode,
      wilayahPelayananKode: r.wilayahPelayananKode ?? null,
      seksiKode: r.seksiKode,
      seksiNama: r.seksiNama,
      pencatatDefault: r.pencatatDefault,
      namaPetugas: r.pencatatDefault ? petMap.get(r.pencatatDefault) ?? r.pencatatDefault : null,
      totalPelanggan: pelMap.get(r.kode) ?? 0,
      statusSementara: Boolean(r.statusSementara),
      noUrut: r.noUrut ?? 1,
    }));

    // Agregasi beban kerja per petugas
    const petugasStatsMap = new Map<string, { totalRute: number; totalSl: number }>();
    for (const r of ruteItems) {
      if (r.pencatatDefault) {
        const curr = petugasStatsMap.get(r.pencatatDefault) || { totalRute: 0, totalSl: 0 };
        curr.totalRute += 1;
        curr.totalSl += r.totalPelanggan;
        petugasStatsMap.set(r.pencatatDefault, curr);
      }
    }

    const enhancedPetugas: PetugasSummaryOption[] = listPetugas.map((p) => {
      const stats = petugasStatsMap.get(p.id) || { totalRute: 0, totalSl: 0 };
      return {
        id: p.id,
        nama: p.nama,
        wilayahPelayananKode: p.wilayahPelayananKode,
        totalRute: stats.totalRute,
        totalSl: stats.totalSl,
      };
    });

    const wilayahOptions = masterWilayah.map(({ kode, nama }) => ({ kode, nama }));

    return {
      rute: ruteItems,
      petugasOptions: enhancedPetugas,
      wilayahOptions,
    };
  }

  /**
   * Menambah petugas cater baru
   */
  async tambahPetugas(
    data: {
      id: string;
      nama: string;
      noHp?: string;
      aktif?: boolean;
      wilayahPelayananKode?: string | null;
    },
    scope?: WilayahScopeContext
  ) {
    let resolvedPw: WilayahPelayananKode | null = null;
    if (data.wilayahPelayananKode) {
      resolvedPw = parseWilayahPelayananKodeOrThrow(
        data.wilayahPelayananKode,
        'wilayahPelayananKode'
      );
      assertScopedRecordAccess(
        scope,
        resolvedPw,
        'Wilayah petugas cater',
        'master.petugas.create'
      );
    } else if (scope && !scope.isCrossWilayah) {
      const fallbackPw = scope.primaryWilayah ?? scope.allowedWilayah[0] ?? null;
      assertScopedRecordAccess(
        scope,
        fallbackPw,
        'Wilayah petugas cater',
        'master.petugas.create'
      );
      resolvedPw = fallbackPw;
    }

    const [created] = await db
      .insert(petugasCater)
      .values({
        id: data.id.trim().toUpperCase(),
        wilayahPelayananKode: resolvedPw,
        nama: data.nama.trim(),
        noHp: data.noHp?.trim() ?? null,
        aktif: data.aktif ?? true,
      })
      .returning();
    return created;
  }

  /**
   * Update profil petugas cater
   */
  async updatePetugas(
    id: string,
    data: {
      nama?: string;
      noHp?: string;
      aktif?: boolean;
      wilayahPelayananKode?: string | null;
    },
    scope?: WilayahScopeContext
  ) {
    if (scope) {
      const [existing] = await db
        .select({
          id: petugasCater.id,
          wilayahPelayananKode: petugasCater.wilayahPelayananKode,
        })
        .from(petugasCater)
        .where(eq(petugasCater.id, id))
        .limit(1);
      if (existing) {
        assertScopedRecordAccess(
          scope,
          existing.wilayahPelayananKode,
          `Petugas ${id}`,
          'master.petugas.update'
        );
      }
    }

    let nextPw: WilayahPelayananKode | null | undefined = undefined;
    if (data.wilayahPelayananKode !== undefined) {
      if (data.wilayahPelayananKode === null || data.wilayahPelayananKode.trim() === '') {
        if (scope && !scope.isCrossWilayah) {
          assertScopedRecordAccess(scope, null, `Petugas ${id}`, 'master.petugas.update');
        }
        nextPw = null;
      } else {
        nextPw = parseWilayahPelayananKodeOrThrow(
          data.wilayahPelayananKode,
          'wilayahPelayananKode'
        );
        assertScopedRecordAccess(scope, nextPw, `Petugas ${id}`, 'master.petugas.update');
      }
    }

    const [updated] = await db
      .update(petugasCater)
      .set({
        ...(data.nama && { nama: data.nama.trim() }),
        ...(data.noHp !== undefined && { noHp: data.noHp ? data.noHp.trim() : null }),
        ...(data.aktif !== undefined && { aktif: data.aktif }),
        ...(nextPw !== undefined && { wilayahPelayananKode: nextPw }),
      })
      .where(eq(petugasCater.id, id))
      .returning();
    return updated;
  }

  /**
   * Menugaskan satu rute ke petugas tertentu (atau unassign jika petugasId = null)
   */
  async assignRute(
    ruteKode: string,
    petugasId: string | null,
    statusSementara: boolean = false,
    scope?: WilayahScopeContext
  ) {
    const [targetRoute] = await db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
      })
      .from(ruteCater)
      .where(and(eq(ruteCater.kode, ruteKode), eq(ruteCater.aktif, true)))
      .limit(1);

    if (!targetRoute) {
      throw new Error(`Rute ${ruteKode} tidak ditemukan atau sudah diarsipkan.`);
    }

    assertScopedRecordAccess(
      scope,
      targetRoute.wilayahPelayananKode,
      `Rute ${ruteKode}`,
      'master.pemetaan.assign'
    );

    if (petugasId) {
      const [targetPetugas] = await db
        .select({
          id: petugasCater.id,
          wilayahPelayananKode: petugasCater.wilayahPelayananKode,
          aktif: petugasCater.aktif,
        })
        .from(petugasCater)
        .where(and(eq(petugasCater.id, petugasId), eq(petugasCater.aktif, true)))
        .limit(1);
      if (!targetPetugas || !targetPetugas.aktif) {
        throw new Error(`Petugas ${petugasId} tidak ditemukan atau tidak aktif.`);
      }
      assertScopedRecordAccess(
        scope,
        targetPetugas.wilayahPelayananKode,
        `Petugas ${petugasId}`,
        'master.pemetaan.assign'
      );
      assertPetugasRuteWilayahMatch(
        ruteKode,
        targetRoute.wilayahPelayananKode,
        petugasId,
        targetPetugas.wilayahPelayananKode
      );
    }

    const [updated] = await db
      .update(ruteCater)
      .set({
        pencatatDefault: petugasId,
        statusSementara: petugasId ? statusSementara : false,
      })
      .where(and(eq(ruteCater.kode, ruteKode), eq(ruteCater.aktif, true)))
      .returning();
    if (!updated) {
      throw new Error(`Rute ${ruteKode} tidak ditemukan atau sudah diarsipkan.`);
    }
    return updated;
  }

  /**
   * Update urutan langkah nomor rute baca per petugas
   */
  async updateUrutanRutePetugas(
    items: { ruteKode: string; noUrut: number }[],
    scope?: WilayahScopeContext
  ) {
    if (items.length > 0 && scope) {
      const kodes = items.map((i) => i.ruteKode);
      const targetRoutes = await db
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(and(inArray(ruteCater.kode, kodes), eq(ruteCater.aktif, true)));
      for (const r of targetRoutes) {
        assertScopedRecordAccess(
          scope,
          r.wilayahPelayananKode,
          `Rute ${r.kode}`,
          'master.pemetaan.urutan_rute'
        );
      }
    }

    await db.transaction(async (tx) => {
      for (const item of items) {
        const [updated] = await tx
          .update(ruteCater)
          .set({ noUrut: item.noUrut })
          .where(and(eq(ruteCater.kode, item.ruteKode), eq(ruteCater.aktif, true)))
          .returning({ kode: ruteCater.kode });
        if (!updated) {
          throw new Error(`Rute ${item.ruteKode} tidak ditemukan atau sudah diarsipkan.`);
        }
      }
    });
    return { success: true, count: items.length };
  }

  /**
   * Menugaskan banyak rute sekaligus ke satu petugas (Batch Re-assignment)
   */
  async batchAssignRute(
    ruteKodes: string[],
    petugasId: string | null,
    scope?: WilayahScopeContext
  ) {
    if (!ruteKodes.length) return [];

    const targetRoutes = await db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
      })
      .from(ruteCater)
      .where(and(inArray(ruteCater.kode, ruteKodes), eq(ruteCater.aktif, true)));

    if (targetRoutes.length !== new Set(ruteKodes).size) {
      throw new Error('Satu atau lebih rute tidak ditemukan atau sudah diarsipkan.');
    }

    for (const r of targetRoutes) {
      assertScopedRecordAccess(
        scope,
        r.wilayahPelayananKode,
        `Rute ${r.kode}`,
        'master.pemetaan.batch_assign'
      );
    }

    if (petugasId) {
      const [targetPetugas] = await db
        .select({
          id: petugasCater.id,
          wilayahPelayananKode: petugasCater.wilayahPelayananKode,
          aktif: petugasCater.aktif,
        })
        .from(petugasCater)
        .where(and(eq(petugasCater.id, petugasId), eq(petugasCater.aktif, true)))
        .limit(1);
      if (!targetPetugas || !targetPetugas.aktif) {
        throw new Error(`Petugas ${petugasId} tidak ditemukan atau tidak aktif.`);
      }
      assertScopedRecordAccess(
        scope,
        targetPetugas.wilayahPelayananKode,
        `Petugas ${petugasId}`,
        'master.pemetaan.batch_assign'
      );
      for (const route of targetRoutes) {
        assertPetugasRuteWilayahMatch(
          route.kode,
          route.wilayahPelayananKode,
          petugasId,
          targetPetugas.wilayahPelayananKode
        );
      }
    }

    const updated = await db
      .update(ruteCater)
      .set({ pencatatDefault: petugasId })
      .where(and(inArray(ruteCater.kode, ruteKodes), eq(ruteCater.aktif, true)))
      .returning();
    return updated;
  }
}

export const masterPetugasService = new MasterPetugasService();

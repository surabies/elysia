import { eq, and, sql, desc } from 'drizzle-orm';
import {
  db,
  capaianTargetBulanan,
  capaianRealisasiBulanan,
  capaianPengaturan,
  capaianRiwayat,
  caterBacaMeter,
} from '@cater/db';
import {
  WilayahValidationError,
  parseWilayahPelayananKodeOrThrow,
  wilayahPelayananToWpNomor,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertScopedRecordAccess,
} from '@cater/backend/lib/auth/wilayah-scope';
import {
  prosesHitungCapaian,
} from "@cater/backend/domain/capaian/capaian.engine";
import {
  TargetBulananItem,
  RealisasiBulananItem,
  PengaturanCapaian,
  CapaianPayloadLengkap,
} from "@cater/backend/domain/capaian/capaian.types";

function resolveAuthorizedCapaianWilayah(
  rawWilayahId: string | undefined,
  scope?: WilayahScopeContext
): { canonicalPw: WilayahPelayananKode; storageKey: string } {
  let canonicalPw: WilayahPelayananKode;

  if (rawWilayahId && rawWilayahId.trim()) {
    canonicalPw = parseWilayahPelayananKodeOrThrow(rawWilayahId, 'wilayah');
  } else if (scope?.selectedWilayah === 'ALL') {
    throw new WilayahValidationError(
      'Pilih satu wilayah pelayanan untuk melihat atau mengubah capaian.',
      'INVALID_WILAYAH_KODE',
      400
    );
  } else if (scope?.selectedWilayah) {
    canonicalPw = scope.selectedWilayah;
  } else if (scope?.primaryWilayah) {
    canonicalPw = scope.primaryWilayah;
  } else if (scope && !scope.isCrossWilayah && scope.allowedWilayah.length > 0) {
    canonicalPw = scope.allowedWilayah[0]!;
  } else {
    if (scope && !scope.isCrossWilayah) {
      assertScopedRecordAccess(scope, null, 'Capaian wilayah pelayanan', 'capaian');
    }
    throw new WilayahValidationError(
      'Pilih satu wilayah pelayanan untuk melihat atau mengubah capaian.',
      'INVALID_WILAYAH_KODE',
      400
    );
  }

  assertScopedRecordAccess(scope, canonicalPw, 'Capaian wilayah pelayanan', 'capaian');

  // Kompatibel dengan baris capaian_* eksisting yang memakai nomor '1'..'6'
  const storageKey = wilayahPelayananToWpNomor(canonicalPw);
  return { canonicalPw, storageKey };
}

export class CapaianService {
  /**
   * Mendapatkan seluruh data Capaian Pencatatan (Tabel 1, Tabel 2, Ringkasan, dan 5 Grafik)
   * Terisolasi murni per wilayah pelayanan (`cater_baca_meter.wilayah_pelayanan_kode = canonicalPw`)
   * dan tidak mengarang target PW5 (22.400 SL) untuk wilayah lain yang belum memiliki target.
   */
  static async getCapaian(
    wilayahId?: string,
    tahun: number = 2026,
    scope?: WilayahScopeContext
  ): Promise<CapaianPayloadLengkap> {
    const { canonicalPw, storageKey } = resolveAuthorizedCapaianWilayah(
      wilayahId,
      scope
    );

    // 1. Ambil atau inisialisasi pengaturan
    let setting = await db
      .select()
      .from(capaianPengaturan)
      .where(
        and(
          eq(capaianPengaturan.wilayahId, storageKey),
          eq(capaianPengaturan.tahun, tahun)
        )
      )
      .limit(1)
      .then((res) => res[0]);

    if (!setting) {
      const id = `${storageKey}-${tahun}`;
      const [inserted] = await db
        .insert(capaianPengaturan)
        .values({
          id,
          wilayahId: storageKey,
          tahun,
          hariAcuanLps: 30,
        })
        .onConflictDoNothing()
        .returning();
      setting = inserted;
    }

    const pengaturanDomain: PengaturanCapaian = {
      hariAcuanLps: setting?.hariAcuanLps || 30,
    };

    // 2. Ambil target bulanan (default 0 untuk PW yang belum memiliki target resmi, BUKAN angka PW5!)
    let targets = await db
      .select()
      .from(capaianTargetBulanan)
      .where(
        and(
          eq(capaianTargetBulanan.wilayahId, storageKey),
          eq(capaianTargetBulanan.tahun, tahun)
        )
      )
      .orderBy(capaianTargetBulanan.bulan);

    if (targets.length === 0) {
      const defaultTargets = [];
      for (let b = 1; b <= 12; b++) {
        defaultTargets.push({
          id: `${storageKey}-${tahun}-${b}`,
          wilayahId: storageKey,
          tahun,
          bulan: b,
          targetSl: 0,
          targetM3: '0',
          versi: 1,
          diubahOleh: 'SYSTEM',
        });
      }
      targets = await db
        .insert(capaianTargetBulanan)
        .values(defaultTargets)
        .onConflictDoNothing()
        .returning();
      if (targets.length === 0) {
        targets = await db
          .select()
          .from(capaianTargetBulanan)
          .where(
            and(
              eq(capaianTargetBulanan.wilayahId, storageKey),
              eq(capaianTargetBulanan.tahun, tahun)
            )
          )
          .orderBy(capaianTargetBulanan.bulan);
      }
    }

    // 3. Ambil realisasi bulanan (Bulan 0 s.d 12)
    let realisasis = await db
      .select()
      .from(capaianRealisasiBulanan)
      .where(
        and(
          eq(capaianRealisasiBulanan.wilayahId, storageKey),
          eq(capaianRealisasiBulanan.tahun, tahun)
        )
      )
      .orderBy(capaianRealisasiBulanan.bulan);

    if (realisasis.length === 0) {
      const defaultRealisasi = [];
      for (let b = 0; b <= 12; b++) {
        defaultRealisasi.push({
          id: `${storageKey}-${tahun}-${b}`,
          wilayahId: storageKey,
          tahun,
          bulan: b,
          realisasiSl: 0,
          realisasiM3: '0',
          sumber: b === 0 ? 'MANUAL' : 'OTOMATIS',
          dikunci: b === 0,
          versi: 1,
        });
      }
      realisasis = await db
        .insert(capaianRealisasiBulanan)
        .values(defaultRealisasi)
        .onConflictDoNothing()
        .returning();
      if (realisasis.length === 0) {
        realisasis = await db
          .select()
          .from(capaianRealisasiBulanan)
          .where(
            and(
              eq(capaianRealisasiBulanan.wilayahId, storageKey),
              eq(capaianRealisasiBulanan.tahun, tahun)
            )
          )
          .orderBy(capaianRealisasiBulanan.bulan);
      }
    }

    // 4. Sinkronisasi data aktual dari cater_baca_meter KHUSUS untuk wilayah pelayanan ini (`canonicalPw`)
    for (const r of realisasis) {
      if (r.bulan >= 1 && !r.dikunci) {
        const thbl = `${tahun}${String(r.bulan).padStart(2, '0')}`;
        const summary = await db
          .select({
            totalSl: sql<number>`count(*)::int`,
            totalM3: sql<number>`coalesce(sum(coalesce(${caterBacaMeter.pakaiM3Revisi}, ${caterBacaMeter.pakaiM3})), 0)::float`,
          })
          .from(caterBacaMeter)
          .where(
            and(
              eq(caterBacaMeter.thbl, thbl),
              eq(caterBacaMeter.wilayahPelayananKode, canonicalPw)
            )
          )
          .then((res) => res[0]);

        const actualSl = summary?.totalSl ?? 0;
        const actualM3 = summary?.totalM3 ?? 0;

        if (
          r.sumber === 'OTOMATIS' &&
          (r.realisasiSl !== actualSl || Number(r.realisasiM3) !== Number(actualM3))
        ) {
          await db
            .update(capaianRealisasiBulanan)
            .set({
              realisasiSl: actualSl,
              realisasiM3: String(actualM3),
              sumber: 'OTOMATIS',
              updatedAt: new Date(),
            })
            .where(eq(capaianRealisasiBulanan.id, r.id));

          r.realisasiSl = actualSl;
          r.realisasiM3 = String(actualM3);
        }
      }
    }

    const targetItems: TargetBulananItem[] = targets.map((t) => ({
      bulan: t.bulan,
      targetSl: t.targetSl,
      targetM3: Number(t.targetM3),
      versi: t.versi,
      catatan: t.catatan,
    }));

    const realisasiItems: RealisasiBulananItem[] = realisasis.map((r) => ({
      bulan: r.bulan,
      realisasiSl: r.realisasiSl,
      realisasiM3: Number(r.realisasiM3),
      sumber: r.sumber,
      dikunci: r.dikunci,
    }));

    return prosesHitungCapaian(
      canonicalPw,
      tahun,
      targetItems,
      realisasiItems,
      pengaturanDomain
    );
  }

  static async updateTarget(
    data: {
      wilayahId: string;
      tahun: number;
      bulan: number;
      targetSl: number;
      targetM3: number;
      versi?: number;
      catatan?: string;
      diubahOleh?: string;
    },
    scope?: WilayahScopeContext
  ): Promise<CapaianPayloadLengkap> {
    const {
      tahun,
      bulan,
      targetSl,
      targetM3,
      versi,
      catatan,
      diubahOleh = 'OPERATOR',
    } = data;
    const { canonicalPw, storageKey } = resolveAuthorizedCapaianWilayah(
      data.wilayahId,
      scope
    );

    const id = `${storageKey}-${tahun}-${bulan}`;

    const existing = await db
      .select()
      .from(capaianTargetBulanan)
      .where(
        and(
          eq(capaianTargetBulanan.wilayahId, storageKey),
          eq(capaianTargetBulanan.tahun, tahun),
          eq(capaianTargetBulanan.bulan, bulan)
        )
      )
      .limit(1)
      .then((res) => res[0]);

    if (existing && versi !== undefined && existing.versi !== versi) {
      const err = new Error(
        `Konflik data: Target bulan ${bulan} telah diubah oleh pengguna lain (versi saat ini: ${existing.versi}, dikirim: ${versi}). Silakan muat ulang.`
      );
      (err as any).statusCode = 409;
      throw err;
    }

    const nextVersi = existing ? existing.versi + 1 : 1;

    await db
      .insert(capaianTargetBulanan)
      .values({
        id,
        wilayahId: storageKey,
        tahun,
        bulan,
        targetSl,
        targetM3: String(targetM3),
        versi: nextVersi,
        catatan: catatan || null,
        diubahOleh,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          capaianTargetBulanan.wilayahId,
          capaianTargetBulanan.tahun,
          capaianTargetBulanan.bulan,
        ],
        set: {
          targetSl,
          targetM3: String(targetM3),
          versi: nextVersi,
          catatan: catatan || null,
          diubahOleh,
          updatedAt: new Date(),
        },
      });

    await db.insert(capaianRiwayat).values({
      id: crypto.randomUUID(),
      wilayahId: storageKey,
      tahun,
      aksi: 'UPDATE_TARGET',
      dataSebelum: existing ? existing : null,
      dataSesudah: { wilayah: canonicalPw, bulan, targetSl, targetM3, versi: nextVersi },
      diubahOleh,
    });

    return this.getCapaian(canonicalPw, tahun, scope);
  }

  static async bulkUpdateTarget(
    data: {
      wilayahId: string;
      tahun: number;
      items: Array<{ bulan: number; targetSl: number; targetM3: number }>;
      diubahOleh?: string;
    },
    scope?: WilayahScopeContext
  ): Promise<CapaianPayloadLengkap> {
    const { tahun, items, diubahOleh = 'OPERATOR' } = data;
    const { canonicalPw, storageKey } = resolveAuthorizedCapaianWilayah(
      data.wilayahId,
      scope
    );

    for (const item of items) {
      const id = `${storageKey}-${tahun}-${item.bulan}`;
      await db
        .insert(capaianTargetBulanan)
        .values({
          id,
          wilayahId: storageKey,
          tahun,
          bulan: item.bulan,
          targetSl: item.targetSl,
          targetM3: String(item.targetM3),
          versi: 1,
          diubahOleh,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            capaianTargetBulanan.wilayahId,
            capaianTargetBulanan.tahun,
            capaianTargetBulanan.bulan,
          ],
          set: {
            targetSl: item.targetSl,
            targetM3: String(item.targetM3),
            versi: sql`${capaianTargetBulanan.versi} + 1`,
            diubahOleh,
            updatedAt: new Date(),
          },
        });
    }

    await db.insert(capaianRiwayat).values({
      id: crypto.randomUUID(),
      wilayahId: storageKey,
      tahun,
      aksi: 'BULK_UPDATE_TARGET',
      dataSebelum: null,
      dataSesudah: { wilayah: canonicalPw, jumlahBulan: items.length, items },
      diubahOleh,
    });

    return this.getCapaian(canonicalPw, tahun, scope);
  }

  static async updateRealisasi(
    data: {
      wilayahId: string;
      tahun: number;
      bulan: number;
      realisasiSl: number;
      realisasiM3: number;
      sumber?: 'MANUAL' | 'OTOMATIS';
      dikunci?: boolean;
      diubahOleh?: string;
    },
    scope?: WilayahScopeContext
  ): Promise<CapaianPayloadLengkap> {
    const {
      tahun,
      bulan,
      realisasiSl,
      realisasiM3,
      sumber = 'MANUAL',
      dikunci = true,
      diubahOleh = 'OPERATOR',
    } = data;
    const { canonicalPw, storageKey } = resolveAuthorizedCapaianWilayah(
      data.wilayahId,
      scope
    );

    const id = `${storageKey}-${tahun}-${bulan}`;

    const existing = await db
      .select()
      .from(capaianRealisasiBulanan)
      .where(
        and(
          eq(capaianRealisasiBulanan.wilayahId, storageKey),
          eq(capaianRealisasiBulanan.tahun, tahun),
          eq(capaianRealisasiBulanan.bulan, bulan)
        )
      )
      .limit(1)
      .then((res) => res[0]);

    await db
      .insert(capaianRealisasiBulanan)
      .values({
        id,
        wilayahId: storageKey,
        tahun,
        bulan,
        realisasiSl,
        realisasiM3: String(realisasiM3),
        sumber,
        dikunci,
        versi: 1,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          capaianRealisasiBulanan.wilayahId,
          capaianRealisasiBulanan.tahun,
          capaianRealisasiBulanan.bulan,
        ],
        set: {
          realisasiSl,
          realisasiM3: String(realisasiM3),
          sumber,
          dikunci,
          versi: sql`${capaianRealisasiBulanan.versi} + 1`,
          updatedAt: new Date(),
        },
      });

    await db.insert(capaianRiwayat).values({
      id: crypto.randomUUID(),
      wilayahId: storageKey,
      tahun,
      aksi: 'UPDATE_REALISASI',
      dataSebelum: existing || null,
      dataSesudah: { wilayah: canonicalPw, bulan, realisasiSl, realisasiM3, sumber, dikunci },
      diubahOleh,
    });

    return this.getCapaian(canonicalPw, tahun, scope);
  }

  static async syncOtomatis(
    wilayahId?: string,
    tahun: number = 2026,
    diubahOleh: string = 'OPERATOR',
    scope?: WilayahScopeContext
  ): Promise<CapaianPayloadLengkap> {
    const { canonicalPw, storageKey } = resolveAuthorizedCapaianWilayah(
      wilayahId,
      scope
    );

    const realisasis = await db
      .select()
      .from(capaianRealisasiBulanan)
      .where(
        and(
          eq(capaianRealisasiBulanan.wilayahId, storageKey),
          eq(capaianRealisasiBulanan.tahun, tahun)
        )
      );

    let updatedCount = 0;
    for (let b = 1; b <= 12; b++) {
      const existing = realisasis.find((r) => r.bulan === b);
      if (existing && existing.dikunci) continue;

      const thbl = `${tahun}${String(b).padStart(2, '0')}`;
      const summary = await db
        .select({
          totalSl: sql<number>`count(*)::int`,
          totalM3: sql<number>`coalesce(sum(coalesce(${caterBacaMeter.pakaiM3Revisi}, ${caterBacaMeter.pakaiM3})), 0)::float`,
        })
        .from(caterBacaMeter)
        .where(
          and(
            eq(caterBacaMeter.thbl, thbl),
            eq(caterBacaMeter.wilayahPelayananKode, canonicalPw)
          )
        )
        .then((res) => res[0]);

      const sl = summary ? summary.totalSl : 0;
      const m3 = summary ? summary.totalM3 : 0;

      const id = `${storageKey}-${tahun}-${b}`;
      await db
        .insert(capaianRealisasiBulanan)
        .values({
          id,
          wilayahId: storageKey,
          tahun,
          bulan: b,
          realisasiSl: sl,
          realisasiM3: String(m3),
          sumber: 'OTOMATIS',
          dikunci: false,
          versi: 1,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            capaianRealisasiBulanan.wilayahId,
            capaianRealisasiBulanan.tahun,
            capaianRealisasiBulanan.bulan,
          ],
          set: {
            realisasiSl: sl,
            realisasiM3: String(m3),
            sumber: 'OTOMATIS',
            updatedAt: new Date(),
          },
        });

      updatedCount++;
    }

    await db.insert(capaianRiwayat).values({
      id: crypto.randomUUID(),
      wilayahId: storageKey,
      tahun,
      aksi: 'SYNC_OTOMATIS',
      dataSebelum: null,
      dataSesudah: { wilayah: canonicalPw, updatedCount },
      diubahOleh,
    });

    return this.getCapaian(canonicalPw, tahun, scope);
  }

  static async updatePengaturan(
    data: {
      wilayahId: string;
      tahun: number;
      hariAcuanLps: number;
    },
    scope?: WilayahScopeContext
  ): Promise<CapaianPayloadLengkap> {
    const { tahun, hariAcuanLps } = data;
    const { canonicalPw, storageKey } = resolveAuthorizedCapaianWilayah(
      data.wilayahId,
      scope
    );
    const id = `${storageKey}-${tahun}`;

    await db
      .insert(capaianPengaturan)
      .values({
        id,
        wilayahId: storageKey,
        tahun,
        hariAcuanLps,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [capaianPengaturan.wilayahId, capaianPengaturan.tahun],
        set: {
          hariAcuanLps,
          updatedAt: new Date(),
        },
      });

    return this.getCapaian(canonicalPw, tahun, scope);
  }

  static async getRiwayat(
    wilayahId: string | undefined,
    tahun: number,
    scope?: WilayahScopeContext
  ) {
    const { storageKey } = resolveAuthorizedCapaianWilayah(wilayahId, scope);
    return db
      .select()
      .from(capaianRiwayat)
      .where(
        and(
          eq(capaianRiwayat.wilayahId, storageKey),
          eq(capaianRiwayat.tahun, tahun)
        )
      )
      .orderBy(desc(capaianRiwayat.createdAt))
      .limit(50);
  }
}

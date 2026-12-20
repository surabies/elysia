import { and, eq, isNull, sql } from 'drizzle-orm';
import {
  db,
  daftarCatat,
  getActivePeriode,
  pelanggan,
  petugasCater,
  ruteCater,
} from '@cater/db';
import {
  parseWilayahPelayananKodeOrThrow,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';

export interface RuteKatalogItem {
  kode: string;
  wilayahPelayananKode: string | null;
  seksiKode: string | null;
  seksiNama: string | null;
  pencatatDefault: string | null;
  namaPetugas: string | null;
  statusSementara: boolean;
  noUrut: number;
  aktif: boolean;
  totalAlamat: number;
  jumlahDpmAktif: number;
  periodeAktif: string;
}

export interface DpmRuteAlamatItem {
  noPel: string;
  nama: string;
  alamat: string;
  status: string;
  urutan: number;
}

export interface DpmRuteDetail {
  periode: string;
  items: DpmRuteAlamatItem[];
}

export interface BuatRuteInput {
  kode: string;
  wilayahPelayananKode?: string;
  seksiKode?: string;
  seksiNama?: string;
  pencatatDefault?: string;
  statusSementara?: boolean;
  noUrut?: number;
}

export interface RuteScopeOptions {
  scope?: WilayahScopeContext;
  pw?: string;
}

export class RuteKatalogError extends Error {
  constructor(
    message: string,
    readonly statusCode: 404 | 409 | 422
  ) {
    super(message);
    this.name = 'RuteKatalogError';
  }
}

export class RuteKatalogService {
  async getDaftarRute(options?: RuteScopeOptions): Promise<RuteKatalogItem[]> {
    const effectivePws = resolveScopedWilayahList(options?.scope, options?.pw, 'rute.katalog.list');
    const activePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
    const periodeAktif = await getActivePeriode(db, activePw);
    const pwCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);

    const rows = await db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        seksiKode: ruteCater.seksiKode,
        seksiNama: ruteCater.seksiNama,
        pencatatDefault: ruteCater.pencatatDefault,
        namaPetugas: petugasCater.nama,
        statusSementara: ruteCater.statusSementara,
        noUrut: ruteCater.noUrut,
        aktif: ruteCater.aktif,
        totalAlamat: sql<number>`(
          select count(*)::int
          from ${pelanggan}
          where ${pelanggan.ruteKode} = ${ruteCater.kode}
        )`,
        jumlahDpmAktif: sql<number>`(
          select count(*)::int
          from ${daftarCatat}
          where ${daftarCatat.ruteKode} = ${ruteCater.kode}
            and ${daftarCatat.periode} = ${periodeAktif}
            and ${daftarCatat.status} != 'DICABUT'
        )`,
        periodeAktif: sql<string>`${periodeAktif}::varchar`,
      })
      .from(ruteCater)
      .leftJoin(petugasCater, eq(ruteCater.pencatatDefault, petugasCater.id))
      .where(pwCond)
      .orderBy(ruteCater.wilayahPelayananKode, ruteCater.seksiKode, ruteCater.noUrut, ruteCater.kode);

    return rows;
  }

  async buatRute(input: BuatRuteInput, options?: RuteScopeOptions): Promise<RuteKatalogItem> {
    const kode = input.kode.trim().toUpperCase();
    const seksiKode = input.seksiKode?.trim() || null;
    const seksiNama = input.seksiNama?.trim() || null;
    const pencatatDefault = input.pencatatDefault?.trim() || null;
    let noUrut = input.noUrut;

    if (!kode) {
      throw new RuteKatalogError('Kode rute wajib diisi.', 422);
    }

    if (noUrut !== undefined && (!Number.isInteger(noUrut) || noUrut < 1)) {
      throw new RuteKatalogError('Nomor urut rute minimal 1.', 422);
    }

    let resolvedPw: WilayahPelayananKode | null = null;
    if (input.wilayahPelayananKode) {
      resolvedPw = parseWilayahPelayananKodeOrThrow(
        input.wilayahPelayananKode,
        'wilayahPelayananKode'
      );
    } else if (
      options?.scope &&
      !options.scope.isCrossWilayah &&
      options.scope.allowedWilayah.length === 1
    ) {
      resolvedPw = options.scope.allowedWilayah[0]!;
    }

    let namaPetugas: string | null = null;
    if (pencatatDefault) {
      const [petugas] = await db
        .select({
          id: petugasCater.id,
          nama: petugasCater.nama,
          wilayahPelayananKode: petugasCater.wilayahPelayananKode,
        })
        .from(petugasCater)
        .where(and(eq(petugasCater.id, pencatatDefault), eq(petugasCater.aktif, true)))
        .limit(1);

      if (!petugas) {
        throw new RuteKatalogError('Petugas default tidak ditemukan atau tidak aktif.', 422);
      }

      if (!resolvedPw && petugas.wilayahPelayananKode) {
        resolvedPw = parseWilayahPelayananKodeOrThrow(
          petugas.wilayahPelayananKode,
          'petugasCater.wilayahPelayananKode'
        );
      } else if (
        resolvedPw &&
        petugas.wilayahPelayananKode &&
        petugas.wilayahPelayananKode !== resolvedPw
      ) {
        throw new RuteKatalogError(
          `Petugas ${petugas.nama} terdaftar di ${petugas.wilayahPelayananKode}, tidak cocok dengan wilayah rute ${resolvedPw}.`,
          422
        );
      }

      namaPetugas = petugas.nama;
    }

    if (!resolvedPw) {
      throw new RuteKatalogError(
        'Wilayah pelayanan rute wajib dipilih saat membuat rute baru.',
        422
      );
    }

    assertScopedRecordAccess(options?.scope, resolvedPw, 'Pembuatan rute', 'rute.katalog.create');

    const periodeAktif = await getActivePeriode(db, resolvedPw);

    if (noUrut === undefined) {
      const filterPetugas = pencatatDefault
        ? eq(ruteCater.pencatatDefault, pencatatDefault)
        : and(
            isNull(ruteCater.pencatatDefault),
            eq(ruteCater.wilayahPelayananKode, resolvedPw)
          );
      const [urutanTerakhir] = await db
        .select({
          noUrut: sql<number>`coalesce(max(${ruteCater.noUrut}), 0)::int`,
        })
        .from(ruteCater)
        .where(filterPetugas);
      noUrut = (urutanTerakhir?.noUrut ?? 0) + 1;
    }

    const [created] = await db
      .insert(ruteCater)
      .values({
        kode,
        wilayahPelayananKode: resolvedPw,
        seksiKode,
        seksiNama,
        pencatatDefault,
        statusSementara: Boolean(input.statusSementara && pencatatDefault),
        noUrut,
      })
      .onConflictDoNothing({ target: ruteCater.kode })
      .returning({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        seksiKode: ruteCater.seksiKode,
        seksiNama: ruteCater.seksiNama,
        pencatatDefault: ruteCater.pencatatDefault,
        statusSementara: ruteCater.statusSementara,
        noUrut: ruteCater.noUrut,
        aktif: ruteCater.aktif,
      });

    if (!created) {
      throw new RuteKatalogError(`Kode rute ${kode} sudah terdaftar.`, 409);
    }

    return {
      ...created,
      namaPetugas,
      totalAlamat: 0,
      jumlahDpmAktif: 0,
      periodeAktif,
    };
  }

  async arsipkanRute(kodeInput: string, options?: RuteScopeOptions): Promise<RuteKatalogItem> {
    const kode = kodeInput.trim().toUpperCase();

    return db.transaction(async (tx) => {
      const [rute] = await tx
        .select()
        .from(ruteCater)
        .where(eq(ruteCater.kode, kode))
        .for('update');

      if (!rute) {
        throw new RuteKatalogError(`Rute ${kode} tidak ditemukan.`, 404);
      }

      assertScopedRecordAccess(
        options?.scope,
        rute.wilayahPelayananKode,
        `Rute ${kode}`,
        'rute.katalog.archive'
      );

      const periodeAktif = await getActivePeriode(
        db,
        (rute.wilayahPelayananKode as WilayahPelayananKode | null) ?? undefined
      );

      const [pelangganCount] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(pelanggan)
        .where(eq(pelanggan.ruteKode, kode));

      const [dpmCount] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(daftarCatat)
        .where(
          and(
            eq(daftarCatat.periode, periodeAktif),
            eq(daftarCatat.ruteKode, kode),
            sql`${daftarCatat.status} != 'DICABUT'`
          )
        );

      if (!rute.aktif) {
        const [petugas] = rute.pencatatDefault
          ? await tx
              .select({ nama: petugasCater.nama })
              .from(petugasCater)
              .where(eq(petugasCater.id, rute.pencatatDefault))
          : [];
        return {
          ...rute,
          namaPetugas: petugas?.nama ?? null,
          totalAlamat: pelangganCount?.count ?? 0,
          jumlahDpmAktif: dpmCount?.count ?? 0,
          periodeAktif,
        };
      }

      if ((pelangganCount?.count ?? 0) > 0) {
        throw new RuteKatalogError(
          `Rute ${kode} masih memiliki ${pelangganCount.count} pelanggan/alamat baca. Pindahkan pelanggan terlebih dahulu.`,
          409
        );
      }

      if ((dpmCount?.count ?? 0) > 0) {
        throw new RuteKatalogError(
          `Rute ${kode} masih digunakan dalam DPM periode ${periodeAktif}.`,
          409
        );
      }

      const [archived] = await tx
        .update(ruteCater)
        .set({ aktif: false })
        .where(eq(ruteCater.kode, kode))
        .returning();

      if (!archived) {
        throw new RuteKatalogError(`Rute ${kode} tidak ditemukan.`, 404);
      }

      const [petugas] = archived.pencatatDefault
        ? await tx
            .select({ nama: petugasCater.nama })
            .from(petugasCater)
            .where(eq(petugasCater.id, archived.pencatatDefault))
        : [];

      return {
        ...archived,
        namaPetugas: petugas?.nama ?? null,
        totalAlamat: pelangganCount?.count ?? 0,
        jumlahDpmAktif: dpmCount?.count ?? 0,
        periodeAktif,
      };
    });
  }

  async pulihkanRute(kodeInput: string, options?: RuteScopeOptions): Promise<RuteKatalogItem> {
    const kode = kodeInput.trim().toUpperCase();
    const [existing] = await db
      .select()
      .from(ruteCater)
      .where(eq(ruteCater.kode, kode));

    if (!existing) {
      throw new RuteKatalogError(`Rute ${kode} tidak ditemukan.`, 404);
    }

    assertScopedRecordAccess(
      options?.scope,
      existing.wilayahPelayananKode,
      `Rute ${kode}`,
      'rute.katalog.restore'
    );

    const periodeAktif = await getActivePeriode(
      db,
      (existing.wilayahPelayananKode as WilayahPelayananKode | null) ?? undefined
    );
    const [restored] = await db
      .update(ruteCater)
      .set({ aktif: true })
      .where(eq(ruteCater.kode, kode))
      .returning();

    if (!restored) {
      throw new RuteKatalogError(`Rute ${kode} tidak ditemukan.`, 404);
    }

    const [petugas] = restored.pencatatDefault
      ? await db
          .select({ nama: petugasCater.nama })
          .from(petugasCater)
          .where(eq(petugasCater.id, restored.pencatatDefault))
      : [];

    const [pelangganCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(pelanggan)
      .where(eq(pelanggan.ruteKode, kode));

    const [dpmCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(daftarCatat)
      .where(
        and(
          eq(daftarCatat.periode, periodeAktif),
          eq(daftarCatat.ruteKode, kode),
          sql`${daftarCatat.status} != 'DICABUT'`
        )
      );

    return {
      ...restored,
      namaPetugas: petugas?.nama ?? null,
      totalAlamat: pelangganCount?.count ?? 0,
      jumlahDpmAktif: dpmCount?.count ?? 0,
      periodeAktif,
    };
  }

  async getAlamatDpm(kodeInput: string, options?: RuteScopeOptions): Promise<DpmRuteDetail> {
    const kode = kodeInput.trim().toUpperCase();
    const [rute] = await db
      .select({ kode: ruteCater.kode, wilayahPelayananKode: ruteCater.wilayahPelayananKode })
      .from(ruteCater)
      .where(eq(ruteCater.kode, kode));

    if (!rute) {
      throw new RuteKatalogError(`Rute ${kode} tidak ditemukan.`, 404);
    }

    assertScopedRecordAccess(
      options?.scope,
      rute.wilayahPelayananKode,
      `DPM rute ${kode}`,
      'rute.katalog.dpm'
    );

    const periode = await getActivePeriode(
      db,
      (rute.wilayahPelayananKode as WilayahPelayananKode | null) ?? undefined
    );

    const items = await db
      .select({
        noPel: daftarCatat.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        status: daftarCatat.status,
        urutan: daftarCatat.urutan,
      })
      .from(daftarCatat)
      .innerJoin(pelanggan, eq(daftarCatat.nolg, pelanggan.nolg))
      .where(
        and(
          eq(daftarCatat.periode, periode),
          eq(daftarCatat.ruteKode, kode),
          sql`${daftarCatat.status} != 'DICABUT'`
        )
      )
      .orderBy(daftarCatat.urutan, daftarCatat.nolg);

    return { periode, items };
  }
}

export const ruteKatalogService = new RuteKatalogService();

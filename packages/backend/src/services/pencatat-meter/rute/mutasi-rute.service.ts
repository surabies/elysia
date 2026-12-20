/**
 * Service: Mutasi Rute & Penggabungan Rute Pelanggan
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM Transaksional)
 */

import { eq, sql, inArray, desc, and, asc, ne, or, isNull } from 'drizzle-orm';
import {
  db,
  pelanggan,
  daftarCatat,
  ruteCater,
  petugasCater,
  zonaDistribusi,
  mutasiRute,
} from '@cater/db';
import {
  normalizeWilayahPelayananKode,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertCrossWilayahMutationAllowed,
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  listMasterWilayahPelayanan,
  recordMutasiWilayahAudit,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import { sinkronkanRuteDpmSemuaPeriode } from './rute-dpm-sync.service';

export interface OpsiItem {
  value: string;
  label: string;
}

export interface PelangganRuteItem {
  urut: number;
  noPel: string;
  nama: string;
  alamat: string;
  golTarif: string;
  wilayah: string;
  wilayahPelayananKode: string | null;
  rute: string;
  tglPasang: string;
}

export interface PosisiRute {
  wil: string;
  rute: string;
  urut: number;
}

export interface RiwayatMutasiItem {
  id: string;
  tglInput: string;
  noPel: string;
  nama: string;
  kodeWilayah: string;
  tglPasang: string;
  baru: PosisiRute;
  lama: PosisiRute;
  inputBy: string;
}

export function filterPetugasByWilayah<T extends {
  id: string;
  wilayahPelayananKode: string | null;
}>(
  petugas: readonly T[],
  effectivePws: readonly WilayahPelayananKode[],
  petugasIdsFromRoutes: ReadonlySet<string>
): T[] {
  const pwSet = new Set<string>(effectivePws);
  return petugas.filter((item) => {
    const pw = normalizeWilayahPelayananKode(item.wilayahPelayananKode);
    return (pw !== null && pwSet.has(pw)) || petugasIdsFromRoutes.has(item.id);
  });
}

export interface MutasiPelangganInput {
  noPel: string;
  wilayahId: string;
  ruteKode: string;
  noUrut: number;
  zona?: string;
}

export interface PenggabunganRuteInput {
  noPelList: string[];
  ruteTujuan: string;
}

export class MutasiRuteService {
  /**
   * Mengambil daftar wilayah pelayanan dinamis yang diizinkan sesuai scope pengguna.
   */
  async getWilayahOpsi(scope?: WilayahScopeContext): Promise<OpsiItem[]> {
    const masterList = await listMasterWilayahPelayanan({
      scope,
      onlyAllowedForScope: true,
    });
    return masterList.map((r) => ({
      value: r.kode,
      label: r.kode,
    }));
  }

  /**
   * Mengambil daftar zona distribusi teknis
   */
  async getZonaOpsi(): Promise<OpsiItem[]> {
    const list = await db
      .select({
        kode: zonaDistribusi.kode,
        nama: zonaDistribusi.nama,
      })
      .from(zonaDistribusi)
      .orderBy(zonaDistribusi.kode);

    if (list.length === 0) {
      return [1, 2, 3, 4].map((n) => ({ value: `Zona ${n}`, label: `Zona ${n}` }));
    }

    return list.map((z) => ({
      value: z.kode,
      label: z.nama ? `${z.kode} · ${z.nama}` : z.kode,
    }));
  }

  /**
   * Mengambil daftar petugas per wilayah dengan normalisasi legacy yang kompatibel.
   */
  async getPetugasOpsi(wilayahId?: string, scope?: WilayahScopeContext): Promise<OpsiItem[]> {
    const effectivePws = resolveScopedWilayahList(scope, wilayahId, 'rute.petugas.opsi');
    const pwRuteCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);

    const [petugasList, routesInWil] = await Promise.all([
      db
        .select({
          id: petugasCater.id,
          nama: petugasCater.nama,
          wilayahPelayananKode: petugasCater.wilayahPelayananKode,
        })
        .from(petugasCater)
        .where(eq(petugasCater.aktif, true))
        .orderBy(petugasCater.nama),
      effectivePws === null
        ? Promise.resolve([])
        : db
            .select({ pencatatDefault: ruteCater.pencatatDefault })
            .from(ruteCater)
            .where(
              and(
                pwRuteCond,
                eq(ruteCater.aktif, true),
                sql`${ruteCater.pencatatDefault} IS NOT NULL`
              )
            ),
    ]);

    if (effectivePws === null) {
      return petugasList.map((p) => ({ value: p.id, label: p.nama }));
    }

    if (effectivePws.length === 0) {
      return [];
    }

    const petugasIdsFromRoutes = new Set(
      routesInWil.map((r) => r.pencatatDefault).filter(Boolean) as string[]
    );

    const matched = filterPetugasByWilayah(
      petugasList,
      effectivePws,
      petugasIdsFromRoutes
    );
    return matched.map((p) => ({ value: p.id, label: p.nama }));
  }

  /**
   * Mengambil daftar rute milik petugas tertentu (terfilter sesuai scope wilayah pengguna)
   */
  async getRuteByPetugas(
    petugasId: string,
    scope?: WilayahScopeContext,
    pw?: string
  ): Promise<OpsiItem[]> {
    const effectivePws = resolveScopedWilayahList(scope, pw, 'rute.daftar.byPetugas');
    const pwCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);

    const list = await db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        seksiNama: ruteCater.seksiNama,
      })
      .from(ruteCater)
      .where(and(eq(ruteCater.pencatatDefault, petugasId), eq(ruteCater.aktif, true), pwCond))
      .orderBy(ruteCater.noUrut, ruteCater.kode);

    return list.map((r) => ({
      value: r.kode,
      label: `${r.wilayahPelayananKode ? `[${r.wilayahPelayananKode}] ` : ''}${r.kode}${
        r.seksiNama ? ` · ${r.seksiNama}` : ''
      }`,
      wilayahPelayananKode: r.wilayahPelayananKode,
    }));
  }

  /**
   * Mengambil daftar rute tujuan transfer (selain rute tertentu), terfilter oleh scope wilayah pengguna
   */
  async getRuteTujuan(
    kecuali?: string,
    scope?: WilayahScopeContext,
    pw?: string
  ): Promise<OpsiItem[]> {
    const effectivePws = resolveScopedWilayahList(scope, pw, 'rute.tujuan');
    const pwCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);

    const [routes, listPetugas] = await Promise.all([
      db
        .select()
        .from(ruteCater)
        .where(and(eq(ruteCater.aktif, true), pwCond))
        .orderBy(ruteCater.wilayahPelayananKode, ruteCater.kode),
      db.select({ id: petugasCater.id, nama: petugasCater.nama }).from(petugasCater),
    ]);

    const petMap = new Map(listPetugas.map((p) => [p.id, p.nama]));

    const filtered = kecuali ? routes.filter((r) => r.kode !== kecuali) : routes;

    return filtered.map((r) => {
      const petName = r.pencatatDefault
        ? petMap.get(r.pencatatDefault) ?? r.pencatatDefault
        : 'Belum Ditugaskan';
      const pwPrefix = r.wilayahPelayananKode ? `[${r.wilayahPelayananKode}] ` : '';
      return {
        value: r.kode,
        label: `${pwPrefix}${r.kode} · ${petName}`,
        wilayahPelayananKode: r.wilayahPelayananKode,
      };
    });
  }

  /**
   * Mengambil daftar pelanggan di suatu rute dengan validasi scope wilayah rute
   */
  async getPelangganByRute(
    ruteKode: string,
    scope?: WilayahScopeContext
  ): Promise<PelangganRuteItem[]> {
    const [ruteInfo] = await db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        seksiNama: ruteCater.seksiNama,
        seksiKode: ruteCater.seksiKode,
      })
      .from(ruteCater)
      .where(eq(ruteCater.kode, ruteKode));

    if (ruteInfo) {
      assertScopedRecordAccess(
        scope,
        ruteInfo.wilayahPelayananKode,
        `Rute ${ruteKode}`,
        'rute.pelanggan.byRute'
      );
    }

    const wilLabel =
      ruteInfo?.wilayahPelayananKode ||
      ruteInfo?.seksiNama ||
      ruteInfo?.seksiKode ||
      'Wilayah PDAM';

    const effectivePws = resolveScopedWilayahList(scope, undefined, 'rute.pelanggan.byRute');
    const pwPelCond = buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, effectivePws);

    const list = await db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        tarifKode: pelanggan.tarifKode,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        ruteKode: pelanggan.ruteKode,
        noUrutRute: pelanggan.noUrutRute,
        tglPasangMeter: pelanggan.tglPasangMeter,
      })
      .from(pelanggan)
      .where(and(eq(pelanggan.ruteKode, ruteKode), pwPelCond))
      .orderBy(pelanggan.noUrutRute, pelanggan.nolg);

    return list.map((p) => ({
      urut: p.noUrutRute ?? 1,
      noPel: p.nolg,
      nama: p.nama,
      alamat: p.alamat || '-',
      golTarif: p.tarifKode || 'R2',
      wilayah: p.wilayahPelayananKode || wilLabel,
      wilayahPelayananKode: p.wilayahPelayananKode ?? ruteInfo?.wilayahPelayananKode ?? null,
      rute: p.ruteKode || ruteKode,
      tglPasang: p.tglPasangMeter
        ? new Date(p.tglPasangMeter).toISOString().slice(0, 10)
        : '2026-01-01',
    }));
  }

  /**
   * Mencari detail satu pelanggan berdasarkan nomor pelanggan (nolg) dengan validasi scope wilayah
   */
  async cariPelanggan(
    noPel: string,
    scope?: WilayahScopeContext
  ): Promise<PelangganRuteItem | null> {
    const cleanNoPel = noPel.trim();

    const [found] = await db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        tarifKode: pelanggan.tarifKode,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        ruteKode: pelanggan.ruteKode,
        noUrutRute: pelanggan.noUrutRute,
        tglPasangMeter: pelanggan.tglPasangMeter,
      })
      .from(pelanggan)
      .where(eq(pelanggan.nolg, cleanNoPel));

    if (!found) return null;

    let rutePw: string | null = null;
    let wilLabel = found.wilayahPelayananKode || 'Wilayah PDAM';
    if (found.ruteKode) {
      const [r] = await db
        .select({
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
          seksiNama: ruteCater.seksiNama,
          seksiKode: ruteCater.seksiKode,
        })
        .from(ruteCater)
        .where(eq(ruteCater.kode, found.ruteKode));
      if (r) {
        rutePw = r.wilayahPelayananKode;
        wilLabel =
          found.wilayahPelayananKode ||
          r.wilayahPelayananKode ||
          r.seksiNama ||
          r.seksiKode ||
          'Wilayah PDAM';
      }
    }

    assertScopedRecordAccess(
      scope,
      found.wilayahPelayananKode ?? rutePw,
      `Pelanggan ${cleanNoPel}`,
      'rute.pelanggan.detail'
    );

    return {
      urut: found.noUrutRute ?? 1,
      noPel: found.nolg,
      nama: found.nama,
      alamat: found.alamat || '-',
      golTarif: found.tarifKode || 'R2',
      wilayah: wilLabel,
      wilayahPelayananKode: found.wilayahPelayananKode ?? rutePw,
      rute: found.ruteKode || '-',
      tglPasang: found.tglPasangMeter
        ? new Date(found.tglPasangMeter).toISOString().slice(0, 10)
        : '2026-01-01',
    };
  }

  /**
   * Menjalankan mutasi satu pelanggan ke rute dan nomor urut baru dalam 1 transaksi
   */
  async mutasiPelanggan(
    input: MutasiPelangganInput,
    user: { id: string; name?: string },
    scope?: WilayahScopeContext
  ): Promise<RiwayatMutasiItem> {
    const { noPel, wilayahId, ruteKode, noUrut, zona } = input;

    if (!noPel || !ruteKode || !Number.isInteger(noUrut) || noUrut < 1) {
      throw { status: 422, message: 'Nomor pelanggan, rute baru, dan nomor urut bilangan bulat positif wajib diisi.' };
    }

    const cleanRuteBaru = ruteKode.trim().toUpperCase();
    const requestedPw = wilayahId ? normalizeWilayahPelayananKode(wilayahId) : null;

    const operatorName = user.name || user.id || 'SUPERVISOR';

    return await db.transaction(async (tx) => {
      const [targetPelanggan] = await tx
        .select()
        .from(pelanggan)
        .where(eq(pelanggan.nolg, noPel.trim()))
        .for('update');

      if (!targetPelanggan) {
        throw { status: 404, message: `Pelanggan dengan nomor ${noPel} tidak ditemukan.` };
      }

      const ruteLama = targetPelanggan.ruteKode || '-';
      const urutLama = targetPelanggan.noUrutRute || 1;

      const kodeRuteTerkunci = [...new Set(
        [cleanRuteBaru, targetPelanggan.ruteKode]
          .filter((kode): kode is string => !!kode)
      )].sort();
      const ruteTerkunci = await tx
        .select()
        .from(ruteCater)
        .where(inArray(ruteCater.kode, kodeRuteTerkunci))
        .orderBy(asc(ruteCater.kode))
        .for('update');
      const ruteTujuan = ruteTerkunci.find((item) => item.kode === cleanRuteBaru && item.aktif);

      if (!ruteTujuan) {
        throw { status: 404, message: `Rute tujuan ${cleanRuteBaru} tidak ditemukan atau sudah diarsipkan.` };
      }

      const rLamaObj =
        ruteLama && ruteLama !== '-'
          ? ruteTerkunci.find((item) => item.kode === ruteLama)
          : undefined;

      const pwAsalRaw =
        targetPelanggan.wilayahPelayananKode ?? rLamaObj?.wilayahPelayananKode ?? null;
      const pwTujuanRaw = ruteTujuan.wilayahPelayananKode ?? requestedPw ?? pwAsalRaw;

      if (
        requestedPw &&
        ruteTujuan.wilayahPelayananKode &&
        ruteTujuan.wilayahPelayananKode !== requestedPw
      ) {
        throw {
          status: 422,
          message: `Rute tujuan ${cleanRuteBaru} terdaftar pada ${ruteTujuan.wilayahPelayananKode}, tidak cocok dengan wilayah ${requestedPw}.`,
        };
      }

      const { pwLama, pwBaru, isCrossPw } = assertCrossWilayahMutationAllowed(
        scope,
        pwAsalRaw,
        pwTujuanRaw,
        'rute.mutasi.single'
      );

      const wilayahLama =
        pwLama || rLamaObj?.seksiNama || rLamaObj?.seksiKode || 'Wilayah Asal';
      const wilayahBaru =
        pwBaru || ruteTujuan.seksiNama || ruteTujuan.seksiKode || wilayahId || 'Wilayah Baru';

      const [maxMasterOrder] = await tx
        .select({ value: sql<number>`coalesce(max(${pelanggan.noUrutRute}), 0)::int` })
        .from(pelanggan)
        .where(eq(pelanggan.ruteKode, cleanRuteBaru));
      const sameMasterRoute = ruteLama === cleanRuteBaru;
      const urutBaru = Math.min(noUrut, Math.max(1, (maxMasterOrder?.value ?? 0) + (sameMasterRoute ? 0 : 1)));
      const [dpmMismatch] = await tx
        .select({ id: daftarCatat.id })
        .from(daftarCatat)
        .where(and(
          eq(daftarCatat.nolg, targetPelanggan.nolg),
          ne(daftarCatat.status, 'DICABUT'),
          or(
            isNull(daftarCatat.ruteKode),
            ne(daftarCatat.ruteKode, cleanRuteBaru),
            ne(daftarCatat.urutan, urutBaru)
          )
        ))
        .limit(1);

      if (sameMasterRoute && urutLama === urutBaru && !dpmMismatch && !isCrossPw) {
        throw {
          status: 409,
          message: 'Rute dan nomor urut tujuan persis sama dengan posisi saat ini (tidak ada perubahan).',
        };
      }

      if (sameMasterRoute) {
        if (urutLama < urutBaru) {
          await tx
            .update(pelanggan)
            .set({ noUrutRute: sql`${pelanggan.noUrutRute} - 1`, updatedAt: new Date() })
            .where(and(
              eq(pelanggan.ruteKode, cleanRuteBaru),
              ne(pelanggan.nolg, targetPelanggan.nolg),
              sql`${pelanggan.noUrutRute} > ${urutLama}`,
              sql`${pelanggan.noUrutRute} <= ${urutBaru}`
            ));
        } else {
          await tx
            .update(pelanggan)
            .set({ noUrutRute: sql`${pelanggan.noUrutRute} + 1`, updatedAt: new Date() })
            .where(and(
              eq(pelanggan.ruteKode, cleanRuteBaru),
              ne(pelanggan.nolg, targetPelanggan.nolg),
              sql`${pelanggan.noUrutRute} >= ${urutBaru}`,
              sql`${pelanggan.noUrutRute} < ${urutLama}`
            ));
        }
      } else {
        if (ruteLama !== '-') {
          await tx
            .update(pelanggan)
            .set({ noUrutRute: sql`${pelanggan.noUrutRute} - 1`, updatedAt: new Date() })
            .where(and(
              eq(pelanggan.ruteKode, ruteLama),
              sql`${pelanggan.noUrutRute} > ${urutLama}`
            ));
        }

        await tx
          .update(pelanggan)
          .set({ noUrutRute: sql`${pelanggan.noUrutRute} + 1`, updatedAt: new Date() })
          .where(and(
            eq(pelanggan.ruteKode, cleanRuteBaru),
            sql`${pelanggan.noUrutRute} >= ${urutBaru}`
          ));
      }

      await tx
        .update(pelanggan)
        .set({
          ruteKode: cleanRuteBaru,
          noUrutRute: urutBaru,
          ...(pwBaru ? { wilayahPelayananKode: pwBaru } : {}),
          updatedAt: new Date(),
        })
        .where(eq(pelanggan.nolg, noPel.trim()));

      await sinkronkanRuteDpmSemuaPeriode(
        tx,
        targetPelanggan.nolg,
        cleanRuteBaru,
        urutBaru,
        pwBaru ?? undefined
      );

      if (isCrossPw || (pwBaru && targetPelanggan.wilayahPelayananKode !== pwBaru)) {
        await recordMutasiWilayahAudit(
          {
            entityType: 'PELANGGAN',
            entityId: targetPelanggan.nolg,
            wilayahLama: pwLama,
            wilayahBaru: pwBaru,
            ruteLama: ruteLama === '-' ? null : ruteLama,
            ruteBaru: cleanRuteBaru,
            alasan: `Mutasi rute pelanggan (${ruteLama} -> ${cleanRuteBaru})`,
            actorUserId: scope?.userId ?? user.id ?? null,
          },
          tx
        );
      }

      const tglInputStr = new Date().toISOString().slice(0, 10);
      const tglPasangStr = targetPelanggan.tglPasangMeter
        ? new Date(targetPelanggan.tglPasangMeter).toISOString().slice(0, 10)
        : tglInputStr;

      const [insertedLog] = await tx
        .insert(mutasiRute)
        .values({
          batchId: crypto.randomUUID(),
          tipe: 'mutasi',
          nolg: targetPelanggan.nolg,
          namaPelanggan: targetPelanggan.nama,
          tglPasang: tglPasangStr,
          wilayahLama,
          ruteLama: ruteLama === '-' ? cleanRuteBaru : ruteLama,
          urutLama,
          wilayahBaru,
          ruteBaru: cleanRuteBaru,
          urutBaru,
          zonaBaru: zona || null,
          inputBy: operatorName,
        })
        .returning();

      return {
        id: insertedLog.id,
        tglInput: tglInputStr,
        noPel: targetPelanggan.nolg,
        nama: targetPelanggan.nama,
        kodeWilayah: wilayahBaru,
        tglPasang: tglPasangStr,
        baru: { wil: wilayahBaru, rute: cleanRuteBaru, urut: urutBaru },
        lama: { wil: wilayahLama, rute: ruteLama, urut: urutLama },
        inputBy: operatorName,
      };
    });
  }

  /**
   * Menggabungkan atau memindahkan sejumlah pelanggan sekaligus ke rute tujuan
   */
  async penggabunganRute(
    input: PenggabunganRuteInput,
    user: { id: string; name?: string },
    scope?: WilayahScopeContext
  ): Promise<{
    success: boolean;
    totalDipindahkan: number;
    ruteTujuan: string;
    batchId: string;
  }> {
    const { noPelList, ruteTujuan } = input;

    if (!noPelList || noPelList.length === 0) {
      throw { status: 422, message: 'Daftar nomor pelanggan yang akan dipindahkan tidak boleh kosong.' };
    }

    if (noPelList.length > 500) {
      throw { status: 422, message: 'Maksimal 500 pelanggan dalam satu kali proses penggabungan rute.' };
    }

    const cleanRuteTujuan = ruteTujuan.trim().toUpperCase();

    const operatorName = user.name || user.id || 'SUPERVISOR';
    const batchId = crypto.randomUUID();

    return await db.transaction(async (tx) => {
      const [targetRute] = await tx
        .select()
        .from(ruteCater)
        .where(and(eq(ruteCater.kode, cleanRuteTujuan), eq(ruteCater.aktif, true)))
        .for('share');

      if (!targetRute) {
        throw { status: 404, message: `Rute tujuan ${cleanRuteTujuan} tidak ditemukan atau sudah diarsipkan.` };
      }

      const listPelanggan = await tx
        .select()
        .from(pelanggan)
        .where(inArray(pelanggan.nolg, noPelList))
        .for('update');

      if (listPelanggan.length === 0) {
        throw { status: 404, message: 'Tidak ada data pelanggan yang cocok dengan daftar nomor pelanggan.' };
      }

      const ruteAsalSet = new Set(listPelanggan.map((p) => p.ruteKode));
      if (ruteAsalSet.size > 1) {
        throw {
          status: 422,
          message: 'Seluruh pelanggan yang digabungkan harus berasal dari rute yang sama.',
        };
      }

      const ruteAsal = Array.from(ruteAsalSet)[0] || '';
      if (ruteAsal === cleanRuteTujuan) {
        throw {
          status: 409,
          message: 'Rute tujuan tidak boleh sama dengan rute asal.',
        };
      }

      let rAsalObj:
        | {
            wilayahPelayananKode: string | null;
            seksiNama: string | null;
            seksiKode: string | null;
          }
        | undefined;
      if (ruteAsal) {
        const [rAsal] = await tx
          .select({
            wilayahPelayananKode: ruteCater.wilayahPelayananKode,
            seksiNama: ruteCater.seksiNama,
            seksiKode: ruteCater.seksiKode,
          })
          .from(ruteCater)
          .where(eq(ruteCater.kode, ruteAsal));
        rAsalObj = rAsal;
      }

      const pwTujuan = normalizeWilayahPelayananKode(targetRute.wilayahPelayananKode);

      // Validasi otorisasi wilayah untuk setiap pelanggan asal -> rute tujuan
      for (const p of listPelanggan) {
        const pwAsalPel = p.wilayahPelayananKode ?? rAsalObj?.wilayahPelayananKode ?? null;
        assertCrossWilayahMutationAllowed(
          scope,
          pwAsalPel,
          pwTujuan ?? pwAsalPel,
          'rute.penggabungan'
        );
      }

      const pwAsalDominan =
        normalizeWilayahPelayananKode(listPelanggan[0]?.wilayahPelayananKode) ??
        normalizeWilayahPelayananKode(rAsalObj?.wilayahPelayananKode);

      const wilayahAsal =
        pwAsalDominan || rAsalObj?.seksiNama || rAsalObj?.seksiKode || 'Wilayah Asal';
      const wilayahTujuan =
        pwTujuan || targetRute.seksiNama || targetRute.seksiKode || 'Wilayah Tujuan';

      const [maxUrutRow] = await tx
        .select({
          maxUrut: sql<number>`COALESCE(MAX(${pelanggan.noUrutRute}), 0)::int`,
        })
        .from(pelanggan)
        .where(eq(pelanggan.ruteKode, cleanRuteTujuan));

      let currentUrut = maxUrutRow?.maxUrut ?? 0;

      const sortedPelanggan = [...listPelanggan].sort(
        (a, b) => (a.noUrutRute ?? 0) - (b.noUrutRute ?? 0)
      );

      const logsToInsert = [];
      let removedFromSource = 0;

      for (const p of sortedPelanggan) {
        currentUrut += 1;
        if (ruteAsal) {
          const currentSourceOrder = Math.max(1, (p.noUrutRute ?? 1) - removedFromSource);
          await tx
            .update(pelanggan)
            .set({ noUrutRute: sql`${pelanggan.noUrutRute} - 1`, updatedAt: new Date() })
            .where(and(
              eq(pelanggan.ruteKode, ruteAsal),
              ne(pelanggan.nolg, p.nolg),
              sql`${pelanggan.noUrutRute} > ${currentSourceOrder}`
            ));
          removedFromSource += 1;
        }

        const pwLamaPel =
          normalizeWilayahPelayananKode(p.wilayahPelayananKode) ?? pwAsalDominan ?? null;
        const effectivePwBaru: WilayahPelayananKode | null = pwTujuan ?? pwLamaPel;

        await tx
          .update(pelanggan)
          .set({
            ruteKode: cleanRuteTujuan,
            noUrutRute: currentUrut,
            ...(effectivePwBaru ? { wilayahPelayananKode: effectivePwBaru } : {}),
            updatedAt: new Date(),
          })
          .where(eq(pelanggan.nolg, p.nolg));
        await sinkronkanRuteDpmSemuaPeriode(
          tx,
          p.nolg,
          cleanRuteTujuan,
          currentUrut,
          effectivePwBaru ?? undefined
        );

        if (effectivePwBaru && pwLamaPel !== effectivePwBaru) {
          await recordMutasiWilayahAudit(
            {
              entityType: 'PELANGGAN',
              entityId: p.nolg,
              wilayahLama: pwLamaPel,
              wilayahBaru: effectivePwBaru,
              ruteLama: ruteAsal || null,
              ruteBaru: cleanRuteTujuan,
              alasan: `Penggabungan rute pelanggan (${ruteAsal || '-'} -> ${cleanRuteTujuan})`,
              actorUserId: scope?.userId ?? user.id ?? null,
              metadata: { batchId },
            },
            tx
          );
        }

        const tglPasangStr = p.tglPasangMeter
          ? new Date(p.tglPasangMeter).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10);

        logsToInsert.push({
          batchId,
          tipe: 'penggabungan',
          nolg: p.nolg,
          namaPelanggan: p.nama,
          tglPasang: tglPasangStr,
          wilayahLama: pwLamaPel || wilayahAsal,
          ruteLama: ruteAsal || cleanRuteTujuan,
          urutLama: p.noUrutRute ?? 1,
          wilayahBaru: effectivePwBaru || wilayahTujuan,
          ruteBaru: cleanRuteTujuan,
          urutBaru: currentUrut,
          zonaBaru: null,
          inputBy: operatorName,
        });
      }

      if (logsToInsert.length > 0) {
        await tx.insert(mutasiRute).values(logsToInsert);
      }

      return {
        success: true,
        totalDipindahkan: sortedPelanggan.length,
        ruteTujuan: cleanRuteTujuan,
        batchId,
      };
    });
  }

  /**
   * Mengambil riwayat mutasi dan penggabungan rute terbaru (terfilter sesuai scope wilayah pengguna)
   */
  async getRiwayat(
    limit = 50,
    _cursor?: string,
    scope?: WilayahScopeContext,
    pw?: string
  ): Promise<RiwayatMutasiItem[]> {
    const effectivePws = resolveScopedWilayahList(scope, pw, 'rute.riwayat');

    if (effectivePws !== null && effectivePws.length === 0) {
      return [];
    }

    // Jika dibatasi oleh scope wilayah atau filter PW, join ke pelanggan/rute agar tidak membocorkan log PW lain
    const pwFilterSql =
      effectivePws === null
        ? undefined
        : sql`(
            ${pelanggan.wilayahPelayananKode} IN (${sql.join(
              effectivePws.map((code) => sql`${code}`),
              sql`, `
            )})
            OR ${mutasiRute.wilayahBaru} IN (${sql.join(
              effectivePws.map((code) => sql`${code}`),
              sql`, `
            )})
            OR ${mutasiRute.wilayahLama} IN (${sql.join(
              effectivePws.map((code) => sql`${code}`),
              sql`, `
            )})
          )`;

    const rows = await db
      .select({ item: mutasiRute })
      .from(mutasiRute)
      .leftJoin(pelanggan, eq(mutasiRute.nolg, pelanggan.nolg))
      .where(pwFilterSql)
      .orderBy(desc(mutasiRute.createdAt))
      .limit(limit);

    return rows.map(({ item }) => ({
      id: item.id,
      tglInput: item.createdAt ? new Date(item.createdAt).toISOString().slice(0, 10) : '',
      noPel: item.nolg,
      nama: item.namaPelanggan,
      kodeWilayah: item.wilayahBaru,
      tglPasang: item.tglPasang || '',
      baru: {
        wil: item.wilayahBaru,
        rute: item.ruteBaru,
        urut: item.urutBaru,
      },
      lama: {
        wil: item.wilayahLama,
        rute: item.ruteLama,
        urut: item.urutLama,
      },
      inputBy: item.inputBy,
    }));
  }
}

export const mutasiRuteService = new MutasiRuteService();

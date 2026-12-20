import { sql, eq, desc, and, asc } from 'drizzle-orm';
import {
  db,
  pelanggan,
  caterBacaMeter,
  daftarCatat,
  rekeningDrd,
  ruteCater,
  petugasCater,
  caterVerifikasiLog,
  periodePenagihan,
  periodePenagihanWilayah,
  getActivePeriode,
} from '@cater/db';
import type { WilayahScopeContext } from '@cater/types';
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';

export interface CaterScopeOptions {
  scope?: WilayahScopeContext;
  pw?: string;
}

export class CaterKueriService {
  /**
   * Menghitung ringkasan statistik pembacaan meter dan penagihan (terfilter scope wilayah & ?pw=)
   */
  async getStats(thbl?: string, options?: CaterScopeOptions) {
    const effectivePws = resolveScopedWilayahList(options?.scope, options?.pw, 'cater.stats');
    const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
    const targetThbl = thbl || (await getActivePeriode(db, singlePw));

    const pelCond = buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, effectivePws);
    const dpmCond = buildDrizzleWilayahCondition(daftarCatat.wilayahPelayananKode, effectivePws);
    const ruteCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);
    const petugasCond = buildDrizzleWilayahCondition(
      petugasCater.wilayahPelayananKode,
      effectivePws
    );
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );
    const drdCond = buildDrizzleWilayahCondition(rekeningDrd.wilayahPelayananKode, effectivePws);

    let isLocked = false;
    let snapshotSl: number | null = null;

    if (effectivePws === null) {
      const [periodeRow] = await db
        .select({ status: periodePenagihan.status, jumlahSl: periodePenagihan.jumlahSl })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, targetThbl));
      isLocked = periodeRow?.status === 'TERKUNCI';
      snapshotSl = periodeRow?.jumlahSl != null ? Number(periodeRow.jumlahSl) : null;
    } else if (effectivePws.length > 0) {
      const pwPeriodeCond = buildDrizzleWilayahCondition(
        periodePenagihanWilayah.wilayahPelayananKode,
        effectivePws
      );
      const pwRows = await db
        .select({
          status: periodePenagihanWilayah.status,
          jumlahSl: periodePenagihanWilayah.jumlahSl,
        })
        .from(periodePenagihanWilayah)
        .where(and(eq(periodePenagihanWilayah.periode, targetThbl), pwPeriodeCond));

      if (pwRows.length > 0) {
        isLocked = pwRows.every((r) => r.status === 'TERKUNCI');
        snapshotSl = pwRows.reduce((acc, r) => acc + Number(r.jumlahSl ?? 0), 0);
      } else {
        const [periodeRow] = await db
          .select({ status: periodePenagihan.status })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.periode, targetThbl));
        isLocked = periodeRow?.status === 'TERKUNCI';
      }
    }

    const [pelangganCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(pelanggan)
      .where(and(sql`${pelanggan.status} IN ('PELANGGAN AKTIF', 'AKTIF')`, pelCond));

    const [dpmCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(daftarCatat)
      .where(
        and(
          eq(daftarCatat.periode, targetThbl),
          sql`${daftarCatat.status} != 'DICABUT'`,
          dpmCond
        )
      );

    const [ruteCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(ruteCater)
      .where(and(eq(ruteCater.aktif, true), ruteCond));

    const [petugasCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(petugasCater)
      .where(petugasCond);

    const [caterStats] = await db
      .select({
        totalTercatat: sql<number>`count(*)::int`,
        totalPakaiM3: sql<number>`COALESCE(SUM(pakai_m3), 0)::float`,
      })
      .from(caterBacaMeter)
      .where(and(eq(caterBacaMeter.thbl, targetThbl), caterCond));

    const [drdStats] = await db
      .select({
        totalTagihan: sql<number>`COALESCE(SUM(total_tagihan), 0)::float`,
        totalTunggakan: sql<number>`COALESCE(SUM(tag_nunggak), 0)::float`,
      })
      .from(rekeningDrd)
      .where(and(eq(rekeningDrd.thbl, targetThbl), drdCond));

    const kondisiBreakdown = await db
      .select({
        kondisi: caterBacaMeter.ketCatat,
        count: sql<number>`count(*)::int`,
      })
      .from(caterBacaMeter)
      .where(and(eq(caterBacaMeter.thbl, targetThbl), caterCond))
      .groupBy(caterBacaMeter.ketCatat);

    const totalTercatat = caterStats?.totalTercatat ?? 0;
    const rawTotalPelanggan = pelangganCount?.count ?? 0;
    const dpmTarget = dpmCount?.count ?? 0;
    const targetDpm =
      dpmTarget > 0
        ? dpmTarget
        : isLocked
          ? (snapshotSl ?? totalTercatat)
          : Math.max(rawTotalPelanggan, snapshotSl ?? 0);

    return {
      totalPelanggan: rawTotalPelanggan,
      targetDpm,
      totalRute: ruteCount?.count ?? 0,
      totalPetugas: petugasCount?.count ?? 0,
      totalTercatat,
      totalPakaiM3: caterStats?.totalPakaiM3 ?? 0,
      periodeTerakhir: targetThbl,
      totalTagihan: drdStats?.totalTagihan ?? 0,
      totalTunggakan: drdStats?.totalTunggakan ?? 0,
      kondisiBreakdown,
    };
  }

  /**
   * Mengambil daftar rute cater beserta jumlah pelanggan (terfilter scope wilayah & ?pw=)
   */
  async getRoutes(limit: number = 50, offset: number = 0, options?: CaterScopeOptions) {
    const effectivePws = resolveScopedWilayahList(options?.scope, options?.pw, 'cater.routes');
    const ruteCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);

    return db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        seksiKode: ruteCater.seksiKode,
        seksiNama: ruteCater.seksiNama,
        petugasDefault: ruteCater.pencatatDefault,
        customerCount: sql<number>`count(${pelanggan.nolg})::int`,
      })
      .from(ruteCater)
      .leftJoin(pelanggan, eq(ruteCater.kode, pelanggan.ruteKode))
      .where(and(eq(ruteCater.aktif, true), ruteCond))
      .groupBy(
        ruteCater.kode,
        ruteCater.wilayahPelayananKode,
        ruteCater.seksiKode,
        ruteCater.seksiNama,
        ruteCater.pencatatDefault
      )
      .orderBy(asc(ruteCater.wilayahPelayananKode), asc(ruteCater.kode))
      .limit(limit)
      .offset(offset);
  }

  /**
   * Mengunduh daftar pelanggan per rute untuk pembacaan offline mobile (dengan validasi scope wilayah)
   */
  async getRoutePelanggan(
    ruteKode: string,
    limit: number = 500,
    thbl?: string,
    options?: CaterScopeOptions
  ) {
    const [ruteInfo] = await db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
      })
      .from(ruteCater)
      .where(eq(ruteCater.kode, ruteKode));

    if (ruteInfo) {
      assertScopedRecordAccess(
        options?.scope,
        ruteInfo.wilayahPelayananKode,
        `Rute ${ruteKode}`,
        'cater.routes.pelanggan'
      );
    }

    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'cater.routes.pelanggan'
    );
    const pelCond = buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, effectivePws);
    const singlePw =
      (ruteInfo?.wilayahPelayananKode as any) ||
      (effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined);
    const targetThbl = thbl || (await getActivePeriode(db, singlePw));

    const list = await db
      .select({
        nolg: pelanggan.nolg,
        nprs: pelanggan.nprs,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        rt: pelanggan.rt,
        rw: pelanggan.rw,
        noTelp: pelanggan.noTelp,
        isMbr: pelanggan.isMbr,
        status: pelanggan.status,
        tarifKode: pelanggan.tarifKode,
        noMeter: pelanggan.noMeter,
        noUrutRute: pelanggan.noUrutRute,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        readingId: caterBacaMeter.id,
        stml: sql<string | null>`COALESCE(${caterBacaMeter.stml}, ${daftarCatat.standAwal})`,
        pakaiLalu: sql<string | null>`COALESCE(${caterBacaMeter.pakaiLalu}, ${daftarCatat.pakaiLalu})`,
        stmaTerakhir: caterBacaMeter.stma,
        ketCatatTerakhir: caterBacaMeter.ketCatat,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
        standSebelumnya: sql<string | null>`COALESCE(
          ${daftarCatat.standAwal},
          (
            select COALESCE(previous.stma_revisi, previous.stma)
            from cater_baca_meter previous
            where previous.nolg = ${pelanggan.nolg}
              and previous.thbl < ${targetThbl}
            order by previous.thbl desc
            limit 1
          )
        )`,
        pakaiSebelumnya: sql<string | null>`COALESCE(
          ${daftarCatat.pakaiLalu},
          (
            select COALESCE(previous.pakai_tagih, previous.pakai_m3_revisi, previous.pakai_m3)
            from cater_baca_meter previous
            where previous.nolg = ${pelanggan.nolg}
              and previous.thbl < ${targetThbl}
            order by previous.thbl desc
            limit 1
          )
        )`,
      })
      .from(pelanggan)
      .leftJoin(
        daftarCatat,
        and(eq(pelanggan.nolg, daftarCatat.nolg), eq(daftarCatat.periode, targetThbl))
      )
      .leftJoin(
        caterBacaMeter,
        and(eq(pelanggan.nolg, caterBacaMeter.nolg), eq(caterBacaMeter.thbl, targetThbl))
      )
      .where(and(eq(pelanggan.ruteKode, ruteKode), sql`${pelanggan.status} != 'DICABUT'`, pelCond))
      .orderBy(asc(pelanggan.noUrutRute), asc(pelanggan.nolg))
      .limit(limit);

    return {
      ruteKode,
      wilayahPelayananKode: ruteInfo?.wilayahPelayananKode ?? null,
      total: list.length,
      list,
    };
  }

  /**
   * Mengambil daftar anomali pembacaan meter untuk diverifikasi supervisor (terfilter scope wilayah & ?pw=)
   */
  async getAnomalies(limit: number = 50, options?: CaterScopeOptions & { thbl?: string }) {
    const effectivePws = resolveScopedWilayahList(options?.scope, options?.pw, 'cater.anomalies');
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );

    return db
      .select({
        id: caterBacaMeter.id,
        thbl: caterBacaMeter.thbl,
        nolg: caterBacaMeter.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        wilayahPelayananKode: caterBacaMeter.wilayahPelayananKode,
        ruteKode: caterBacaMeter.ruteKode,
        petugasId: caterBacaMeter.petugasId,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiLalu: caterBacaMeter.pakaiLalu,
        ketCatat: caterBacaMeter.ketCatat,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
        isAnomali: caterBacaMeter.isAnomali,
        kodeAnomaliUtama: caterBacaMeter.kodeAnomaliUtama,
        kodeAnomaliList: caterBacaMeter.kodeAnomaliList,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .where(
        and(
          eq(caterBacaMeter.isAnomali, true),
          options?.thbl ? eq(caterBacaMeter.thbl, options.thbl) : undefined,
          caterCond
        )
      )
      .limit(limit);
  }

  /**
   * Mengambil riwayat audit log verifikasi dari suatu pembacaan meter (dengan validasi scope wilayah)
   */
  async getAuditHistory(caterId: string, options?: CaterScopeOptions) {
    if (options?.scope) {
      const [row] = await db
        .select({
          caterPw: caterBacaMeter.wilayahPelayananKode,
          pelPw: pelanggan.wilayahPelayananKode,
        })
        .from(caterBacaMeter)
        .leftJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
        .where(eq(caterBacaMeter.id, caterId))
        .limit(1);

      if (row) {
        assertScopedRecordAccess(
          options.scope,
          row.caterPw ?? row.pelPw,
          `Riwayat bacaan ${caterId}`,
          'cater.history'
        );
      }
    }

    return db
      .select()
      .from(caterVerifikasiLog)
      .where(eq(caterVerifikasiLog.caterId, caterId))
      .orderBy(desc(caterVerifikasiLog.createdAt));
  }
}

export const caterKueriService = new CaterKueriService();

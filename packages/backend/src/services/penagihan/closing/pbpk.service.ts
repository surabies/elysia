/**
 * Service: PBPK (Pasang Baru & Pemasangan Kembali)
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM & Mutasi Pelanggan)
 *
 * Mengelola pendaftaran sambungan langganan baru (PB), pemasangan kembali (PK),
 * serta mutasi golongan tarif secara akurat per periode tanpa data sample fiktif.
 */

import { eq, desc, sql, and, asc, inArray } from 'drizzle-orm';
import {
  db,
  pelanggan,
  golonganTarif,
  kelurahan,
  ruteCater,
  waterMeter,
  daftarCatat,
  caterBacaMeter,
  periodePenagihan,
  periodePenagihanWilayah,
  getActivePeriode,
  nextPeriode,
  sambungKembaliPelanggan,
  mutasiRute,
  type NewMutasiRute,
} from '@cater/db';
import {
  assertRecordWithinWilayahFilter,
  parseWilayahPelayananKodeOrThrow,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import { validatePbpkChangeItems } from './pbpk-validation';
import { ClosingError } from './closing-errors';
import { acquirePeriodeLockInTx, withPeriodeLock } from './closing-lock';
import { assertPeriodeValid } from './closing-validation';
import {
  buildLockedPwReconciliationQuery,
  buildPbpkReadingPwMismatchCount,
  buildPbpkReadingDpmInsert,
  executeReadingDpmReconciliation,
  getLockedPwReconciliationError,
} from './reading-dpm-reconciliation';

export interface InputPasangBaruDTO {
  nolg: string;
  nama: string;
  alamat: string;
  tarifKode: string;
  ruteKode: string;
  noMeter: string;
  noTelp?: string;
  jmlPenghuni?: number;
  standAwal?: number;
  periode?: string;
  pw?: string;
  userId: string;
  scope?: WilayahScopeContext;
}

export interface InputPerubahanKategoriDTO {
  nolg: string;
  tarifKodeBaru: string;
  noMeterBaru?: string;
  periode?: string;
  nomorSk?: string;
  alasan?: string;
  userId: string;
  scope?: WilayahScopeContext;
}

export interface SimpanBacaanPbpkItem {
  nolg: string;
  standAwal?: number;
  standAkhir?: number;
  ruteKode?: string;
  noUrutRute?: number;
}

export interface SimpanBacaanPbpkDTO {
  periode: string;
  items: SimpanBacaanPbpkItem[];
  userId?: string;
  userName?: string;
  scope?: WilayahScopeContext;
  pw?: string;
}

export class PbpkService {
  /**
   * Mengambil rekapitulasi data PBPK (Pasang Baru & Pemasangan Kembali) riil pada periode target.
   * Mendukung alur nyata PDAM:
   * - PBPK bulan Oktober dicatat petugas di bulan November (muncul di periode 202611).
   * - PBPK bulan November yang diinput di tgl 29 (mis. 3 PB + 1 PK) masuk ke antrean DPM bulan depan (N+1 = 202612)
   *   tanpa menghambat penutupan buku bulan berjalan (202611).
   */
  async getRekapPbpk(
    periodeStr: string,
    options?: { scope?: WilayahScopeContext; pw?: string }
  ) {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'closing.pbpk.rekap'
    );
    const pelPwCond = buildDrizzleWilayahCondition(
      pelanggan.wilayahPelayananKode,
      effectivePws
    );
    const dpmPwCond = buildDrizzleWilayahCondition(
      daftarCatat.wilayahPelayananKode,
      effectivePws
    );
    const rutePwCond = buildDrizzleWilayahCondition(
      ruteCater.wilayahPelayananKode,
      effectivePws
    );
    const periodeDepan = nextPeriode(periodeStr);

    const [
      totalPelangganRes,
      dpmProgressRes,
      daftarPasangBaruRaw,
      pasangKembaliCountRes,
      antreanDepanRes,
      masterTarif,
      masterRute,
    ] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(pelanggan)
        .where(and(sql`${pelanggan.status} != 'DICABUT'`, pelPwCond)),
      db
        .select({
          totalDpmAktif: sql<number>`count(case when ${daftarCatat.status} != 'DICABUT' then 1 end)::int`,
          sudahDilaporkan: sql<number>`count(case when ${daftarCatat.status} = 'DICATAT' then 1 end)::int`,
          belumDilaporkan: sql<number>`count(case when ${daftarCatat.status} = 'BELUM_DICATAT' then 1 end)::int`,
        })
        .from(daftarCatat)
        .where(and(eq(daftarCatat.periode, periodeStr), dpmPwCond)),
      db
        .select({
          nolg: pelanggan.nolg,
          nama: pelanggan.nama,
          alamat: pelanggan.alamat,
          tarifKode: pelanggan.tarifKode,
          ruteKode: daftarCatat.ruteKode,
          noUrutRute: daftarCatat.urutan,
          masterRuteKode: pelanggan.ruteKode,
          masterNoUrutRute: pelanggan.noUrutRute,
          noMeter: pelanggan.noMeter,
          noTelp: pelanggan.noTelp,
          wilayahPelayananKode: pelanggan.wilayahPelayananKode,
          statusDpm: daftarCatat.status,
          dpmStandAwal: daftarCatat.standAwal,
          catatanDpm: daftarCatat.catatan,
          stml: caterBacaMeter.stml,
          stma: caterBacaMeter.stma,
          pakaiM3: caterBacaMeter.pakaiM3,
          sumberCatat: caterBacaMeter.sumberCatat,
          createdAt: daftarCatat.createdAt,
        })
        .from(daftarCatat)
        .innerJoin(pelanggan, eq(daftarCatat.nolg, pelanggan.nolg))
        .leftJoin(
          caterBacaMeter,
          and(
            eq(caterBacaMeter.nolg, daftarCatat.nolg),
            eq(caterBacaMeter.thbl, daftarCatat.periode)
          )
        )
        .where(
          and(
            eq(daftarCatat.periode, periodeStr),
            inArray(pelanggan.status, ['PELANGGAN AKTIF', 'AKTIF']),
            sql`(${daftarCatat.sumber} = 'PBPK' OR ${daftarCatat.catatan} ILIKE '%Sambung kembali%')`,
            pelPwCond
          )
        )
        .orderBy(desc(daftarCatat.createdAt), asc(pelanggan.nolg)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(daftarCatat)
        .where(
          and(
            eq(daftarCatat.periode, periodeStr),
            sql`${daftarCatat.catatan} ILIKE '%Sambung kembali%'`,
            dpmPwCond
          )
        ),
      db
        .select({
          pbCount: sql<number>`count(case when ${daftarCatat.sumber} = 'PBPK' and coalesce(${daftarCatat.catatan}, '') not ilike '%Sambung kembali%' then 1 end)::int`,
          pkCount: sql<number>`count(case when ${daftarCatat.catatan} ilike '%Sambung kembali%' then 1 end)::int`,
        })
        .from(daftarCatat)
        .where(
          and(
            eq(daftarCatat.periode, periodeDepan),
            sql`(${daftarCatat.sumber} = 'PBPK' OR ${daftarCatat.catatan} ILIKE '%Sambung kembali%')`,
            dpmPwCond
          )
        ),
      db
        .select({
          kode: golonganTarif.kode,
          nama: golonganTarif.nama,
        })
        .from(golonganTarif)
        .orderBy(asc(golonganTarif.kode)),
      db
        .select({
          kode: ruteCater.kode,
          nama: ruteCater.seksiNama,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(rutePwCond)
        .orderBy(asc(ruteCater.kode)),
    ]);

    const daftarPasangBaru = daftarPasangBaruRaw.map((item) => {
      const isPk = Boolean(
        item.catatanDpm && item.catatanDpm.toLowerCase().includes('sambung kembali')
      );
      return {
        nolg: item.nolg,
        nama: item.nama,
        alamat: item.alamat,
        tarifKode: item.tarifKode,
        ruteKode: item.ruteKode,
        noUrutRute: item.noUrutRute !== null ? Number(item.noUrutRute) : null,
        masterRuteKode: item.masterRuteKode,
        masterNoUrutRute:
          item.masterNoUrutRute !== null ? Number(item.masterNoUrutRute) : null,
        wilayahPelayananKode: item.wilayahPelayananKode,
        noMeter: item.noMeter,
        noTelp: item.noTelp,
        mutasian: (isPk ? 'PK' : 'PB') as 'PB' | 'PK',
        statusDpm: item.statusDpm,
        dpmStandAwal: item.dpmStandAwal !== null ? Number(item.dpmStandAwal) : 0,
        stml: item.stml !== null ? Number(item.stml) : null,
        stma: item.stma !== null ? Number(item.stma) : null,
        pakaiM3: item.pakaiM3 !== null ? Number(item.pakaiM3) : null,
        sumberCatat: item.sumberCatat,
        createdAt: item.createdAt ? item.createdAt.toISOString() : '',
      };
    });

    const totalPbMurni = daftarPasangBaru.filter((x) => x.mutasian === 'PB').length;
    const totalPkMurni = pasangKembaliCountRes[0]?.count ?? 0;

    return {
      periode: periodeStr,
      periodeDepan,
      ringkasan: {
        totalMasterPelanggan: totalPelangganRes[0]?.count ?? 0,
        totalPasangBaru: totalPbMurni,
        totalPerubahanKategori: totalPkMurni,
        totalDpmAktif: dpmProgressRes[0]?.totalDpmAktif ?? 0,
        sudahDilaporkanPetugas: dpmProgressRes[0]?.sudahDilaporkan ?? 0,
        belumDilaporkanPetugas: dpmProgressRes[0]?.belumDilaporkan ?? 0,
        antreanPbDepan: antreanDepanRes[0]?.pbCount ?? 0,
        antreanPkDepan: antreanDepanRes[0]?.pkCount ?? 0,
        statusIntegrasiDpm:
          daftarPasangBaru.length > 0 ? 'TERDAFTAR_DI_DPM' : 'BELUM_ADA_MUTASI',
      },
      daftarPasangBaru,
      masterTarif,
      masterRute: masterRute.map((r) => ({
        kode: r.kode,
        nama: r.nama ?? `Rute ${r.kode}`,
        wilayahPelayananKode: r.wilayahPelayananKode,
      })),
    };
  }

  async reconcileReadingBackedDpm(
    periodeStr: string,
    options?: { scope?: WilayahScopeContext; pw?: string },
  ) {
    return withPeriodeLock(
      periodeStr,
      `Rekonsiliasi DPM periode ${periodeStr} sedang berlangsung. Mohon tunggu lalu coba kembali.`,
      async () => {
        const effectivePws = resolveScopedWilayahList(
          options?.scope,
          options?.pw,
          'closing.pbpk.reconcile-readings',
        );
        const singlePw =
          effectivePws && effectivePws.length === 1 ? effectivePws[0] : null;
        const [periodeInfo, lockedPwRows] = await Promise.all([
          db
            .select({ status: periodePenagihan.status })
            .from(periodePenagihan)
            .where(eq(periodePenagihan.periode, periodeStr))
            .then((rows) => rows[0]),
          effectivePws?.length === 0
            ? Promise.resolve([])
            : db.execute<{ wilayah_pelayanan_kode: string }>(
                buildLockedPwReconciliationQuery(periodeStr, effectivePws),
              ),
        ]);

        if (periodeInfo?.status === 'TERKUNCI') {
          throw new ClosingError(
            'CONFLICT',
            `Periode ${periodeStr}${singlePw ? ` (${singlePw})` : ''} sudah terkunci. Sinkronisasi bacaan PBPK tidak diizinkan.`,
          );
        }
        const lockedPwError = getLockedPwReconciliationError(
          periodeStr,
          lockedPwRows.map((row) => row.wilayah_pelayanan_kode),
        );
        if (lockedPwError) {
          throw new ClosingError('CONFLICT', lockedPwError);
        }

        if (!periodeInfo || effectivePws?.length === 0) {
          return {
            periode: periodeStr,
            message: !periodeInfo
              ? `Periode ${periodeStr} belum tersedia; tidak ada perubahan DPM.`
              : `Tidak ada wilayah pelayanan dalam scope; tidak ada perubahan DPM periode ${periodeStr}.`,
          };
        }

        const [mismatchRow] = await db.execute<{ count: number }>(
          buildPbpkReadingPwMismatchCount(periodeStr, effectivePws),
        );
        if (Number(mismatchRow?.count ?? 0) > 0) {
          throw new ClosingError(
            'CONFLICT',
            `Ditemukan ${mismatchRow.count} bacaan PBPK dengan wilayah pelayanan berbeda dari master pelanggan. DPM tidak diubah; koreksi snapshot wilayah sebelum mencoba kembali.`,
          );
        }

        await executeReadingDpmReconciliation(
          (query) => db.execute(query),
          [buildPbpkReadingDpmInsert(periodeStr, effectivePws)],
        );

        return {
          periode: periodeStr,
          message: `Rekonsiliasi bacaan PBPK ke DPM periode ${periodeStr} selesai. Baris yang sudah ada tidak diubah.`,
        };
      },
    );
  }

  /**
   * Pendaftaran / Pembaruan Sambungan Baru (Pasang Baru - PB)
   * Mendukung:
   * 1) Input PBPK akhir bulan (tgl 29) ke periode N+1 sebelum file CSV aplikasi eksternal keluar
   * 2) Melengkapi nomor meter / alamat pelanggan PB yang terdeteksi lebih dulu dari LapDataMeter
   */
  async inputPasangBaru(data: InputPasangBaruDTO) {
    const {
      nolg,
      nama,
      alamat,
      tarifKode,
      ruteKode,
      noMeter,
      noTelp,
      jmlPenghuni,
      standAwal,
      periode,
    } = data;

    const effectivePws = resolveScopedWilayahList(
      data.scope,
      data.pw,
      'closing.pbpk.pasang-baru'
    );
    const activePeriode = await getActivePeriode();
    const targetPeriode = periode || nextPeriode(activePeriode);
    assertPeriodeValid(targetPeriode, 'Periode target');

    let existing: { nolg: string } | undefined;
    await db.transaction(async (tx) => {
      // Cek keberadaan di dalam transaksi + kunci periode agar dua input bersamaan tidak saling menimpa.
      await acquirePeriodeLockInTx(tx, targetPeriode);

      const [lockedCheck] = await tx
        .select({ status: periodePenagihan.status })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, targetPeriode));
      if (lockedCheck?.status === 'TERKUNCI') {
        throw new ClosingError(
          'CONFLICT',
          `Periode ${targetPeriode} sudah terkunci (TERKUNCI). Pendaftaran Pasang Baru PBPK tidak diizinkan pada periode yang telah ditutup.`
        );
      }

      const [tarifAda] = await tx
        .select({ kode: golonganTarif.kode })
        .from(golonganTarif)
        .where(eq(golonganTarif.kode, tarifKode))
        .limit(1);
      if (!tarifAda) {
        throw new ClosingError('VALIDATION', `Golongan tarif '${tarifKode}' tidak terdaftar di master tarif.`);
      }
      const [ruteAda] = await tx
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(eq(ruteCater.kode, ruteKode))
        .limit(1);
      if (!ruteAda) {
        throw new ClosingError('VALIDATION', `Rute '${ruteKode}' tidak terdaftar di master rute.`);
      }

      const explicitPw = data.pw
        ? parseWilayahPelayananKodeOrThrow(data.pw, 'pw')
        : null;
      if (
        explicitPw &&
        ruteAda.wilayahPelayananKode &&
        explicitPw !== ruteAda.wilayahPelayananKode
      ) {
        throw new ClosingError(
          'VALIDATION',
          `Rute '${ruteKode}' berada di wilayah ${ruteAda.wilayahPelayananKode}, tidak cocok dengan wilayah ${explicitPw}.`
        );
      }
      const effectivePw =
        explicitPw ??
        ruteAda.wilayahPelayananKode ??
        data.scope?.primaryWilayah ??
        null;
      assertRecordWithinWilayahFilter(
        effectivePws,
        effectivePw,
        `Rute ${ruteKode}`
      );

      if (effectivePw) {
        assertScopedRecordAccess(
          data.scope,
          effectivePw,
          `Rute ${ruteKode}`,
          'closing.pbpk.pasang-baru'
        );
        const [pwLocked] = await tx
          .select({ status: periodePenagihanWilayah.status })
          .from(periodePenagihanWilayah)
          .where(
            and(
              eq(periodePenagihanWilayah.periode, targetPeriode),
              eq(periodePenagihanWilayah.wilayahPelayananKode, effectivePw)
            )
          );
        if (pwLocked?.status === 'TERKUNCI') {
          throw new ClosingError(
            'CONFLICT',
            `Periode ${targetPeriode} untuk wilayah ${effectivePw} sudah terkunci (TERKUNCI). Pendaftaran Pasang Baru PBPK tidak diizinkan.`
          );
        }
      } else if (data.scope && !data.scope.isCrossWilayah) {
        assertScopedRecordAccess(
          data.scope,
          null,
          `Rute ${ruteKode}`,
          'closing.pbpk.pasang-baru'
        );
      }

      const [existingRow] = await tx
        .select({
          nolg: pelanggan.nolg,
          wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        })
        .from(pelanggan)
        .where(eq(pelanggan.nolg, nolg));
      if (existingRow?.wilayahPelayananKode) {
        assertScopedRecordAccess(
          data.scope,
          existingRow.wilayahPelayananKode,
          `Pelanggan ${nolg}`,
          'closing.pbpk.pasang-baru-existing'
        );
        assertRecordWithinWilayahFilter(
          effectivePws,
          existingRow.wilayahPelayananKode,
          `Pelanggan ${nolg}`
        );
      }
      existing = existingRow;

      await tx
        .insert(waterMeter)
        .values({
          noMeter,
          merk: 'ITR',
          ukuran: '1/2',
          tglPasang: new Date(),
          umurTahun: 0,
          umurBulan: 0,
          kondisi: 'Normal',
        })
        .onConflictDoNothing({ target: waterMeter.noMeter });

      // Kelurahan diturunkan dari 3 huruf awal kode rute, hanya bila kodenya benar-benar ada di master kelurahan.
      const kelurahanKandidat = ruteKode.length >= 3 ? ruteKode.slice(0, 3).toUpperCase() : null;
      const [kelurahanAda] = kelurahanKandidat
        ? await tx.select({ kode: kelurahan.kode }).from(kelurahan).where(eq(kelurahan.kode, kelurahanKandidat)).limit(1)
        : [];
      const kelurahanKode = kelurahanAda?.kode ?? null;


      if (!existing) {
        const [maxUrutan] = await tx
          .select({
            maxUrut: sql<number>`coalesce(max(${pelanggan.noUrutRute}), 0)::int`,
          })
          .from(pelanggan)
          .where(eq(pelanggan.ruteKode, ruteKode));

        const urutanBerikutnya = (maxUrutan?.maxUrut ?? 0) + 1;

        await tx.insert(pelanggan).values({
          nolg,
          nama,
          alamat,
          tarifKode,
          ruteKode,
          wilayahPelayananKode: effectivePw,
          kelurahanKode,
          noUrutRute: urutanBerikutnya,
          noMeter,
          noMeterAsli: noMeter,
          ukuranMeter: '1/2',
          noTelp: noTelp ?? null,
          jmlPenghuni: jmlPenghuni ?? 4,
          status: 'PELANGGAN AKTIF',
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        const [periodeRow] = await tx
          .select({ status: periodePenagihan.status })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.periode, targetPeriode));

        if (!periodeRow || periodeRow.status !== 'TERKUNCI') {
          await tx
            .insert(daftarCatat)
            .values({
              id: `dpm-${targetPeriode}-${nolg}`,
              periode: targetPeriode,
              nolg,
              ruteKode,
              wilayahPelayananKode: effectivePw,
              urutan: urutanBerikutnya,
              standAwal: String(standAwal ?? 0),
              pakaiLalu: '0',
              sumber: 'PBPK',
              status: 'BELUM_DICATAT',
              catatan: 'Pasang Baru (PB) terdaftar ke DPM',
              createdAt: new Date(),
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [daftarCatat.periode, daftarCatat.nolg],
              set: {
                ruteKode,
                wilayahPelayananKode: effectivePw,
                standAwal: String(standAwal ?? 0),
                sumber: 'PBPK',
                updatedAt: new Date(),
              },
            });
        }
      } else {
        // Jika NOLG sudah ada (mis. melengkapi No. Meter / Alamat PB dari LapDataMeter atau pembaruan pra-CSV)
        await tx
          .update(pelanggan)
          .set({
            nama,
            alamat,
            tarifKode,
            ruteKode,
            ...(effectivePw ? { wilayahPelayananKode: effectivePw } : {}),
            kelurahanKode: kelurahanKode ?? undefined,
            noMeter,
            noMeterAsli: noMeter,
            noTelp: noTelp ?? undefined,
            status: 'PELANGGAN AKTIF',
            updatedAt: new Date(),
          })
          .where(eq(pelanggan.nolg, nolg));

        const [periodeRow] = await tx
          .select({ status: periodePenagihan.status })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.periode, targetPeriode));

        if (!periodeRow || periodeRow.status !== 'TERKUNCI') {
          const [existingReading] = await tx
            .select({ id: caterBacaMeter.id })
            .from(caterBacaMeter)
            .where(
              and(
                eq(caterBacaMeter.thbl, targetPeriode),
                eq(caterBacaMeter.nolg, nolg)
              )
            );

          await tx
            .insert(daftarCatat)
            .values({
              id: `dpm-${targetPeriode}-${nolg}`,
              periode: targetPeriode,
              nolg,
              ruteKode,
              wilayahPelayananKode: effectivePw,
              urutan: 999,
              standAwal: String(standAwal ?? 0),
              pakaiLalu: '0',
              sumber: 'PBPK',
              status: existingReading ? 'DICATAT' : 'BELUM_DICATAT',
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [daftarCatat.periode, daftarCatat.nolg],
              set: {
                ruteKode,
                ...(effectivePw ? { wilayahPelayananKode: effectivePw } : {}),
                sumber: 'PBPK',
                updatedAt: new Date(),
              },
            });
        }
      }
    });

    return {
      success: true,
      nolg,
      periode: targetPeriode,
      message: existing
        ? `Data pelanggan PBPK ${nolg} (${nama}) berhasil dilengkapi dengan No. Meter ${noMeter} pada DPM ${targetPeriode}.`
        : `Sambungan Baru (PB) ${nolg} - ${nama} berhasil didaftarkan ke Master Pelanggan & antrean DPM periode ${targetPeriode}.`,
    };
  }

  /**
   * Mengambil data pelanggan lama dari master untuk keperluan Pemasangan Kembali (PK)
   */
  async getDetailPelangganUntukPk(
    nolg: string,
    options?: { scope?: WilayahScopeContext }
  ) {
    const cleanNolg = nolg.trim();
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      undefined,
      'closing.pbpk.detail-pk'
    );
    const [cust] = await db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        status: pelanggan.status,
        tarifKode: pelanggan.tarifKode,
        ruteKode: pelanggan.ruteKode,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        noMeter: pelanggan.noMeter,
        noTelp: pelanggan.noTelp,
      })
      .from(pelanggan)
      .where(eq(pelanggan.nolg, cleanNolg));

    if (!cust) {
      throw new Error(`Pelanggan dengan nomor ${cleanNolg} tidak ditemukan dalam database.`);
    }

    assertScopedRecordAccess(
      options?.scope,
      cust.wilayahPelayananKode,
      `Pelanggan ${cleanNolg}`,
      'closing.pbpk.detail-pk'
    );
    assertRecordWithinWilayahFilter(
      effectivePws,
      cust.wilayahPelayananKode,
      `Pelanggan ${cleanNolg}`
    );

    return cust;
  }

  /**
   * Pemasangan Kembali (PK) / Perubahan Kategori Tarif Pelanggan
   */
  async inputPerubahanKategori(data: InputPerubahanKategoriDTO) {
    const { nolg, tarifKodeBaru, noMeterBaru, periode, alasan } = data;
    const effectivePws = resolveScopedWilayahList(
      data.scope,
      undefined,
      'closing.pbpk.perubahan-kategori'
    );

    const [cust] = await db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        status: pelanggan.status,
        tarifKodeLama: pelanggan.tarifKode,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
      })
      .from(pelanggan)
      .where(eq(pelanggan.nolg, nolg));

    if (!cust) {
      throw new Error(`Pelanggan dengan nomor ${nolg} tidak ditemukan.`);
    }

    assertScopedRecordAccess(
      data.scope,
      cust.wilayahPelayananKode,
      `Pelanggan ${nolg}`,
      'closing.pbpk.perubahan-kategori'
    );
    assertRecordWithinWilayahFilter(
      effectivePws,
      cust.wilayahPelayananKode,
      `Pelanggan ${nolg}`
    );

    const activePeriode = await getActivePeriode(
      db,
      cust.wilayahPelayananKode as any
    );
    const targetPeriode = periode || nextPeriode(activePeriode);

    assertPeriodeValid(targetPeriode, 'Periode target');

    const [lockedPeriodeCheck, lockedPwCheck] = await Promise.all([
      db
        .select({ status: periodePenagihan.status })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, targetPeriode))
        .then((rows) => rows[0]),
      cust.wilayahPelayananKode
        ? db
            .select({ status: periodePenagihanWilayah.status })
            .from(periodePenagihanWilayah)
            .where(
              and(
                eq(periodePenagihanWilayah.periode, targetPeriode),
                eq(
                  periodePenagihanWilayah.wilayahPelayananKode,
                  cust.wilayahPelayananKode
                )
              )
            )
            .then((rows) => rows[0])
        : Promise.resolve(undefined),
    ]);
    if (
      lockedPeriodeCheck?.status === 'TERKUNCI' ||
      lockedPwCheck?.status === 'TERKUNCI'
    ) {
      throw new ClosingError(
        'CONFLICT',
        `Periode ${targetPeriode} sudah terkunci (TERKUNCI). Mutasi Pemasangan Kembali / Perubahan Kategori PBPK tidak diizinkan pada periode yang telah ditutup.`
      );
    }

    const [tarifAda] = await db
      .select({ kode: golonganTarif.kode })
      .from(golonganTarif)
      .where(eq(golonganTarif.kode, tarifKodeBaru))
      .limit(1);
    if (!tarifAda) {
      throw new ClosingError('VALIDATION', `Golongan tarif '${tarifKodeBaru}' tidak terdaftar di master tarif.`);
    }

    const sedangNonAktif = cust.status === 'DICABUT' || cust.status.includes('NON AKTIF');
    // Tolak lebih awal: jangan sempat mengubah meter bila permintaan ujungnya ditolak.
    if (!sedangNonAktif && cust.tarifKodeLama === tarifKodeBaru) {
      throw new ClosingError(
        'BUSINESS_RULE',
        `Pelanggan ${nolg} sudah aktif dan sudah berada pada golongan tarif ${tarifKodeBaru}.`,
      );
    }

    if (noMeterBaru?.trim()) {
      const cleanMeter = noMeterBaru.trim();
      await db.transaction(async (tx) => {
        await tx
          .insert(waterMeter)
          .values({
            noMeter: cleanMeter,
            merk: 'ITR',
            ukuran: '1/2',
            tglPasang: new Date(),
            umurTahun: 0,
            umurBulan: 0,
            kondisi: 'Normal',
          })
          .onConflictDoNothing({ target: waterMeter.noMeter });

        await tx
          .update(pelanggan)
          .set({ noMeter: cleanMeter, noMeterAsli: cleanMeter, updatedAt: new Date() })
          .where(eq(pelanggan.nolg, nolg));
      });
    }

    // Jika pelanggan sebelumnya DICABUT / NON AKTIF, aktifkan kembali melalui mekanisme resmi Sambung Kembali (PK)
    if (sedangNonAktif) {
      const catatanPk = alasan?.trim()
        ? `Sambung kembali (PK): ${alasan.trim()}`
        : `Sambung kembali (PK) terdaftar untuk periode ${targetPeriode}`;
      const reaktivasi = await sambungKembaliPelanggan({
        nolg,
        periodeAktif: targetPeriode,
        catatan: catatanPk,
      });
      if (tarifKodeBaru && cust.tarifKodeLama !== tarifKodeBaru) {
        await db
          .update(pelanggan)
          .set({ tarifKode: tarifKodeBaru, updatedAt: new Date() })
          .where(eq(pelanggan.nolg, nolg));
      }
      return {
        success: true,
        nolg,
        periode: reaktivasi.periode,
        tarifKodeLama: cust.tarifKodeLama,
        tarifKodeBaru,
        message: `Pemasangan Kembali (PK) pelanggan ${nolg} (${cust.nama}) berhasil diaktifkan ke DPM periode ${reaktivasi.periode} dengan stand awal ${reaktivasi.standAwal} m³.`,
      };
    }

    await db
      .update(pelanggan)
      .set({
        tarifKode: tarifKodeBaru,
        updatedAt: new Date(),
      })
      .where(eq(pelanggan.nolg, nolg));

    return {
      success: true,
      nolg,
      tarifKodeLama: cust.tarifKodeLama,
      tarifKodeBaru,
      message: `Golongan tarif pelanggan ${nolg} (${cust.nama}) berhasil diperbarui dari ${cust.tarifKodeLama} menjadi ${tarifKodeBaru}.`,
    };
  }

  /**
   * Mencatat / memperbarui angka Stand Awal, Stand Akhir, dan Pemakaian (m³) untuk pelanggan PBPK
   * yang telah diimpor / didaftarkan sehingga langsung tercatat di `cater_baca_meter` dan `daftar_catat = DICATAT`.
   */
  async simpanBacaanPbpk(data: SimpanBacaanPbpkDTO) {
    const { periode, items } = data;
    const effectivePws = resolveScopedWilayahList(
      data.scope,
      data.pw,
      'closing.pbpk.simpan-bacaan'
    );
    validatePbpkChangeItems(items);

    const nolgList = items.map((item) => item.nolg.trim()).sort();
    const assignmentItems = items.filter((item) => item.ruteKode !== undefined);
    const targetRouteCodes = [...new Set(assignmentItems.map((item) => item.ruteKode!.trim()))];
    const assignmentNolg = new Set(assignmentItems.map((item) => item.nolg.trim()));

    const auditLogs: NewMutasiRute[] = [];
    const batchId = crypto.randomUUID();

    await db.transaction(async (tx) => {
      await acquirePeriodeLockInTx(tx, periode);
      const [periodeRow] = await tx
        .select({ status: periodePenagihan.status })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, periode))
        .for('update');

      if (periodeRow?.status === 'TERKUNCI') {
        throw new Error(
          `Periode ${periode} sudah terkunci. Data PBPK tidak dapat diubah pada periode yang telah ditutup.`
        );
      }

      const customers = await tx
        .select({
          nolg: pelanggan.nolg,
          nama: pelanggan.nama,
          ruteKode: pelanggan.ruteKode,
          wilayahPelayananKode: pelanggan.wilayahPelayananKode,
          noUrutRute: pelanggan.noUrutRute,
          tglPasangMeter: pelanggan.tglPasangMeter,
        })
        .from(pelanggan)
        .where(inArray(pelanggan.nolg, nolgList))
        .orderBy(asc(pelanggan.nolg))
        .for('update');
      const customerByNolg = new Map(customers.map((customer) => [customer.nolg, customer]));
      const touchedPws = new Set<string>();
      for (const nolg of nolgList) {
        const cust = customerByNolg.get(nolg);
        if (!cust) {
          throw new Error(`Pelanggan ${nolg} tidak ditemukan di master pelanggan.`);
        }
        assertScopedRecordAccess(
          data.scope,
          cust.wilayahPelayananKode,
          `Pelanggan ${nolg}`,
          'closing.pbpk.simpan-bacaan'
        );
        assertRecordWithinWilayahFilter(
          effectivePws,
          cust.wilayahPelayananKode,
          `Pelanggan ${nolg}`
        );
        if (cust.wilayahPelayananKode) {
          touchedPws.add(cust.wilayahPelayananKode);
        }
      }

      if (touchedPws.size > 0) {
        const pwLocks = await tx
          .select({
            wilayahPelayananKode: periodePenagihanWilayah.wilayahPelayananKode,
            status: periodePenagihanWilayah.status,
          })
          .from(periodePenagihanWilayah)
          .where(
            and(
              eq(periodePenagihanWilayah.periode, periode),
              inArray(periodePenagihanWilayah.wilayahPelayananKode, [...touchedPws])
            )
          );
        const lockedPw = pwLocks.find((row) => row.status === 'TERKUNCI');
        if (lockedPw) {
          throw new Error(
            `Periode ${periode} untuk wilayah ${lockedPw.wilayahPelayananKode} sudah terkunci. Data PBPK tidak dapat diubah pada periode yang telah ditutup.`
          );
        }
      }

      const dpmRows = await tx
        .select({
          nolg: daftarCatat.nolg,
          sumber: daftarCatat.sumber,
          catatan: daftarCatat.catatan,
          ruteKode: daftarCatat.ruteKode,
          petugasId: daftarCatat.petugasId,
          urutan: daftarCatat.urutan,
        })
        .from(daftarCatat)
        .where(and(eq(daftarCatat.periode, periode), inArray(daftarCatat.nolg, nolgList)))
        .orderBy(asc(daftarCatat.nolg))
        .for('update');
      const dpmByNolg = new Map(dpmRows.map((row) => [row.nolg, row]));
      for (const nolg of nolgList) {
        const dpm = dpmByNolg.get(nolg);
        if (
          !dpm ||
          (dpm.sumber !== 'PBPK' &&
            !dpm.catatan?.toLowerCase().includes('sambung kembali'))
        ) {
          throw new Error(
            `Pelanggan ${nolg} bukan antrean PBPK pada periode ${periode}; perubahan dibatalkan.`
          );
        }
      }

      const currentRouteCodes = [...customers, ...dpmRows]
        .map((customer) => customer.ruteKode)
        .filter((kode): kode is string => Boolean(kode));
      const routeCodes = [...new Set([...currentRouteCodes, ...targetRouteCodes])];
      const routes =
        routeCodes.length > 0
          ? await tx
              .select({
                kode: ruteCater.kode,
                nama: ruteCater.seksiNama,
                pencatatDefault: ruteCater.pencatatDefault,
                wilayahPelayananKode: ruteCater.wilayahPelayananKode,
              })
              .from(ruteCater)
              .where(inArray(ruteCater.kode, routeCodes))
              .orderBy(asc(ruteCater.kode))
              .for('update')
          : [];
      const routeByKode = new Map(routes.map((route) => [route.kode, route]));

      for (const item of assignmentItems) {
        const targetRoute = routeByKode.get(item.ruteKode!.trim());
        if (!targetRoute) {
          throw new Error(`Rute ${item.ruteKode} tidak ditemukan di master rute.`);
        }
        assertScopedRecordAccess(
          data.scope,
          targetRoute.wilayahPelayananKode,
          `Rute ${item.ruteKode}`,
          'closing.pbpk.simpan-bacaan-rute'
        );
        assertRecordWithinWilayahFilter(
          effectivePws,
          targetRoute.wilayahPelayananKode,
          `Rute ${item.ruteKode}`
        );
      }

      if (assignmentItems.length > 0) {
        const occupiedOrders = await tx
          .select({
            nolg: pelanggan.nolg,
            ruteKode: pelanggan.ruteKode,
            noUrutRute: pelanggan.noUrutRute,
          })
          .from(pelanggan)
          .where(inArray(pelanggan.ruteKode, targetRouteCodes))
          .orderBy(asc(pelanggan.nolg))
          .for('update');
        for (const item of assignmentItems) {
          const routeKode = item.ruteKode!.trim();
          const occupant = occupiedOrders.find(
            (customer) =>
              customer.nolg !== item.nolg.trim() &&
              !assignmentNolg.has(customer.nolg) &&
              customer.ruteKode === routeKode &&
              customer.noUrutRute === item.noUrutRute
          );
          if (occupant) {
            throw new Error(
              `Nomor urut ${item.noUrutRute} pada rute ${routeKode} sudah digunakan pelanggan ${occupant.nolg}. Tidak ada perubahan yang disimpan.`
            );
          }
        }
      }

      for (const item of items) {
        const cleanNolg = item.nolg.trim();
        const customer = customerByNolg.get(cleanNolg)!;
        const dpm = dpmByNolg.get(cleanNolg)!;
        const explicitAssignment = item.ruteKode !== undefined;
        const ruteKode = explicitAssignment
          ? item.ruteKode!.trim()
          : customer.ruteKode ?? dpm.ruteKode;
        const noUrutRute = explicitAssignment
          ? item.noUrutRute!
          : customer.noUrutRute && customer.noUrutRute > 0
            ? customer.noUrutRute
            : dpm.urutan ?? 999;
        if (!ruteKode) {
          throw new Error(
            `Rute pelanggan ${cleanNolg} belum ditentukan. Pilih rute sebelum menyimpan perubahan PBPK.`
          );
        }
        const route = routeByKode.get(ruteKode);
        const now = new Date();

        if (
          explicitAssignment &&
          (customer.ruteKode !== ruteKode ||
            customer.noUrutRute !== noUrutRute ||
            dpm.ruteKode !== ruteKode ||
            dpm.urutan !== noUrutRute)
        ) {
          if (
            customer.ruteKode !== ruteKode ||
            customer.noUrutRute !== noUrutRute
          ) {
            const oldRoute = customer.ruteKode
              ? routeByKode.get(customer.ruteKode)
              : undefined;
            const tglPasang = customer.tglPasangMeter
              ? new Date(customer.tglPasangMeter).toISOString().slice(0, 10)
              : now.toISOString().slice(0, 10);
            auditLogs.push({
              batchId,
              tipe: 'mutasi',
              nolg: cleanNolg,
              namaPelanggan: customer.nama,
              tglPasang,
              wilayahLama:
                oldRoute?.nama ?? customer.ruteKode ?? ruteKode,
              ruteLama: customer.ruteKode ?? ruteKode,
              urutLama:
                customer.noUrutRute && customer.noUrutRute > 0
                  ? customer.noUrutRute
                  : noUrutRute,
              wilayahBaru: route?.nama ?? ruteKode,
              ruteBaru: ruteKode,
              urutBaru: noUrutRute,
              zonaBaru: null,
              inputBy:
                data.userName?.trim() || data.userId?.trim() || 'ADMIN_SYSTEM',
            });
          }

          const effectiveWilayah =
            route?.wilayahPelayananKode ?? customer.wilayahPelayananKode ?? null;

          await tx
            .update(pelanggan)
            .set({
              ruteKode,
              ...(effectiveWilayah ? { wilayahPelayananKode: effectiveWilayah } : {}),
              noUrutRute,
              updatedAt: now,
            })
            .where(eq(pelanggan.nolg, cleanNolg));

          await tx
            .update(daftarCatat)
            .set({
              ruteKode,
              ...(effectiveWilayah ? { wilayahPelayananKode: effectiveWilayah } : {}),
              petugasId: route?.pencatatDefault ?? null,
              urutan: noUrutRute,
              updatedAt: now,
            })
            .where(and(eq(daftarCatat.periode, periode), eq(daftarCatat.nolg, cleanNolg)));

          await tx
            .update(caterBacaMeter)
            .set({
              ruteKode,
              ...(effectiveWilayah ? { wilayahPelayananKode: effectiveWilayah } : {}),
              petugasId: route?.pencatatDefault ?? null,
              updatedAt: now,
            })
            .where(and(eq(caterBacaMeter.thbl, periode), eq(caterBacaMeter.nolg, cleanNolg)));
        }

        if (item.standAwal !== undefined && item.standAkhir !== undefined) {
          const standAwal = item.standAwal;
          const standAkhir = item.standAkhir;
          const pakaiM3 = Math.max(0, Number((standAkhir - standAwal).toFixed(2)));
          const petugasId = explicitAssignment
            ? route?.pencatatDefault ?? null
            : route?.pencatatDefault ?? dpm.petugasId ?? null;
          const effectiveWilayah =
            route?.wilayahPelayananKode ?? customer.wilayahPelayananKode ?? null;

          await tx
            .insert(caterBacaMeter)
            .values({
              id: `cater-${periode}-${cleanNolg}`,
              thbl: periode,
              nolg: cleanNolg,
              ruteKode,
              wilayahPelayananKode: effectiveWilayah,
              petugasId,
              stml: String(standAwal),
              stma: String(standAkhir),
              pakaiM3: String(pakaiM3),
              pakaiTagih: String(pakaiM3),
              pakaiLalu: '0',
              tmss: '-',
              ketCatat: 'Normal',
              metodeCatat: 'OFFSITE',
              sumberCatat: 'PBPK_CLOSING',
              statusVerifikasi: 'APPROVED_FINAL',
              tglCatat: now,
              catatan: `Input Stand PBPK (${standAwal} -> ${standAkhir} = ${pakaiM3} m³)`,
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [caterBacaMeter.thbl, caterBacaMeter.nolg],
              set: {
                ruteKode,
                ...(effectiveWilayah ? { wilayahPelayananKode: effectiveWilayah } : {}),
                petugasId,
                stml: String(standAwal),
                stma: String(standAkhir),
                pakaiM3: String(pakaiM3),
                pakaiM3Revisi: null,
                pakaiTagih: String(pakaiM3),
                statusVerifikasi: 'APPROVED_FINAL',
                tglCatat: now,
                catatan: `Input Stand PBPK (${standAwal} -> ${standAkhir} = ${pakaiM3} m³)`,
                updatedAt: now,
              },
            });

          await tx
            .update(daftarCatat)
            .set({
              ruteKode,
              ...(effectiveWilayah ? { wilayahPelayananKode: effectiveWilayah } : {}),
              petugasId,
              urutan: noUrutRute,
              standAwal: String(standAwal),
              status: 'DICATAT',
              selesaiAt: now,
              updatedAt: now,
            })
            .where(and(eq(daftarCatat.periode, periode), eq(daftarCatat.nolg, cleanNolg)));
        }
      }

      if (auditLogs.length > 0) {
        await tx.insert(mutasiRute).values(auditLogs);
      }
    });

    const tersimpan = items.length;

    return {
      success: true,
      tersimpan,
      periode,
      message: `Berhasil menyimpan perubahan untuk ${tersimpan} pelanggan PBPK pada periode ${periode}.`,
    };
  }
}

export const pbpkService = new PbpkService();

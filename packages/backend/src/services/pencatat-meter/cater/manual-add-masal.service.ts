/**
 * Service: Manual ADD Masal & Sistem Taksasi Dinamis Petugas Berhalangan
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM & Domain Engine Taksasi)
 */

import { eq, and, sql, desc, inArray, isNotNull } from 'drizzle-orm';
import {
  db,
  caterBacaMeter,
  daftarCatat,
  pelanggan,
  ruteCater,
  petugasCater,
  kelurahan,
  getActivePeriode,
  periodePenagihan,
  periodePenagihanWilayah,
} from '@cater/db';
import {
  assertRecordWithinWilayahFilter,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import { acquirePeriodeLockInTx } from '../../penagihan/closing/closing-lock';
import { PEMAKAIAN_MINIMUM_PERDIR } from "@cater/backend/domain/taksasi/taksasi.engine";
import { evaluasiAnomaliBaris } from "@cater/backend/domain/cater/anomali-evaluator";
import { aturanAnomaliService } from './aturan-anomali.service';

export interface PetugasOption {
  id: string;
  nama: string;
}

export interface RuteOption {
  kode: string;
  seksiNama: string | null;
  pencatatDefault: string | null;
}

export interface ItemPreviewTaksasi {
  nolg: string;
  nama: string;
  alamat: string;
  tarifKode: string | null;
  ruteKode: string | null;
  kelurahanNama: string | null;
  petugasId: string | null;
  stml: number;
  stmaTaksasi: number;
  pakaiM3Taksasi: number;
  pakaiLalu: number;
  metodeTaksasi: string;
  sudahTerbaca: boolean;
}

export interface PreviewTaksasiResult {
  periode: string;
  kpi: {
    totalPelanggan: number;
    totalBelumTerbaca: number;
    totalSudahTerbaca: number;
    totalEstimasiM3: number;
  };
  petugasTerpilih: string | null;
  ruteTerpilih: string | null;
  items: ItemPreviewTaksasi[];
}

export interface EksekusiTaksasiInput {
  periode: string;
  alasanKategori: string;
  catatanBeritaAcara: string;
  items: Array<{
    nolg: string;
    ruteKode?: string | null;
    stml: number;
    stma: number;
    pakaiM3: number;
  }>;
}

export class ManualAddMasalService {
  /**
   * Mengambil daftar pilihan Petugas dan Rute untuk dropdown filter dinamis
   */
  async getFilterOptions(options?: {
    scope?: WilayahScopeContext;
    pw?: string;
  }): Promise<{ petugas: PetugasOption[]; rute: RuteOption[] }> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'cater.manual_add.options'
    );
    const petugasCond = buildDrizzleWilayahCondition(
      petugasCater.wilayahPelayananKode,
      effectivePws
    );
    const ruteCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );

    const [petugasRows, ruteRows, bacaRuteRows] = await Promise.all([
      db
        .select({
          id: petugasCater.id,
          nama: petugasCater.nama,
        })
        .from(petugasCater)
        .where(and(eq(petugasCater.aktif, true), petugasCond))
        .orderBy(petugasCater.nama),
      db
        .select({
          kode: ruteCater.kode,
          seksiNama: ruteCater.seksiNama,
          pencatatDefault: ruteCater.pencatatDefault,
        })
        .from(ruteCater)
        .where(and(eq(ruteCater.aktif, true), ruteCond))
        .orderBy(ruteCater.kode),
      db
        .selectDistinct({
          ruteKode: caterBacaMeter.ruteKode,
          petugasId: caterBacaMeter.petugasId,
        })
        .from(caterBacaMeter)
        .where(
          and(
            isNotNull(caterBacaMeter.ruteKode),
            isNotNull(caterBacaMeter.petugasId),
            caterCond
          )
        ),
    ]);

    const fallbackMap = new Map<string, string>();
    for (const b of bacaRuteRows) {
      if (b.ruteKode && b.petugasId && !fallbackMap.has(b.ruteKode)) {
        fallbackMap.set(b.ruteKode, b.petugasId);
      }
    }

    return {
      petugas: petugasRows,
      rute: ruteRows.map((r) => ({
        ...r,
        pencatatDefault: r.pencatatDefault ?? fallbackMap.get(r.kode) ?? null,
      })),
    };
  }

  /**
   * Preview kalkulasi taksasi masal per Petugas atau per Rute
   */
  async getPreviewTaksasi(params: {
    thbl?: string;
    petugasId?: string;
    ruteKode?: string;
    hanyaBelumBaca?: boolean;
    limit?: number;
    scope?: WilayahScopeContext;
    pw?: string;
  }): Promise<PreviewTaksasiResult> {
    const {
      petugasId,
      ruteKode,
      hanyaBelumBaca = true,
      limit,
      scope,
      pw,
    } = params;
    const effectivePws = resolveScopedWilayahList(scope, pw, 'cater.manual_add.preview');
    const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
    const thbl = params.thbl || (await getActivePeriode(db, singlePw));
    const pelCond = buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, effectivePws);
    const ruteCond = buildDrizzleWilayahCondition(ruteCater.wilayahPelayananKode, effectivePws);

    // 1. Tentukan rute-rute yang menjadi target
    let targetRuteList: string[] = [];

    if (ruteKode && ruteKode !== 'all') {
      const [ruteAktif] = await db
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(and(eq(ruteCater.kode, ruteKode), eq(ruteCater.aktif, true)));
      if (!ruteAktif) {
        throw new Error(`Rute ${ruteKode} tidak ditemukan atau sudah diarsipkan.`);
      }
      assertScopedRecordAccess(
        scope,
        ruteAktif.wilayahPelayananKode,
        `Rute ${ruteKode}`,
        'cater.manual_add.preview'
      );
      assertRecordWithinWilayahFilter(
        effectivePws,
        ruteAktif.wilayahPelayananKode,
        `Rute ${ruteKode}`
      );
      targetRuteList = [ruteKode];
    } else if (petugasId && petugasId !== 'all') {
      const [rutes, bacaRutes] = await Promise.all([
        db
          .select({ kode: ruteCater.kode })
          .from(ruteCater)
          .where(and(eq(ruteCater.pencatatDefault, petugasId), eq(ruteCater.aktif, true), ruteCond)),
        db
          .selectDistinct({ kode: caterBacaMeter.ruteKode })
          .from(caterBacaMeter)
          .innerJoin(
            ruteCater,
            and(
              eq(caterBacaMeter.ruteKode, ruteCater.kode),
              eq(ruteCater.aktif, true),
              ruteCond
            )
          )
          .where(
            and(
              eq(caterBacaMeter.petugasId, petugasId),
              isNotNull(caterBacaMeter.ruteKode)
            )
          ),
      ]);

      const setRute = new Set<string>();
      for (const r of rutes) if (r.kode) setRute.add(r.kode);
      for (const b of bacaRutes) if (b.kode) setRute.add(b.kode);
      targetRuteList = Array.from(setRute);
    }

    // 2. Ambil seluruh pelanggan di rute target
    const conditions: any[] = [];
    if (pelCond) conditions.push(pelCond);
    if (targetRuteList.length > 0) {
      conditions.push(inArray(pelanggan.ruteKode, targetRuteList));
    }

    const baseQuery = db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        tarifKode: pelanggan.tarifKode,
        ruteKode: pelanggan.ruteKode,
        kelurahanNama: kelurahan.nama,
        noMeter: pelanggan.noMeter,
      })
      .from(pelanggan)
      .leftJoin(kelurahan, eq(pelanggan.kelurahanKode, kelurahan.kode))
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const pelangganList =
      limit !== undefined && limit > 0
        ? await baseQuery.limit(limit)
        : await baseQuery;

    if (pelangganList.length === 0) {
      return {
        periode: thbl,
        kpi: {
          totalPelanggan: 0,
          totalBelumTerbaca: 0,
          totalSudahTerbaca: 0,
          totalEstimasiM3: 0,
        },
        petugasTerpilih: petugasId ?? null,
        ruteTerpilih: ruteKode ?? null,
        items: [],
      };
    }

    const nolgList = pelangganList.map((p) => p.nolg);

    // 3. Cek pembacaan yang sudah ada pada periode target (thbl)
    const existingReadings = await db
      .select({
        nolg: caterBacaMeter.nolg,
        id: caterBacaMeter.id,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiLalu: caterBacaMeter.pakaiLalu,
      })
      .from(caterBacaMeter)
      .where(and(eq(caterBacaMeter.thbl, thbl), inArray(caterBacaMeter.nolg, nolgList)));

    const existingMap = new Map(existingReadings.map((r) => [r.nolg, r]));

    // 4. Ambil stand meter dan pemakaian historis terakhir pelanggan (periode < thbl)
    const historyReadings = await db
      .select({
        nolg: caterBacaMeter.nolg,
        stmaTerakhir: caterBacaMeter.stma,
        pakaiM3Terakhir: caterBacaMeter.pakaiM3,
        thbl: caterBacaMeter.thbl,
      })
      .from(caterBacaMeter)
      .where(
        and(
          sql`${caterBacaMeter.thbl} < ${thbl}`,
          inArray(caterBacaMeter.nolg, nolgList)
        )
      )
      .orderBy(desc(caterBacaMeter.thbl));

    // Petakan history terakhir per NOLG
    const historyMap = new Map<string, { stma: number; pakai: number }>();
    for (const h of historyReadings) {
      if (!historyMap.has(h.nolg)) {
        historyMap.set(h.nolg, {
          stma: Number(h.stmaTerakhir ?? 0),
          pakai: Number(h.pakaiM3Terakhir ?? 0),
        });
      }
    }

    // 5. Bangun kalkulasi taksasi untuk tiap pelanggan
    let countBelumBaca = 0;
    let countSudahBaca = 0;
    let totalEstimasiM3 = 0;

    const allItems: ItemPreviewTaksasi[] = pelangganList.map((pel) => {
      const existing = existingMap.get(pel.nolg);
      const sudahTerbaca = existing !== undefined;

      if (sudahTerbaca) {
        countSudahBaca++;
      } else {
        countBelumBaca++;
      }

      const hist = historyMap.get(pel.nolg);

      // Stand Lalu: dari pembacaan bulan lalu atau default 0
      const stml = Number(existing?.stml ?? hist?.stma ?? 0);

      // Estimasi Taksasi Pemakaian m3 sesuai Perdir:
      // Gunakan pemakaian historis terakhir jika > 0, atau standar minimum 5 m3
      let pakaiM3Taksasi = hist?.pakai && hist.pakai > 0 ? Math.ceil(hist.pakai) : PEMAKAIAN_MINIMUM_PERDIR;
      let metodeTaksasi = hist?.pakai && hist.pakai > 0 ? 'Rata-rata Konsumsi Lalu' : 'Standar Minimum Perdir (5 m³)';

      if (existing) {
        pakaiM3Taksasi = Number(existing.pakaiM3 ?? pakaiM3Taksasi);
        metodeTaksasi = 'Data Pembacaan Tercatat';
      }

      // Stand Akhir Taksasi = Stand Lalu (ST Awal == ST Akhir)
      // Sesuai aturan bisnis PDAM (DEC-01): karena meter fisik tidak tercatat di lapangan,
      // angka stand akhir ditahan sama dengan stand awal agar periode berikutnya tidak minus,
      // sedangkan pemakaian taksasi disimpan pada pakaiM3Taksasi.
      const stmaTaksasi = stml;
      const pakaiLalu = Number(existing?.pakaiLalu ?? hist?.pakai ?? 0);

      if (!sudahTerbaca || !hanyaBelumBaca) {
        totalEstimasiM3 += pakaiM3Taksasi;
      }

      return {
        nolg: pel.nolg,
        nama: pel.nama,
        alamat: pel.alamat,
        tarifKode: pel.tarifKode,
        ruteKode: pel.ruteKode,
        kelurahanNama: pel.kelurahanNama ?? null,
        petugasId: petugasId ?? null,
        stml,
        stmaTaksasi,
        pakaiM3Taksasi,
        pakaiLalu,
        metodeTaksasi,
        sudahTerbaca,
      };
    });

    const filteredItems = hanyaBelumBaca
      ? allItems.filter((item) => !item.sudahTerbaca)
      : allItems;

    return {
      periode: thbl,
      kpi: {
        totalPelanggan: pelangganList.length,
        totalBelumTerbaca: countBelumBaca,
        totalSudahTerbaca: countSudahBaca,
        totalEstimasiM3,
      },
      petugasTerpilih: petugasId ?? null,
      ruteTerpilih: ruteKode ?? null,
      items: filteredItems,
    };
  }

  /**
   * Eksekusi penyimpanan masal Manual ADD (Taksasi Perdir)
   */
  async eksekusiTaksasiMasal(
    input: EksekusiTaksasiInput,
    options?: { scope?: WilayahScopeContext }
  ): Promise<{ success: boolean; totalDiproses: number; periode: string }> {
    const { periode, alasanKategori, catatanBeritaAcara, items } = input;
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      undefined,
      'cater.manual_add.execute'
    );

    if (!items || items.length === 0) {
      return { success: true, totalDiproses: 0, periode };
    }

    const fullCatatan = `[Manual ADD Masal: ${alasanKategori}] ${catatanBeritaAcara.trim()}`.trim();
    const now = new Date();
    const { rules, maps, versi } = await aturanAnomaliService.getCachedEngineContext();

    await db.transaction(async (tx) => {
      await acquirePeriodeLockInTx(tx, periode);

      const [periodeRow] = await tx
        .select({ status: periodePenagihan.status })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, periode));
      if (periodeRow?.status === 'TERKUNCI') {
        throw new Error(
          `Periode ${periode} sudah dikunci (TERKUNCI). Eksekusi taksasi masal ditolak untuk menjaga integritas data tagihan.`
        );
      }

      const targetNolgs = items.map((item) => item.nolg);
      const pelWilayahRows = await tx
        .select({
          nolg: pelanggan.nolg,
          wilayahPelayananKode: pelanggan.wilayahPelayananKode,
          ruteKode: pelanggan.ruteKode,
        })
        .from(pelanggan)
        .where(inArray(pelanggan.nolg, targetNolgs));
      const pelWilayahMap = new Map(pelWilayahRows.map((p) => [p.nolg, p.wilayahPelayananKode]));
      const touchedPws = new Set<string>();
      for (const row of pelWilayahRows) {
        assertScopedRecordAccess(
          options?.scope,
          row.wilayahPelayananKode,
          `Taksasi pelanggan ${row.nolg}`,
          'cater.manual_add.execute'
        );
        assertRecordWithinWilayahFilter(
          effectivePws,
          row.wilayahPelayananKode,
          `Taksasi pelanggan ${row.nolg}`
        );
        if (row.wilayahPelayananKode) touchedPws.add(row.wilayahPelayananKode);
      }

      if (touchedPws.size > 0) {
        const lockedPwRows = await tx
          .select({ pw: periodePenagihanWilayah.wilayahPelayananKode })
          .from(periodePenagihanWilayah)
          .where(
            and(
              eq(periodePenagihanWilayah.periode, periode),
              inArray(
                periodePenagihanWilayah.wilayahPelayananKode,
                Array.from(touchedPws)
              ),
              eq(periodePenagihanWilayah.status, 'TERKUNCI')
            )
          );
        if (lockedPwRows.length > 0) {
          throw new Error(
            `Periode ${periode} (${lockedPwRows[0]!.pw}) sudah dikunci (TERKUNCI). Eksekusi taksasi masal ditolak.`
          );
        }
      }

      const lockedReadings = await tx
        .select({ nolg: caterBacaMeter.nolg })
        .from(caterBacaMeter)
        .where(
          and(
            eq(caterBacaMeter.thbl, periode),
            inArray(caterBacaMeter.nolg, targetNolgs),
            eq(caterBacaMeter.statusVerifikasi, 'LOCKED_BILLING')
          )
        )
        .limit(1);
      if (lockedReadings.length > 0) {
        throw new Error(
          `Bacaan pelanggan ${lockedReadings[0].nolg} pada periode ${periode} sudah berstatus LOCKED_BILLING dan tidak dapat ditimpa.`
        );
      }

      // Batch upsert per pelanggan & sinkronkan status DPM daftar_catat
      for (const item of items) {
        const caterId = `cater-${periode}-${item.nolg}`;
        const snapshotPw = pelWilayahMap.get(item.nolg) ?? null;

        const evalRes = evaluasiAnomaliBaris(
          {
            stml: Number(item.stml),
            stma: Number(item.stml),
            pakaiM3: Number(item.pakaiM3),
            pakaiLalu: null,
            kodeTmss: null,
          },
          rules,
          maps,
          versi
        );

        await tx
          .insert(caterBacaMeter)
          .values({
            id: caterId,
            thbl: periode,
            nolg: item.nolg,
            wilayahPelayananKode: snapshotPw,
            ruteKode: item.ruteKode ?? undefined,
            stml: String(item.stml),
            stma: String(item.stml),
            pakaiM3: String(item.pakaiM3),
            pakaiTagih: String(item.pakaiM3),
            ketCatat: 'Taksasi Perdir',
            metodeCatat: 'OFFSITE',
            sumberCatat: 'MANUAL',
            statusVerifikasi: 'SUBMITTED',
            isAnomali: evalRes.isAnomali,
            kodeAnomaliUtama: evalRes.kodeUtama,
            kodeAnomaliList: evalRes.kodeList,
            aturanVersi: versi,
            catatan: fullCatatan,
            tglCatat: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [caterBacaMeter.thbl, caterBacaMeter.nolg],
            set: {
              ...(snapshotPw ? { wilayahPelayananKode: snapshotPw } : {}),
              stml: String(item.stml),
              stma: String(item.stml),
              pakaiM3: String(item.pakaiM3),
              pakaiTagih: String(item.pakaiM3),
              ketCatat: 'Taksasi Perdir',
              metodeCatat: 'OFFSITE',
              sumberCatat: 'MANUAL',
              statusVerifikasi: 'SUBMITTED',
              isAnomali: evalRes.isAnomali,
              kodeAnomaliUtama: evalRes.kodeUtama,
              kodeAnomaliList: evalRes.kodeList,
              aturanVersi: versi,
              catatan: fullCatatan,
              updatedAt: now,
            },
          });

        await tx
          .update(daftarCatat)
          .set({
            status: 'DICATAT',
            selesaiAt: now,
            catatan: fullCatatan,
            updatedAt: now,
          })
          .where(and(eq(daftarCatat.periode, periode), eq(daftarCatat.nolg, item.nolg)));
      }
    });

    return {
      success: true,
      totalDiproses: items.length,
      periode,
    };
  }
}

export const manualAddMasalService = new ManualAddMasalService();

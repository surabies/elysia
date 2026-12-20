/**
 * Service: Closing Siklus Periode Penagihan & Penerbitan DRD Rekening Air
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM, Transaksi, & Domain Engine)
 *
 * Mengimplementasikan 12 Tahapan Alur Bisnis Tutup Bulan Sesuai Standar PDAM Tirtawening
 */

import { eq, and, sql, inArray, notInArray, isNull, desc, asc } from 'drizzle-orm';
import {
  db,
  periodePenagihan,
  periodePenagihanWilayah,
  caterBacaMeter,
  daftarCatat,
  rekeningDrd,
  pelanggan,
  tarifBlok,
  biayaTetap,
  waterMeter,
  waterMeterMutasi,
  golonganTarif,
  ruteCater,
  kelurahan,
  wilayahPelayananKelurahan,
  user,
  nextPeriode,
  carryForwardPeriode,
  type PeriodePenagihan,
} from '@cater/db';
import {
  assertRecordWithinWilayahFilter,
  normalizeWilayahPelayananKode,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertScopedRecordAccess,
  buildDrizzleWilayahCondition,
  buildRawSqlWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import {
  hitungRincianHargaAir,
  hitungTotalTagihan,
  tentukanBlok,
  type HargaBlok,
} from "@cater/backend/domain/tagihan/tagihan.engine";
import {
  evaluasiGuardBacaanMeter,
  perluKoreksiBacaanMeter,
} from "@cater/backend/domain/cater/guard-bacaan.engine";
import { hitungKubikasiGantiMeter } from "@cater/backend/domain/gwm/gwm.engine";
import { normalizePelNolg } from "./normalize-pel-nolg";
import { ClosingError } from './closing-errors';
import { acquirePeriodeLockInTx, withPeriodeLock } from './closing-lock';
import { assertPeriodeValid } from './closing-validation';
import {
  getAffectedMasterDpmAccounts,
  hasReadingsWithoutDpm,
  reconcileMasterDpm,
  summarizeDpmProgress,
  type MasterDpmReconciliation,
} from "./closing-reconciliation";
import {
  buildLockedPwReconciliationQuery,
  buildClosingPreviewReadingPwMismatchCount,
  buildClosingPreviewReadingDpmInsert,
  buildClosingPreviewReadingDpmUpdate,
  executeReadingDpmReconciliation,
  getLockedPwReconciliationError,
} from './reading-dpm-reconciliation';

const UKURAN_BATCH = 500;
const MAKS_CONTOH_HAMBATAN = 20;

function statusLayakClosing(periode: string) {
  // The period DPM remains authoritative if current Master status has since changed to DICABUT.
  // Raw readings alone must not make accounts outside that period's roster billable.
  return sql`(
    ${pelanggan.status} NOT IN ('DICABUT', 'NON AKTIF', 'NON AKTIF (R)', 'TUTUPAN PS', 'MENUNGGU KONFIRMASI PEMUTUSAN')
    OR EXISTS (
      SELECT 1
      FROM daftar_catat AS dpm_periode
      WHERE dpm_periode.nolg = ${pelanggan.nolg}
        AND dpm_periode.periode = ${periode}
    )
  )`;
}

export interface ClosingAuditInfo {
  ditutupAt: string | null;
  ditutupById: string | null;
  ditutupOlehNama?: string | null;
  tanggalJatuhTempo: string | null;
}

export interface HambatanClosing {
  kode: string;
  pesan: string;
  jumlah: number;
  contoh: string[];
}

export interface PratinjauClosingResult {
  periode: string;
  status: 'BERJALAN' | 'TERKUNCI' | 'BELUM_ADA';
  daftarCatat: {
    total: number;
    selesai: number;
    belumSelesai: number;
    readRatePersen: number;
  };
  verifikasi: {
    total: number;
    selesaiV3: number;
    belumSelesai: number;
    siapDisahkan?: number;
    butuhKoreksi?: number;
  };
  pembacaan: {
    total: number;
    sudahDitagih: number;
    akanDitagih: number;
  };
  perkiraan: {
    jumlahSl: number;
    totalM3: number;
    totalTagihan: number;
  };
  hambatan: HambatanClosing[];
  /** Peringatan non-blocking (tidak mempengaruhi bisaDitutup) */
  peringatan: Array<HambatanClosing & { umurHariTertua: number }>;
  bisaDitutup: boolean;
  audit?: ClosingAuditInfo;
}

export interface ClosingScopeOptions {
  scope?: WilayahScopeContext;
  pw?: string;
}

export interface EksekusiClosingInput extends ClosingScopeOptions {
  periode: string; // e.g. '202601'
  tanggalJatuhTempo: Date;
  userId?: string | null;
}

export interface HasilEksekusiClosing {
  periode: string;
  tagihanDiterbitkan: number;
  tagihanSudahAda: number;
  jumlahSl: number;
  totalM3: number;
  totalTagihan: number;
  audit?: ClosingAuditInfo;
}

export interface WorkflowStageInfo {
  stageNumber: number;
  id: string;
  nama: string;
  kategori: 'PRA_CLOSING' | 'EKSEKUSI' | 'PASCA_CLOSING' | 'MONITORING';
  status: 'SELESAI' | 'SIAP' | 'PERLU_TINDAKAN' | 'TERKUNCI' | 'MENUNGGU';
  deskripsi: string;
  metrikUtama: string;
  canExecute?: boolean;
  routeUrl: string;
  detail?: Record<string, any>;
}

export interface CekSelisihRuteItem {
  ruteKode: string;
  namaRute: string;
  totalMasterPelanggan: number;
  totalDpmTarget: number;
  terbaca: number;
  belumTerbaca: number;
  terbitDrd: number;
  selisihMasterDpm: number;
  selisih: number;
  status: 'SEIMBANG' | 'SELISIH';
}

export interface CekSelisihPelangganResult {
  periode: string;
  modeAudit: 'PRA_CLOSING' | 'PASCA_CLOSING';
  ringkasan: {
    totalMasterPelanggan: number;
    totalDpmTarget: number;
    totalTerbaca: number;
    totalBelumTerbaca: number;
    totalTerbitDrd: number;
    totalSelisihUnbilled: number;
    statusRekonsiliasi: 'MATCH' | 'DISCREPANCY';
  };
  ruteBreakdown: CekSelisihRuteItem[];
  daftarUnbilled: Array<{
    nolg: string;
    nama: string;
    ruteKode: string;
    stml: number;
    stma: number;
    pakaiM3: number;
    statusVerifikasi: string;
  }>;
}

export interface PerbandinganTarifItem {
  tarifKode: string;
  tarifNama: string;
  slPeriodeLalu: number;
  slPeriodeKini: number;
  deltaSl: number;
  m3PeriodeLalu: number;
  m3PeriodeKini: number;
  deltaM3Persen: number;
  rpPeriodeLalu: number;
  rpPeriodeKini: number;
  deltaRpPersen: number;
}

export interface PerbandinganPeriodeResult {
  periodeKini: string;
  periodeLalu: string;
  sumberDataKini?: 'DRD_RESMI' | 'PROYEKSI_PRA_CLOSING';
  ringkasan: {
    totalSlKini: number;
    totalSlLalu: number;
    deltaSl: number;
    totalM3Kini: number;
    totalM3Lalu: number;
    deltaM3Persen: number;
    totalRpKini: number;
    totalRpLalu: number;
    deltaRpPersen: number;
  };
  breakdownTarif: PerbandinganTarifItem[];
}

const FINAL_VERIFIKASI_STATUSES = new Set([
  'APPROVED_FINAL',
  'LOCKED_BILLING',
  'CORRECTED_POST_CLOSE',
]);

const BLOCKING_VERIFIKASI_STATUSES = new Set([
  'NEED_RESURVEY',
  'ANOMALY',
  'ANOMALY_NEGATIVE',
  'DRAFT',
]);

export class ClosingService {
  /**
   * Memastikan userId merujuk ke baris valid di tabel `user` agar tidak pernah melanggar Foreign Key.
   */
  private async resolveValidUser(userId?: string | null): Promise<{ id: string | null; name: string | null }> {
    if (!userId) return { id: null, name: null };
    const [u] = await db
      .select({ id: user.id, name: user.name })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    return { id: u?.id ?? null, name: u?.name ?? null };
  }

  private resolveClosingScope(
    options?: ClosingScopeOptions,
    contextLabel = 'closing'
  ) {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      contextLabel
    );
    const singlePw =
      effectivePws && effectivePws.length === 1 ? effectivePws[0] : null;
    return {
      effectivePws,
      singlePw,
      pelCond: buildDrizzleWilayahCondition(
        pelanggan.wilayahPelayananKode,
        effectivePws
      ),
      dpmCond: buildDrizzleWilayahCondition(
        daftarCatat.wilayahPelayananKode,
        effectivePws
      ),
      caterCond: buildDrizzleWilayahCondition(
        caterBacaMeter.wilayahPelayananKode,
        effectivePws
      ),
      drdCond: buildDrizzleWilayahCondition(
        rekeningDrd.wilayahPelayananKode,
        effectivePws
      ),
      ruteCond: buildDrizzleWilayahCondition(
        ruteCater.wilayahPelayananKode,
        effectivePws
      ),
    };
  }

  private async getEffectivePeriodeRow(
    periodeStr: string,
    effectivePws: WilayahPelayananKode[] | null
  ): Promise<
    | {
        periode: string;
        status: string;
        tanggalJatuhTempo: Date | null;
        ditutupAt: Date | null;
        ditutupById: string | null;
        masterPelUploadedAt: Date | null;
        masterPelConfirmedAt: Date | null;
        masterPelTarget: string | null;
        jumlahSl: number | null;
      }
    | undefined
  > {
    const [globalRow] = await db
      .select()
      .from(periodePenagihan)
      .where(eq(periodePenagihan.periode, periodeStr));

    if (effectivePws === null) {
      return globalRow;
    }
    if (effectivePws.length === 0) {
      return undefined;
    }
    if (effectivePws.length === 1) {
      const [pwRow] = await db
        .select()
        .from(periodePenagihanWilayah)
        .where(
          and(
            eq(periodePenagihanWilayah.periode, periodeStr),
            eq(periodePenagihanWilayah.wilayahPelayananKode, effectivePws[0]!)
          )
        );
      if (pwRow) {
        return {
          periode: pwRow.periode,
          status:
            globalRow?.status === 'TERKUNCI' ? 'TERKUNCI' : pwRow.status,
          tanggalJatuhTempo:
            pwRow.tanggalJatuhTempo ?? globalRow?.tanggalJatuhTempo ?? null,
          ditutupAt: pwRow.ditutupAt ?? globalRow?.ditutupAt ?? null,
          ditutupById: pwRow.ditutupById ?? globalRow?.ditutupById ?? null,
          masterPelUploadedAt:
            pwRow.masterPelUploadedAt ?? globalRow?.masterPelUploadedAt ?? null,
          masterPelConfirmedAt:
            pwRow.masterPelConfirmedAt ?? globalRow?.masterPelConfirmedAt ?? null,
          masterPelTarget:
            pwRow.masterPelTarget ?? globalRow?.masterPelTarget ?? null,
          jumlahSl: pwRow.jumlahSl ?? null,
        };
      }
      if (globalRow?.status === 'TERKUNCI') {
        return globalRow;
      }
      return undefined;
    }

    const pwRows = await db
      .select()
      .from(periodePenagihanWilayah)
      .where(
        and(
          eq(periodePenagihanWilayah.periode, periodeStr),
          inArray(periodePenagihanWilayah.wilayahPelayananKode, effectivePws)
        )
      );
    if (pwRows.length === 0) {
      return globalRow?.status === 'TERKUNCI' ? globalRow : undefined;
    }
    const allLocked =
      globalRow?.status === 'TERKUNCI' ||
      (pwRows.length === effectivePws.length &&
        pwRows.every((r) => r.status === 'TERKUNCI'));
    const latest = pwRows[0]!;
    return {
      periode: periodeStr,
      status: allLocked ? 'TERKUNCI' : 'BERJALAN',
      tanggalJatuhTempo:
        latest.tanggalJatuhTempo ?? globalRow?.tanggalJatuhTempo ?? null,
      ditutupAt: allLocked ? latest.ditutupAt ?? globalRow?.ditutupAt ?? null : null,
      ditutupById: allLocked
        ? latest.ditutupById ?? globalRow?.ditutupById ?? null
        : null,
      masterPelUploadedAt:
        latest.masterPelUploadedAt ?? globalRow?.masterPelUploadedAt ?? null,
      masterPelConfirmedAt:
        latest.masterPelConfirmedAt ?? globalRow?.masterPelConfirmedAt ?? null,
      masterPelTarget:
        latest.masterPelTarget ?? globalRow?.masterPelTarget ?? null,
      jumlahSl: pwRows.reduce((acc, r) => acc + (r.jumlahSl ?? 0), 0),
    };
  }

  private async getMasterDpmReconciliation(
    periode: string,
    effectivePws: WilayahPelayananKode[] | null = null
  ) {
    const pelCond = buildDrizzleWilayahCondition(
      pelanggan.wilayahPelayananKode,
      effectivePws
    );
    const dpmCond = buildDrizzleWilayahCondition(
      daftarCatat.wilayahPelayananKode,
      effectivePws
    );
    const caterCond = buildDrizzleWilayahCondition(
      caterBacaMeter.wilayahPelayananKode,
      effectivePws
    );
    const [masterRows, dpmRows, readingRows, eligibleReadingRows] =
      await Promise.all([
        db
          .select({ nolg: pelanggan.nolg })
          .from(pelanggan)
          .where(and(statusLayakClosing(periode), pelCond)),
        db
          .select({ nolg: daftarCatat.nolg })
          .from(daftarCatat)
          .where(
            and(
              eq(daftarCatat.periode, periode),
              sql`${daftarCatat.status} <> 'DICABUT'`,
              dpmCond,
            ),
          ),
        db
          .select({ nolg: caterBacaMeter.nolg })
          .from(caterBacaMeter)
          .where(and(eq(caterBacaMeter.thbl, periode), caterCond)),
        db
          .select({ nolg: caterBacaMeter.nolg })
          .from(caterBacaMeter)
          .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
          .where(
            and(
              eq(caterBacaMeter.thbl, periode),
              statusLayakClosing(periode),
              pelCond,
            ),
          ),
      ]);

    return reconcileMasterDpm(
      masterRows.map((row) => row.nolg),
      dpmRows.map((row) => row.nolg),
      readingRows.map((row) => row.nolg),
      eligibleReadingRows.map((row) => row.nolg),
    );
  }

  private formatMasterDpmMismatch(
    reconciliation: MasterDpmReconciliation,
  ) {
    const affectedCount = getAffectedMasterDpmAccounts(reconciliation).length;
    return `Closing tertahan: roster Master–DPM belum sinkron (${affectedCount.toLocaleString('id-ID')} pelanggan). Buka 3. Cek Selisih sebelum kunci.`;
  }

  /**
   * Mengambil seluruh blok tarif, golongan tarif, dan biaya tetap yang berlaku pada periode penagihan.
   * ATURAN KETAT: Tidak ada fallback angka default (15000/5000/0).
   * - Tarif dipilih yang masa berlakunya mencakup periodeStr (`berlaku_mulai <= akhirPeriode` dan `berlaku_sampai IS NULL OR berlaku_sampai >= awalPeriode`).
   * - bea_beban diambil dari tabel referensi `biaya_tetap` berdasarkan ukuran meter pelanggan.
   * - bea_admin, air_kotor, lain_lain diambil dari `golongan_tarif` milik pelanggan.
   */
  private async muatKonteksTarif(periodeStr?: string) {
    const [semuaBlok, semuaBiaya, semuaGolongan] = await Promise.all([
      db.select().from(tarifBlok),
      db.select().from(biayaTetap),
      db.select().from(golonganTarif),
    ]);

    let awalPeriode: Date | null = null;
    let akhirPeriode: Date | null = null;
    if (periodeStr && periodeStr.length === 6) {
      const yr = parseInt(periodeStr.slice(0, 4), 10);
      const mo = parseInt(periodeStr.slice(4, 6), 10);
      if (!isNaN(yr) && !isNaN(mo)) {
        awalPeriode = new Date(Date.UTC(yr, mo - 1, 1, 0, 0, 0));
        akhirPeriode = new Date(Date.UTC(yr, mo, 0, 23, 59, 59));
      }
    }

    const isBerlaku = (mulai: Date | null, sampai: Date | null) => {
      if (!awalPeriode || !akhirPeriode) return true;
      if (mulai && mulai > akhirPeriode) return false;
      if (sampai && sampai < awalPeriode) return false;
      return true;
    };

    const blokPerTarif = new Map<string, HargaBlok[]>();
    for (const b of semuaBlok) {
      if (!isBerlaku(b.berlakuMulai, b.berlakuSampai)) continue;
      const list = blokPerTarif.get(b.tarifKode) ?? [];
      list.push({
        blok: b.blok,
        batasAwalM3: b.batasAwalM3,
        batasAkhirM3: b.batasAkhirM3,
        hargaPerM3: Number(b.hargaPerM3),
      });
      blokPerTarif.set(b.tarifKode, list);
    }

    const golonganMap = new Map<
      string,
      { beaAdmin: number; airKotor: number; lainLain: number }
    >();
    for (const g of semuaGolongan) {
      if (g.beaAdmin === null || g.airKotor === null) {
        throw new Error(
          `Golongan tarif '${g.kode}' memiliki komponen biaya tetap (bea_admin/air_kotor) yang kosong di database.`
        );
      }
      golonganMap.set(g.kode, {
        beaAdmin: Number(g.beaAdmin),
        airKotor: Number(g.airKotor),
        lainLain: Number(g.lainLain ?? 0),
      });
    }

    const beaBebanPerUkuran = new Map<string, number>();
    for (const b of semuaBiaya) {
      if (!isBerlaku(b.berlakuMulai, b.berlakuSampai)) continue;
      const nominal = Number(b.nominal);
      if (b.jenis === 'BEA_BEBAN' && b.ukuranMeter) {
        beaBebanPerUkuran.set(b.ukuranMeter.trim(), nominal);
      }
    }

    return { blokPerTarif, golonganMap, beaBebanPerUkuran };
  }

  /**
   * Menghitung komponen tagihan satu pelanggan secara ketat tanpa fallback default.
   * Melempar error jelas jika golongan tarif atau ukuran meter tidak ditemukan di referensi.
   */
  private hitungKomponenTagihanPelanggan(
    nolg: string,
    tarifKode: string | null,
    ukuranMeter: string | null,
    volumeM3: number,
    konteks: {
      blokPerTarif: Map<string, HargaBlok[]>;
      golonganMap: Map<string, { beaAdmin: number; airKotor: number; lainLain: number }>;
      beaBebanPerUkuran: Map<string, number>;
    }
  ) {
    if (!tarifKode) {
      throw new Error(
        `Closing gagal: Pelanggan '${nolg}' tidak memiliki kode golongan tarif (tarif_kode kosong).`
      );
    }
    const golongan = konteks.golonganMap.get(tarifKode);
    const tarifList = konteks.blokPerTarif.get(tarifKode);
    if (!golongan || !tarifList || tarifList.length === 0) {
      throw new Error(
        `Closing gagal: Golongan tarif '${tarifKode}' untuk pelanggan '${nolg}' tidak ditemukan di tabel referensi golongan_tarif / tarif_blok.`
      );
    }

    const ukuranKey = ukuranMeter?.trim() || '';
    if (!ukuranKey || !konteks.beaBebanPerUkuran.has(ukuranKey)) {
      throw new Error(
        `Closing gagal: Ukuran meter '${ukuranKey || '(kosong)'}' untuk pelanggan '${nolg}' tidak ditemukan di tabel referensi biaya_tetap (BEA_BEBAN).`
      );
    }

    const beaBeban = konteks.beaBebanPerUkuran.get(ukuranKey)!;
    const { total: jmlHargaAir, rincian: rincianBlok } = hitungRincianHargaAir(volumeM3, tarifList);
    const totalRekening = hitungTotalTagihan({
      jmlHargaAir,
      beaBeban,
      beaAdmin: golongan.beaAdmin,
      airKotor: golongan.airKotor,
      lainLain: golongan.lainLain,
    });

    return {
      jmlHargaAir,
      rincianBlok,
      beaBeban,
      beaAdmin: golongan.beaAdmin,
      airKotor: golongan.airKotor,
      lainLain: golongan.lainLain,
      totalTagihan: totalRekening,
    };
  }

  /**
   * Pratinjau Kesiapan Penutupan Buku (Closing Preview)
   */
  async pratinjauClosing(
    periodeStr: string,
    options?: ClosingScopeOptions
  ): Promise<PratinjauClosingResult> {
    const { effectivePws, pelCond, dpmCond, drdCond } =
      this.resolveClosingScope(options, 'closing.pratinjau');
    const periodeRow = await this.getEffectivePeriodeRow(
      periodeStr,
      effectivePws
    );
    // 1. Data DPM (Target Beban Kerja)
    const dpmRows = await db
      .select({
        status: daftarCatat.status,
        count: sql<number>`count(*)::int`,
      })
      .from(daftarCatat)
      .where(and(eq(daftarCatat.periode, periodeStr), dpmCond))
      .groupBy(daftarCatat.status);

    const { total: dpmTotal, selesai: dpmSelesai } =
      summarizeDpmProgress(dpmRows);

    // Verification covers every recorded reading; invoice eligibility is resolved separately from the period DPM.
    const caterRows = await db
      .select({
        id: caterBacaMeter.id,
        nolg: caterBacaMeter.nolg,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        stmlRevisi: caterBacaMeter.stmlRevisi,
        stmaRevisi: caterBacaMeter.stmaRevisi,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiM3Revisi: caterBacaMeter.pakaiM3Revisi,
        pakaiTagih: caterBacaMeter.pakaiTagih,
        tmss: caterBacaMeter.tmss,
        ketCatat: caterBacaMeter.ketCatat,
        ketCatatRevisi: caterBacaMeter.ketCatatRevisi,
        standAngkatRevisi: caterBacaMeter.standAngkatRevisi,
        standMeterBaruRevisi: caterBacaMeter.standMeterBaruRevisi,
        mbTanpaStandAngkat: caterBacaMeter.mbTanpaStandAngkat,
        digitRollover: caterBacaMeter.digitRollover,
        standAngkatMutasi: waterMeterMutasi.standAngkat,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
        tarifKode: pelanggan.tarifKode,
        ukuranMeterPelanggan: pelanggan.ukuranMeter,
        ukuranMeterAset: waterMeter.ukuran,
        jumlahDigitAset: waterMeter.jumlahDigit,
        layakDitagih: sql<boolean>`${statusLayakClosing(periodeStr)}`,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .leftJoin(waterMeter, eq(pelanggan.noMeter, waterMeter.noMeter))
      .leftJoin(
        waterMeterMutasi,
        sql`${waterMeterMutasi.id} = COALESCE(${caterBacaMeter.waterMeterMutasiId}, 'mutasi-' || ${caterBacaMeter.thbl} || '-' || ${caterBacaMeter.nolg})`,
      )
      .where(
        and(eq(caterBacaMeter.thbl, periodeStr), pelCond)
      );

    const dpmBelumSelesai = Math.max(0, dpmTotal - dpmSelesai);
    const readRatePersen = dpmTotal > 0 ? Number(((dpmSelesai / dpmTotal) * 100).toFixed(2)) : 0;

    let verifSelesaiV3 = 0;
    const barisButuhKoreksi: string[] = [];
    const barisSiapDisahkan: string[] = [];

    for (const c of caterRows) {
      if (perluKoreksiBacaanMeter({
        stml: c.stml,
        stma: c.stma,
        stmlRevisi: c.stmlRevisi,
        stmaRevisi: c.stmaRevisi,
        pakaiM3: c.pakaiM3,
        pakaiM3Revisi: c.pakaiM3Revisi,
        pakaiTagih: c.pakaiTagih,
        tmss: c.tmss,
        ketCatat: c.ketCatat,
        ketCatatRevisi: c.ketCatatRevisi,
        standAngkatRevisi: c.standAngkatRevisi,
        standMeterBaruRevisi: c.standMeterBaruRevisi,
        standAngkatMutasi: c.standAngkatMutasi,
        mbTanpaStandAngkat: c.mbTanpaStandAngkat,
        digitRollover: c.digitRollover,
        ukuranMeter: c.ukuranMeterAset ?? c.ukuranMeterPelanggan,
        jumlahDigitAset: c.jumlahDigitAset,
        statusVerifikasi: c.statusVerifikasi,
      })) {
        barisButuhKoreksi.push(c.nolg);
      } else if (FINAL_VERIFIKASI_STATUSES.has(c.statusVerifikasi)) {
        verifSelesaiV3++;
      } else {
        barisSiapDisahkan.push(c.nolg);
      }
    }
    const verifBelumSelesai = caterRows.length - verifSelesaiV3;

    // 3. Cek Tagihan yang Sudah Terbit (DRD)
    const existingDrd = await db
      .select({ nolg: rekeningDrd.nolg })
      .from(rekeningDrd)
      .where(and(eq(rekeningDrd.thbl, periodeStr), drdCond));
    const setSudahDitagih = new Set(existingDrd.map((d) => d.nolg));

    const hambatan: HambatanClosing[] = [];

    const masterDpmReconciliation =
      await this.getMasterDpmReconciliation(periodeStr, effectivePws);
    if (!masterDpmReconciliation.matches) {
      const affectedNolgs = getAffectedMasterDpmAccounts(
        masterDpmReconciliation,
      );
      hambatan.push({
        kode: 'REKONSILIASI_MASTER_DPM',
        pesan: this.formatMasterDpmMismatch(masterDpmReconciliation),
        jumlah: affectedNolgs.length,
        contoh: affectedNolgs.slice(0, MAKS_CONTOH_HAMBATAN),
      });
    }

    if (hasReadingsWithoutDpm(dpmTotal, caterRows.length)) {
      hambatan.push({
        kode: 'DPM_BELUM_DIREKONSILIASI',
        pesan: `Belum ada target DPM periode ${periodeStr}, sementara ${caterRows.length.toLocaleString('id-ID')} bacaan tersedia. Pratinjau tetap baca-saja; jalankan rekonsiliasi bacaan ke DPM secara eksplisit sebelum melanjutkan.`,
        jumlah: caterRows.length,
        contoh: caterRows.slice(0, MAKS_CONTOH_HAMBATAN).map((reading) => reading.nolg),
      });
    }

    // Cek apakah masih ada mutasi ganti meter (Stand Angkat) yang belum disetujui
    const periodeNum = Number(periodeStr);
    const pendingMutasiRows = await db
      .select({ nolg: waterMeterMutasi.nolg })
      .from(waterMeterMutasi)
      .innerJoin(pelanggan, eq(waterMeterMutasi.nolg, pelanggan.nolg))
      .where(
        and(
          eq(waterMeterMutasi.periode, periodeNum),
          eq(waterMeterMutasi.statusVerifikasi, 'PENDING'),
          pelCond
        )
      );

    if (pendingMutasiRows.length > 0) {
      hambatan.push({
        kode: 'MUTASI_METER_PENDING',
        pesan: `Masih ada ${pendingMutasiRows.length.toLocaleString('id-ID')} data pergantian meter air yang belum disetujui pada Langkah 1. Setujui atau tolak data tersebut terlebih dahulu.`,
        jumlah: pendingMutasiRows.length,
        contoh: pendingMutasiRows.slice(0, MAKS_CONTOH_HAMBATAN).map((m) => m.nolg),
      });
    }

    // Peringatan (TIDAK memblokir): mutasi MB yang datanya (no_meter_baru/stand_angkat) belum lengkap
    const peringatan: Array<HambatanClosing & { umurHariTertua: number }> = [];
    const belumLengkapRows = await db
      .select({ nolg: waterMeterMutasi.nolg, createdAt: waterMeterMutasi.createdAt })
      .from(waterMeterMutasi)
      .innerJoin(pelanggan, eq(waterMeterMutasi.nolg, pelanggan.nolg))
      .where(
        and(
          eq(waterMeterMutasi.periode, periodeNum),
          eq(waterMeterMutasi.statusVerifikasi, 'DATA_METER_BELUM_LENGKAP'),
          pelCond
        )
      );
    if (belumLengkapRows.length > 0) {
      const umur = belumLengkapRows.map((m) =>
        Math.floor((Date.now() - m.createdAt.getTime()) / 86_400_000)
      );
      const tertua = Math.max(...umur);
      peringatan.push({
        kode: 'MUTASI_METER_DATA_BELUM_LENGKAP',
        pesan: `Ada ${belumLengkapRows.length.toLocaleString('id-ID')} mutasi ganti meter (MB) dengan data teknik belum lengkap (tertua ${tertua} hari). Closing tidak diblokir; koreksi atas bulan kejadian akan diperlukan setelah data masuk.`,
        jumlah: belumLengkapRows.length,
        contoh: belumLengkapRows.slice(0, MAKS_CONTOH_HAMBATAN).map((m) => m.nolg),
        umurHariTertua: tertua,
      });
    }

    if (barisButuhKoreksi.length > 0) {
      hambatan.push({
        kode: 'BACAAN_BUTUH_KOREKSI',
        pesan: `Terdapat ${barisButuhKoreksi.length.toLocaleString('id-ID')} hasil baca meter berstatus Anomali / Perlu Survei Ulang / Kubikasi Negatif yang wajib dikoreksi terlebih dahulu di menu Verifikasi Petugas atau Koreksi Stand.`,
        jumlah: barisButuhKoreksi.length,
        contoh: barisButuhKoreksi.slice(0, MAKS_CONTOH_HAMBATAN),
      });
    }

    if (barisSiapDisahkan.length > 0) {
      hambatan.push({
        kode: 'VERIFIKASI_BELUM_TUNTAS',
        pesan: `Masih terdapat ${barisSiapDisahkan.length.toLocaleString('id-ID')} hasil baca meter yang menunggu pengesahan pada Langkah 2. Klik tombol "Sahkan Seluruh Bacaan Meter" sebelum menutup buku.`,
        jumlah: barisSiapDisahkan.length,
        contoh: barisSiapDisahkan.slice(0, MAKS_CONTOH_HAMBATAN),
      });
    }

    if (dpmBelumSelesai > 0) {
      const belumDicatatList = await db
        .select({ nolg: daftarCatat.nolg })
        .from(daftarCatat)
        .where(
          and(
            eq(daftarCatat.periode, periodeStr),
            eq(daftarCatat.status, 'BELUM_DICATAT'),
            dpmCond
          )
        )
        .limit(MAKS_CONTOH_HAMBATAN);

      hambatan.push({
        kode: 'DPM_BELUM_SELESAI',
        pesan: `Target pencatatan meter belum mencapai 100% (tercapai ${readRatePersen}%). Masih ada ${dpmBelumSelesai.toLocaleString('id-ID')} pelanggan aktif yang belum dicatat.`,
        jumlah: dpmBelumSelesai,
        contoh: belumDicatatList.map((b) => b.nolg),
      });
    }

    const konteksTarif = await this.muatKonteksTarif(periodeStr);

    let perkiraanTotalM3 = 0;
    let perkiraanTotalTagihan = 0;
    let akanDitagihCount = 0;
    const barisAnomaliTarif: string[] = [];

    for (const c of caterRows) {
      if (!c.layakDitagih || setSudahDitagih.has(c.nolg)) continue;
      akanDitagihCount++;
      const volumeM3 = Math.max(0, Number(c.pakaiTagih ?? c.pakaiM3Revisi ?? c.pakaiM3));
      perkiraanTotalM3 += volumeM3;

      const ukuranEfektif = c.ukuranMeterAset ?? c.ukuranMeterPelanggan;
      try {
        const rincian = this.hitungKomponenTagihanPelanggan(
          c.nolg,
          c.tarifKode,
          ukuranEfektif,
          volumeM3,
          konteksTarif
        );
        perkiraanTotalTagihan += rincian.totalTagihan;
      } catch {
        barisAnomaliTarif.push(c.nolg);
      }
    }

    if (barisAnomaliTarif.length > 0) {
      hambatan.push({
        kode: 'DATA_TARIF_METER_TIDAK_VALID',
        pesan: `Terdapat ${barisAnomaliTarif.length.toLocaleString('id-ID')} pelanggan dengan kode golongan tarif atau ukuran meter belum valid untuk kalkulasi progresif.`,
        jumlah: barisAnomaliTarif.length,
        contoh: barisAnomaliTarif.slice(0, MAKS_CONTOH_HAMBATAN),
      });
    }

    let finalJumlahSl = akanDitagihCount;
    let finalTotalM3 = perkiraanTotalM3;
    let finalTotalTagihan = perkiraanTotalTagihan;

    // Jika DRD sudah ada di database untuk periode ini, ambil agregat riil resmi yang sudah diterbitkan
    if (setSudahDitagih.size > 0) {
      const [drdAgg] = await db
        .select({
          totalSl: sql<number>`count(*)::int`,
          totalM3: sql<number>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::float`,
          totalTagihan: sql<number>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric`,
        })
        .from(rekeningDrd)
        .where(and(eq(rekeningDrd.thbl, periodeStr), drdCond));

      if (drdAgg && drdAgg.totalSl > 0) {
        finalJumlahSl = drdAgg.totalSl;
        finalTotalM3 = drdAgg.totalM3;
        finalTotalTagihan = Number(drdAgg.totalTagihan);
      }
    }

    const statusPeriode = (periodeRow ? periodeRow.status : 'BERJALAN') as
      | 'BERJALAN'
      | 'TERKUNCI'
      | 'BELUM_ADA';

    let ditutupOlehNama: string | null = null;
    if (periodeRow?.ditutupById) {
      const resolved = await this.resolveValidUser(periodeRow.ditutupById);
      ditutupOlehNama = resolved.name ?? periodeRow.ditutupById;
    }

    return {
      periode: periodeStr,
      status: statusPeriode,
      daftarCatat: {
        total: dpmTotal,
        selesai: dpmSelesai,
        belumSelesai: dpmBelumSelesai,
        readRatePersen,
      },
      verifikasi: {
        total: caterRows.length,
        selesaiV3: verifSelesaiV3,
        belumSelesai: verifBelumSelesai,
        siapDisahkan: barisSiapDisahkan.length,
        butuhKoreksi: barisButuhKoreksi.length,
      },
      pembacaan: {
        total: caterRows.length,
        sudahDitagih: setSudahDitagih.size,
        akanDitagih: akanDitagihCount,
      },
      perkiraan: {
        jumlahSl: finalJumlahSl,
        totalM3: finalTotalM3,
        totalTagihan: finalTotalTagihan,
      },
      hambatan,
      peringatan,
      bisaDitutup:
        statusPeriode !== 'TERKUNCI' &&
        masterDpmReconciliation.matches &&
        pendingMutasiRows.length === 0 &&
        verifBelumSelesai === 0 &&
        dpmTotal > 0 &&
        dpmBelumSelesai === 0 &&
        barisAnomaliTarif.length === 0 &&
        caterRows.length > 0,
      audit: {
        ditutupAt: periodeRow?.ditutupAt ? periodeRow.ditutupAt.toISOString() : null,
        ditutupById: periodeRow?.ditutupById ?? null,
        ditutupOlehNama,
        tanggalJatuhTempo: periodeRow?.tanggalJatuhTempo
          ? periodeRow.tanggalJatuhTempo.toISOString()
          : null,
      },
    };
  }

  async reconcilePratinjauReadings(
    periodeStr: string,
    options?: ClosingScopeOptions,
  ) {
    return withPeriodeLock(
      periodeStr,
      `Rekonsiliasi DPM periode ${periodeStr} sedang berlangsung. Mohon tunggu lalu coba kembali.`,
      async () => {
        const { effectivePws } = this.resolveClosingScope(
          options,
          'closing.pratinjau.reconcile-readings',
        );
        const [periodeRow, lockedPwRows] = await Promise.all([
          this.getEffectivePeriodeRow(periodeStr, effectivePws),
          effectivePws?.length === 0
            ? Promise.resolve([])
            : db.execute<{ wilayah_pelayanan_kode: string }>(
                buildLockedPwReconciliationQuery(periodeStr, effectivePws),
              ),
        ]);

        const lockedPwError = getLockedPwReconciliationError(
          periodeStr,
          lockedPwRows.map((row) => row.wilayah_pelayanan_kode),
        );
        if (lockedPwError) {
          throw new ClosingError('CONFLICT', lockedPwError);
        }

        if (periodeRow?.status === 'TERKUNCI') {
          throw new ClosingError(
            'CONFLICT',
            `Periode ${periodeStr} sudah terkunci. Rekonsiliasi bacaan ke DPM tidak diizinkan.`,
          );
        }

        if (effectivePws?.length === 0) {
          return {
            periode: periodeStr,
            message: `Tidak ada wilayah pelayanan dalam scope; tidak ada perubahan DPM periode ${periodeStr}.`,
          };
        }

        if (!periodeRow) {
          return {
            periode: periodeStr,
            message: `Periode ${periodeStr} belum tersedia untuk scope ini; DPM tidak diubah.`,
          };
        }

        if (effectivePws && effectivePws.length > 1) {
          const targetPwRows = await db
            .select({ pw: periodePenagihanWilayah.wilayahPelayananKode })
            .from(periodePenagihanWilayah)
            .where(
              and(
                eq(periodePenagihanWilayah.periode, periodeStr),
                inArray(
                  periodePenagihanWilayah.wilayahPelayananKode,
                  effectivePws,
                ),
              ),
            );
          if (targetPwRows.length !== effectivePws.length) {
            return {
              periode: periodeStr,
              message: `Periode ${periodeStr} belum tersedia untuk seluruh wilayah dalam scope; DPM tidak diubah.`,
            };
          }
        }

        const [mismatchRow] = await db.execute<{ count: number }>(
          buildClosingPreviewReadingPwMismatchCount(periodeStr, effectivePws),
        );
        if (Number(mismatchRow?.count ?? 0) > 0) {
          throw new ClosingError(
            'CONFLICT',
            `Ditemukan ${mismatchRow.count} bacaan/DPM dengan wilayah pelayanan berbeda dari master pelanggan. DPM tidak diubah; koreksi snapshot wilayah sebelum mencoba kembali.`,
          );
        }

        await executeReadingDpmReconciliation((query) => db.execute(query), [
          buildClosingPreviewReadingDpmInsert(periodeStr, effectivePws),
          buildClosingPreviewReadingDpmUpdate(periodeStr, effectivePws),
        ]);

        return {
          periode: periodeStr,
          message: `Rekonsiliasi bacaan pratinjau ke DPM periode ${periodeStr} selesai. Baris yang sudah ada hanya diperbarui jika statusnya BELUM_DICATAT.`,
        };
      },
    );
  }

  /**
   * Eksekusi Penutupan Periode & Penerbitan Batch Rekening DRD
   */
  async eksekusiClosing(input: EksekusiClosingInput): Promise<HasilEksekusiClosing> {
    assertPeriodeValid(input.periode);
    return withPeriodeLock(
      input.periode,
      `Proses tutup buku untuk periode ${input.periode} sedang berlangsung. Mohon tunggu hingga selesai; data Anda tetap aman.`,
      () => this.jalankanEksekusiClosing(input),
    );
  }

  private async jalankanEksekusiClosing(input: EksekusiClosingInput): Promise<HasilEksekusiClosing> {
    const { periode: periodeStr, tanggalJatuhTempo, userId } = input;
    const { effectivePws, singlePw, pelCond, dpmCond, caterCond, drdCond } =
      this.resolveClosingScope(input, 'closing.eksekusi');

    if (effectivePws !== null && effectivePws.length === 0) {
      throw new ClosingError(
        'FORBIDDEN',
        'Akun Anda belum memiliki penugasan Wilayah Pelayanan untuk menjalankan tutup buku.'
      );
    }

    const existingPeriode = await this.getEffectivePeriodeRow(
      periodeStr,
      effectivePws
    );

    if (existingPeriode?.status === 'TERKUNCI') {
      throw new Error(
        `Periode ${periodeStr}${singlePw ? ` (${singlePw})` : ''} sudah ditutup dan terkunci sebelumnya. Tidak ada perubahan data yang dilakukan.`
      );
    }

    const masterDpmReconciliation =
      await this.getMasterDpmReconciliation(periodeStr, effectivePws);
    if (!masterDpmReconciliation.matches) {
      throw new Error(this.formatMasterDpmMismatch(masterDpmReconciliation));
    }

    // Guard 1: Pastikan tidak ada mutasi ganti meter yang masih PENDING
    const periodeNum = Number(periodeStr);
    const [pendingMutasi] = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(waterMeterMutasi)
      .innerJoin(pelanggan, eq(waterMeterMutasi.nolg, pelanggan.nolg))
      .where(
        and(
          eq(waterMeterMutasi.periode, periodeNum),
          eq(waterMeterMutasi.statusVerifikasi, 'PENDING'),
          pelCond
        )
      );

    if ((pendingMutasi?.count ?? 0) > 0) {
      throw new Error(
        `Tutup buku ditolak karena masih ada ${pendingMutasi.count} pergantian meter air yang belum disetujui. Data tagihan belum diubah. Silakan kembali ke Langkah 1 untuk menyetujui pergantian meter.`
      );
    }

    // Guard 2: Pastikan seluruh pembacaan meter pelanggan aktif periode ini sudah disahkan (APPROVED_FINAL / LOCKED_BILLING / CORRECTED_POST_CLOSE) dan lolos Guard SSOT (bebas MB belum lengkap, rollover tidak wajar, maupun kubikasi negatif)
    const guardRowsClosing = await db
      .select({
        nolg: caterBacaMeter.nolg,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        stmlRevisi: caterBacaMeter.stmlRevisi,
        stmaRevisi: caterBacaMeter.stmaRevisi,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiM3Revisi: caterBacaMeter.pakaiM3Revisi,
        pakaiTagih: caterBacaMeter.pakaiTagih,
        tmss: caterBacaMeter.tmss,
        ketCatat: caterBacaMeter.ketCatat,
        ketCatatRevisi: caterBacaMeter.ketCatatRevisi,
        standAngkatRevisi: caterBacaMeter.standAngkatRevisi,
        standMeterBaruRevisi: caterBacaMeter.standMeterBaruRevisi,
        mbTanpaStandAngkat: caterBacaMeter.mbTanpaStandAngkat,
        digitRollover: caterBacaMeter.digitRollover,
        standAngkatMutasi: waterMeterMutasi.standAngkat,
        ukuranMeter: sql<string>`coalesce(${waterMeter.ukuran}, ${pelanggan.ukuranMeter})`,
        jumlahDigitAset: waterMeter.jumlahDigit,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .leftJoin(waterMeter, eq(pelanggan.noMeter, waterMeter.noMeter))
      .leftJoin(
        waterMeterMutasi,
        sql`${waterMeterMutasi.id} = COALESCE(${caterBacaMeter.waterMeterMutasiId}, 'mutasi-' || ${caterBacaMeter.thbl} || '-' || ${caterBacaMeter.nolg})`,
      )
      .where(
        and(eq(caterBacaMeter.thbl, periodeStr), pelCond)
      );

    if (guardRowsClosing.length === 0) {
      throw new Error(
        `Tutup buku ditolak karena belum ada data bacaan meter pada periode ${periodeStr}. Tidak ada data yang diubah.`
      );
    }

    let butuhKoreksiClosing = 0;
    let belumDisahkanClosing = 0;
    for (const r of guardRowsClosing) {
      const perluKoreksi = perluKoreksiBacaanMeter({
        ...r,
        ukuranMeter: r.ukuranMeter,
      });
      if (perluKoreksi) {
        butuhKoreksiClosing++;
      } else if (!FINAL_VERIFIKASI_STATUSES.has(r.statusVerifikasi)) {
        belumDisahkanClosing++;
      }
    }

    if (butuhKoreksiClosing > 0) {
      throw new Error(
        `Tutup buku ditolak karena masih terdapat ${butuhKoreksiClosing.toLocaleString('id-ID')} hasil baca meter berstatus Anomali / Meter Baru Belum Lengkap / Kubikasi Negatif. Selesaikan terlebih dahulu di menu Verifikasi Baca Petugas.`
      );
    }

    if (belumDisahkanClosing > 0) {
      throw new Error(
        `Tutup buku ditolak karena masih ada ${belumDisahkanClosing.toLocaleString('id-ID')} hasil baca meter yang belum disahkan. Data tagihan tetap aman. Silakan kembali ke Langkah 2 dan klik "Sahkan Seluruh Bacaan Meter".`
      );
    }

    // Guard 3: Pastikan tidak ada pelanggan aktif di DPM (daftar_catat) yang masih BELUM_DICATAT
    const belumDicatatRows = await db
      .select({
        nolg: daftarCatat.nolg,
        nama: pelanggan.nama,
        ruteKode: daftarCatat.ruteKode,
      })
      .from(daftarCatat)
      .leftJoin(pelanggan, eq(daftarCatat.nolg, pelanggan.nolg))
      .where(
        and(
          eq(daftarCatat.periode, periodeStr),
          eq(daftarCatat.status, 'BELUM_DICATAT'),
          dpmCond
        )
      );

    if (belumDicatatRows.length > 0) {
      const daftarContoh = belumDicatatRows
        .slice(0, MAKS_CONTOH_HAMBATAN)
        .map((r) => `${r.nolg} (${r.nama ?? '-'}, Rute ${r.ruteKode ?? '-'})`)
        .join(', ');
      throw new Error(
        `Tutup buku ditolak karena masih ada ${belumDicatatRows.length.toLocaleString('id-ID')} pelanggan aktif pada DPM periode ${periodeStr} yang berstatus BELUM_DICATAT. Daftar pelanggan: [${daftarContoh}]${belumDicatatRows.length > MAKS_CONTOH_HAMBATAN ? ` ...dan ${belumDicatatRows.length - MAKS_CONTOH_HAMBATAN} lainnya` : ''}.`
      );
    }

    const konteksTarif = await this.muatKonteksTarif(periodeStr);

    // DPM adalah roster periode; status DICABUT saat ini tidak menghapus tagihan periode yang masih memiliki target dan bacaan.
    const caterList = await db
      .select({
        id: caterBacaMeter.id,
        nolg: caterBacaMeter.nolg,
        wilayahPelayananKode: sql<string | null>`coalesce(${caterBacaMeter.wilayahPelayananKode}, ${pelanggan.wilayahPelayananKode})`,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiM3Revisi: caterBacaMeter.pakaiM3Revisi,
        pakaiTagih: caterBacaMeter.pakaiTagih,
        tarifKode: pelanggan.tarifKode,
        ukuranMeterPelanggan: pelanggan.ukuranMeter,
        ukuranMeterAset: waterMeter.ukuran,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .leftJoin(waterMeter, eq(pelanggan.noMeter, waterMeter.noMeter))
      .where(
        and(
          eq(caterBacaMeter.thbl, periodeStr),
          statusLayakClosing(periodeStr),
          pelCond
        )
      );

    const existingDrd = await db
      .select({ nolg: rekeningDrd.nolg })
      .from(rekeningDrd)
      .where(and(eq(rekeningDrd.thbl, periodeStr), drdCond));
    const setSudahDitagih = new Set(existingDrd.map((d) => d.nolg));

    const siapDitagih = caterList.filter((c) => !setSudahDitagih.has(c.nolg));

    let diterbitkan = 0;
    let akumulasiTotalM3 = 0;
    let akumulasiTotalTagihan = 0;
    const waktuTutup = new Date();
    const resolvedUser = await this.resolveValidUser(userId);

    await db.transaction(async (tx) => {
      // Re-check status di dalam transaksi untuk menjamin atomisitas & mencegah race condition
      const [lockedCheck, lockedPwCheck] = await Promise.all([
        tx
          .select({ status: periodePenagihan.status })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.periode, periodeStr))
          .then((rows) => rows[0]),
        singlePw
          ? tx
              .select({ status: periodePenagihanWilayah.status })
              .from(periodePenagihanWilayah)
              .where(
                and(
                  eq(periodePenagihanWilayah.periode, periodeStr),
                  eq(periodePenagihanWilayah.wilayahPelayananKode, singlePw)
                )
              )
              .then((rows) => rows[0])
          : Promise.resolve(undefined),
      ]);

      if (
        lockedCheck?.status === 'TERKUNCI' ||
        lockedPwCheck?.status === 'TERKUNCI'
      ) {
        throw new Error(
          `Periode ${periodeStr}${singlePw ? ` (${singlePw})` : ''} sudah ditutup oleh proses lain. Transaksi dibatalkan agar data tidak ganda.`
        );
      }

      // Re-validasi di bawah kunci periode: bacaan tidak boleh berubah status setelah guard di atas.
      const [belumFinal] = await tx
        .select({ jumlah: sql<number>`count(*)::int` })
        .from(caterBacaMeter)
        .where(
          and(
            eq(caterBacaMeter.thbl, periodeStr),
            notInArray(caterBacaMeter.statusVerifikasi, [...FINAL_VERIFIKASI_STATUSES]),
            caterCond
          ),
        );
      if ((belumFinal?.jumlah ?? 0) > 0) {
        throw new ClosingError(
          'CONFLICT',
          `Tutup buku dibatalkan karena ${belumFinal!.jumlah.toLocaleString('id-ID')} bacaan meter berubah status saat proses berjalan. Muat ulang pratinjau lalu ulangi; tidak ada data yang diubah.`,
        );
      }

      // 1. Batch insert tagihan rekening DRD jika ada yang belum terbit (snapshot biaya tetap)
      if (siapDitagih.length > 0) {
        for (let mulai = 0; mulai < siapDitagih.length; mulai += UKURAN_BATCH) {
          const batch = siapDitagih.slice(mulai, mulai + UKURAN_BATCH);
          const drdRows = batch.map((item) => {
            const volumeM3 = Number(item.pakaiTagih ?? item.pakaiM3Revisi ?? item.pakaiM3);
            const ukuranEfektif = item.ukuranMeterAset ?? item.ukuranMeterPelanggan;
            const rincian = this.hitungKomponenTagihanPelanggan(
              item.nolg,
              item.tarifKode,
              ukuranEfektif,
              volumeM3,
              konteksTarif
            );

            akumulasiTotalM3 += volumeM3;
            akumulasiTotalTagihan += rincian.totalTagihan;

            return {
              id: `drd-${periodeStr}-${item.nolg}`,
              thbl: periodeStr,
              nolg: item.nolg,
              wilayahPelayananKode: item.wilayahPelayananKode,
              pakaiM3: String(volumeM3),
              blokM3: tentukanBlok(volumeM3),
              rincianBlok: rincian.rincianBlok,
              jmlHargaAir: String(rincian.jmlHargaAir),
              beaBeban: String(rincian.beaBeban),
              beaAdmin: String(rincian.beaAdmin),
              airKotor: String(rincian.airKotor),
              lainLain: String(rincian.lainLain),
              totalTagihan: String(rincian.totalTagihan),
              statusLunas: false,
            };
          });

          await tx
            .insert(rekeningDrd)
            .values(drdRows)
            .onConflictDoUpdate({
              target: [rekeningDrd.thbl, rekeningDrd.nolg],
              set: {
                wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${rekeningDrd.wilayahPelayananKode})`,
                pakaiM3: sql`EXCLUDED.pakai_m3`,
                blokM3: sql`EXCLUDED.blok_m3`,
                rincianBlok: sql`EXCLUDED.rincian_blok`,
                jmlHargaAir: sql`EXCLUDED.jml_harga_air`,
                beaBeban: sql`EXCLUDED.bea_beban`,
                beaAdmin: sql`EXCLUDED.bea_admin`,
                airKotor: sql`EXCLUDED.air_kotor`,
                lainLain: sql`EXCLUDED.lain_lain`,
                totalTagihan: sql`EXCLUDED.total_tagihan`,
                updatedAt: waktuTutup,
              },
            });
          diterbitkan += batch.length;
        }
      }

      // 2. Kunci seluruh pembacaan meter periode ini menjadi LOCKED_BILLING (sesuai scope PW)
      await tx
        .update(caterBacaMeter)
        .set({ statusVerifikasi: 'LOCKED_BILLING', updatedAt: waktuTutup })
        .where(and(eq(caterBacaMeter.thbl, periodeStr), caterCond));

      // 3. Simpan kunci per-wilayah pada periode_penagihan_wilayah untuk setiap PW yang ditutup
      const drdByPwRows = await tx
        .select({
          pw: rekeningDrd.wilayahPelayananKode,
          totalSl: sql<number>`count(*)::int`,
          totalM3: sql<number>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::float`,
          totalTagihan: sql<number>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric`,
        })
        .from(rekeningDrd)
        .where(and(eq(rekeningDrd.thbl, periodeStr), drdCond))
        .groupBy(rekeningDrd.wilayahPelayananKode);

      const pwsToLock = new Set<WilayahPelayananKode>(
        effectivePws ?? []
      );
      for (const row of drdByPwRows) {
        const normalized = normalizeWilayahPelayananKode(row.pw);
        if (normalized) pwsToLock.add(normalized);
      }

      const drdByPwMap = new Map(
        drdByPwRows
          .map((r) => [normalizeWilayahPelayananKode(r.pw), r] as const)
          .filter((entry): entry is [WilayahPelayananKode, (typeof drdByPwRows)[number]] => Boolean(entry[0]))
      );

      for (const pwKode of pwsToLock) {
        const agg = drdByPwMap.get(pwKode);
        await tx
          .insert(periodePenagihanWilayah)
          .values({
            periode: periodeStr,
            wilayahPelayananKode: pwKode,
            status: 'TERKUNCI',
            tanggalJatuhTempo,
            ditutupAt: waktuTutup,
            ditutupById: resolvedUser.id,
            jumlahSl: agg?.totalSl ?? 0,
            totalM3: String(agg?.totalM3 ?? 0),
            totalTagihan: String(Number(agg?.totalTagihan ?? 0)),
          })
          .onConflictDoUpdate({
            target: [
              periodePenagihanWilayah.periode,
              periodePenagihanWilayah.wilayahPelayananKode,
            ],
            set: {
              status: 'TERKUNCI',
              tanggalJatuhTempo,
              ditutupAt: waktuTutup,
              ditutupById: resolvedUser.id,
              jumlahSl: agg?.totalSl ?? 0,
              totalM3: String(agg?.totalM3 ?? 0),
              totalTagihan: String(Number(agg?.totalTagihan ?? 0)),
              updatedAt: waktuTutup,
            },
          });
      }

      // 4. Evaluasi rollup korporat periode_penagihan:
      // Kunci global HANYA jika eksekusi dilakukan lintas-wilayah penuh (effectivePws === null)
      // ATAU seluruh wilayah yang memiliki DPM/bacaan pada periode ini sudah berstatus TERKUNCI.
      const [allGlobalDrdAgg, activePwsInPeriode, lockedPwsInPeriode] =
        await Promise.all([
          tx
            .select({
              totalSl: sql<number>`count(*)::int`,
              totalM3: sql<number>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::float`,
              totalTagihan: sql<number>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric`,
            })
            .from(rekeningDrd)
            .where(eq(rekeningDrd.thbl, periodeStr))
            .then((rows) => rows[0]),
          tx.execute<{ pw: string }>(sql`
            SELECT DISTINCT wilayah_pelayanan_kode AS pw
            FROM (
              SELECT wilayah_pelayanan_kode FROM daftar_catat WHERE periode = ${periodeStr} AND wilayah_pelayanan_kode IS NOT NULL
              UNION
              SELECT wilayah_pelayanan_kode FROM cater_baca_meter WHERE thbl = ${periodeStr} AND wilayah_pelayanan_kode IS NOT NULL
            ) active_pws
          `),
          tx
            .select({ pw: periodePenagihanWilayah.wilayahPelayananKode })
            .from(periodePenagihanWilayah)
            .where(
              and(
                eq(periodePenagihanWilayah.periode, periodeStr),
                eq(periodePenagihanWilayah.status, 'TERKUNCI')
              )
            ),
        ]);

      const activePwList = (Array.isArray(activePwsInPeriode)
        ? activePwsInPeriode
        : (activePwsInPeriode as any)?.rows ?? []
      )
        .map((r: any) => normalizeWilayahPelayananKode(r.pw))
        .filter((pw: WilayahPelayananKode | null): pw is WilayahPelayananKode => Boolean(pw));
      const lockedPwSet = new Set(
        lockedPwsInPeriode
          .map((r) => normalizeWilayahPelayananKode(r.pw))
          .filter((pw): pw is WilayahPelayananKode => Boolean(pw))
      );
      const shouldLockGlobal =
        effectivePws === null ||
        (activePwList.length > 0 &&
          activePwList.every((pw: WilayahPelayananKode) => lockedPwSet.has(pw)));

      const globalTotalSl = allGlobalDrdAgg?.totalSl ?? 0;
      const globalTotalM3 = allGlobalDrdAgg?.totalM3 ?? 0;
      const globalTotalTagihan = allGlobalDrdAgg?.totalTagihan
        ? Number(allGlobalDrdAgg.totalTagihan)
        : 0;

      await tx
        .insert(periodePenagihan)
        .values({
          periode: periodeStr,
          status: shouldLockGlobal ? 'TERKUNCI' : 'BERJALAN',
          tanggalJatuhTempo,
          ditutupAt: shouldLockGlobal ? waktuTutup : null,
          ditutupById: shouldLockGlobal ? resolvedUser.id : null,
          jumlahSl: globalTotalSl,
          totalM3: String(globalTotalM3),
          totalTagihan: String(globalTotalTagihan),
        })
        .onConflictDoUpdate({
          target: periodePenagihan.periode,
          set: {
            status: shouldLockGlobal ? 'TERKUNCI' : 'BERJALAN',
            tanggalJatuhTempo,
            ...(shouldLockGlobal
              ? { ditutupAt: waktuTutup, ditutupById: resolvedUser.id }
              : {}),
            jumlahSl: globalTotalSl,
            totalM3: String(globalTotalM3),
            totalTagihan: String(globalTotalTagihan),
            updatedAt: waktuTutup,
          },
        });
    });

    const [finalDrdAgg] = await db
      .select({
        totalSl: sql<number>`count(*)::int`,
        totalM3: sql<number>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::float`,
        totalTagihan: sql<number>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric`,
      })
      .from(rekeningDrd)
      .where(and(eq(rekeningDrd.thbl, periodeStr), drdCond));

    return {
      periode: periodeStr,
      tagihanDiterbitkan: diterbitkan,
      tagihanSudahAda: setSudahDitagih.size,
      jumlahSl: finalDrdAgg?.totalSl ?? (diterbitkan + setSudahDitagih.size),
      totalM3: finalDrdAgg?.totalM3 ?? akumulasiTotalM3,
      totalTagihan: Number(finalDrdAgg?.totalTagihan ?? akumulasiTotalTagihan),
      audit: {
        ditutupAt: waktuTutup.toISOString(),
        ditutupById: resolvedUser.id,
        ditutupOlehNama: resolvedUser.name,
        tanggalJatuhTempo: tanggalJatuhTempo.toISOString(),
      },
    };
  }

  /**
   * Tahap 4: Posting Datameter Massal
   * Mengesahkan seluruh pembacaan meter yang layak tagih (SUBMITTED / VERIFIED / VERIFIED_L1 / VERIFIED_L2)
   * menjadi APPROVED_FINAL, serta menolak meloloskan data ANOMALY / NEED_RESURVEY / kubikasi negatif.
   */
  async postingDatameterMassal(
    periodeStr: string,
    _userId?: string | null,
    options?: ClosingScopeOptions
  ): Promise<{ diposting: number; message: string }> {
    assertPeriodeValid(periodeStr);
    return withPeriodeLock(
      periodeStr,
      `Proses pengesahan bacaan meter periode ${periodeStr} sedang berlangsung. Mohon tunggu sebentar; data Anda tetap aman.`,
      () => this.jalankanPostingDatameter(periodeStr, options),
    );
  }

  private async jalankanPostingDatameter(
    periodeStr: string,
    options?: ClosingScopeOptions
  ): Promise<{ diposting: number; message: string }> {
    const { effectivePws, singlePw, pelCond, caterCond } =
      this.resolveClosingScope(options, 'closing.posting-datameter');
    const periodeRow = await this.getEffectivePeriodeRow(
      periodeStr,
      effectivePws
    );

    if (periodeRow?.status === 'TERKUNCI') {
      throw new Error(
        `Periode ${periodeStr}${singlePw ? ` (${singlePw})` : ''} sudah terkunci. Pengesahan bacaan meter tidak dapat dijalankan ulang pada periode yang telah ditutup.`
      );
    }

    const allRowsPosting = await db
      .select({
        nolg: caterBacaMeter.nolg,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        stmlRevisi: caterBacaMeter.stmlRevisi,
        stmaRevisi: caterBacaMeter.stmaRevisi,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiM3Revisi: caterBacaMeter.pakaiM3Revisi,
        pakaiTagih: caterBacaMeter.pakaiTagih,
        tmss: caterBacaMeter.tmss,
        ketCatat: caterBacaMeter.ketCatat,
        ketCatatRevisi: caterBacaMeter.ketCatatRevisi,
        standAngkatRevisi: caterBacaMeter.standAngkatRevisi,
        standMeterBaruRevisi: caterBacaMeter.standMeterBaruRevisi,
        mbTanpaStandAngkat: caterBacaMeter.mbTanpaStandAngkat,
        digitRollover: caterBacaMeter.digitRollover,
        standAngkatMutasi: waterMeterMutasi.standAngkat,
        // Ukuran efektif harus identik dengan guard closing (aset meter lebih utama dari master pelanggan).
        ukuranMeter: sql<string>`coalesce(${waterMeter.ukuran}, ${pelanggan.ukuranMeter})`,
        jumlahDigitAset: waterMeter.jumlahDigit,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .leftJoin(waterMeter, eq(pelanggan.noMeter, waterMeter.noMeter))
      .leftJoin(
        waterMeterMutasi,
        sql`${waterMeterMutasi.id} = COALESCE(${caterBacaMeter.waterMeterMutasiId}, 'mutasi-' || ${caterBacaMeter.thbl} || '-' || ${caterBacaMeter.nolg})`,
      )
      .where(
        and(eq(caterBacaMeter.thbl, periodeStr), pelCond)
      );

    const blockingRows = allRowsPosting
      .map((r) => ({
        nolg: r.nolg,
        guard: evaluasiGuardBacaanMeter(r),
        statusVerifikasi: r.statusVerifikasi,
      }))
      .filter((x) => !x.guard.lolos);

    if (blockingRows.length > 0) {
      const contoh = blockingRows
        .slice(0, 10)
        .map((r) => `${r.nolg} (${r.guard.kodeBlokir ?? r.statusVerifikasi})`)
        .join(', ');
      throw new Error(
        `Pengesahan massal ditahan karena masih ada ${blockingRows.length.toLocaleString('id-ID')} bacaan berstatus Anomali / Meter Baru Belum Lengkap / Kubikasi Negatif: [${contoh}]${blockingRows.length > 10 ? ` ...dan ${blockingRows.length - 10} lainnya` : ''}. Selesaikan terlebih dahulu di menu Verifikasi Baca Petugas.`
      );
    }

    const [caterCounts] = await db
      .select({
        total: sql<number>`count(*)::int`,
        belumApprove: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} not in ('APPROVED_FINAL', 'LOCKED_BILLING', 'CORRECTED_POST_CLOSE') then 1 end)::int`,
      })
      .from(caterBacaMeter)
      .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
      .where(and(eq(caterBacaMeter.thbl, periodeStr), pelCond));

    if (!caterCounts || caterCounts.total === 0) {
      throw new Error(
        `Belum ada data hasil baca meter pada periode ${periodeStr} untuk disahkan.`
      );
    }

    if (caterCounts.belumApprove === 0) {
      return {
        diposting: 0,
        message: 'Seluruh data hasil baca meter periode ini sudah berstatus disahkan (APPROVED_FINAL). Anda siap melanjutkan ke langkah berikutnya.',
      };
    }

    const disahkan = await db
      .update(caterBacaMeter)
      .set({
        statusVerifikasi: 'APPROVED_FINAL',
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(caterBacaMeter.thbl, periodeStr),
          caterCond,
          inArray(caterBacaMeter.statusVerifikasi, [
            'SUBMITTED',
            'VERIFIED',
            'VERIFIED_L1',
            'VERIFIED_L2',
          ])
        )
      )
      .returning({ id: caterBacaMeter.id });

    // Laporkan jumlah baris yang benar-benar diubah, bukan perkiraan dari hitungan awal.
    const jumlahDisahkan = disahkan.length;
    const masihTertunda = caterCounts.belumApprove - jumlahDisahkan;
    return {
      diposting: jumlahDisahkan,
      message:
        masihTertunda > 0
          ? `Berhasil mengesahkan ${jumlahDisahkan.toLocaleString('id-ID')} data hasil baca meter. Masih ada ${masihTertunda.toLocaleString('id-ID')} bacaan berstatus lain yang perlu diselesaikan di Verifikasi Baca Petugas.`
          : `Berhasil mengesahkan ${jumlahDisahkan.toLocaleString('id-ID')} data hasil baca meter. Seluruh bacaan kini siap dihitung menjadi tagihan.`,
    };
  }

  /**
   * Evaluasi Status 12 Tahapan Alur Tutup Bulan (Closing Workflow Pipeline)
   */
  async getWorkflowStages(
    periodeStr: string,
    options?: ClosingScopeOptions
  ): Promise<{ periode: string; isClosed: boolean; stages: WorkflowStageInfo[] }> {
    const { effectivePws, pelCond, dpmCond, drdCond } =
      this.resolveClosingScope(options, 'closing.workflow-status');
    const periodeNum = Number(periodeStr);
    const nextThbl = nextPeriode(periodeStr);

    // Kueri paralel untuk efisiensi
    const [
      effectivePeriode,
      pelangganCounts,
      mutasiCounts,
      caterStatusCounts,
      drdAgg,
      effectiveNextPeriode,
      nextDpmCount,
    ] = await Promise.all([
      this.getEffectivePeriodeRow(periodeStr, effectivePws),
      db
        .select({
          total: sql<number>`count(*)::int`,
          tanpaRute: sql<number>`count(case when ${pelanggan.ruteKode} is null then 1 end)::int`,
          tanpaTarif: sql<number>`count(case when ${pelanggan.tarifKode} is null then 1 end)::int`,
          tanpaUrutan: sql<number>`count(case when ${pelanggan.noUrutRute} is null then 1 end)::int`,
        })
        .from(pelanggan)
        .where(and(statusLayakClosing(periodeStr), pelCond)),
      db
        .select({
          total: sql<number>`count(*)::int`,
          pending: sql<number>`count(case when ${waterMeterMutasi.statusVerifikasi} = 'PENDING' then 1 end)::int`,
          approved: sql<number>`count(case when ${waterMeterMutasi.statusVerifikasi} = 'APPROVED' then 1 end)::int`,
        })
        .from(waterMeterMutasi)
        .innerJoin(pelanggan, eq(waterMeterMutasi.nolg, pelanggan.nolg))
        .where(and(eq(waterMeterMutasi.periode, periodeNum), pelCond)),
      db
        .select({
          total: sql<number>`count(*)::int`,
          approvedFinal: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} = 'APPROVED_FINAL' then 1 end)::int`,
          lockedBilling: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} = 'LOCKED_BILLING' then 1 end)::int`,
          verified: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} in ('VERIFIED', 'VERIFIED_L1', 'VERIFIED_L2') then 1 end)::int`,
          pendingOrDraft: sql<number>`count(case when ${caterBacaMeter.statusVerifikasi} in ('DRAFT', 'SUBMITTED', 'NEED_RESURVEY') then 1 end)::int`,
        })
        .from(caterBacaMeter)
        .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
        .where(and(eq(caterBacaMeter.thbl, periodeStr), pelCond)),
      db
        .select({
          totalSl: sql<number>`count(*)::int`,
          totalM3: sql<number>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::float`,
          totalTagihan: sql<number>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric`,
        })
        .from(rekeningDrd)
        .where(and(eq(rekeningDrd.thbl, periodeStr), drdCond)),
      this.getEffectivePeriodeRow(nextThbl, effectivePws),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(daftarCatat)
        .where(and(eq(daftarCatat.periode, nextThbl), dpmCond)),
    ]);

    const periodeRow = effectivePeriode ? [effectivePeriode] : [];
    const nextPeriodeRow = effectiveNextPeriode ? [effectiveNextPeriode] : [];

    const isPeriodLocked = periodeRow[0]?.status === 'TERKUNCI';
    const targetPeriodePel = nextPeriode(periodeStr);
    const isPelConfirmedForNext =
      Boolean(periodeRow[0]?.masterPelConfirmedAt) &&
      periodeRow[0]?.masterPelTarget === targetPeriodePel;
    const totalMaster = pelangganCounts[0]?.total ?? 0;
    const totalCater = caterStatusCounts[0]?.total ?? 0;
    const totalDrdSl = drdAgg[0]?.totalSl ?? 0;
    const totalMutasiGwm = mutasiCounts[0]?.total ?? 0;
    const mutasiPending = mutasiCounts[0]?.pending ?? 0;
    const unapprovedCater = (caterStatusCounts[0]?.verified ?? 0) + (caterStatusCounts[0]?.pendingOrDraft ?? 0);

    const stages: WorkflowStageInfo[] = [
      // 1. PBPK
      {
        stageNumber: 1,
        id: 'pbpk',
        nama: 'PBPK (Pasang Baru & Perubahan Kategori)',
        kategori: 'PRA_CLOSING',
        status: (pelangganCounts[0]?.tanpaTarif ?? 0) === 0 ? 'SELESAI' : 'PERLU_TINDAKAN',
        deskripsi: 'Finalisasi data pelanggan baru dan pengesahan mutasi golongan tarif periode ini.',
        metrikUtama: `${totalMaster.toLocaleString('id-ID')} Pelanggan Terdaftar (${pelangganCounts[0]?.tanpaTarif ?? 0} Anomali Tarif)`,
        routeUrl: '/tools-tutup/pbpk',
        detail: { totalMaster, tanpaTarif: pelangganCounts[0]?.tanpaTarif ?? 0 },
      },
      // 2. Stand Angkat
      {
        stageNumber: 2,
        id: 'stand-angkat',
        nama: 'Stand Angkat (Ganti Water Meter)',
        kategori: 'PRA_CLOSING',
        status: mutasiPending === 0 ? 'SELESAI' : 'PERLU_TINDAKAN',
        deskripsi: 'Penguncian angka stand meter lama & stand meter baru untuk transaksi ganti meter.',
        metrikUtama: `${totalMutasiGwm} Meter Diganti (${mutasiPending} Menunggu Approval)`,
        canExecute: mutasiPending > 0,
        routeUrl: '/tools-tutup/stand-angkat',
        detail: { totalMutasi: totalMutasiGwm, pending: mutasiPending, approved: mutasiCounts[0]?.approved ?? 0 },
      },
      // 3. Update Zonasi
      {
        stageNumber: 3,
        id: 'update-zonasi',
        nama: 'Update Zonasi & Pemetaan Rute',
        kategori: 'PRA_CLOSING',
        status: (pelangganCounts[0]?.tanpaRute ?? 0) === 0 ? 'SELESAI' : 'PERLU_TINDAKAN',
        deskripsi: 'Pembaruan struktur zonasi wilayah, kelurahan, dan rute pembacaan meter.',
        metrikUtama: `${(pelangganCounts[0]?.tanpaRute ?? 0) === 0 ? '100% Terpetakan' : `${pelangganCounts[0]?.tanpaRute} Belum Ada Rute`}`,
        canExecute: true,
        routeUrl: '/tools-tutup/update-zonasi',
        detail: { tanpaRute: pelangganCounts[0]?.tanpaRute ?? 0 },
      },
      // 4. Posting Datameter
      {
        stageNumber: 4,
        id: 'posting-datameter',
        nama: 'Posting Datameter (Approval Final)',
        kategori: 'PRA_CLOSING',
        status: unapprovedCater === 0 ? 'SELESAI' : 'SIAP',
        deskripsi: 'Publikasi dan approval hasil verifikasi bacaan lapangan ke buku piutang air.',
        metrikUtama: `${(caterStatusCounts[0]?.approvedFinal ?? 0) + (caterStatusCounts[0]?.lockedBilling ?? 0)} Disahkan / ${totalCater} Total Bacaan`,
        canExecute: unapprovedCater > 0,
        routeUrl: '/tools-tutup/posting-datameter',
        detail: {
          approved: (caterStatusCounts[0]?.approvedFinal ?? 0) + (caterStatusCounts[0]?.lockedBilling ?? 0),
          unapproved: unapprovedCater,
          total: totalCater,
        },
      },
      // 5. Create Closed DRD
      {
        stageNumber: 5,
        id: 'create-closed-drd',
        nama: 'Create Closed DRD & Kunci Periode',
        kategori: 'EKSEKUSI',
        status: isPeriodLocked ? 'TERKUNCI' : totalDrdSl > 0 ? 'SIAP' : 'MENUNGGU',
        deskripsi: 'Penerbitan rekening resmi air dan penguncian transaksi billing (LOCKED_BILLING).',
        metrikUtama: isPeriodLocked
          ? `Terkunci: ${totalDrdSl.toLocaleString('id-ID')} SL (Rp ${Number(drdAgg[0]?.totalTagihan ?? 0).toLocaleString('id-ID')})`
          : totalDrdSl > 0
          ? `Draft DRD Siap Kunci: ${totalDrdSl.toLocaleString('id-ID')} SL`
          : 'Belum Terbit',
        canExecute: !isPeriodLocked,
        routeUrl: '/tools-tutup/create-closed-drd',
        detail: {
          isLocked: isPeriodLocked,
          totalSl: totalDrdSl,
          totalRp: Number(drdAgg[0]?.totalTagihan ?? 0),
          totalM3: drdAgg[0]?.totalM3 ?? 0,
        },
      },
      // 6. Create Perbandingan
      {
        stageNumber: 6,
        id: 'create-perbandingan',
        nama: 'Create Perbandingan (Rekonsiliasi Antar Bulan)',
        kategori: 'EKSEKUSI',
        status: totalDrdSl > 0 ? 'SELESAI' : 'MENUNGGU',
        deskripsi: 'Pembuatan perbandingan konsumsi m3 dan omzet tagihan terhadap periode sebelumnya.',
        metrikUtama: totalDrdSl > 0 ? `${totalDrdSl.toLocaleString('id-ID')} Rekening Siap Dibandingkan` : 'Menunggu DRD',
        routeUrl: '/tools-tutup/create-perbandingan',
        detail: { totalSl: totalDrdSl },
      },
      // 7. Create Bulan Baru
      {
        stageNumber: 7,
        id: 'create-bulan-baru',
        nama: 'Create Bulan Baru (Inisialisasi Periode N+1)',
        kategori: 'PASCA_CLOSING',
        status: (nextPeriodeRow && nextPeriodeRow.length > 0)
          ? isPelConfirmedForNext ? 'SELESAI' : 'PERLU_TINDAKAN'
          : isPeriodLocked
            ? isPelConfirmedForNext ? 'SIAP' : 'PERLU_TINDAKAN'
            : 'MENUNGGU',
        deskripsi: 'Membuka target DPM N+1 hanya dari roster PEL yang telah dikonfirmasi manusia.',
        metrikUtama: (nextPeriodeRow && nextPeriodeRow.length > 0)
          ? `Periode ${nextPeriodeRow[0].periode} Aktif (${nextDpmCount[0]?.count ?? 0} DPM)`
          : isPeriodLocked
            ? isPelConfirmedForNext ? 'Siap Diinisialisasi dari PEL' : 'Menunggu konfirmasi PEL'
            : 'Menunggu Closing Selesai',
        canExecute: isPeriodLocked && isPelConfirmedForNext,
        routeUrl: '/tools-tutup/create-bulan-baru',
        detail: {
          hasNextPeriod: !!(nextPeriodeRow && nextPeriodeRow.length > 0),
          pelConfirmedForNext: isPelConfirmedForNext,
          targetPeriode: targetPeriodePel,
        },
      },
      // 8. Upload Master Pelanggan
      {
        stageNumber: 8,
        id: 'upload-master-pelanggan',
        nama: 'Upload Master Pelanggan',
        kategori: 'PASCA_CLOSING',
        status: isPelConfirmedForNext ? 'SELESAI' : 'PERLU_TINDAKAN',
        deskripsi: 'Setelah periode sumber dikunci, konfirmasi PEL untuk memperbarui master dan menyiapkan DPM N+1.',
        metrikUtama: isPelConfirmedForNext
          ? `PEL ${targetPeriodePel}: roster dikonfirmasi untuk DPM`
          : 'BELUM ADA PEL yang dikonfirmasi manusia',
        canExecute: isPeriodLocked && !isPelConfirmedForNext,
        routeUrl: '/tools-tutup/upload-master-pelanggan',
        detail: {
          totalMaster,
          confirmed: Boolean(periodeRow[0]?.masterPelConfirmedAt),
          confirmedForTarget: isPelConfirmedForNext,
          target: periodeRow[0]?.masterPelTarget ?? null,
        },
      },
      // 9. Sync Pelanggan Baru
      {
        stageNumber: 9,
        id: 'sync-pelanggan-baru',
        nama: 'Sync Pelanggan Baru ke Rute',
        kategori: 'PASCA_CLOSING',
        status: isPelConfirmedForNext ? 'TERKUNCI' : 'MENUNGGU',
        deskripsi: 'Roster target mengikuti PEL; sinkronisasi umum tidak boleh menambah rekening di luar PEL.',
        metrikUtama: isPelConfirmedForNext
          ? 'Dikelola oleh roster PEL'
          : 'Menunggu pratinjau dan konfirmasi PEL',
        canExecute: false,
        routeUrl: '/tools-tutup/upload-master-pelanggan',
        detail: {
          tanpaRute: pelangganCounts[0]?.tanpaRute ?? 0,
          pelConfirmedForNext: isPelConfirmedForNext,
        },
      },
      // 10. Update Data Pelanggan
      {
        stageNumber: 10,
        id: 'update-data-pelanggan',
        nama: 'Update Data Pelanggan (Sequencing)',
        kategori: 'PASCA_CLOSING',
        status: (pelangganCounts[0]?.tanpaUrutan ?? 0) === 0 ? 'SELESAI' : 'SIAP',
        deskripsi: 'Pembaruan massal nomor urut rute lapangan, koordinat GPS, dan nomor telepon.',
        metrikUtama: `${totalMaster - (pelangganCounts[0]?.tanpaUrutan ?? 0)} Rute Berurutan`,
        canExecute: true,
        routeUrl: '/tools-tutup/update-data-pelanggan',
        detail: { tanpaUrutan: pelangganCounts[0]?.tanpaUrutan ?? 0 },
      },
      // 11. Cek Selisih Pelanggan
      {
        stageNumber: 11,
        id: 'cek-selisih-pelanggan',
        nama: 'Cek Selisih Pelanggan (Audit 4 Pilar)',
        kategori: 'MONITORING',
        status: (totalMaster === totalCater && totalCater === totalDrdSl) ? 'SELESAI' : 'PERLU_TINDAKAN',
        deskripsi: 'Audit rekonsiliasi matematis 4 pilar: Master vs DPM vs Pembacaan vs DRD.',
        metrikUtama: `Master: ${totalMaster.toLocaleString('id-ID')} | Baca: ${totalCater.toLocaleString('id-ID')} | DRD: ${totalDrdSl.toLocaleString('id-ID')}`,
        routeUrl: '/tools-tutup/cek-selisih-pelanggan',
        detail: { totalMaster, totalCater, totalDrdSl, selisih: totalMaster - totalDrdSl },
      },
      // 12. Monitoring Tutup Bulan
      {
        stageNumber: 12,
        id: 'monitoring-tutup-bulan',
        nama: 'Monitoring Tutup Bulan & Status Siklus',
        kategori: 'MONITORING',
        status: isPeriodLocked ? 'TERKUNCI' : 'SIAP',
        deskripsi: 'Konsol sentral pemantauan status 12 tahapan dan eksekusi closing penagihan.',
        metrikUtama: isPeriodLocked ? 'Periode Ditutup & Terkunci' : 'Konsol Aktif (Periode Berjalan)',
        routeUrl: '/tools-tutup/monitoring-tutup-bulan',
        detail: { isLocked: isPeriodLocked },
      },
    ];

    return {
      periode: periodeStr,
      isClosed: isPeriodLocked,
      stages,
    };
  }

  /**
   * Tahap 3 (Cek Selisih Pelanggan):
   * Rekonsiliasi 4 pilar mengikuti roster periode: Master vs DPM vs Bacaan vs DRD.
   * Mendukung mode adaptif:
   * - PRA_CLOSING (periode BERJALAN & DRD belum terbit): mendeteksi rute yang masih memiliki meter BELUM_DICATAT.
   * - PASCA_CLOSING (periode TERKUNCI / DRD sudah terbit): mengaudit kesamaan 100% Master = DPM = Baca = DRD.
   */
  async getCekSelisihPelanggan(
    periodeStr: string,
    options?: ClosingScopeOptions
  ): Promise<CekSelisihPelangganResult> {
    const { effectivePws, pelCond, dpmCond, drdCond, ruteCond } =
      this.resolveClosingScope(options, 'closing.cek-selisih');
    const masterDpmReconciliation =
      await this.getMasterDpmReconciliation(periodeStr, effectivePws);
    const [
      effectivePeriode,
      masterCountRes,
      dpmCountRes,
      caterActiveCountRes,
      caterBilledOrActiveCountRes,
      drdCountRes,
      masterRuteRows,
    ] = await Promise.all([
      this.getEffectivePeriodeRow(periodeStr, effectivePws),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(pelanggan)
        .where(and(statusLayakClosing(periodeStr), pelCond)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(daftarCatat)
        .where(
          and(
            eq(daftarCatat.periode, periodeStr),
            sql`${daftarCatat.status} != 'DICABUT'`,
            dpmCond
          )
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(caterBacaMeter)
        .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
        .where(
          and(
            eq(caterBacaMeter.thbl, periodeStr),
            statusLayakClosing(periodeStr),
            sql`${pelanggan.status} <> 'DICABUT'`,
            pelCond
          )
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(caterBacaMeter)
        .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
        .leftJoin(
          rekeningDrd,
          and(
            eq(caterBacaMeter.nolg, rekeningDrd.nolg),
            eq(rekeningDrd.thbl, periodeStr)
          )
        )
        .where(
          and(
            eq(caterBacaMeter.thbl, periodeStr),
            sql`(${statusLayakClosing(periodeStr)} OR ${rekeningDrd.nolg} IS NOT NULL)`,
            pelCond
          )
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(rekeningDrd)
        .where(and(eq(rekeningDrd.thbl, periodeStr), drdCond)),
      db
        .select({ kode: ruteCater.kode, seksiNama: ruteCater.seksiNama })
        .from(ruteCater)
        .where(ruteCond),
    ]);

    const isLocked = effectivePeriode?.status === 'TERKUNCI';
    const totalDrd = drdCountRes[0]?.count ?? 0;

    const modeAudit: 'PRA_CLOSING' | 'PASCA_CLOSING' =
      isLocked || totalDrd > 0 ? 'PASCA_CLOSING' : 'PRA_CLOSING';

    const rawDpm = dpmCountRes[0]?.count ?? 0;
    const totalMaster = masterCountRes[0]?.count ?? 0;
    const totalDpm =
      modeAudit === 'PASCA_CLOSING'
        ? (rawDpm > 0 ? rawDpm : totalMaster)
        : (rawDpm > 0 ? rawDpm : totalMaster);
    const totalCater =
      modeAudit === 'PASCA_CLOSING'
        ? (caterBilledOrActiveCountRes[0]?.count ?? 0)
        : rawDpm > 0
          ? Math.max(
              0,
              totalDpm - masterDpmReconciliation.dpmWithoutReading.length,
            )
          : (caterActiveCountRes[0]?.count ?? 0);

    const totalBelumTerbaca =
      modeAudit === 'PRA_CLOSING' && rawDpm > 0
        ? masterDpmReconciliation.dpmWithoutReading.length
        : Math.max(0, totalDpm - totalCater);
    const totalMasterDpmMismatch =
      getAffectedMasterDpmAccounts(masterDpmReconciliation).length;
    const totalSelisihUnbilled =
      modeAudit === 'PASCA_CLOSING'
        ? Math.max(totalBelumTerbaca, Math.abs(totalCater - totalDrd))
        : Math.max(
            Math.abs(totalMaster - totalDpm),
            Math.abs(totalDpm - totalCater),
            totalBelumTerbaca,
            totalMasterDpmMismatch,
          );

    const mapNamaRute = new Map(
      masterRuteRows.map((r) => [r.kode, r.seksiNama ?? `Wilayah ${r.kode}`])
    );

    const [ruteMasterRows, dpmPerRute, caterPerRute, drdPerRute] =
      await Promise.all([
        db
          .select({
            ruteKode: pelanggan.ruteKode,
            totalPelanggan: sql<number>`count(*)::int`,
          })
          .from(pelanggan)
          .where(and(statusLayakClosing(periodeStr), pelCond))
          .groupBy(pelanggan.ruteKode)
          .orderBy(asc(pelanggan.ruteKode)),
        db
          .select({
            ruteKode: daftarCatat.ruteKode,
            totalDpm: sql<number>`count(*)::int`,
          })
          .from(daftarCatat)
          .where(
            and(
              eq(daftarCatat.periode, periodeStr),
              sql`${daftarCatat.status} != 'DICABUT'`,
              dpmCond
            )
          )
          .groupBy(daftarCatat.ruteKode),
        modeAudit === 'PASCA_CLOSING'
          ? db
              .select({
                ruteKode: pelanggan.ruteKode,
                terbaca: sql<number>`count(*)::int`,
              })
              .from(caterBacaMeter)
              .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
              .leftJoin(
                rekeningDrd,
                and(
                  eq(caterBacaMeter.nolg, rekeningDrd.nolg),
                  eq(rekeningDrd.thbl, periodeStr)
                )
              )
              .where(
                and(
                  eq(caterBacaMeter.thbl, periodeStr),
                  sql`(${statusLayakClosing(periodeStr)} OR ${rekeningDrd.nolg} IS NOT NULL)`,
                  pelCond
                )
              )
              .groupBy(pelanggan.ruteKode)
          : rawDpm > 0
            ? db
                .select({
                  ruteKode: daftarCatat.ruteKode,
                  terbaca: sql<number>`count(distinct ${daftarCatat.nolg})::int`,
                })
                .from(daftarCatat)
                .innerJoin(
                  caterBacaMeter,
                  and(
                    eq(caterBacaMeter.nolg, daftarCatat.nolg),
                    eq(caterBacaMeter.thbl, periodeStr),
                  ),
                )
                .where(
                  and(
                    eq(daftarCatat.periode, periodeStr),
                    sql`${daftarCatat.status} <> 'DICABUT'`,
                    dpmCond
                  ),
                )
                .groupBy(daftarCatat.ruteKode)
            : db
                .select({
                  ruteKode: pelanggan.ruteKode,
                  terbaca: sql<number>`count(*)::int`,
                })
                .from(caterBacaMeter)
                .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
                .where(
                  and(
                    eq(caterBacaMeter.thbl, periodeStr),
                    statusLayakClosing(periodeStr),
                    pelCond
                  ),
                )
                .groupBy(pelanggan.ruteKode),
        db
          .select({
            ruteKode: pelanggan.ruteKode,
            terbitDrd: sql<number>`count(*)::int`,
          })
          .from(rekeningDrd)
          .innerJoin(pelanggan, eq(rekeningDrd.nolg, pelanggan.nolg))
          .where(and(eq(rekeningDrd.thbl, periodeStr), pelCond))
          .groupBy(pelanggan.ruteKode),
      ]);

    const mapCater = new Map(
      caterPerRute.map((c) => [c.ruteKode ?? 'TANPA_RUTE', c.terbaca])
    );
    const mapDrd = new Map(
      drdPerRute.map((d) => [d.ruteKode ?? 'TANPA_RUTE', d.terbitDrd])
    );
    const mapDpmRuteCount = new Map(
      dpmPerRute.map((d) => [d.ruteKode ?? 'TANPA_RUTE', d.totalDpm])
    );

    const allRuteSet = new Set<string>([
      ...ruteMasterRows.map((r) => r.ruteKode ?? 'TANPA_RUTE'),
      ...mapDpmRuteCount.keys(),
      ...mapCater.keys(),
      ...mapDrd.keys(),
    ]);
    const mapMasterRuteCount = new Map(
      ruteMasterRows.map((r) => [r.ruteKode ?? 'TANPA_RUTE', r.totalPelanggan])
    );

    const ruteBreakdown: CekSelisihRuteItem[] = Array.from(allRuteSet)
      .sort()
      .map((kode) => {
        const terbaca = mapCater.get(kode) ?? 0;
        const terbitDrd = mapDrd.get(kode) ?? 0;
        const totalMasterPelanggan = mapMasterRuteCount.get(kode) ?? 0;
        const totalDpmTarget = mapDpmRuteCount.get(kode) ?? 0;
        const selisihMasterDpm = Math.abs(
          totalMasterPelanggan - totalDpmTarget
        );
        const belumTerbaca = Math.max(0, totalDpmTarget - terbaca);
        const selisih =
          modeAudit === 'PASCA_CLOSING'
            ? Math.max(belumTerbaca, Math.abs(terbaca - terbitDrd))
            : Math.max(
                selisihMasterDpm,
                belumTerbaca,
                Math.abs(totalDpmTarget - terbaca),
              );
        return {
          ruteKode: kode,
          namaRute: mapNamaRute.get(kode) ?? `Wilayah ${kode}`,
          totalMasterPelanggan,
          totalDpmTarget,
          terbaca,
          belumTerbaca,
          terbitDrd,
          selisihMasterDpm,
          selisih,
          status: selisih === 0 ? 'SEIMBANG' : 'SELISIH',
        };
      });

    let daftarUnbilled: CekSelisihPelangganResult['daftarUnbilled'] = [];

    if (modeAudit === 'PASCA_CLOSING') {
      const unbilledQuery = await db
        .select({
          nolg: caterBacaMeter.nolg,
          nama: pelanggan.nama,
          ruteKode: pelanggan.ruteKode,
          stml: caterBacaMeter.stml,
          stma: caterBacaMeter.stma,
          pakaiM3: caterBacaMeter.pakaiM3,
          statusVerifikasi: caterBacaMeter.statusVerifikasi,
        })
        .from(caterBacaMeter)
        .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
        .leftJoin(
          rekeningDrd,
          and(eq(caterBacaMeter.nolg, rekeningDrd.nolg), eq(rekeningDrd.thbl, periodeStr))
        )
        .where(
          and(
            eq(caterBacaMeter.thbl, periodeStr),
            statusLayakClosing(periodeStr),
            isNull(rekeningDrd.nolg),
            pelCond
          )
        )
        .limit(50);

      daftarUnbilled = unbilledQuery.map((u) => ({
        nolg: u.nolg,
        nama: u.nama ?? '—',
        ruteKode: u.ruteKode ?? '—',
        stml: Number(u.stml ?? 0),
        stma: Number(u.stma ?? 0),
        pakaiM3: Number(u.pakaiM3 ?? 0),
        statusVerifikasi: u.statusVerifikasi,
      }));
    } else if (totalBelumTerbaca > 0) {
      const unreadDpmQuery = await db
        .select({
          nolg: daftarCatat.nolg,
          nama: pelanggan.nama,
          ruteKode: daftarCatat.ruteKode,
          standAwal: daftarCatat.standAwal,
          sumber: daftarCatat.sumber,
        })
        .from(daftarCatat)
        .innerJoin(pelanggan, eq(daftarCatat.nolg, pelanggan.nolg))
        .where(
          and(
            eq(daftarCatat.periode, periodeStr),
            eq(daftarCatat.status, 'BELUM_DICATAT'),
            statusLayakClosing(periodeStr),
            dpmCond
          )
        )
        .orderBy(asc(daftarCatat.ruteKode), asc(daftarCatat.nolg))
        .limit(50);

      daftarUnbilled = unreadDpmQuery.map((u) => ({
        nolg: u.nolg,
        nama: u.nama ?? '—',
        ruteKode: u.ruteKode ?? '—',
        stml: Number(u.standAwal ?? 0),
        stma: 0,
        pakaiM3: 0,
        statusVerifikasi: u.sumber === 'PBPK' ? 'PBPK_BELUM_BACA' : 'BELUM_DICATAT',
      }));
    }

    return {
      periode: periodeStr,
      modeAudit,
      ringkasan: {
        totalMasterPelanggan: totalMaster,
        totalDpmTarget: totalDpm,
        totalTerbaca: totalCater,
        totalBelumTerbaca,
        totalTerbitDrd: totalDrd,
        totalSelisihUnbilled,
        statusRekonsiliasi: totalSelisihUnbilled === 0 ? 'MATCH' : 'DISCREPANCY',
      },
      ruteBreakdown,
      daftarUnbilled,
    };
  }

  /**
   * Tahap 6: Create Perbandingan
   * Komparasi Konsumsi Kubikasi & Rupiah Tagihan Periode N vs N-1 (100% Data Riil Tanpa Estimasi Fiktif).
   * Jika DRD periode kini belum diterbitkan (Pra-Closing di Langkah 3), menggunakan kalkulasi proyeksi riil dari cater_baca_meter.
   */
  async getPerbandinganPeriode(
    periodeStr: string,
    options?: ClosingScopeOptions
  ): Promise<PerbandinganPeriodeResult> {
    const { pelCond } = this.resolveClosingScope(options, 'closing.perbandingan');
    const year = parseInt(periodeStr.slice(0, 4));
    const month = parseInt(periodeStr.slice(4, 6));
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const periodeLaluStr = `${prevYear}${String(prevMonth).padStart(2, '0')}`;

    const [
      kiniTarifDrd,
      laluTarifDrd,
      masterTarif,
    ] = await Promise.all([
      db
        .select({
          tarifKode: pelanggan.tarifKode,
          sl: sql<number>`count(*)::int`,
          m3: sql<number>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::float`,
          rp: sql<number>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric`,
        })
        .from(rekeningDrd)
        .innerJoin(pelanggan, eq(rekeningDrd.nolg, pelanggan.nolg))
        .where(and(eq(rekeningDrd.thbl, periodeStr), pelCond))
        .groupBy(pelanggan.tarifKode),
      db
        .select({
          tarifKode: pelanggan.tarifKode,
          sl: sql<number>`count(*)::int`,
          m3: sql<number>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::float`,
          rp: sql<number>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric`,
        })
        .from(rekeningDrd)
        .innerJoin(pelanggan, eq(rekeningDrd.nolg, pelanggan.nolg))
        .where(and(eq(rekeningDrd.thbl, periodeLaluStr), pelCond))
        .groupBy(pelanggan.tarifKode),
      db.select().from(golonganTarif),
    ]);

    const mapNamaTarif = new Map(masterTarif.map((t) => [t.kode, t.nama]));
    const mapKini = new Map<string, { sl: number; m3: number; rp: number }>();
    let sumberDataKini: 'DRD_RESMI' | 'PROYEKSI_PRA_CLOSING' = 'DRD_RESMI';

    if (kiniTarifDrd.length > 0) {
      for (const kt of kiniTarifDrd) {
        const kode = kt.tarifKode ?? 'TANPA_TARIF';
        mapKini.set(kode, {
          sl: kt.sl,
          m3: kt.m3,
          rp: Number(kt.rp),
        });
      }
    } else {
      // Proyeksi Pra-Closing riil dari cater_baca_meter apabila rekening_drd periode ini belum dikunci
      sumberDataKini = 'PROYEKSI_PRA_CLOSING';
      const [caterRows, konteksTarif] = await Promise.all([
        db
          .select({
            nolg: caterBacaMeter.nolg,
            pakaiM3: caterBacaMeter.pakaiM3,
            pakaiM3Revisi: caterBacaMeter.pakaiM3Revisi,
            pakaiTagih: caterBacaMeter.pakaiTagih,
            tarifKode: pelanggan.tarifKode,
            ukuranMeterPelanggan: pelanggan.ukuranMeter,
            ukuranMeterAset: waterMeter.ukuran,
          })
          .from(caterBacaMeter)
          .innerJoin(pelanggan, eq(caterBacaMeter.nolg, pelanggan.nolg))
          .leftJoin(waterMeter, eq(pelanggan.noMeter, waterMeter.noMeter))
          .where(
            and(
              eq(caterBacaMeter.thbl, periodeStr),
              statusLayakClosing(periodeStr),
              pelCond
            )
          ),
        this.muatKonteksTarif(periodeStr),
      ]);

      for (const c of caterRows) {
        const kode = c.tarifKode ?? 'TANPA_TARIF';
        const vol = Math.max(0, Number(c.pakaiTagih ?? c.pakaiM3Revisi ?? c.pakaiM3));
        let tagihanRp = 0;
        try {
          const rincian = this.hitungKomponenTagihanPelanggan(
            c.nolg,
            c.tarifKode,
            c.ukuranMeterAset ?? c.ukuranMeterPelanggan,
            vol,
            konteksTarif
          );
          tagihanRp = rincian.totalTagihan;
        } catch {
          tagihanRp = 0;
        }

        const prev = mapKini.get(kode) ?? { sl: 0, m3: 0, rp: 0 };
        prev.sl += 1;
        prev.m3 += vol;
        prev.rp += tagihanRp;
        mapKini.set(kode, prev);
      }
    }

    const mapLalu = new Map<string, { sl: number; m3: number; rp: number }>();
    for (const lt of laluTarifDrd) {
      const kode = lt.tarifKode ?? 'TANPA_TARIF';
      mapLalu.set(kode, {
        sl: lt.sl,
        m3: lt.m3,
        rp: Number(lt.rp),
      });
    }

    const allKodeSet = new Set<string>([...mapKini.keys(), ...mapLalu.keys()]);
    const sortedKodes = Array.from(allKodeSet).sort();

    let totalSlKini = 0;
    let totalSlLalu = 0;
    let totalM3Kini = 0;
    let totalM3Lalu = 0;
    let totalRpKini = 0;
    let totalRpLalu = 0;

    const breakdownTarif: PerbandinganTarifItem[] = sortedKodes.map((kode) => {
      const kini = mapKini.get(kode) ?? { sl: 0, m3: 0, rp: 0 };
      const lalu = mapLalu.get(kode) ?? { sl: 0, m3: 0, rp: 0 };

      totalSlKini += kini.sl;
      totalSlLalu += lalu.sl;
      totalM3Kini += kini.m3;
      totalM3Lalu += lalu.m3;
      totalRpKini += kini.rp;
      totalRpLalu += lalu.rp;

      const dM3 =
        lalu.m3 > 0
          ? Number((((kini.m3 - lalu.m3) / lalu.m3) * 100).toFixed(2))
          : 0;
      const dRp =
        lalu.rp > 0
          ? Number((((kini.rp - lalu.rp) / lalu.rp) * 100).toFixed(2))
          : 0;

      return {
        tarifKode: kode,
        tarifNama: mapNamaTarif.get(kode) ?? `Golongan ${kode}`,
        slPeriodeLalu: lalu.sl,
        slPeriodeKini: kini.sl,
        deltaSl: kini.sl - lalu.sl,
        m3PeriodeLalu: lalu.m3,
        m3PeriodeKini: kini.m3,
        deltaM3Persen: dM3,
        rpPeriodeLalu: lalu.rp,
        rpPeriodeKini: kini.rp,
        deltaRpPersen: dRp,
      };
    });

    const deltaSl = totalSlKini - totalSlLalu;
    const deltaM3Persen =
      totalM3Lalu > 0
        ? Number((((totalM3Kini - totalM3Lalu) / totalM3Lalu) * 100).toFixed(2))
        : 0;
    const deltaRpPersen =
      totalRpLalu > 0
        ? Number((((totalRpKini - totalRpLalu) / totalRpLalu) * 100).toFixed(2))
        : 0;

    return {
      periodeKini: periodeStr,
      periodeLalu: periodeLaluStr,
      sumberDataKini,
      ringkasan: {
        totalSlKini,
        totalSlLalu,
        deltaSl,
        totalM3Kini,
        totalM3Lalu,
        deltaM3Persen,
        totalRpKini,
        totalRpLalu,
        deltaRpPersen,
      },
      breakdownTarif,
    };
  }

  /**
   * Tahap 2: Ambil Daftar Mutasi Stand Angkat (Water Meter Mutasi)
   */
  async getStandAngkatMutasi(
    periodeStr: string,
    options?: ClosingScopeOptions
  ) {
    const { pelCond } = this.resolveClosingScope(options, 'closing.stand-angkat.list');
    const periodeNum = Number(periodeStr);
    const mutasiList = await db
      .select({
        id: waterMeterMutasi.id,
        nolg: waterMeterMutasi.nolg,
        namaPelanggan: pelanggan.nama,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        periode: waterMeterMutasi.periode,
        tglGanti: waterMeterMutasi.tglGanti,
        alasan: waterMeterMutasi.alasan,
        keterangan: waterMeterMutasi.keterangan,
        noMeterLama: waterMeterMutasi.noMeterLama,
        standAngkat: waterMeterMutasi.standAngkat,
        noMeterBaru: waterMeterMutasi.noMeterBaru,
        standPasang: waterMeterMutasi.standPasang,
        petugasPasang: waterMeterMutasi.petugasPasang,
        statusVerifikasi: waterMeterMutasi.statusVerifikasi,
      })
      .from(waterMeterMutasi)
      .leftJoin(pelanggan, eq(waterMeterMutasi.nolg, pelanggan.nolg))
      .where(and(eq(waterMeterMutasi.periode, periodeNum), pelCond))
      .orderBy(desc(waterMeterMutasi.createdAt));

    return mutasiList;
  }

  /**
   * Tahap 2: Verifikasi / Validasi Stand Angkat
   */
  async verifikasiStandAngkat(
    id: string,
    verifikatorId: string | null,
    status: 'APPROVED' | 'REJECTED',
    catatan?: string,
    options?: ClosingScopeOptions
  ) {
    const { effectivePws } = this.resolveClosingScope(
      options,
      'closing.stand-angkat.verify'
    );
    const [existingMutasi] = await db
      .select({
        id: waterMeterMutasi.id,
        nolg: waterMeterMutasi.nolg,
        periode: waterMeterMutasi.periode,
        noMeterBaru: waterMeterMutasi.noMeterBaru,
        noMeterLama: waterMeterMutasi.noMeterLama,
        standAngkat: waterMeterMutasi.standAngkat,
      })
      .from(waterMeterMutasi)
      .where(eq(waterMeterMutasi.id, id))
      .limit(1);

    if (!existingMutasi) {
      throw new ClosingError('NOT_FOUND', `Data pergantian meter dengan ID '${id}' tidak ditemukan.`);
    }

    const [cust] = await db
      .select({
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
      })
      .from(pelanggan)
      .where(eq(pelanggan.nolg, existingMutasi.nolg))
      .limit(1);

    assertScopedRecordAccess(
      options?.scope,
      cust?.wilayahPelayananKode,
      `Pergantian meter ${existingMutasi.nolg}`,
      'closing.stand-angkat.verify'
    );
    assertRecordWithinWilayahFilter(
      effectivePws,
      cust?.wilayahPelayananKode,
      `Pergantian meter ${existingMutasi.nolg}`
    );

    const [periodeRow, pwPeriodeRow] = await Promise.all([
      db
        .select({ status: periodePenagihan.status })
        .from(periodePenagihan)
        .where(eq(periodePenagihan.periode, String(existingMutasi.periode)))
        .then((rows) => rows[0]),
      cust?.wilayahPelayananKode
        ? db
            .select({ status: periodePenagihanWilayah.status })
            .from(periodePenagihanWilayah)
            .where(
              and(
                eq(periodePenagihanWilayah.periode, String(existingMutasi.periode)),
                eq(periodePenagihanWilayah.wilayahPelayananKode, cust.wilayahPelayananKode)
              )
            )
            .then((rows) => rows[0])
        : Promise.resolve(undefined),
    ]);

    if (
      periodeRow?.status === 'TERKUNCI' ||
      pwPeriodeRow?.status === 'TERKUNCI'
    ) {
      throw new Error(
        `Periode ${existingMutasi.periode} sudah terkunci. Status pergantian meter tidak dapat diubah kembali.`
      );
    }

    if (
      status === 'APPROVED' &&
      (!existingMutasi.noMeterBaru || existingMutasi.standAngkat === null)
    ) {
      throw new Error(
        `Pergantian meter pelanggan ${existingMutasi.nolg} belum dapat disetujui karena Nomor Meter Baru atau Stand Angkat belum dilengkapi oleh tim teknik.`
      );
    }

    const resolvedUser = await this.resolveValidUser(verifikatorId);

    await db.transaction(async (tx) => {
      // Serialisasi dengan closing/pengesahan pada periode yang sama, lalu cek ulang status kunci.
      await acquirePeriodeLockInTx(tx, String(existingMutasi.periode));
      const [periodeTerkunci, pwPeriodeTerkunci] = await Promise.all([
        tx
          .select({ status: periodePenagihan.status })
          .from(periodePenagihan)
          .where(eq(periodePenagihan.periode, String(existingMutasi.periode)))
          .then((rows) => rows[0]),
        cust?.wilayahPelayananKode
          ? tx
              .select({ status: periodePenagihanWilayah.status })
              .from(periodePenagihanWilayah)
              .where(
                and(
                  eq(periodePenagihanWilayah.periode, String(existingMutasi.periode)),
                  eq(periodePenagihanWilayah.wilayahPelayananKode, cust.wilayahPelayananKode)
                )
              )
              .then((rows) => rows[0])
          : Promise.resolve(undefined),
      ]);
      if (
        periodeTerkunci?.status === 'TERKUNCI' ||
        pwPeriodeTerkunci?.status === 'TERKUNCI'
      ) {
        throw new ClosingError(
          'CONFLICT',
          `Periode ${existingMutasi.periode} sudah terkunci. Status pergantian meter tidak dapat diubah kembali.`,
        );
      }

      await tx
        .update(waterMeterMutasi)
        .set({
          statusVerifikasi: status,
          verifikatorId: resolvedUser.id,
          catatanVerifikasi: catatan ?? null,
          tglVerifikasi: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(waterMeterMutasi.id, id));

      if (status === 'APPROVED') {
        const periodeStrMutasi = String(existingMutasi.periode);
        if (existingMutasi.noMeterBaru && existingMutasi.noMeterBaru.trim() !== '-') {
          const cleanBaru = existingMutasi.noMeterBaru.trim();
          // Meter pengganti mewarisi ukuran meter lama; ukuran menentukan biaya tetap tagihan.
          const [meterLama] = existingMutasi.noMeterLama
            ? await tx
                .select({ ukuran: waterMeter.ukuran })
                .from(waterMeter)
                .where(eq(waterMeter.noMeter, existingMutasi.noMeterLama))
                .limit(1)
            : [];
          await tx
            .insert(waterMeter)
            .values({
              noMeter: cleanBaru,
              ukuran: meterLama?.ukuran ?? '1/2',
              tglPasang: new Date(),
              kondisi: 'Normal',
            })
            .onConflictDoNothing({ target: waterMeter.noMeter });

          await tx
            .update(pelanggan)
            .set({
              noMeter: cleanBaru,
              tglPasangMeter: new Date(),
              perluVerifikasi: false,
              updatedAt: new Date(),
            })
            .where(eq(pelanggan.nolg, existingMutasi.nolg));
        }

        const [caterExisting] = await tx
          .select()
          .from(caterBacaMeter)
          .where(
            and(
              eq(caterBacaMeter.thbl, periodeStrMutasi),
              eq(caterBacaMeter.nolg, existingMutasi.nolg),
            ),
          );

        if (caterExisting && existingMutasi.standAngkat !== null) {
          const stmlNum = Number(caterExisting.stmlRevisi ?? caterExisting.stml ?? 0);
          const bacaBaruNum = Number(
            caterExisting.standMeterBaruRevisi ??
              caterExisting.stmaRevisi ??
              caterExisting.stma ??
              0,
          );
          const [fullMutasi] = await tx
            .select({ standPasang: waterMeterMutasi.standPasang })
            .from(waterMeterMutasi)
            .where(eq(waterMeterMutasi.id, id));

          const hitungMb = hitungKubikasiGantiMeter({
            standLalu: stmlNum,
            standAngkat: existingMutasi.standAngkat,
            standPasang: fullMutasi?.standPasang ?? 0,
            standBacaBaru: bacaBaruNum,
          });

          if (hitungMb.isValid) {
            await tx
              .update(caterBacaMeter)
              .set({
                waterMeterMutasiId: id,
                standAngkatRevisi: String(existingMutasi.standAngkat),
                standMeterBaruRevisi: String(bacaBaruNum),
                pakaiM3Revisi: String(hitungMb.totalPemakaianM3),
                ketCatatRevisi: caterExisting.ketCatat === 'MB' ? null : 'MB',
                statusVerifikasi:
                  caterExisting.statusVerifikasi === 'ANOMALY' ||
                  caterExisting.statusVerifikasi === 'ANOMALY_NEGATIVE'
                    ? 'VERIFIED_L1'
                    : caterExisting.statusVerifikasi,
                updatedAt: new Date(),
              })
              .where(eq(caterBacaMeter.id, caterExisting.id));
          }
        }
      }
    });

    return {
      success: true,
      message: `Pergantian meter pelanggan ${existingMutasi.nolg} berhasil diperbarui menjadi ${status === 'APPROVED' ? 'DISETUJUI' : 'DITOLAK'}.`,
    };
  }

  /**
   * Info Periode Kerja Aktif & Daftar Periode Penagihan
   * Mendukung sekaligus kontrak Closing Console dan hook terpusat `usePeriodeKerja`.
   */
  async getPeriodeKerja(options?: ClosingScopeOptions) {
    const { effectivePws, singlePw } = this.resolveClosingScope(
      options,
      'closing.periode-kerja'
    );

    const [globalRows, pwRows] = await Promise.all([
      db
        .select({
          periode: periodePenagihan.periode,
          status: periodePenagihan.status,
          jumlahSl: periodePenagihan.jumlahSl,
        })
        .from(periodePenagihan)
        .orderBy(desc(periodePenagihan.periode)),
      effectivePws === null
        ? Promise.resolve([])
        : effectivePws.length === 0
        ? Promise.resolve([])
        : db
            .select({
              periode: periodePenagihanWilayah.periode,
              status: periodePenagihanWilayah.status,
              jumlahSl: periodePenagihanWilayah.jumlahSl,
            })
            .from(periodePenagihanWilayah)
            .where(
              singlePw
                ? eq(periodePenagihanWilayah.wilayahPelayananKode, singlePw)
                : inArray(periodePenagihanWilayah.wilayahPelayananKode, effectivePws)
            )
            .orderBy(desc(periodePenagihanWilayah.periode)),
    ]);

    let daftarPeriode: Array<{
      periode: string;
      status: 'BERJALAN' | 'TERKUNCI';
      jumlahSl: number | null;
    }>;

    if (effectivePws === null) {
      daftarPeriode = globalRows.map((r) => ({
        periode: r.periode,
        status: r.status as 'BERJALAN' | 'TERKUNCI',
        jumlahSl: r.jumlahSl,
      }));
    } else if (effectivePws.length === 0) {
      daftarPeriode = [];
    } else {
      const globalMap = new Map(globalRows.map((r) => [r.periode, r]));
      const byPeriode = new Map<
        string,
        { statuses: string[]; jumlahSl: number }
      >();
      for (const r of pwRows) {
        const cur = byPeriode.get(r.periode) ?? { statuses: [], jumlahSl: 0 };
        cur.statuses.push(r.status);
        cur.jumlahSl += r.jumlahSl ?? 0;
        byPeriode.set(r.periode, cur);
      }

      if (byPeriode.size > 0) {
        daftarPeriode = Array.from(byPeriode.entries())
          .sort(([a], [b]) => b.localeCompare(a))
          .map(([periode, agg]) => {
            const g = globalMap.get(periode);
            const isLocked =
              g?.status === 'TERKUNCI' ||
              agg.statuses.every((s) => s === 'TERKUNCI');
            return {
              periode,
              status: isLocked ? 'TERKUNCI' : 'BERJALAN',
              jumlahSl: agg.jumlahSl,
            };
          });
      } else {
        // Wilayah baru yang belum punya baris di periode_penagihan_wilayah (mis. PW1 0 data)
        daftarPeriode = globalRows.map((r) => ({
          periode: r.periode,
          status: (r.status === 'TERKUNCI' ? 'TERKUNCI' : 'BERJALAN') as
            | 'BERJALAN'
            | 'TERKUNCI',
          jumlahSl: 0,
        }));
      }
    }

    const openPeriod = daftarPeriode.find((p) => p.status === 'BERJALAN');
    const latestPeriod = daftarPeriode[0]?.periode ?? '';
    const periodeAktif = openPeriod ? openPeriod.periode : latestPeriod;
    const saranPeriode = openPeriod
      ? openPeriod.periode
      : latestPeriod
        ? nextPeriode(latestPeriod)
        : '';
    const saranBulanBaru = periodeAktif ? nextPeriode(periodeAktif) : '';

    return {
      periodeAktif,
      saranPeriode,
      saranBulanBaru,
      daftarPeriode,
      // Kontrak hook usePeriodeKerja (PanelTabel Verifikasi & Modul Lain):
      periodeKerja: openPeriod ? Number(openPeriod.periode) : null,
      periode: daftarPeriode.map((d) => ({
        periode: Number(d.periode),
        terkunci: d.status === 'TERKUNCI',
      })),
      saran: saranPeriode || null,
    };
  }

  /**
   * Tahap 3: Update Zonasi & Pemetaan Rute Otomatis
   * Menetapkan ruteKode dan kelurahanKode default bagi pelanggan yang belum terpetakan,
   * serta menyelaraskan ruteKode pada tabel daftarCatat (DPM) periode berjalan.
   */
  async sinkronZonasiRute(
    periodeStr: string,
    options?: ClosingScopeOptions
  ) {
    assertPeriodeValid(periodeStr);
    const { effectivePws, pelCond, dpmCond, ruteCond } =
      this.resolveClosingScope(options, 'closing.update-zonasi');

    const [defaultRute] = await db
      .select({
        kode: ruteCater.kode,
        wilayahPelayananKode: ruteCater.wilayahPelayananKode,
      })
      .from(ruteCater)
      .where(ruteCond)
      .orderBy(asc(ruteCater.kode))
      .limit(1);

    if (!defaultRute) {
      throw new ClosingError(
        'BUSINESS_RULE',
        'Master rute pembacaan untuk wilayah ini masih kosong. Tambahkan minimal satu rute sebelum menyelaraskan zonasi; tidak ada data yang diubah.',
      );
    }

    const [defaultKelurahan] =
      effectivePws === null
        ? await db
            .select({ kode: kelurahan.kode })
            .from(kelurahan)
            .orderBy(asc(kelurahan.kode))
            .limit(1)
        : effectivePws.length === 0
        ? []
        : await db
            .select({ kode: kelurahan.kode })
            .from(kelurahan)
            .innerJoin(
              wilayahPelayananKelurahan,
              eq(wilayahPelayananKelurahan.kelurahanKode, kelurahan.kode)
            )
            .where(
              inArray(
                wilayahPelayananKelurahan.wilayahPelayananKode,
                effectivePws
              )
            )
            .orderBy(asc(kelurahan.kode))
            .limit(1);

    const fallbackRuteKode = defaultRute.kode;
    const samePwFilter = defaultRute.wilayahPelayananKode
      ? eq(pelanggan.wilayahPelayananKode, defaultRute.wilayahPelayananKode)
      : undefined;

    const { dipetakanRute, dipetakanKelurahan } = await db.transaction(async (tx) => {
      const ruteDiubah = await tx
        .update(pelanggan)
        .set({ ruteKode: fallbackRuteKode, updatedAt: new Date() })
        .where(and(isNull(pelanggan.ruteKode), pelCond, samePwFilter))
        .returning({ nolg: pelanggan.nolg });

      const kelurahanDiubah = defaultKelurahan
        ? await tx
            .update(pelanggan)
            .set({ kelurahanKode: defaultKelurahan.kode, updatedAt: new Date() })
            .where(and(isNull(pelanggan.kelurahanKode), pelCond, samePwFilter))
            .returning({ nolg: pelanggan.nolg })
        : [];

      // Sinkronkan juga DPM yang ruteKode-nya kosong (hanya jika periode belum terkunci)
      const effectivePeriode = await this.getEffectivePeriodeRow(
        periodeStr,
        effectivePws
      );

      if (effectivePeriode?.status !== 'TERKUNCI') {
        await tx
          .update(daftarCatat)
          .set({ ruteKode: fallbackRuteKode, updatedAt: new Date() })
          .where(
            and(
              eq(daftarCatat.periode, periodeStr),
              isNull(daftarCatat.ruteKode),
              dpmCond,
              defaultRute.wilayahPelayananKode
                ? eq(
                    daftarCatat.wilayahPelayananKode,
                    defaultRute.wilayahPelayananKode
                  )
                : undefined
            ),
          );
      }

      return {
        dipetakanRute: ruteDiubah.length,
        dipetakanKelurahan: kelurahanDiubah.length,
      };
    });

    return {
      periode: periodeStr,
      dipetakanRute,
      dipetakanKelurahan,
      ruteDefault: fallbackRuteKode,
      message:
        dipetakanRute === 0 && dipetakanKelurahan === 0
          ? `Seluruh pelanggan pada periode ${periodeStr} sudah memiliki zonasi kelurahan & kode rute yang valid (100% terpetakan).`
          : `Berhasil menyelaraskan zonasi: ${dipetakanRute} pelanggan dipetakan ke rute ${fallbackRuteKode} dan ${dipetakanKelurahan} pelanggan disinkronkan kelurahannya.`,
    };
  }
  /**
   * Tahap 8: Upload & Validasi Master Pelanggan
   * Memvalidasi integritas data induk pelanggan (golongan tarif, aset water meter, dan status sambungan).
   */
  async validasiUploadMasterPelanggan(
    periodeStr: string,
    csvText?: string,
    konfirmasi = false,
    options?: ClosingScopeOptions
  ) {
    if (!csvText || !konfirmasi) {
      return this.processUploadMasterPelanggan(
        periodeStr,
        csvText,
        konfirmasi,
        options
      );
    }

    assertPeriodeValid(periodeStr);
    return withPeriodeLock(
      periodeStr,
      `Penerapan master PEL periode ${periodeStr} sedang berjalan. Tunggu proses tersebut selesai sebelum mencoba lagi.`,
      () =>
        this.processUploadMasterPelanggan(
          periodeStr,
          csvText,
          konfirmasi,
          options
        ),
    );
  }

  private async processUploadMasterPelanggan(
    periodeStr: string,
    csvText?: string,
    konfirmasi = false,
    options?: ClosingScopeOptions
  ) {
    const { effectivePws, singlePw, pelCond } = this.resolveClosingScope(
      options,
      'closing.upload-master-pelanggan'
    );
    if (effectivePws !== null && effectivePws.length === 0) {
      throw new ClosingError(
        'FORBIDDEN',
        'Akun Anda belum memiliki penugasan Wilayah Pelayanan untuk memproses Master Pelanggan.'
      );
    }
    if (csvText) {
      const lines = csvText
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error('Berkas PEL tidak memiliki baris data pelanggan.');
      }

      const header = lines[0].split(';').map((v) => v.trim().toLowerCase());
      const index = (...names: string[]) => {
        for (const name of names) {
          const found = header.indexOf(name);
          if (found >= 0) return found;
        }
        return -1;
      };
      const nolgIndex = index('nolg', 'nopel', 'no pel', 'no_pel', 'nomor pelanggan');
      const required = ['thbl', 'thblcatat'];
      for (const name of required) {
        if (index(name) < 0) {
          throw new Error(`Kolom wajib '${name}' tidak ditemukan pada berkas PEL.`);
        }
      }
      if (nolgIndex < 0) {
        throw new Error("Kolom wajib 'nolg' atau 'nopel' tidak ditemukan pada berkas PEL.");
      }

      const pelRows: Array<{
        thbl: string;
        thblcatat: string;
        nolg: string;
        nama: string;
        alamat: string;
        rt: string | null;
        rw: string | null;
        tarif: string | null;
        merk: string | null;
        nometer: string | null;
        ukuran: string;
        rute: string | null;
        mutasiKode: string;
        mutasiNama: string;
        wpKode: WilayahPelayananKode | null;
      }> = [];

      const wpIndex = index('wpkode', 'wilayah_pelayanan_kode', 'pw');

      for (const line of lines.slice(1)) {
        const c = line.split(';');
        const nolg = normalizePelNolg(c[nolgIndex] ?? '');
        if (!nolg) continue;

        const sizeCode = (c[index('kd_ukmeter')] ?? '').trim().toUpperCase();
        const sizeMap: Record<string, string> = {
          A: '1/2', B: '3/4', C: '1', D: '1 1/2', E: '2', F: '3', G: '4',
        };
        const ukuran = sizeMap[sizeCode] ?? (
          ['1/2', '3/4', '1', '1 1/2', '2', '3', '4'].includes(sizeCode)
            ? sizeCode
            : '1/2'
        );
        const csvWp =
          wpIndex >= 0
            ? normalizeWilayahPelayananKode((c[wpIndex] ?? '').trim())
            : null;

        pelRows.push({
          thbl: (c[index('thbl')] ?? '').trim(),
          thblcatat: (c[index('thblcatat')] ?? '').trim(),
          nolg,
          nama: (c[index('nama')] ?? '').trim() || 'Pelanggan',
          alamat: (c[index('almt')] ?? c[index('alamat')] ?? '').trim() || '-',
          rt: (c[index('rt')] ?? '').trim() || null,
          rw: (c[index('rw')] ?? '').trim() || null,
          tarif: (c[index('kd_goltarif')] ?? '').trim().toUpperCase() || null,
          merk: (c[index('kd_merkmeter')] ?? '').trim() || null,
          nometer: (c[index('nometer')] ?? '').trim() || null,
          ukuran,
          // PEL menyediakan wildist/seksi, bukan kode rute cater.
          // Nilai tersebut tidak boleh dimasukkan ke pelanggan.ruteKode karena
          // dapat melanggar foreign key dan tidak setara dengan kode rute DPM.
          rute: null,
          mutasiKode: (c[index('mutasikode')] ?? '').trim(),
          mutasiNama: (c[index('mutasinama')] ?? '').trim(),
          wpKode: csvWp ?? singlePw,
        });
      }

      const uniqueRows = new Map(pelRows.map((row) => [row.nolg, row]));
      const targetRows = [...uniqueRows.values()];
      if (targetRows.length === 0) {
        throw new Error('Tidak ada NOLG valid pada berkas PEL.');
      }

      const periodeSources = targetRows.map((row) => row.thbl).filter(Boolean);
      const periodeTargets = targetRows.map((row) => row.thblcatat).filter(Boolean);
      const sumberPel = periodeSources[0];
      const periodeTarget = periodeTargets[0];
      if (
        periodeSources.some((value) => value !== sumberPel) ||
        periodeTargets.some((value) => value !== periodeTarget)
      ) {
        throw new Error('Berkas PEL mengandung THBL atau THBLCATAT yang tidak seragam.');
      }
      if (sumberPel !== periodeStr) {
        throw new Error(`Berkas PEL untuk THBL ${sumberPel}, tetapi periode closing ${periodeStr}.`);
      }

      const pelSet = new Set(targetRows.map((row) => row.nolg));
      const detectedCsvPws = Array.from(
        new Set(
          targetRows
            .map((r) => r.wpKode)
            .filter((pw): pw is WilayahPelayananKode => Boolean(pw))
        )
      );
      for (const pwKode of detectedCsvPws) {
        assertScopedRecordAccess(
          options?.scope,
          pwKode,
          `Berkas PEL Wilayah ${pwKode}`,
          'closing.upload-pel.csv-pw'
        );
        assertRecordWithinWilayahFilter(
          effectivePws,
          pwKode,
          `Berkas PEL Wilayah ${pwKode}`
        );
      }

      const pelEffectivePws =
        detectedCsvPws.length > 0 ? detectedCsvPws : effectivePws;
      const pelScopedCond = buildDrizzleWilayahCondition(
        pelanggan.wilayahPelayananKode,
        pelEffectivePws
      );
      const dpmScopedCond = buildDrizzleWilayahCondition(
        daftarCatat.wilayahPelayananKode,
        pelEffectivePws
      );

      const masterRows = await db
        .select({
          nolg: pelanggan.nolg,
          nama: pelanggan.nama,
          alamat: pelanggan.alamat,
          status: pelanggan.status,
          ruteKode: pelanggan.ruteKode,
          noUrutRute: pelanggan.noUrutRute,
          wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        })
        .from(pelanggan)
        .where(pelScopedCond);
      const masterSet = new Set(masterRows.map((row) => row.nolg));
      const masterByNolg = new Map(masterRows.map((row) => [row.nolg, row]));
      const masterStatusMap = new Map(masterRows.map((row) => [row.nolg, row.status]));
      const masterNotInPel = masterRows.filter((row) => !pelSet.has(row.nolg));
      const masterNotInPelNolgs = masterNotInPel.map((row) => row.nolg);

      const tambah = targetRows.filter((row) => !masterSet.has(row.nolg)).length;
      const kurang = masterNotInPel.length;
      const daftarTidakAdaDiPel = masterNotInPel.map(({ nolg, nama, alamat, status }) => ({
        nolg,
        nama,
        alamat,
        status,
      }));
      const perubahanStatus = targetRows.filter((row) => {
        const existing = masterStatusMap.get(row.nolg);
        if (!existing) return false;
        const next =
          row.mutasiNama.toUpperCase() === 'TUTUPAN PS'
            ? 'TUTUPAN PS'
            : 'PELANGGAN AKTIF';
        return existing !== next;
      }).length;

      if (!konfirmasi) {
        return {
          periode: periodeStr,
          periodeTarget,
          mode: 'PRATINJAU',
          totalPel: targetRows.length,
          totalAktifPel: targetRows.filter((row) =>
            row.mutasiNama.toUpperCase() !== 'TUTUPAN PS'
          ).length,
          tutupanPs: targetRows.filter((row) =>
            row.mutasiNama.toUpperCase() === 'TUTUPAN PS'
          ).length,
          daftarTargetPel: targetRows.map((row) => {
            const existing = masterByNolg.get(row.nolg);
            return {
              nolg: row.nolg,
              nama: row.nama,
              alamat: row.alamat,
              ruteKode: existing?.ruteKode ?? null,
              noUrutRute: existing?.noUrutRute ?? 0,
              statusTarget:
                row.mutasiNama.toUpperCase() === 'TUTUPAN PS'
                  ? 'TUTUPAN PS'
                  : 'PELANGGAN AKTIF',
            };
          }),
          tambah,
          kurang,
          perubahanStatus,
          duplikat: pelRows.length - targetRows.length,
          daftarTidakAdaDiPel,
          message: `Pratinjau PEL ${periodeStr}: ${targetRows.length} rekening akan menjadi DPM dan ditagihkan pada N+1, termasuk ${targetRows.filter((row) => row.mutasiNama.toUpperCase() === 'TUTUPAN PS').length} Tutupan PS. ${kurang} pelanggan master yang tidak ada di PEL akan diubah menjadi NON AKTIF mulai ${periodeTarget} dan tidak masuk DPM/tagihan N+1 setelah konfirmasi. Periode sumber ${periodeStr} harus sudah terkunci sehingga tagihan bulan ini tidak berubah.`,
        };
      }

      const [periodeSumber, periodeBerikutnya] = await Promise.all([
        this.getEffectivePeriodeRow(periodeStr, pelEffectivePws),
        this.getEffectivePeriodeRow(periodeTarget, pelEffectivePws),
      ]);
      if (periodeSumber?.status !== 'TERKUNCI') {
        throw new Error(
          `PEL belum diterapkan. Kunci periode sumber ${periodeStr} terlebih dahulu; master dan DPM belum diubah.`
        );
      }
      if (periodeBerikutnya?.status === 'TERKUNCI') {
        throw new Error(
          `PEL belum diterapkan. Periode target ${periodeTarget} sudah terkunci; master dan DPM belum diubah.`
        );
      }

      const tarifSet = new Set(
        (await db.select({ kode: golonganTarif.kode }).from(golonganTarif))
          .map((row) => row.kode)
      );
      const tarifTidakValid = [...new Set(
        targetRows
          .map((row) => row.tarif)
          .filter((tarif): tarif is string => Boolean(tarif))
          .filter((tarif) => !tarifSet.has(tarif))
      )];
      if (tarifTidakValid.length > 0) {
        throw new Error(
          `Golongan tarif PEL belum ada di master aplikasi: ${tarifTidakValid.join(', ')}. Sinkronkan tarif terlebih dahulu.`
        );
      }

      const BATCH_SIZE = 500;
      const meterRows = new Map(
        targetRows
          .filter((row) => row.nometer)
          .map((row) => [
            row.nometer!,
            {
              noMeter: row.nometer!,
              merk: row.merk,
              ukuran: row.ukuran,
            },
          ])
      );

      await db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL lock_timeout = '5s'`);
        await tx.execute(sql`SET LOCAL statement_timeout = '180s'`);

        const meters = [...meterRows.values()];
        for (let i = 0; i < meters.length; i += BATCH_SIZE) {
          await tx
            .insert(waterMeter)
            .values(meters.slice(i, i + BATCH_SIZE))
            .onConflictDoNothing({
              target: waterMeter.noMeter,
            });
        }

        for (let i = 0; i < targetRows.length; i += BATCH_SIZE) {
          const batch = targetRows.slice(i, i + BATCH_SIZE).map((row) => {
            const existing = masterByNolg.get(row.nolg);
            const resolvedPw =
              row.wpKode ??
              normalizeWilayahPelayananKode(existing?.wilayahPelayananKode) ??
              singlePw ??
              null;
            const status =
              row.mutasiNama.toUpperCase() === 'TUTUPAN PS'
                ? 'TUTUPAN PS'
                : 'PELANGGAN AKTIF';
            return {
              nolg: row.nolg,
              nama: row.nama,
              alamat: row.alamat,
              rt: row.rt,
              rw: row.rw,
              tarifKode: row.tarif,
              ruteKode: row.rute,
              wilayahPelayananKode: resolvedPw,
              noMeter: row.nometer,
              noMeterAsli: row.nometer,
              ukuranMeter: row.ukuran,
              merkMeter: row.merk,
              status,
            };
          });

          await tx
            .insert(pelanggan)
            .values(batch)
            .onConflictDoUpdate({
              target: pelanggan.nolg,
              set: {
                nama: sql`EXCLUDED.nama`,
                alamat: sql`EXCLUDED.alamat`,
                rt: sql`EXCLUDED.rt`,
                rw: sql`EXCLUDED.rw`,
                tarifKode: sql`EXCLUDED.tarif_kode`,
                wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${pelanggan.wilayahPelayananKode})`,
                noMeter: sql`EXCLUDED.no_meter`,
                noMeterAsli: sql`EXCLUDED.no_meter_asli`,
                ukuranMeter: sql`EXCLUDED.ukuran_meter`,
                merkMeter: sql`EXCLUDED.merk_meter`,
                status: sql`EXCLUDED.status`,
                updatedAt: new Date(),
              },
            });
        }

        for (let i = 0; i < masterNotInPel.length; i += BATCH_SIZE) {
          await tx
            .update(pelanggan)
            .set({ status: 'NON AKTIF', updatedAt: new Date() })
            .where(inArray(pelanggan.nolg, masterNotInPelNolgs.slice(i, i + BATCH_SIZE)));
        }

        if (pelEffectivePws && pelEffectivePws.length === 1) {
          await carryForwardPeriode(
            {
              periodeLalu: sumberPel,
              periodeBaru: periodeTarget,
              userId: null,
              includeOnlyNolgs: pelSet,
              wilayahPelayananKode: pelEffectivePws[0],
            },
            tx
          );
        } else if (pelEffectivePws && pelEffectivePws.length > 1) {
          for (const pwKode of pelEffectivePws) {
            await carryForwardPeriode(
              {
                periodeLalu: sumberPel,
                periodeBaru: periodeTarget,
                userId: null,
                includeOnlyNolgs: pelSet,
                wilayahPelayananKode: pwKode,
              },
              tx
            );
          }
        } else {
          await carryForwardPeriode(
            {
              periodeLalu: sumberPel,
              periodeBaru: periodeTarget,
              userId: null,
              includeOnlyNolgs: pelSet,
            },
            tx
          );
        }

        const nowPel = new Date();
        if (pelEffectivePws && pelEffectivePws.length > 0) {
          await tx
            .update(periodePenagihanWilayah)
            .set({
              masterPelUploadedAt: nowPel,
              masterPelConfirmedAt: nowPel,
              masterPelTarget: periodeTarget,
              updatedAt: nowPel,
            })
            .where(
              and(
                eq(periodePenagihanWilayah.periode, periodeStr),
                inArray(
                  periodePenagihanWilayah.wilayahPelayananKode,
                  pelEffectivePws
                )
              )
            );
        }

        if (pelEffectivePws === null || pelEffectivePws.length === 1) {
          await tx
            .update(periodePenagihan)
            .set({
              masterPelUploadedAt: nowPel,
              masterPelConfirmedAt: nowPel,
              masterPelTarget: periodeTarget,
              updatedAt: nowPel,
            })
            .where(eq(periodePenagihan.periode, periodeStr));
        }

        const dpmTargetRows = await tx
          .select({ nolg: daftarCatat.nolg })
          .from(daftarCatat)
          .where(and(eq(daftarCatat.periode, periodeTarget), dpmScopedCond));
        const extraNolgs = dpmTargetRows
          .map((row) => row.nolg)
          .filter((nolg) => !pelSet.has(nolg));
        if (extraNolgs.length > 0) {
          await tx
            .delete(daftarCatat)
            .where(and(
              eq(daftarCatat.periode, periodeTarget),
              inArray(daftarCatat.nolg, extraNolgs),
              dpmScopedCond
            ));
        }

        if (pelEffectivePws && pelEffectivePws.length > 0) {
          for (const pwKode of pelEffectivePws) {
            const [pwDpmCount] = await tx
              .select({ total: sql<number>`count(*)::int` })
              .from(daftarCatat)
              .where(
                and(
                  eq(daftarCatat.periode, periodeTarget),
                  eq(daftarCatat.wilayahPelayananKode, pwKode)
                )
              );
            await tx
              .update(periodePenagihanWilayah)
              .set({ jumlahSl: pwDpmCount?.total ?? 0, updatedAt: nowPel })
              .where(
                and(
                  eq(periodePenagihanWilayah.periode, periodeTarget),
                  eq(periodePenagihanWilayah.wilayahPelayananKode, pwKode)
                )
              );
          }
        }

        const [dpmCount] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(daftarCatat)
          .where(eq(daftarCatat.periode, periodeTarget));
        await tx
          .update(periodePenagihan)
          .set({ jumlahSl: dpmCount?.total ?? 0, updatedAt: nowPel })
          .where(eq(periodePenagihan.periode, periodeTarget));
      });

      return {
        periode: periodeStr,
        periodeTarget,
        mode: 'DIKONFIRMASI',
        totalPel: targetRows.length,
        totalAktifPel: targetRows.filter((row) =>
          row.mutasiNama.toUpperCase() !== 'TUTUPAN PS'
        ).length,
        tutupanPs: targetRows.filter((row) =>
          row.mutasiNama.toUpperCase() === 'TUTUPAN PS'
        ).length,
        tambah,
        kurang,
        perubahanStatus,
        duplikat: pelRows.length - targetRows.length,
        daftarTidakAdaDiPel,
        message: `Master PEL ${periodeStr} dikonfirmasi untuk jadwal ${periodeTarget}. ${targetRows.length} rekening, termasuk Tutupan PS, menjadi target DPM dan tagihan; ${kurang} pelanggan yang tidak ada di PEL diubah menjadi NON AKTIF mulai ${periodeTarget}. Tagihan periode sumber ${periodeStr} tidak diubah.`,
      };
    }
    const [defaultTarif] = await db
      .select({ kode: golonganTarif.kode })
      .from(golonganTarif)
      .orderBy(asc(golonganTarif.kode))
      .limit(1);

    const fallbackTarif = defaultTarif?.kode ?? '2A2';

    const [anomaliCounts] = await db
      .select({
        total: sql<number>`count(*)::int`,
        tanpaTarif: sql<number>`count(case when ${pelanggan.tarifKode} is null then 1 end)::int`,
        tanpaMeter: sql<number>`count(case when ${pelanggan.noMeter} is null then 1 end)::int`,
      })
      .from(pelanggan)
      .where(pelCond);

    const jmlTanpaTarif = anomaliCounts?.tanpaTarif ?? 0;

    if (jmlTanpaTarif > 0 && defaultTarif) {
      await db
        .update(pelanggan)
        .set({
          tarifKode: fallbackTarif,
          updatedAt: new Date(),
        })
        .where(and(isNull(pelanggan.tarifKode), pelCond));
    }

    return {
      periode: periodeStr,
      totalMaster: anomaliCounts?.total ?? 0,
      dinormalisasiTarif: jmlTanpaTarif,
      tanpaMeter: anomaliCounts?.tanpaMeter ?? 0,
      message: `Sinkronisasi & validasi Master Pelanggan selesai: ${(anomaliCounts?.total ?? 0).toLocaleString('id-ID')} sambungan aktif terverifikasi (${jmlTanpaTarif} golongan tarif dinormalisasi).`,
    };
  }

  /**
   * Tahap 9: Sync Pelanggan Baru ke Rute DPM
   * Menemukan pelanggan yang belum masuk ke daftarCatat (DPM) pada periode target.
   * DICABUT hanya ditambahkan jika sudah memiliki bacaan pada periode tersebut.
   */
  async syncPelangganBaruKeDpm(
    periodeStr: string,
    options?: ClosingScopeOptions
  ) {
    const { effectivePws, singlePw, pelCond, dpmCond, caterCond } =
      this.resolveClosingScope(options, 'closing.sync-pelanggan-baru');

    const [pelSourceGlobal, pelSourcePw] = await Promise.all([
      effectivePws === null
        ? db
            .select({ periode: periodePenagihan.periode })
            .from(periodePenagihan)
            .where(
              and(
                eq(periodePenagihan.masterPelTarget, periodeStr),
                sql`${periodePenagihan.masterPelConfirmedAt} IS NOT NULL`,
              )
            )
            .limit(1)
            .then((rows) => rows[0])
        : Promise.resolve(undefined),
      singlePw
        ? db
            .select({ periode: periodePenagihanWilayah.periode })
            .from(periodePenagihanWilayah)
            .where(
              and(
                eq(periodePenagihanWilayah.wilayahPelayananKode, singlePw),
                eq(periodePenagihanWilayah.masterPelTarget, periodeStr),
                sql`${periodePenagihanWilayah.masterPelConfirmedAt} IS NOT NULL`,
              )
            )
            .limit(1)
            .then((rows) => rows[0])
        : Promise.resolve(undefined),
    ]);
    const pelSource = pelSourcePw ?? pelSourceGlobal;
    if (pelSource) {
      throw new Error(
        `Roster DPM ${periodeStr} sudah ditetapkan oleh PEL ${pelSource.periode}. Penambahan rekening harus melalui pratinjau dan konfirmasi ulang PEL, bukan sinkronisasi PBPK umum.`
      );
    }

    const periodeRow = await this.getEffectivePeriodeRow(
      periodeStr,
      effectivePws
    );

    if (periodeRow?.status === 'TERKUNCI') {
      throw new Error(
        `Periode ${periodeStr}${singlePw ? ` (${singlePw})` : ''} sudah terkunci. Sinkronisasi pelanggan baru hanya dapat dijalankan pada jadwal periode yang sedang BERJALAN (mis. ${nextPeriode(periodeStr)}).`
      );
    }

    const allPelanggan = await db
      .select({
        nolg: pelanggan.nolg,
        status: pelanggan.status,
        ruteKode: pelanggan.ruteKode,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        noUrutRute: pelanggan.noUrutRute,
        pencatatDefault: ruteCater.pencatatDefault,
      })
      .from(pelanggan)
      .leftJoin(ruteCater, eq(pelanggan.ruteKode, ruteCater.kode))
      .where(pelCond);

    const existingDpm = await db
      .select({ nolg: daftarCatat.nolg })
      .from(daftarCatat)
      .where(and(eq(daftarCatat.periode, periodeStr), dpmCond));

    const existingReadings = await db
      .select({
        nolg: caterBacaMeter.nolg,
        stml: caterBacaMeter.stml,
        pakaiLalu: caterBacaMeter.pakaiLalu,
        petugasId: caterBacaMeter.petugasId,
        tglCatat: caterBacaMeter.tglCatat,
        sumberCatat: caterBacaMeter.sumberCatat,
      })
      .from(caterBacaMeter)
      .where(and(eq(caterBacaMeter.thbl, periodeStr), caterCond));

    const mapReading = new Map(existingReadings.map((r) => [r.nolg, r]));
    const setDpm = new Set(existingDpm.map((d) => d.nolg));
    const belumMasukDpm = allPelanggan.filter((p) => {
      if (setDpm.has(p.nolg)) return false;
      const status = p.status.trim().toUpperCase();
      if (status === 'DICABUT') return mapReading.has(p.nolg);
      return !['NON AKTIF', 'NON AKTIF (R)'].includes(status);
    });

    let diinjeksi = 0;

    if (belumMasukDpm.length > 0) {
      await db.transaction(async (tx) => {
        for (let i = 0; i < belumMasukDpm.length; i += UKURAN_BATCH) {
          const batch = belumMasukDpm.slice(i, i + UKURAN_BATCH);
          const rows = batch.map((p, idx) => {
            const rd = mapReading.get(p.nolg);
            return {
              id: `dpm-${periodeStr}-${p.nolg}`,
              periode: periodeStr,
              nolg: p.nolg,
              ruteKode: p.ruteKode,
              wilayahPelayananKode: p.wilayahPelayananKode,
              petugasId: rd?.petugasId ?? p.pencatatDefault ?? null,
              urutan: p.noUrutRute && p.noUrutRute > 0 ? p.noUrutRute : idx + 1,
              standAwal: rd ? String(rd.stml ?? '0') : '0',
              pakaiLalu: rd?.pakaiLalu ? String(rd.pakaiLalu) : '0',
              sumber: 'PBPK',
              status: rd ? 'DICATAT' : 'BELUM_DICATAT',
              selesaiAt: rd?.tglCatat ?? null,
              catatan: rd
                ? `Disinkronkan dari bacaan ${rd.sumberCatat} periode ${periodeStr}`
                : null,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
          });

          await tx
            .insert(daftarCatat)
            .values(rows)
            .onConflictDoNothing({
              target: [daftarCatat.periode, daftarCatat.nolg],
            });

          diinjeksi += rows.length;
        }
      });
    }

    return {
      periode: periodeStr,
      totalMaster: allPelanggan.length,
      sudahDiDpm: setDpm.size,
      diinjeksiBaru: diinjeksi,
      message:
        diinjeksi === 0
          ? `Seluruh ${allPelanggan.length.toLocaleString('id-ID')} pelanggan aktif sudah terdaftar di DPM periode ${periodeStr} (0 selisih).`
          : `Berhasil menyinkronkan dan menginjeksi ${diinjeksi.toLocaleString('id-ID')} pelanggan baru ke rute DPM periode ${periodeStr}.`,
    };
  }

  /**
   * Tahap 10: Update Data Pelanggan (Sequencing Nomor Urut Rute)
   * Menormalisasi nomor urut rute (noUrutRute) pelanggan yang masih bernilai null atau <= 0
   * agar berurutan rapi di setiap rute baca meter.
   */
  async sequencingUrutanPelanggan(
    periodeStr: string,
    options?: ClosingScopeOptions
  ) {
    const { effectivePws, pelCond } = this.resolveClosingScope(
      options,
      'closing.sequencing-pelanggan'
    );
    const rawPelPwClause = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws
    );
    const rawDpmPwClause = buildRawSqlWilayahCondition(
      sql`dc.wilayah_pelayanan_kode`,
      effectivePws
    );

    const [countsBefore] = await db
      .select({
        total: sql<number>`count(*)::int`,
        tanpaUrutan: sql<number>`count(case when ${pelanggan.noUrutRute} is null or ${pelanggan.noUrutRute} <= 0 then 1 end)::int`,
      })
      .from(pelanggan)
      .where(pelCond);

    const perluUpdate = countsBefore?.tanpaUrutan ?? 0;

    // Gunakan window function row_number() per rute_kode untuk menormalisasi nomor urut yang kosong/0
    if (perluUpdate > 0) {
      await db.execute(sql`
        WITH ranked AS (
          SELECT nolg, ROW_NUMBER() OVER (PARTITION BY coalesce(rute_kode, 'DEFAULT') ORDER BY nolg ASC)::int AS seq_num
          FROM pelanggan
          WHERE ${rawPelPwClause}
        )
        UPDATE pelanggan AS p
        SET no_urut_rute = ranked.seq_num,
            updated_at = NOW()
        FROM ranked
        WHERE p.nolg = ranked.nolg
          AND (p.no_urut_rute IS NULL OR p.no_urut_rute <= 0)
      `);
    }

    // Sinkronkan urutan pada daftarCatat periode ini jika urutan <= 0 dan periode belum terkunci
    const periodeRow = await this.getEffectivePeriodeRow(
      periodeStr,
      effectivePws
    );

    if (periodeRow?.status !== 'TERKUNCI') {
      await db.execute(sql`
        UPDATE daftar_catat AS dc
        SET urutan = COALESCE(p.no_urut_rute, 1),
            updated_at = NOW()
        FROM pelanggan AS p
        WHERE dc.nolg = p.nolg
          AND dc.periode = ${periodeStr}
          AND dc.urutan <= 0
          AND ${rawDpmPwClause}
          AND NOT EXISTS (
            SELECT 1 FROM periode_penagihan_wilayah ppw
            WHERE ppw.periode = ${periodeStr}
              AND ppw.wilayah_pelayanan_kode = dc.wilayah_pelayanan_kode
              AND ppw.status = 'TERKUNCI'
          )
      `);
    }

    return {
      periode: periodeStr,
      totalPelanggan: countsBefore?.total ?? 0,
      diurutkan: perluUpdate,
      message:
        perluUpdate === 0
          ? `Sequencing rute pelanggan periode ${periodeStr} sudah teratur 100% (${(countsBefore?.total ?? 0).toLocaleString('id-ID')} SL berurutan).`
          : `Berhasil menormalisasi urutan baca (sequencing) untuk ${perluUpdate.toLocaleString('id-ID')} pelanggan pada rute periode ${periodeStr}.`,
    };
  }
}

export const closingService = new ClosingService();

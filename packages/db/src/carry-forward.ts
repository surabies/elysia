import { eq, and, sql, asc, desc } from 'drizzle-orm';
import { db } from './client';
import {
  periodePenagihan,
  periodePenagihanWilayah,
  daftarCatat,
  pelanggan,
  caterBacaMeter,
  ruteCater,
  masterKondisiCatat,
  riwayatPemakaianHistoris,
  riwayatRNomor,
  type ModeHitungKondisi,
} from './schema';
import type { WilayahPelayananKode } from '@cater/types';

const UKURAN_BATCH = 1000;
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type CarryForwardDatabase = typeof db | DbTransaction;

export interface KondisiRowLookup {
  kodeTmss: string;
  nama: string;
  modeHitung: string;
}

export interface ResolvedKondisiPriority {
  kodeTmss: string;
  ketCatat: string;
  modeHitung: string;
  isMismatch: boolean;
  auditNote: string | null;
}

/**
 * Resolusi kondisi catat ketika kode (Kd_kel / tmss) dan nama (Nm_Kel / ketcatat) tidak sinkron.
 * Aturan Bisnis Resmi:
 * - Gunakan prioritas kondisi non-Normal (jika salah satu kode/nama menunjuk Normal dan yang lain non-Normal, pilih non-Normal).
 * - Catat perbedaan aslinya di catatan bacaan untuk keperluan audit.
 */
export function resolveKondisiCatatWithPriority(
  rawKode: string | null | undefined,
  rawNama: string | null | undefined,
  kondisiRows: KondisiRowLookup[]
): ResolvedKondisiPriority {
  const byKode = new Map<string, KondisiRowLookup>();
  const byNama = new Map<string, KondisiRowLookup>();

  for (const k of kondisiRows) {
    byKode.set(k.kodeTmss.trim(), k);
    byNama.set(k.nama.trim().toUpperCase(), k);
  }

  const ALIAS_NAMA_KE_KODE: Record<string, string> = {
    'RUMAH KOSONG': 'R',
    'RUMAH_KOSONG': 'R',
    'RMH/TANAH KSG': 'R',
    'MATI ADA AIR': '7',
    'METER_MATI_ADA_AIR': '7',
    'METER MATI AIR ADA': '7',
    'DICABUT': 'D',
    'DI CABUT': 'D',
    'DI_CABUT': 'D',
    'METER DALAM AIR': 'AA',
    'METER_DALAM_AIR': 'AA',
    'STAND_TEMPEL': 'N',
    'STAND_KONSUMEN': 'Z',
    'TIDAK_DIPAKAI': 'H',
    'TIDAK_ADA_AIR': '8',
    'METER_RUSAK': 'O',
    'METER_MUNDUR': 'F',
    'METER_TERBALIK': 'T',
    'LOS_METER': '9',
    'ADA_ANJING': 'Q',
    'MUDA_KEMBALI': 'U',
    'REV_PENCATAT': 'P',
    'REVISI PENCATAT': 'P',
  };

  const kodeTrim = (rawKode ?? '').trim();
  const namaTrim = (rawNama ?? '').trim();
  const namaUpper = namaTrim.toUpperCase();

  const fromKode =
    byKode.get(kodeTrim) ??
    (kodeTrim === '' ? byKode.get('-') ?? byKode.get(' ') : undefined);
  const fromNama = namaUpper
    ? byNama.get(namaUpper) ??
      (ALIAS_NAMA_KE_KODE[namaUpper]
        ? byKode.get(ALIAS_NAMA_KE_KODE[namaUpper]!)
        : undefined)
    : undefined;

  const isNormal = (item?: KondisiRowLookup) =>
    !item ||
    item.nama.trim().toUpperCase() === 'NORMAL' ||
    item.kodeTmss.trim() === '' ||
    item.kodeTmss.trim() === '-';

  if (fromKode && fromNama) {
    if (fromKode.nama.trim().toUpperCase() === fromNama.nama.trim().toUpperCase()) {
      return {
        kodeTmss: fromKode.kodeTmss,
        ketCatat: fromKode.nama,
        modeHitung: fromKode.modeHitung as ModeHitungKondisi,
        isMismatch: false,
        auditNote: null,
      };
    }

    const kodeIsNormal = isNormal(fromKode);
    const namaIsNormal = isNormal(fromNama);
    // Prioritaskan kondisi non-Normal
    const chosen = !namaIsNormal ? fromNama : !kodeIsNormal ? fromKode : fromNama;

    return {
      kodeTmss: chosen.kodeTmss,
      ketCatat: chosen.nama,
      modeHitung: chosen.modeHitung as ModeHitungKondisi,
      isMismatch: true,
      auditNote: `[AUDIT_KONDISI] Kode '${kodeTrim || ' '}' (${fromKode.nama}) != Nama '${namaTrim}' (${fromNama.nama}); diprioritaskan kondisi non-Normal '${chosen.kodeTmss.trim() || '-'} | ${chosen.nama}'`,
    };
  }

  const fallback = fromNama ?? fromKode;
  if (fallback) {
    return {
      kodeTmss: fallback.kodeTmss,
      ketCatat: fallback.nama,
      modeHitung: fallback.modeHitung as ModeHitungKondisi,
      isMismatch: false,
      auditNote: null,
    };
  }

  return {
    kodeTmss: kodeTrim || '-',
    ketCatat: namaTrim || 'Normal',
    modeHitung: 'SELISIH_FISIK',
    isMismatch: false,
    auditNote: null,
  };
}

/**
 * Menghitung periode berikutnya (N+1) dari string YYYYMM secara dinamis & aman lintas tahun
 * Contoh: '202610' -> '202611', '202612' -> '202701'
 */
export function nextPeriode(thbl: string): string {
  if (!thbl || thbl.length !== 6) {
    throw new Error(`Format periode THBL tidak valid: '${thbl}' (harus YYYYMM).`);
  }
  const year = parseInt(thbl.slice(0, 4), 10);
  const month = parseInt(thbl.slice(4, 6), 10);
  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    throw new Error(`Nilai tahun/bulan periode tidak valid: '${thbl}'.`);
  }
  if (month === 12) {
    return `${year + 1}01`;
  }
  return `${year}${String(month + 1).padStart(2, '0')}`;
}

/**
 * Menghitung periode sebelumnya (N-1) dari string YYYYMM secara dinamis & aman lintas tahun
 * Contoh: '202611' -> '202610', '202701' -> '202612'
 */
export function prevPeriode(thbl: string): string {
  if (!thbl || thbl.length !== 6) {
    throw new Error(`Format periode THBL tidak valid: '${thbl}' (harus YYYYMM).`);
  }
  const year = parseInt(thbl.slice(0, 4), 10);
  const month = parseInt(thbl.slice(4, 6), 10);
  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    throw new Error(`Nilai tahun/bulan periode tidak valid: '${thbl}'.`);
  }
  if (month === 1) {
    return `${year - 1}12`;
  }
  return `${year}${String(month - 1).padStart(2, '0')}`;
}

/**
 * Mengambil periode aktif (status = 'BERJALAN') dari database (tanpa hardcode bulan/tahun).
 * Jika semua periode berstatus 'TERKUNCI', mengembalikan periode terbaru di tabel periode_penagihan.
 */
export async function getActivePeriode(
  database: typeof db = db,
  wilayahPelayananKode?: WilayahPelayananKode | null
): Promise<string> {
  if (wilayahPelayananKode) {
    const [pwBerjalan] = await database
      .select({ periode: periodePenagihanWilayah.periode })
      .from(periodePenagihanWilayah)
      .where(
        and(
          eq(periodePenagihanWilayah.wilayahPelayananKode, wilayahPelayananKode),
          eq(periodePenagihanWilayah.status, 'BERJALAN')
        )
      )
      .orderBy(desc(periodePenagihanWilayah.periode))
      .limit(1);

    if (pwBerjalan?.periode) {
      return pwBerjalan.periode;
    }

    const [pwTerbaru] = await database
      .select({ periode: periodePenagihanWilayah.periode })
      .from(periodePenagihanWilayah)
      .where(eq(periodePenagihanWilayah.wilayahPelayananKode, wilayahPelayananKode))
      .orderBy(desc(periodePenagihanWilayah.periode))
      .limit(1);

    if (pwTerbaru?.periode) {
      return pwTerbaru.periode;
    }
  }

  const [berjalan] = await database
    .select({ periode: periodePenagihan.periode })
    .from(periodePenagihan)
    .where(eq(periodePenagihan.status, 'BERJALAN'))
    .orderBy(desc(periodePenagihan.periode))
    .limit(1);

  if (berjalan?.periode) {
    return berjalan.periode;
  }

  const [terbaru] = await database
    .select({ periode: periodePenagihan.periode })
    .from(periodePenagihan)
    .orderBy(desc(periodePenagihan.periode))
    .limit(1);

  if (terbaru?.periode) {
    return terbaru.periode;
  }

  const [fromDpm] = await database
    .select({ periode: sql<string>`max(${daftarCatat.periode})` })
    .from(daftarCatat);

  if (fromDpm?.periode) {
    return fromDpm.periode;
  }

  const [fromCater] = await database
    .select({ periode: sql<string>`max(${caterBacaMeter.thbl})` })
    .from(caterBacaMeter);

  if (fromCater?.periode) {
    return fromCater.periode;
  }

  const now = new Date();
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Mengambil periode terkunci (closed) terakhir dari database
 */
export async function getLastClosedPeriode(
  database: typeof db = db,
  wilayahPelayananKode?: WilayahPelayananKode | null
): Promise<string> {
  if (wilayahPelayananKode) {
    const [pwTerkunci] = await database
      .select({ periode: periodePenagihanWilayah.periode })
      .from(periodePenagihanWilayah)
      .where(
        and(
          eq(periodePenagihanWilayah.wilayahPelayananKode, wilayahPelayananKode),
          eq(periodePenagihanWilayah.status, 'TERKUNCI')
        )
      )
      .orderBy(desc(periodePenagihanWilayah.periode))
      .limit(1);

    if (pwTerkunci?.periode) {
      return pwTerkunci.periode;
    }
  }

  const [terkunci] = await database
    .select({ periode: periodePenagihan.periode })
    .from(periodePenagihan)
    .where(eq(periodePenagihan.status, 'TERKUNCI'))
    .orderBy(desc(periodePenagihan.periode))
    .limit(1);

  if (terkunci?.periode) {
    return terkunci.periode;
  }

  const active = await getActivePeriode(database);
  return prevPeriode(active);
}

export interface CarryForwardPeriodeInput {
  periodeLalu: string;
  periodeBaru: string;
  userId?: string | null;
  includeOnlyNolgs?: ReadonlySet<string>;
  wilayahPelayananKode?: WilayahPelayananKode | null;
}

export interface CarryForwardEligibilityInput {
  status: string;
  hasFinalRNomor: boolean;
  hasRNomorTarget: boolean;
  isIncludedByConfirmedPel?: boolean;
}

const NONAKTIF_MASTER_STATUSES = new Set([
  'DICABUT',
  'NON AKTIF',
  'NON AKTIF (R)',
  'MENUNGGU KONFIRMASI PEMUTUSAN',
]);

export function isIncludedInCarryForward({
  status,
  hasFinalRNomor,
  hasRNomorTarget,
  isIncludedByConfirmedPel = false,
}: CarryForwardEligibilityInput): boolean {
  if (isIncludedByConfirmedPel || hasRNomorTarget) return true;
  if (hasFinalRNomor) return false;
  return !NONAKTIF_MASTER_STATUSES.has(status.trim().toUpperCase());
}

export interface RouteReadingOrderCandidate {
  nolg: string;
  ruteKode: string | null;
  urutanSaatIni: number | null;
  tglCatatSebelumnya: Date | null;
  ruteCatatSebelumnya: string | null;
}

export function rankRouteReadingOrder(
  candidates: RouteReadingOrderCandidate[],
): Map<string, number> {
  const grouped = new Map<string | null, RouteReadingOrderCandidate[]>();
  for (const candidate of candidates) {
    const routeCandidates = grouped.get(candidate.ruteKode) ?? [];
    routeCandidates.push(candidate);
    grouped.set(candidate.ruteKode, routeCandidates);
  }

  const ranks = new Map<string, number>();
  for (const routeCandidates of grouped.values()) {
    const hasHistory = (candidate: RouteReadingOrderCandidate) =>
      candidate.ruteKode !== null &&
      candidate.ruteCatatSebelumnya === candidate.ruteKode &&
      candidate.tglCatatSebelumnya instanceof Date &&
      Number.isFinite(candidate.tglCatatSebelumnya.getTime());

    routeCandidates.sort((a, b) => {
      const aHasHistory = hasHistory(a);
      const bHasHistory = hasHistory(b);
      if (aHasHistory !== bHasHistory) return aHasHistory ? -1 : 1;
      if (aHasHistory && bHasHistory) {
        const timeDifference =
          a.tglCatatSebelumnya!.getTime() - b.tglCatatSebelumnya!.getTime();
        if (timeDifference !== 0) return timeDifference;
      }

      const aOrder =
        a.urutanSaatIni !== null && a.urutanSaatIni > 0
          ? a.urutanSaatIni
          : Number.MAX_SAFE_INTEGER;
      const bOrder =
        b.urutanSaatIni !== null && b.urutanSaatIni > 0
          ? b.urutanSaatIni
          : Number.MAX_SAFE_INTEGER;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return a.nolg < b.nolg ? -1 : a.nolg > b.nolg ? 1 : 0;
    });

    routeCandidates.forEach((candidate, index) => {
      ranks.set(candidate.nolg, index + 1);
    });
  }

  return ranks;
}

export interface CarryForwardPeriodeResult {
  periodeLalu: string;
  periodeBaru: string;
  totalDpmDiterbitkan: number;
  dilewatiDicabut: number;
}

/**
 * SATU MEKANISME CARRY-FORWARD TUNGGAL (Dipakai bersama oleh Seed dan Proses Closing / Buka Bulan Baru)
 *
 * Aturan Bisnis Resmi:
 * 1. Periode lalu (N) harus berstatus 'TERKUNCI'.
 * 2. Membuka periode baru (N+1) dengan status 'BERJALAN', total_m3 = NULL, total_tagihan = NULL.
 * 3. Pelanggan nonaktif dilewati, kecuali tercantum pada daftar PEL yang telah dikonfirmasi
 *    atau memiliki target bacaan akhir R-Nomor pada periode baru.
 *    Tutupan PS tetap menjadi target DPM; eligibility mengikuti roster periode, bukan status master historis.
 * 4. Untuk seluruh pelanggan aktif lainnya:
 *    - stand_awal(N+1) = COALESCE(stma_revisi, stma) dari bacaan periode N
 *      (fallback ke daftar_catat(N).stand_awal jika bulan N terlewat/belum terbaca, fallback ke stand terakhir historis).
 *    - pakai_lalu(N+1) = COALESCE(pakai_tagih, pakai_m3_revisi, pakai_m3) dari bacaan periode N
 *      (fallback ke daftar_catat(N).pakai_lalu).
 *    - urutan(N+1) = urutan waktu baca tgl_catat periode N per rute; tanpa riwayat yang cocok,
 *      urutan master pelanggan.no_urut_rute / daftar_catat(N).urutan menjadi fallback.
 *    - petugas_id(N+1) = daftar_catat(N).petugas_id ?? rute_cater.pencatat_default.
 * 5. Idempoten: Aman dijalankan berulang tanpa membuat duplikat.
 */
export async function carryForwardPeriode(
  input: CarryForwardPeriodeInput,
  database: CarryForwardDatabase = db
): Promise<CarryForwardPeriodeResult> {
  const {
    periodeLalu,
    periodeBaru,
    userId = null,
    includeOnlyNolgs,
    wilayahPelayananKode = null,
  } = input;

  // 1. Validasi periodeLalu wajib sudah TERKUNCI (per-PW bila wilayahPelayananKode disertakan, atau global)
  if (wilayahPelayananKode) {
    const [pwLaluRow] = await database
      .select()
      .from(periodePenagihanWilayah)
      .where(
        and(
          eq(periodePenagihanWilayah.periode, periodeLalu),
          eq(periodePenagihanWilayah.wilayahPelayananKode, wilayahPelayananKode)
        )
      );

    if (!pwLaluRow || pwLaluRow.status !== 'TERKUNCI') {
      throw new Error(
        `Jadwal bulan baru ${periodeBaru} (${wilayahPelayananKode}) belum dapat dibuka karena periode sebelumnya (${periodeLalu}) belum dikunci (status saat ini: ${pwLaluRow?.status ?? 'BELUM_ADA'}).`
      );
    }

    const [pwBaruRow] = await database
      .select()
      .from(periodePenagihanWilayah)
      .where(
        and(
          eq(periodePenagihanWilayah.periode, periodeBaru),
          eq(periodePenagihanWilayah.wilayahPelayananKode, wilayahPelayananKode)
        )
      );

    if (pwBaruRow && pwBaruRow.status === 'TERKUNCI') {
      throw new Error(
        `Periode ${periodeBaru} (${wilayahPelayananKode}) sudah pernah ditutup dan berstatus TERKUNCI. Tidak ada data yang diubah.`
      );
    }
  } else {
    const [periodeLaluRow] = await database
      .select()
      .from(periodePenagihan)
      .where(eq(periodePenagihan.periode, periodeLalu));

    if (!periodeLaluRow || periodeLaluRow.status !== 'TERKUNCI') {
      throw new Error(
        `Jadwal bulan baru ${periodeBaru} belum dapat dibuka karena periode sebelumnya (${periodeLalu}) belum dikunci (status saat ini: ${periodeLaluRow?.status ?? 'BELUM_ADA'}).`
      );
    }

    // 2. Validasi periodeBaru belum pernah TERKUNCI
    const [existingPeriodeBaru] = await database
      .select()
      .from(periodePenagihan)
      .where(eq(periodePenagihan.periode, periodeBaru));

    if (existingPeriodeBaru && existingPeriodeBaru.status === 'TERKUNCI') {
      throw new Error(
        `Periode ${periodeBaru} sudah pernah ditutup dan berstatus TERKUNCI. Tidak ada data yang diubah.`
      );
    }
  }

  // 3. Muat data master pelanggan, rute, kondisi catat, DPM periodeLalu, dan bacaan meter periodeLalu
  const [masterRows, kondisiRows, dpmLaluRows, caterLaluRows, dpmRNomorRows, finalRNomorRows, priorCaterCountRes, historicalUsageRows] = await Promise.all([
    database
      .select({
        nolg: pelanggan.nolg,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        status: pelanggan.status,
        ruteKode: pelanggan.ruteKode,
        noUrutRute: pelanggan.noUrutRute,
        pencatatDefault: ruteCater.pencatatDefault,
      })
      .from(pelanggan)
      .leftJoin(ruteCater, eq(pelanggan.ruteKode, ruteCater.kode))
      .where(
        wilayahPelayananKode
          ? eq(pelanggan.wilayahPelayananKode, wilayahPelayananKode)
          : undefined
      )
      .orderBy(asc(pelanggan.ruteKode), asc(pelanggan.noUrutRute), asc(pelanggan.nolg)),
    database
      .select({
        kodeTmss: masterKondisiCatat.kodeTmss,
        nama: masterKondisiCatat.nama,
        modeHitung: masterKondisiCatat.modeHitung,
      })
      .from(masterKondisiCatat),
    database
      .select({
        nolg: daftarCatat.nolg,
        ruteKode: daftarCatat.ruteKode,
        petugasId: daftarCatat.petugasId,
        urutan: daftarCatat.urutan,
        standAwal: daftarCatat.standAwal,
        pakaiLalu: daftarCatat.pakaiLalu,
        akumulasiTaksasiM3: daftarCatat.akumulasiTaksasiM3,
        akumulasiPerluVerifikasi: daftarCatat.akumulasiPerluVerifikasi,
        status: daftarCatat.status,
      })
      .from(daftarCatat)
      .where(
        wilayahPelayananKode
          ? and(
              eq(daftarCatat.periode, periodeLalu),
              eq(daftarCatat.wilayahPelayananKode, wilayahPelayananKode)
            )
          : eq(daftarCatat.periode, periodeLalu)
      ),
    database
      .select({
        nolg: caterBacaMeter.nolg,
        ruteKode: caterBacaMeter.ruteKode,
        tglCatat: caterBacaMeter.tglCatat,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        stmaRevisi: caterBacaMeter.stmaRevisi,
        standMeterBaruRevisi: caterBacaMeter.standMeterBaruRevisi,
        pakaiM3: caterBacaMeter.pakaiM3,
        pakaiM3Revisi: caterBacaMeter.pakaiM3Revisi,
        pakaiTagih: caterBacaMeter.pakaiTagih,
        tmss: caterBacaMeter.tmss,
        ketCatat: caterBacaMeter.ketCatat,
        ketCatatRevisi: caterBacaMeter.ketCatatRevisi,
      })
      .from(caterBacaMeter)
      .where(
        wilayahPelayananKode
          ? and(
              eq(caterBacaMeter.thbl, periodeLalu),
              eq(caterBacaMeter.wilayahPelayananKode, wilayahPelayananKode)
            )
          : eq(caterBacaMeter.thbl, periodeLalu)
      ),
    database
      .select({
        nolg: daftarCatat.nolg,
        ruteKode: daftarCatat.ruteKode,
        petugasId: daftarCatat.petugasId,
        urutan: daftarCatat.urutan,
        standAwal: daftarCatat.standAwal,
        pakaiLalu: daftarCatat.pakaiLalu,
        akumulasiTaksasiM3: daftarCatat.akumulasiTaksasiM3,
        akumulasiPerluVerifikasi: daftarCatat.akumulasiPerluVerifikasi,
        status: daftarCatat.status,
      })
      .from(daftarCatat)
      .where(
        wilayahPelayananKode
          ? and(
              eq(daftarCatat.periode, periodeBaru),
              eq(daftarCatat.sumber, 'R_NOMOR'),
              eq(daftarCatat.wilayahPelayananKode, wilayahPelayananKode)
            )
          : and(eq(daftarCatat.periode, periodeBaru), eq(daftarCatat.sumber, 'R_NOMOR'))
      ),
    database
      .select({ nolg: riwayatRNomor.nolg })
      .from(riwayatRNomor)
      .where(
        and(
          sql`${riwayatRNomor.periodeBacaanAkhir} <= ${periodeLalu}`,
          eq(riwayatRNomor.status, 'FINAL_READ_RECORDED'),
        )
      ),
    database
      .select({ count: sql<number>`count(*)::int` })
      .from(caterBacaMeter)
      .where(
        wilayahPelayananKode
          ? and(
              sql`${caterBacaMeter.thbl} < ${periodeLalu}`,
              eq(caterBacaMeter.wilayahPelayananKode, wilayahPelayananKode)
            )
          : sql`${caterBacaMeter.thbl} < ${periodeLalu}`
      ),
    database
      .select({ nolg: riwayatPemakaianHistoris.nolg })
      .from(riwayatPemakaianHistoris)
      .where(
        and(
          sql`${riwayatPemakaianHistoris.periode} <= ${periodeLalu}`,
          eq(riwayatPemakaianHistoris.isTaksasi, false)
        )
      ),
  ]);

  const hasPriorCaterPeriod = (priorCaterCountRes[0]?.count ?? 0) > 0;
  // Verifikasi menggunakan riwayat pemakaian historis generik (bukan impor dari infolang).
  const verifiedHistoricalNolgs = new Set(historicalUsageRows.map((r) => r.nolg));

  const dpmLaluMap = new Map(dpmLaluRows.map((d) => [d.nolg, d]));
  const caterLaluMap = new Map(caterLaluRows.map((c) => [c.nolg, c]));
  const dpmRNomorMap = new Map(dpmRNomorRows.map((d) => [d.nolg, d]));
  const finalRNomorSet = new Set(finalRNomorRows.map((r) => r.nolg));
  const routeOrderCandidates = masterRows
    .filter((m) => m.status.trim().toUpperCase() !== 'DICABUT')
    .map((m) => {
      const dpmLalu = dpmLaluMap.get(m.nolg);
      const caterLalu = caterLaluMap.get(m.nolg);
      return {
        nolg: m.nolg,
        ruteKode: m.ruteKode ?? dpmLalu?.ruteKode ?? null,
        urutanSaatIni:
          m.noUrutRute && m.noUrutRute > 0
            ? m.noUrutRute
            : dpmLalu?.urutan ?? null,
        tglCatatSebelumnya: caterLalu?.tglCatat ?? null,
        ruteCatatSebelumnya:
          caterLalu?.ruteKode ?? dpmLalu?.ruteKode ?? null,
      };
    });
  const routeOrderRanks = rankRouteReadingOrder(routeOrderCandidates);

  // Jika ada pelanggan yang tidak punya bacaan di periodeLalu dan tidak punya standAwal di dpmLalu,
  // ambil bacaan historis terakhir sebelum periodeBaru.
  const missingStandNolgs = masterRows
    .filter((m) => !caterLaluMap.has(m.nolg) && !dpmLaluMap.has(m.nolg))
    .map((m) => m.nolg);

  const fallbackHistMap = new Map<string, { stma: string; pakai: string }>();
  if (missingStandNolgs.length > 0) {
    const histRows = await database.execute(sql`
      SELECT DISTINCT ON (nolg)
        nolg,
        COALESCE(stma_revisi, stma, '0')::text AS stma_akhir,
        COALESCE(pakai_tagih, pakai_m3_revisi, pakai_m3, '0')::text AS pakai_akhir
      FROM cater_baca_meter
      WHERE thbl < ${periodeBaru}
      ORDER BY nolg, thbl DESC
    `);
    for (const r of histRows as any[]) {
      fallbackHistMap.set(String(r.nolg), {
        stma: String(r.stma_akhir ?? '0'),
        pakai: String(r.pakai_akhir ?? '0'),
      });
    }
  }

  const targetDpmRows: Array<{
    id: string;
    periode: string;
    nolg: string;
    wilayahPelayananKode: string | null;
    ruteKode: string | null;
    petugasId: string | null;
    urutan: number;
    standAwal: string;
    pakaiLalu: string;
    akumulasiTaksasiM3: string;
    akumulasiPerluVerifikasi: boolean;
    sumber: 'CARRY_OVER' | 'PBPK' | 'R_NOMOR';
    status: 'BELUM_DICATAT';
  }> = [];

  let dilewatiDicabut = 0;

  for (const m of masterRows) {
    const isIncludedByConfirmedPel = includeOnlyNolgs?.has(m.nolg) ?? false;
    if (includeOnlyNolgs && !isIncludedByConfirmedPel) {
      continue;
    }

    const dpmLalu = dpmLaluMap.get(m.nolg);
    const caterLalu = caterLaluMap.get(m.nolg);

    const rNomorFinal = dpmRNomorMap.get(m.nolg);
    if (
      !isIncludedInCarryForward({
        status: m.status,
        hasFinalRNomor: finalRNomorSet.has(m.nolg),
        hasRNomorTarget: Boolean(rNomorFinal),
        isIncludedByConfirmedPel,
      })
    ) {
      dilewatiDicabut++;
      continue;
    }

    if (rNomorFinal) {
      targetDpmRows.push({
        id: `dpm-${periodeBaru}-${m.nolg}`,
        periode: periodeBaru,
        nolg: m.nolg,
        wilayahPelayananKode: m.wilayahPelayananKode ?? wilayahPelayananKode ?? null,
        ruteKode: rNomorFinal.ruteKode,
        petugasId: rNomorFinal.petugasId,
        urutan: rNomorFinal.urutan,
        standAwal: rNomorFinal.standAwal,
        pakaiLalu: rNomorFinal.pakaiLalu ?? '0',
        akumulasiTaksasiM3: rNomorFinal.akumulasiTaksasiM3,
        akumulasiPerluVerifikasi: rNomorFinal.akumulasiPerluVerifikasi,
        sumber: 'R_NOMOR',
        status: 'BELUM_DICATAT',
      });
      continue;
    }

    // Carry-forward stand_awal = stand_akhir periodeLalu & hitung akumulasi_taksasi_m3 kumulatif
    let standAwalBaru = '0';
    let pakaiLaluBaru = '0';
    let akumulasiTaksasiBaru = '0.00';
    let akumulasiPerluVerifikasiBaru = false;
    const prevAkumulasi = Number(dpmLalu?.akumulasiTaksasiM3 ?? 0);
    const prevPerluVerifikasi = Boolean(dpmLalu?.akumulasiPerluVerifikasi ?? false);

    if (caterLalu) {
      const stmlNum = Number(caterLalu.stml ?? 0);
      const stmaEfektifStr =
        caterLalu.standMeterBaruRevisi ??
        caterLalu.stmaRevisi ??
        caterLalu.stma ??
        '0';
      const stmaNum = Number(stmaEfektifStr);
      const pakaiNum = Number(
        caterLalu.pakaiTagih ?? caterLalu.pakaiM3Revisi ?? caterLalu.pakaiM3 ?? 0
      );
      standAwalBaru = String(stmaEfektifStr);
      pakaiLaluBaru = String(
        caterLalu.pakaiTagih ?? caterLalu.pakaiM3Revisi ?? caterLalu.pakaiM3 ?? '0'
      );

      const resolvedKondisi = resolveKondisiCatatWithPriority(
        caterLalu.ketCatatRevisi ? null : caterLalu.tmss,
        caterLalu.ketCatatRevisi ?? caterLalu.ketCatat,
        kondisiRows
      );
      const modeKondisi = resolvedKondisi.modeHitung;

      if (modeKondisi === 'METER_BARU' || modeKondisi === 'MUDA_KEMBALI') {
        akumulasiTaksasiBaru = '0.00';
      } else if (modeKondisi === 'KREDIT_TAKSASI') {
        const selisihFisik = Math.max(0, stmaNum - stmlNum);
        akumulasiTaksasiBaru = Math.max(0, prevAkumulasi - selisihFisik).toFixed(2);
      } else if (stmaNum === stmlNum && pakaiNum > 0) {
        akumulasiTaksasiBaru = (prevAkumulasi + pakaiNum).toFixed(2);
      } else {
        akumulasiTaksasiBaru = '0.00';
      }
    } else if (dpmLalu) {
      // Bulan terlewat (tidak ada pembacaan di periodeLalu): stand_awal & akumulasi_taksasi_m3 tetap dibawa
      standAwalBaru = String(dpmLalu.standAwal ?? '0');
      pakaiLaluBaru = String(dpmLalu.pakaiLalu ?? '0');
      akumulasiTaksasiBaru = prevAkumulasi.toFixed(2);
    } else if (fallbackHistMap.has(m.nolg)) {
      const hist = fallbackHistMap.get(m.nolg)!;
      standAwalBaru = hist.stma;
      pakaiLaluBaru = hist.pakai;
      akumulasiTaksasiBaru = '0.00';
    }

    // Penentuan akumulasi_perlu_verifikasi:
    // Jika akumulasiTaksasiBaru > 0, tandai perlu verifikasi apabila:
    // - periodeLalu sudah membawa flag akumulasiPerluVerifikasi = true, ATAU
    // - periodeLalu adalah periode awal (tidak ada periode cater sebelumnya) dan belum ada pembacaan fisik terverifikasi di riwayat historis generik
    if (Number(akumulasiTaksasiBaru) > 0) {
      if (prevPerluVerifikasi) {
        akumulasiPerluVerifikasiBaru = true;
      } else if (!hasPriorCaterPeriod && !verifiedHistoricalNolgs.has(m.nolg)) {
        akumulasiPerluVerifikasiBaru = true;
      }
    }

    const ruteKode = m.ruteKode ?? dpmLalu?.ruteKode ?? null;
    const petugasId = m.pencatatDefault ?? dpmLalu?.petugasId ?? null;
    const urutan =
      m.noUrutRute && m.noUrutRute > 0
        ? m.noUrutRute
        : dpmLalu?.urutan && dpmLalu.urutan > 0
          ? dpmLalu.urutan
          : 1;

    const isNewPbpk = !dpmLalu && !caterLalu;

    targetDpmRows.push({
      id: `dpm-${periodeBaru}-${m.nolg}`,
      periode: periodeBaru,
      nolg: m.nolg,
      wilayahPelayananKode: m.wilayahPelayananKode ?? wilayahPelayananKode ?? null,
      ruteKode,
      petugasId,
      urutan,
      standAwal: standAwalBaru,
      pakaiLalu: pakaiLaluBaru,
      akumulasiTaksasiM3: akumulasiTaksasiBaru,
      akumulasiPerluVerifikasi: akumulasiPerluVerifikasiBaru,
      sumber: isNewPbpk ? 'PBPK' : 'CARRY_OVER',
      status: 'BELUM_DICATAT',
    });
  }

  for (const row of targetDpmRows) {
    if (row.sumber === 'R_NOMOR') continue;
    const urutan = routeOrderRanks.get(row.nolg);
    if (urutan !== undefined) row.urutan = urutan;
  }

  const persistTargetDpm = async (tx: DbTransaction) => {
    // 1. Batch upsert daftar_catat(periodeBaru) (pertahankan penanda PBPK & stand awal manual bila sudah diantrekan di tgl 29)
    for (let i = 0; i < targetDpmRows.length; i += UKURAN_BATCH) {
      const batch = targetDpmRows.slice(i, i + UKURAN_BATCH);
      await tx
        .insert(daftarCatat)
        .values(batch)
        .onConflictDoUpdate({
          target: [daftarCatat.periode, daftarCatat.nolg],
          set: {
            wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${daftarCatat.wilayahPelayananKode})`,
            ruteKode: sql`EXCLUDED.rute_kode`,
            petugasId: sql`EXCLUDED.petugas_id`,
            urutan: sql`EXCLUDED.urutan`,
            standAwal: sql`CASE WHEN ${daftarCatat.sumber} = 'PBPK' AND EXCLUDED.stand_awal = 0 THEN ${daftarCatat.standAwal} ELSE EXCLUDED.stand_awal END`,
            pakaiLalu: sql`EXCLUDED.pakai_lalu`,
            akumulasiTaksasiM3: sql`EXCLUDED.akumulasi_taksasi_m3`,
            akumulasiPerluVerifikasi: sql`EXCLUDED.akumulasi_perlu_verifikasi`,
            sumber: sql`CASE WHEN ${daftarCatat.sumber} IN ('PBPK', 'R_NOMOR') THEN ${daftarCatat.sumber} ELSE EXCLUDED.sumber END`,
            updatedAt: new Date(),
          },
        });
    }

    // 1b. Upsert periodePenagihanWilayah per-PW yang terlibat
    const countByPw = new Map<string, number>();
    for (const row of targetDpmRows) {
      if (row.wilayahPelayananKode) {
        countByPw.set(
          row.wilayahPelayananKode,
          (countByPw.get(row.wilayahPelayananKode) ?? 0) + 1
        );
      }
    }
    for (const [pw, slCount] of countByPw) {
      await tx
        .insert(periodePenagihanWilayah)
        .values({
          periode: periodeBaru,
          wilayahPelayananKode: pw,
          status: 'BERJALAN',
          dibukaAt: new Date(),
          dibukaById: userId,
          jumlahSl: slCount,
          totalM3: null,
          totalTagihan: null,
        })
        .onConflictDoUpdate({
          target: [
            periodePenagihanWilayah.periode,
            periodePenagihanWilayah.wilayahPelayananKode,
          ],
          set: {
            status: 'BERJALAN',
            jumlahSl: slCount,
            totalM3: null,
            totalTagihan: null,
            updatedAt: new Date(),
          },
        });
    }

    // 1c. Upsert periodePenagihan(periodeBaru) rollup lintas-PW dengan status BERJALAN
    const [totalOpenDpm] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(daftarCatat)
      .where(and(eq(daftarCatat.periode, periodeBaru), sql`${daftarCatat.status} != 'DICABUT'`));

    await tx
      .insert(periodePenagihan)
      .values({
        periode: periodeBaru,
        status: 'BERJALAN',
        dibukaAt: new Date(),
        dibukaById: userId,
        jumlahSl: totalOpenDpm?.count ?? targetDpmRows.length,
        totalM3: null,
        totalTagihan: null,
      })
      .onConflictDoUpdate({
        target: periodePenagihan.periode,
        set: {
          status: 'BERJALAN',
          jumlahSl: totalOpenDpm?.count ?? targetDpmRows.length,
          totalM3: null,
          totalTagihan: null,
          updatedAt: new Date(),
        },
      });

    const masterOrderRows = [...routeOrderRanks.entries()].map(
      ([nolg, urutan]) => ({ nolg, urutan }),
    );
    for (let i = 0; i < masterOrderRows.length; i += UKURAN_BATCH) {
      const batch = masterOrderRows.slice(i, i + UKURAN_BATCH);
      const values = sql.join(
        batch.map((row) => sql`(${row.nolg}, ${row.urutan})`),
        sql`,`,
      );
      await tx.execute(sql`
        UPDATE pelanggan AS p
        SET no_urut_rute = ranked.no_urut_rute::integer,
            updated_at = NOW()
        FROM (VALUES ${values}) AS ranked(nolg, no_urut_rute)
        WHERE p.nolg = ranked.nolg::varchar(20)
          AND p.no_urut_rute IS DISTINCT FROM ranked.no_urut_rute::integer
      `);
    }
  };

  await database.transaction(persistTargetDpm);

  return {
    periodeLalu,
    periodeBaru,
    totalDpmDiterbitkan: targetDpmRows.length,
    dilewatiDicabut,
  };
}

/**
 * Jalur Resmi Sambung Kembali (Reaktivasi Pelanggan DICABUT -> PELANGGAN AKTIF)
 * Mengubah status pelanggan menjadi 'PELANGGAN AKTIF' dan langsung memasukkan pelanggan
 * ke DPM (daftar_catat) periode yang sedang BERJALAN dengan stand_awal = stand_akhir terakhir yang tercatat.
 */
export async function sambungKembaliPelanggan(
  input: { nolg: string; periodeAktif?: string; catatan?: string },
  database: typeof db = db
) {
  const { nolg, catatan } = input;
  const targetPeriode = input.periodeAktif || (await getActivePeriode(database));

  const [cust] = await database
    .select({
      nolg: pelanggan.nolg,
      wilayahPelayananKode: pelanggan.wilayahPelayananKode,
      nama: pelanggan.nama,
      status: pelanggan.status,
      ruteKode: pelanggan.ruteKode,
      noUrutRute: pelanggan.noUrutRute,
      pencatatDefault: ruteCater.pencatatDefault,
    })
    .from(pelanggan)
    .leftJoin(ruteCater, eq(pelanggan.ruteKode, ruteCater.kode))
    .where(eq(pelanggan.nolg, nolg));

  if (!cust) {
    throw new Error(`Pelanggan dengan nomor langganan ${nolg} tidak ditemukan.`);
  }

  // Ambil stand akhir terakhir yang tercatat di cater_baca_meter
  const [lastReading] = await database
    .select({
      thbl: caterBacaMeter.thbl,
      stma: caterBacaMeter.stma,
      stmaRevisi: caterBacaMeter.stmaRevisi,
      pakaiM3: caterBacaMeter.pakaiM3,
      pakaiM3Revisi: caterBacaMeter.pakaiM3Revisi,
      pakaiTagih: caterBacaMeter.pakaiTagih,
    })
    .from(caterBacaMeter)
    .where(eq(caterBacaMeter.nolg, nolg))
    .orderBy(desc(caterBacaMeter.thbl))
    .limit(1);

  const standAwal = String(lastReading?.stmaRevisi ?? lastReading?.stma ?? '0');
  const pakaiLalu = String(
    lastReading?.pakaiTagih ?? lastReading?.pakaiM3Revisi ?? lastReading?.pakaiM3 ?? '0'
  );

  await database.transaction(async (tx) => {
    const pendingRNomor = await tx
      .select({ periodeBacaanAkhir: riwayatRNomor.periodeBacaanAkhir })
      .from(riwayatRNomor)
      .where(
        and(
          eq(riwayatRNomor.nolg, nolg),
          eq(riwayatRNomor.status, 'PENDING_FINAL_READ'),
        ),
      );

    await tx
      .update(riwayatRNomor)
      .set({ status: 'CANCELLED_BY_RECONNECTION', updatedAt: new Date() })
      .where(
        and(
          eq(riwayatRNomor.nolg, nolg),
          eq(riwayatRNomor.status, 'PENDING_FINAL_READ'),
        ),
      );

    for (const event of pendingRNomor) {
      await tx
        .update(daftarCatat)
        .set({
          sumber: 'MANUAL',
          catatan: `Target bacaan akhir R-Nomor dialihkan karena sambung kembali`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(daftarCatat.nolg, nolg),
            eq(daftarCatat.periode, event.periodeBacaanAkhir),
            eq(daftarCatat.sumber, 'R_NOMOR'),
          ),
        );
    }

    // 1. Update status master pelanggan menjadi PELANGGAN AKTIF
    await tx
      .update(pelanggan)
      .set({
        status: 'PELANGGAN AKTIF',
        catatanVerifikasi: catatan
          ? `[SAMBUNG KEMBALI ${targetPeriode}] ${catatan}`
          : `[SAMBUNG KEMBALI ${targetPeriode}] Diaktifkan kembali dari status ${cust.status}`,
        updatedAt: new Date(),
      })
      .where(eq(pelanggan.nolg, nolg));

    // 2. Masukkan atau aktifkan di daftar_catat periode yang sedang open (BERJALAN)
    await tx
      .insert(daftarCatat)
      .values({
        id: `dpm-${targetPeriode}-${nolg}`,
        periode: targetPeriode,
        nolg,
        wilayahPelayananKode: cust.wilayahPelayananKode ?? null,
        ruteKode: cust.ruteKode,
        petugasId: cust.pencatatDefault ?? null,
        urutan: cust.noUrutRute && cust.noUrutRute > 0 ? cust.noUrutRute : 1,
        standAwal,
        pakaiLalu,
        sumber: 'MANUAL',
        status: 'BELUM_DICATAT',
        catatan: catatan || `Sambung kembali pada periode ${targetPeriode}`,
      })
      .onConflictDoUpdate({
        target: [daftarCatat.periode, daftarCatat.nolg],
        set: {
          status: 'BELUM_DICATAT',
          standAwal,
          pakaiLalu,
          catatan: catatan || `Sambung kembali pada periode ${targetPeriode}`,
          updatedAt: new Date(),
        },
      });

    // 3. Sinkronkan jumlah_sl pada periodePenagihan(targetPeriode)
    const [dpmCount] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(daftarCatat)
      .where(and(eq(daftarCatat.periode, targetPeriode), sql`${daftarCatat.status} != 'DICABUT'`));

    await tx
      .update(periodePenagihan)
      .set({
        jumlahSl: dpmCount?.count ?? 0,
        updatedAt: new Date(),
      })
      .where(eq(periodePenagihan.periode, targetPeriode));
  });

  return {
    nolg,
    nama: cust.nama,
    periode: targetPeriode,
    statusBaru: 'PELANGGAN AKTIF',
    standAwal: Number(standAwal),
    pakaiLalu: Number(pakaiLalu),
    referensiPeriodeTerakhir: lastReading?.thbl ?? null,
  };
}

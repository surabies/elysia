import fs from "fs";
import path from "path";
import readline from "readline";
import { createHash } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  isTemporaryOrSharedRuteKode,
  normalizeWilayahPelayananKode,
  parseWilayahPelayananKodeOrThrow,
  type WilayahPelayananKode,
} from "@cater/types";
import { db, type DBExecutor } from "../client";
import {
  wilayahAdministrasi,
  kecamatan,
  kelurahan,
  wilayahPelayananKelurahan,
  zonaDistribusi,
  petugasCater,
  ruteCater,
  golonganTarif,
  waterMeter,
  pelanggan,
  daftarCatat,
  caterBacaMeter,
  rekeningDrd,
  periodePenagihan,
  periodePenagihanWilayah,
  masterKondisiCatat,
  wilayahPelayanan,
} from "../schema";
import {
  carryForwardPeriode,
  nextPeriode,
  resolveKondisiCatatWithPriority,
} from "../carry-forward";
import { seedWilayahPelayanan } from "../seed-wilayah-pelayanan";

interface ParsedCsvRow {
  rowNum: number;
  thbl: string;
  nolg: string;
  nprs: string | null;
  nama: string;
  almt: string;
  trp: string;
  namatrp: string;
  tmss: string;
  ketcatat: string;
  stml: number;
  stma: number;
  pakaiDrd: number;
  blokM3: number;
  jmlhargaair: string;
  beabeban: string;
  beaadmin: string;
  airkotor: string;
  lainlain: string;
  tjtg: string;
  pakailalu: number;
  wiladmkode: string;
  wiladmnama: string;
  kdkec: string;
  namakec: string;
  kdkel: string;
  namakel: string;
  rw: string | null;
  rt: string | null;
  caterseksikode: string | null;
  caterseksinama: string | null;
  ruteKode: string;
  pencatat: string | null;
  wildistkode: string | null;
  wildistnama: string | null;
  wilseksikode: string | null;
  wilseksinama: string | null;
  zonakode: string | null;
  zonanama: string | null;
  dmakode: string | null;
  durasiGilir: number | null;
  jamGilirStart: string | null;
  jamGilirEnd: string | null;
  waktuGilir: string | null;
  ismbr: boolean;
  kdMerkMeter: string | null;
  ukMeter: string;
  noMeterRaw: string;
  noSegel: string | null;
  tglPasang: Date | null;
  tglPasangStr: string;
  umurThn: number;
  umurBln: number;
  noTelp: string | null;
  jmlreknunggak: number;
  tagnunggak: string;
  potensialPenagihan: string | null;
  potensialCater: string | null;
  mutasikode: string;
  mutasinama: string;
  metodeCatat: string;
  sumberCatat: string;
  tglCatat: Date;
  wpkodeRaw: string;
  wilayahPelayananKode: WilayahPelayananKode | null;
}

const PLACEHOLDER_METERS = new Set([
  "",
  "-",
  "0",
  "00000000",
  "2018MBR",
  "2017MBR",
]);

export interface ImportProgresCaterPreview {
  rowsProcessed: number;
  sourcePeriod: string;
  detectedPw: WilayahPelayananKode | null;
  targetPw: WilayahPelayananKode | null;
  effectivePw: WilayahPelayananKode | null;
  wilayahCount: number;
  kecamatanCount: number;
  kelurahanCount: number;
  zonaCount: number;
  petugasCount: number;
  ruteCount: number;
  tarifCount: number;
  customerCount: number;
  activeCustomerCount: number;
  inactiveCustomerCount: number;
  withoutRuteCount: number;
  withoutKelurahanCount: number;
  validMeterCandidateCount: number;
  invalidMeterCandidateCount: number;
  existingCustomerCount?: number;
  newCustomerCount?: number;
  crossPwCustomerMoveCount?: number;
  crossPwRouteConflictCodes?: string[];
  customerKeyHashes: string[];
  definitiveRuteCodes: string[];
  kelurahanCodes: string[];
  kelurahans: Array<{ kode: string; nama: string; kecamatanKode: string }>;
  kecamatans: Array<{ kode: string; nama: string; wiladmKode: string }>;
}

export interface ImportProgresCaterResult {
  rowsProcessed: number;
  wilayahPelayananKode: WilayahPelayananKode | null;
  periodeClosed: string | undefined;
  periodeOpen: string;
  wilayahCount: number;
  kecamatanCount: number;
  kelurahanCount: number;
  zonaCount: number;
  petugasCount: number;
  ruteCount: number;
  tarifCount: number;
  validMeterCount: number;
  invalidMeterCount: number;
  crossPwMeterCollisionCount: number;
  pelangganCount: number;
  activeCustomerCount: number;
  inactiveCustomerCount: number;
  withoutRuteCount: number;
  withoutKelurahanCount: number;
  dicabutTotalCount: number;
  dicabutSelisih20Count: number;
  tupsVerifikasi6Count: number;
  caterClosedCount: number;
  billingClosedCount: number;
  carryForwardStats: unknown;
}

export interface ImportProgresCaterOptions {
  csvPath?: string;
  pbpkPath?: string;
  targetPw?: WilayahPelayananKode | string | null;
  limit?: number;
  masterOnly?: boolean;
  dryRun?: boolean;
  exportAuditCsv?: boolean;
  checkDatabaseConflictsInDryRun?: boolean;
}

function inferPwFromFilename(filePath: string): WilayahPelayananKode | null {
  const base = path.basename(filePath);
  const match = /(?:^|[^A-Za-z0-9])PW\s*0?([1-6])(?:[^A-Za-z0-9]|$)/i.exec(base);
  if (!match) return null;
  return normalizeWilayahPelayananKode(match[1]);
}

function parseProgresCaterRow(line: string, physicalLine: number): string[] {
  const columns: string[] = [];
  let value = '';
  let insideQuotes = false;

  for (let index = 0; index < line.length; index++) {
    const character = line[index];
    if (insideQuotes) {
      if (character === '"' && line[index + 1] === '"') {
        value += '"';
        index++;
      } else if (character === '"') {
        insideQuotes = false;
      } else {
        value += character;
      }
      continue;
    }

    if (character === ';') {
      columns.push(value);
      value = '';
    } else if (character === '"' && value.trim() === '') {
      value = '';
      insideQuotes = true;
    } else {
      value += character;
    }
  }

  if (insideQuotes) {
    throw new Error(
      `Baris ${physicalLine}: tanda kutip CSV tidak berpasangan atau nilai teks berisi baris baru.`,
    );
  }

  columns.push(value);
  return columns;
}

/**
 * ETL Importer: STI ProgresCater to Modular Drizzle Schema
 * Idempoten, two-pass deduplication untuk water_meter, urutan rute deterministik,
 * serta menghasilkan Opening State (Periode Closed + Periode Open dengan Carry-Forward tunggal).
 */
export function importProgresCater(
  options: ImportProgresCaterOptions & { dryRun: true },
  database?: DBExecutor,
): Promise<ImportProgresCaterPreview>;
export function importProgresCater(
  options?: ImportProgresCaterOptions & { dryRun?: false },
  database?: DBExecutor,
): Promise<ImportProgresCaterResult>;
export async function importProgresCater(
  options: ImportProgresCaterOptions = {},
  database: DBExecutor = db,
): Promise<ImportProgresCaterPreview | ImportProgresCaterResult> {
  const normalizedTargetPw =
    options.targetPw !== undefined &&
    options.targetPw !== null &&
    String(options.targetPw).trim() !== ""
      ? parseWilayahPelayananKodeOrThrow(options.targetPw, "targetPw")
      : null;

  const rootDir = path.resolve(__dirname, "../../../");
  const resolveDefaultCsvForPw = (pw: WilayahPelayananKode) => {
    const candidates = [
      path.resolve(__dirname, `../../data/raw/progres/ProgresCater-${pw}.csv`),
      path.resolve(rootDir, `packages/db/data/raw/progres/ProgresCater-${pw}.csv`),
      path.resolve(__dirname, `../../data/raw/ProgresCater-${pw}.csv`),
      path.resolve(rootDir, `packages/db/data/raw/ProgresCater-${pw}.csv`),
    ];
    return candidates.find((p) => fs.existsSync(p)) ?? candidates[0]!;
  };

  if (!options.csvPath && !normalizedTargetPw) {
    throw new Error(
      "Sumber ETL ambigu: berikan csvPath atau targetPw eksplisit. Tidak ada wilayah default.",
    );
  }
  const csvFile =
    options.csvPath ?? resolveDefaultCsvForPw(normalizedTargetPw!);

  console.log("=== STARTING IDEMPOTENT CATER ETL IMPORT ===");
  console.log("Source CSV:", path.basename(csvFile), normalizedTargetPw ? `(Target: ${normalizedTargetPw})` : "");
  if (!fs.existsSync(csvFile)) {
    throw new Error(`CSV file not found at: ${csvFile}`);
  }

  const filenamePw = inferPwFromFilename(csvFile);
  if (normalizedTargetPw && filenamePw && filenamePw !== normalizedTargetPw) {
    throw new Error(
      `Ketidakcocokan wilayah pelayanan: berkas '${path.basename(csvFile)}' merupakan sumber ${filenamePw}, tetapi target impor disetel ke ${normalizedTargetPw}.`,
    );
  }

  const fileStream = fs.createReadStream(csvFile);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let isHeader = true;
  let rowCount = 0;
  let physicalLine = 0;
  const maxRows = options.limit || Infinity;

  const parsedRows: ParsedCsvRow[] = [];
  const wiladmMap = new Map<string, { kode: string; nama: string }>();
  const kecMap = new Map<
    string,
    { kode: string; nama: string; wiladmKode: string }
  >();
  const kelMap = new Map<
    string,
    { kode: string; nama: string; kecamatanKode: string }
  >();
  const zonaMap = new Map<
    string,
    {
      kode: string;
      nama: string;
      wildistKode: string | null;
      wildistNama: string | null;
      dmaKode: string | null;
    }
  >();
  const petugasMap = new Map<string, { id: string; nama: string }>();
  const ruteMap = new Map<
    string,
    {
      kode: string;
      seksiKode?: string;
      seksiNama?: string;
      pencatatDefault?: string;
    }
  >();
  const tarifMap = new Map<
    string,
    {
      kode: string;
      nama: string;
      beaBeban: string;
      beaAdmin: string;
      airKotor: string;
      lainLain: string;
    }
  >();

  // Pass 1: Baca seluruh baris CSV untuk mendeteksi frekuensi nomor meter & urutan rute
  const meterFreq = new Map<string, ParsedCsvRow[]>();

  for await (const line of rl) {
    physicalLine++;
    if (isHeader) {
      isHeader = false;
      if (parseProgresCaterRow(line.replace(/^\uFEFF/, ''), physicalLine).length !== 85) {
        throw new Error(
          'Format ProgresCater tidak dikenali: header harus memiliki tepat 85 kolom yang dipisahkan titik koma.',
        );
      }
      continue;
    }
    if (!line.trim()) continue;
    if (rowCount >= maxRows) break;

    const cols = parseProgresCaterRow(line, physicalLine);
    if (cols.length !== 85) {
      throw new Error(
        `Baris ${physicalLine}: ditemukan ${cols.length} kolom; format ProgresCater memerlukan tepat 85 kolom tanpa pemisah titik koma di dalam nilai.`,
      );
    }

    rowCount++;

    const thbl = cols[0]?.trim();
    if (!thbl || !/^\d{4}(0[1-9]|1[0-2])$/.test(thbl)) {
      throw new Error(
        `Baris ${rowCount}: Kolom thbl tidak valid ('${cols[0]}').`,
      );
    }
    const nolg = cols[1]?.trim();
    if (!nolg) {
      throw new Error(`Baris ${physicalLine}: kolom nomor pelanggan wajib diisi.`);
    }

    const nprs = cols[2]?.trim() || null;
    const nama = cols[3]?.trim() || "PELANGGAN";
    const almt = cols[4]?.trim() || "-";
    const trp = cols[5]?.trim();
    if (!trp) {
      throw new Error(`Baris ${physicalLine}: kode golongan tarif wajib diisi.`);
    }
    const namatrp = cols[6]?.trim() || "TARIF " + trp;
    const tmssRaw = cols[8]?.trim() || "";
    const tmss = tmssRaw.length > 0 ? tmssRaw : "-";
    const ketcatat = cols[9]?.trim() || "Normal";
    const stml = parseFloat(cols[10]?.trim() || "0") || 0;
    const stma = parseFloat(cols[11]?.trim() || "0") || 0;
    const pakaiDrd = parseFloat(cols[12]?.trim() || "0") || 0;
    const blokM3 = parseInt(cols[13]?.trim() || "1", 10) || 1;
    const jmlhargaair = cols[14]?.trim() || "0";
    const beabeban = cols[15]?.trim() || "0";
    const beaadmin = cols[16]?.trim() || "0";
    const airkotor = cols[17]?.trim() || "0";
    const lainlain = cols[18]?.trim() || "0";
    const tjtg = cols[19]?.trim() || "0";
    const pakailalu = parseFloat(cols[20]?.trim() || "0") || 0;

    const wiladmkode = cols[22]?.trim() || "";
    const wiladmnama = cols[23]?.trim() || "";
    const kdkec = cols[24]?.trim() || "";
    const namakec = cols[25]?.trim() || "";
    const kdkel = cols[26]?.trim() || "";
    const namakel = cols[27]?.trim() || "";
    const rw = cols[28]?.trim() || null;
    const rt = cols[29]?.trim() || null;
    const caterseksikode = cols[30]?.trim() || null;
    const caterseksinama = cols[31]?.trim() || null;
    const ruteKode = cols[32]?.trim() || "";
    const pencatatRaw = cols[33]?.trim() || "";
    const pencatat = pencatatRaw && pencatatRaw !== "-" ? pencatatRaw : null;

    const wildistkodeRaw = cols[34]?.trim() || "";
    const wildistkode =
      wildistkodeRaw && wildistkodeRaw !== "-" ? wildistkodeRaw : null;
    const wildistnama = cols[35]?.trim() || null;
    const wilseksikodeRaw = cols[36]?.trim() || "";
    const wilseksikode =
      wilseksikodeRaw && wilseksikodeRaw !== "-" ? wilseksikodeRaw : null;
    const wilseksinama = cols[37]?.trim() || null;
    const zonakode = cols[38]?.trim() || null;
    const zonanama = cols[39]?.trim() || null;
    const wpkodeRaw = cols[78]?.trim() || "";
    const rowPw = wpkodeRaw ? normalizeWilayahPelayananKode(wpkodeRaw) : null;
    if (wpkodeRaw && !rowPw) {
      throw new Error(
        `Baris ${physicalLine}: kolom wpkode ('${wpkodeRaw}') bukan kode wilayah pelayanan yang sah. Gunakan format PW1, PW7, atau PW12.`,
      );
    }
    const dmakodeRaw = cols[79]?.trim() || "";
    const dmakode = dmakodeRaw && dmakodeRaw !== "-" ? dmakodeRaw : null;
    const durasiRaw = cols[61]?.trim() || "";
    const durasiParsed = durasiRaw ? parseInt(durasiRaw, 10) : NaN;
    const durasiGilir = Number.isFinite(durasiParsed) ? durasiParsed : null;
    const jamGilirStart = cols[62]?.trim() || null;
    const jamGilirEnd = cols[63]?.trim() || null;
    const waktuGilir = cols[64]?.trim() || null;

    const ismbr = cols[47]?.trim()?.toLowerCase() === "t";
    const kdMerkMeter = cols[48]?.trim() ? cols[48].trim().toUpperCase() : null;
    const ukMeter = cols[49]?.trim() || "1/2";
    const noMeterRaw = cols[50]?.trim() || "";
    const noSegelRaw = cols[51]?.trim() || "";
    const noSegel = noSegelRaw && noSegelRaw !== "-" ? noSegelRaw : null;
    const tglPasangStr = cols[52]?.trim() || "";
    const tglPasang =
      tglPasangStr && !tglPasangStr.startsWith("0000")
        ? new Date(tglPasangStr)
        : null;
    if (tglPasang && !Number.isFinite(tglPasang.getTime())) {
      throw new Error(`Baris ${physicalLine}: tanggal pemasangan meter tidak valid.`);
    }
    const umurThn = parseInt(cols[53]?.trim() || "0", 10) || 0;
    const umurBln = parseInt(cols[54]?.trim() || "0", 10) || 0;
    const noTelpRaw = cols[58]?.trim() || "";
    const noTelp = noTelpRaw && noTelpRaw !== "-" ? noTelpRaw : null;

    const jmlreknunggak = parseInt(cols[67]?.trim() || "0", 10) || 0;
    const tagnunggak = cols[68]?.trim() || "0";
    const potensialPenagihan = cols[59]?.trim() || null;
    const potensialCater = cols[60]?.trim() || null;
    const mutasikode = cols[80]?.trim() || "";
    const mutasinama = cols[81]?.trim() || "PELANGGAN AKTIF";
    const metodeCatatRaw = cols[83]?.trim() || "";
    const metodeCatat = metodeCatatRaw === "ONSITE" ? "ONSITE" : "OFFSITE";
    const sumberCatat =
      metodeCatat === "ONSITE" ? "PETUGAS_ONSITE" : "PETUGAS_OFFSITE";
    const tglCatatStr = cols[84]?.trim() || "";
    const tglCatat = tglCatatStr ? new Date(tglCatatStr) : new Date();
    if (tglCatatStr && !Number.isFinite(tglCatat.getTime())) {
      throw new Error(`Baris ${physicalLine}: tanggal pencatatan tidak valid.`);
    }

    const parsed: ParsedCsvRow = {
      rowNum: rowCount,
      thbl,
      nolg,
      nprs,
      nama,
      almt,
      trp,
      namatrp,
      tmss,
      ketcatat,
      stml,
      stma,
      pakaiDrd,
      blokM3,
      jmlhargaair,
      beabeban,
      beaadmin,
      airkotor,
      lainlain,
      tjtg,
      pakailalu,
      wiladmkode,
      wiladmnama,
      kdkec,
      namakec,
      kdkel,
      namakel,
      rw,
      rt,
      caterseksikode,
      caterseksinama,
      ruteKode,
      pencatat,
      wildistkode,
      wildistnama,
      wilseksikode,
      wilseksinama,
      zonakode,
      zonanama,
      dmakode,
      durasiGilir,
      jamGilirStart,
      jamGilirEnd,
      waktuGilir,
      ismbr,
      kdMerkMeter,
      ukMeter,
      noMeterRaw,
      noSegel,
      tglPasang,
      tglPasangStr,
      umurThn,
      umurBln,
      noTelp,
      jmlreknunggak,
      tagnunggak,
      potensialPenagihan,
      potensialCater,
      mutasikode,
      mutasinama,
      metodeCatat,
      sumberCatat,
      tglCatat,
      wpkodeRaw,
      wilayahPelayananKode: rowPw,
    };

    parsedRows.push(parsed);

    if (!meterFreq.has(noMeterRaw)) {
      meterFreq.set(noMeterRaw, []);
    }
    meterFreq.get(noMeterRaw)!.push(parsed);

    if (wiladmkode && wiladmnama && !wiladmMap.has(wiladmkode)) {
      wiladmMap.set(wiladmkode, { kode: wiladmkode, nama: wiladmnama });
    }
    if (kdkec && namakec && !kecMap.has(kdkec)) {
      kecMap.set(kdkec, { kode: kdkec, nama: namakec, wiladmKode: wiladmkode });
    }
    if (kdkel && namakel && !kelMap.has(kdkel)) {
      kelMap.set(kdkel, { kode: kdkel, nama: namakel, kecamatanKode: kdkec });
    }
    if (zonakode && !zonaMap.has(zonakode)) {
      zonaMap.set(zonakode, {
        kode: zonakode,
        nama: zonanama || zonakode,
        wildistKode: wildistkode,
        wildistNama: wildistnama,
        dmaKode: dmakode,
      });
    }
    if (pencatat && !petugasMap.has(pencatat)) {
      petugasMap.set(pencatat, { id: pencatat, nama: pencatat });
    }
    if (ruteKode) {
      const existingRute = ruteMap.get(ruteKode);
      if (!existingRute) {
        ruteMap.set(ruteKode, {
          kode: ruteKode,
          seksiKode: caterseksikode || undefined,
          seksiNama: caterseksinama || undefined,
          pencatatDefault: pencatat || undefined,
        });
      } else {
        if (!existingRute.seksiKode && caterseksikode)
          existingRute.seksiKode = caterseksikode;
        if (!existingRute.seksiNama && caterseksinama)
          existingRute.seksiNama = caterseksinama;
        if (!existingRute.pencatatDefault && pencatat)
          existingRute.pencatatDefault = pencatat;
      }
    }
    if (trp && !tarifMap.has(trp)) {
      tarifMap.set(trp, {
        kode: trp,
        nama: namatrp,
        beaBeban: beabeban,
        beaAdmin: beaadmin,
        airKotor: airkotor,
        lainLain: lainlain,
      });
    }
  }

  if (parsedRows.length === 0) {
    throw new Error('Berkas ProgresCater tidak berisi baris pelanggan yang dapat diimpor.');
  }

  const sourcePeriods = new Set(parsedRows.map((row) => row.thbl));
  if (sourcePeriods.size !== 1) {
    throw new Error(
      'Paket data awal harus berisi satu periode sumber saja. Pisahkan berkas per periode sebelum mengimpor.',
    );
  }

  const customerNumbers = new Set(parsedRows.map((row) => row.nolg));
  if (customerNumbers.size !== parsedRows.length) {
    throw new Error(
      'Berkas ProgresCater memiliki nomor pelanggan duplikat. Perbaiki duplikasi sebelum impor.',
    );
  }

  // Validasi konsistensi wilayah pelayanan (kolom wpkode vs targetPw vs nama berkas)
  const detectedPws = new Set(
    parsedRows
      .map((row) => row.wilayahPelayananKode)
      .filter((pw): pw is WilayahPelayananKode => pw !== null),
  );
  if (detectedPws.size > 1) {
    throw new Error(
      `Berkas ProgresCater mencampur lebih dari satu wilayah pelayanan (${[...detectedPws].join(', ')}). Pisahkan berkas per PW sebelum mengimpor.`,
    );
  }
  const detectedPw = detectedPws.size === 1 ? [...detectedPws][0]! : null;
  if (normalizedTargetPw && detectedPw && detectedPw !== normalizedTargetPw) {
    throw new Error(
      `Ketidakcocokan wilayah pelayanan: isi kolom wpkode menunjukkan ${detectedPw}, tetapi target impor disetel ke ${normalizedTargetPw}.`,
    );
  }
  if (!normalizedTargetPw && filenamePw && detectedPw && filenamePw !== detectedPw) {
    throw new Error(
      `Ketidakcocokan wilayah pelayanan: nama berkas menunjukkan ${filenamePw}, tetapi isi kolom wpkode menunjukkan ${detectedPw}.`,
    );
  }
  const effectivePw: WilayahPelayananKode | null =
    normalizedTargetPw ?? detectedPw ?? filenamePw ?? null;
  if (!effectivePw) {
    throw new Error(
      "Wilayah pelayanan berkas tidak dapat ditentukan. Tetapkan targetPw atau gunakan CSV dengan wpkode/kode PW pada nama berkas.",
    );
  }

  for (const row of parsedRows) {
    if (!row.wilayahPelayananKode && effectivePw) {
      row.wilayahPelayananKode = effectivePw;
    }
  }

  let activeCustomerCount = 0;
  let withoutRuteCount = 0;
  let withoutKelurahanCount = 0;
  let validMeterCandidateCount = 0;
  let invalidMeterCandidateCount = 0;

  for (const r of parsedRows) {
    if ((r.mutasinama || 'PELANGGAN AKTIF').trim().toUpperCase() === 'PELANGGAN AKTIF') {
      activeCustomerCount++;
    }
    if (!r.ruteKode || isTemporaryOrSharedRuteKode(r.ruteKode)) {
      withoutRuteCount++;
    }
    if (!r.kdkel?.trim()) {
      withoutKelurahanCount++;
    }
    const freqList = meterFreq.get(r.noMeterRaw) || [];
    const isKosong = r.noMeterRaw === '' || r.noMeterRaw === '-';
    const isPlaceholder =
      !isKosong &&
      (PLACEHOLDER_METERS.has(r.noMeterRaw) ||
        r.noMeterRaw.toUpperCase().includes('MBR'));
    const isDuplikat = !isKosong && !isPlaceholder && freqList.length > 1;
    if (!isKosong && !isPlaceholder && !isDuplikat) {
      validMeterCandidateCount++;
    } else {
      invalidMeterCandidateCount++;
    }
  }
  const inactiveCustomerCount = parsedRows.length - activeCustomerCount;

  if (options.dryRun) {
    const preview: ImportProgresCaterPreview = {
      rowsProcessed: parsedRows.length,
      sourcePeriod: parsedRows[0]!.thbl,
      detectedPw,
      targetPw: normalizedTargetPw,
      effectivePw,
      wilayahCount: wiladmMap.size,
      kecamatanCount: kecMap.size,
      kelurahanCount: kelMap.size,
      zonaCount: zonaMap.size,
      petugasCount: petugasMap.size,
      ruteCount: ruteMap.size,
      tarifCount: tarifMap.size,
      customerCount: customerNumbers.size,
      activeCustomerCount,
      inactiveCustomerCount,
      withoutRuteCount,
      withoutKelurahanCount,
      validMeterCandidateCount,
      invalidMeterCandidateCount,
      customerKeyHashes: Array.from(customerNumbers, (nolg) =>
        createHash("sha256").update(nolg).digest("hex"),
      ),
      definitiveRuteCodes: [...ruteMap.keys()].filter(
        (ruteKode) => !isTemporaryOrSharedRuteKode(ruteKode),
      ),
      kelurahanCodes: Array.from(new Set(parsedRows.map((row) => row.kdkel).filter(Boolean))),
      kelurahans: Array.from(kelMap.values()),
      kecamatans: Array.from(kecMap.values()),
    };

    if (options.checkDatabaseConflictsInDryRun) {
      const allNolgs = [...customerNumbers];
      let existingCustomerCount = 0;
      let crossPwCustomerMoveCount = 0;
      const DB_CHECK_CHUNK = 2000;
      for (let i = 0; i < allNolgs.length; i += DB_CHECK_CHUNK) {
        const chunk = allNolgs.slice(i, i + DB_CHECK_CHUNK);
        const rows = await database
          .select({
            nolg: pelanggan.nolg,
            pw: pelanggan.wilayahPelayananKode,
          })
          .from(pelanggan)
          .where(inArray(pelanggan.nolg, chunk));
        existingCustomerCount += rows.length;
        for (const ex of rows) {
          if (ex.pw && effectivePw && ex.pw !== effectivePw) {
            crossPwCustomerMoveCount++;
          }
        }
      }

      const definitiveRutes = [...ruteMap.keys()].filter(
        (rk) => !isTemporaryOrSharedRuteKode(rk),
      );
      const crossPwRouteConflictCodes: string[] = [];
      if (definitiveRutes.length > 0 && effectivePw) {
        const existingRutes = await database
          .select({
            kode: ruteCater.kode,
            pw: ruteCater.wilayahPelayananKode,
          })
          .from(ruteCater)
          .where(inArray(ruteCater.kode, definitiveRutes));
        for (const er of existingRutes) {
          if (er.pw && er.pw !== effectivePw) {
            crossPwRouteConflictCodes.push(`${er.kode} (${er.pw} vs ${effectivePw})`);
          }
        }
      }

      preview.existingCustomerCount = existingCustomerCount;
      preview.newCustomerCount = customerNumbers.size - existingCustomerCount;
      preview.crossPwCustomerMoveCount = crossPwCustomerMoveCount;
      preview.crossPwRouteConflictCodes = crossPwRouteConflictCodes;
    }

    return preview;
  }

  console.log(`Parsed ${parsedRows.length} records from CSV.`);

  // Normalisasi rute yatim secara GENERIK dari data (tanpa hardcode kode rute atau nama petugas):
  // Jika suatu baris memiliki pencatat kosong ('-') dan rute_kode tersebut tidak punya pencatat di baris manapun,
  // periksa apakah prefix 5 karakter NPRS merujuk pada rute valid yang memiliki pencatat di dataset.
  for (const r of parsedRows) {
    if (!r.pencatat && r.nprs && r.nprs.length >= 5) {
      const candidateRute = r.nprs.slice(0, 5);
      const targetRuteInfo = ruteMap.get(candidateRute);
      const currentRuteInfo = ruteMap.get(r.ruteKode);
      if (
        targetRuteInfo?.pencatatDefault &&
        !currentRuteInfo?.pencatatDefault
      ) {
        ruteMap.delete(r.ruteKode);
        r.ruteKode = candidateRute;
        r.pencatat = targetRuteInfo.pencatatDefault;
      }
    }
  }

  // Hitung urutan rute deterministik: 1..N per rute_kode berdasarkan nprs ASC, nolg ASC
  const rowsByRute = new Map<string, ParsedCsvRow[]>();
  for (const r of parsedRows) {
    if (!rowsByRute.has(r.ruteKode)) rowsByRute.set(r.ruteKode, []);
    rowsByRute.get(r.ruteKode)!.push(r);
  }
  const urutanByNolg = new Map<string, number>();
  for (const [, list] of rowsByRute.entries()) {
    const sorted = [...list].sort((a, b) => {
      const nprsA = a.nprs || "";
      const nprsB = b.nprs || "";
      const cmp = nprsA.localeCompare(nprsB);
      if (cmp !== 0) return cmp;
      return a.nolg.localeCompare(b.nolg);
    });
    sorted.forEach((item, index) => {
      urutanByNolg.set(item.nolg, index + 1);
    });
  }

  // Klasifikasi nomor meter: Unik Valid vs Placeholder / Kosong / Duplikat
  const validMeterBatch: any[] = [];
  const invalidMeterAuditList: Array<{
    nolg: string;
    nama: string;
    ruteKode: string;
    noMeterAsli: string;
    merkMeter: string;
    ukuranMeter: string;
    tglPasangMeter: string;
    alasan: "KOSONG" | "PLACEHOLDER" | "DUPLIKAT";
    jumlahPemakai: number;
    prioritasBedaAtribut: "PRIORITAS_TINGGI" | "NORMAL";
    keterangan: string;
  }> = [];

  const dicabutSelisih20List: Array<{
    nolg: string;
    nprs: string;
    nama: string;
    ruteKode: string;
    mutasinama: string;
    ketcatat: string;
    tmss: string;
    stml: number;
    stma: number;
    pakaiDrd: number;
    totalTagihan: string;
  }> = [];

  const tupsVerifikasi6List: Array<{
    nolg: string;
    nprs: string;
    nama: string;
    ruteKode: string;
    mutasinama: string;
    ketcatat: string;
    tmss: string;
    stml: number;
    stma: number;
    pakaiDrd: number;
    totalTagihan: string;
    catatanVerifikasi: string;
  }> = [];

  await seedWilayahPelayanan(database);

  // Guard Konflik Rute Lintas-PW sebelum menulis ke DB
  const definitiveRutesInCsv = [...ruteMap.keys()].filter(
    (rk) => !isTemporaryOrSharedRuteKode(rk),
  );
  if (definitiveRutesInCsv.length > 0 && effectivePw) {
    const existingRutes = await database
      .select({
        kode: ruteCater.kode,
        pw: ruteCater.wilayahPelayananKode,
      })
      .from(ruteCater)
      .where(inArray(ruteCater.kode, definitiveRutesInCsv));
    const conflicting = existingRutes.filter(
      (er) => er.pw && er.pw !== effectivePw,
    );
    if (conflicting.length > 0) {
      const sample = conflicting
        .slice(0, 5)
        .map((c) => `${c.kode} (${c.pw})`)
        .join(', ');
      throw new Error(
        `Konflik kepemilikan rute lintas-PW: ${conflicting.length} rute sudah terdaftar di wilayah lain (${sample}), tidak dapat ditimpa oleh impor ${effectivePw}.`,
      );
    }
  }

  const crossPwCustomers: string[] = [];
  const CUSTOMER_LOOKUP_CHUNK = 2000;
  const customerNolgs = [...customerNumbers];
  for (let i = 0; i < customerNolgs.length; i += CUSTOMER_LOOKUP_CHUNK) {
    const chunk = customerNolgs.slice(i, i + CUSTOMER_LOOKUP_CHUNK);
    const existingCustomers = await database
      .select({
        nolg: pelanggan.nolg,
        pw: pelanggan.wilayahPelayananKode,
      })
      .from(pelanggan)
      .where(inArray(pelanggan.nolg, chunk));
    for (const existing of existingCustomers) {
      if (existing.pw && existing.pw !== effectivePw) {
        crossPwCustomers.push(existing.nolg);
      }
    }
  }
  if (crossPwCustomers.length > 0) {
    throw new Error(
      `Impor ${effectivePw} dibatalkan: ${crossPwCustomers.length} nomor pelanggan sudah terdaftar di PW lain (${crossPwCustomers.slice(0, 5).join(", ")}). Pindah-PW harus dilakukan melalui proses mutasi resmi.`,
    );
  }

  // Guard Tabrakan Nomor Meter Lintas-PW (mencegah 2.958+ nomor seri meter yang sama di PW berbeda saling menimpa di water_meter)
  const intraFileUniqueMeters: string[] = [];
  for (const [meterNo, list] of meterFreq.entries()) {
    const isKosong = meterNo === '' || meterNo === '-';
    const isPlaceholder =
      !isKosong &&
      (PLACEHOLDER_METERS.has(meterNo) || meterNo.toUpperCase().includes('MBR'));
    if (!isKosong && !isPlaceholder && list.length === 1) {
      intraFileUniqueMeters.push(meterNo);
    }
  }

  const meterClaimedByOtherNolgInDb = new Map<string, string>();
  const METER_LOOKUP_CHUNK = 1500;
  for (let i = 0; i < intraFileUniqueMeters.length; i += METER_LOOKUP_CHUNK) {
    const chunk = intraFileUniqueMeters.slice(i, i + METER_LOOKUP_CHUNK);
    const existingOwners = await database
      .select({
        nolg: pelanggan.nolg,
        noMeter: pelanggan.noMeter,
      })
      .from(pelanggan)
      .where(inArray(pelanggan.noMeter, chunk));
    for (const owner of existingOwners) {
      if (owner.noMeter) {
        meterClaimedByOtherNolgInDb.set(owner.noMeter, owner.nolg);
      }
    }
  }

  const kondisiRows = await database
    .select({
      kodeTmss: masterKondisiCatat.kodeTmss,
      nama: masterKondisiCatat.nama,
      modeHitung: masterKondisiCatat.modeHitung,
    })
    .from(masterKondisiCatat);

  const pelangganBatch: any[] = [];
  const dpmClosedBatch: any[] = [];
  const caterBatch: any[] = [];
  const billingBatch: any[] = [];
  let crossPwMeterCollisionCount = 0;

  for (const r of parsedRows) {
    const freqList = meterFreq.get(r.noMeterRaw) || [];
    const isKosong = r.noMeterRaw === "" || r.noMeterRaw === "-";
    const isPlaceholder =
      !isKosong &&
      (PLACEHOLDER_METERS.has(r.noMeterRaw) ||
        r.noMeterRaw.toUpperCase().includes("MBR"));
    const otherDbOwnerNolg =
      !isKosong && !isPlaceholder
        ? meterClaimedByOtherNolgInDb.get(r.noMeterRaw)
        : undefined;
    const isCrossPwDbDuplicate = Boolean(
      otherDbOwnerNolg && otherDbOwnerNolg !== r.nolg,
    );
    if (isCrossPwDbDuplicate) {
      crossPwMeterCollisionCount++;
    }
    const isDuplikat =
      !isKosong && !isPlaceholder && (freqList.length > 1 || isCrossPwDbDuplicate);

    const isValidUniqueMeter = !isKosong && !isPlaceholder && !isDuplikat;
    const validNoMeter = isValidUniqueMeter ? r.noMeterRaw : null;

    if (isValidUniqueMeter) {
      validMeterBatch.push({
        noMeter: r.noMeterRaw,
        merk: r.kdMerkMeter,
        ukuran: r.ukMeter,
        noSegel: r.noSegel,
        tglPasang: r.tglPasang,
        umurTahun: r.umurThn,
        umurBulan: r.umurBln,
        kondisi: "Normal",
      });
    } else {
      // Cek apakah pasangan duplikat memiliki merk atau tglPasang berbeda
      let bedaAtribut = false;
      if (isDuplikat && freqList.length > 1) {
        const first = freqList[0];
        bedaAtribut = freqList.some(
          (item) =>
            item.kdMerkMeter !== first.kdMerkMeter ||
            item.tglPasangStr !== first.tglPasangStr,
        );
      }
      const alasan = isKosong
        ? "KOSONG"
        : isPlaceholder
          ? "PLACEHOLDER"
          : "DUPLIKAT";
      const prioritas = bedaAtribut ? "PRIORITAS_TINGGI" : "NORMAL";
      const ket = isKosong
        ? "Nomor meter kosong / tanda strip (-)"
        : isPlaceholder
          ? `Nomor meter placeholder (${r.noMeterRaw}) dipakai ${freqList.length} pelanggan`
          : bedaAtribut
            ? `PRIORITAS: Nomor meter duplikat (${r.noMeterRaw}) dipakai ${freqList.length} pelanggan dengan merk/tgl pasang BERBEDA`
            : `Nomor meter duplikat (${r.noMeterRaw}) dipakai ${freqList.length} pelanggan`;

      invalidMeterAuditList.push({
        nolg: r.nolg,
        nama: r.nama,
        ruteKode: r.ruteKode,
        noMeterAsli: r.noMeterRaw,
        merkMeter: r.kdMerkMeter || "",
        ukuranMeter: r.ukMeter,
        tglPasangMeter: r.tglPasangStr,
        alasan,
        jumlahPemakai: freqList.length,
        prioritasBedaAtribut: prioritas,
        keterangan: ket,
      });
    }

    // Kondisi bacaan periode tidak mengubah status master; status master mengikuti mutasi pelanggan.
    // Status DICABUT pada data bacaan tetap tersimpan pada transaksi periode untuk kebutuhan billing/audit.
    const isDicabut = r.ketcatat === "DICABUT" || r.tmss === "D";
    const isTupsNonDicabut = !isDicabut && r.mutasinama !== "PELANGGAN AKTIF";

    if (isDicabut && r.mutasinama === "PELANGGAN AKTIF") {
      dicabutSelisih20List.push({
        nolg: r.nolg,
        nprs: r.nprs || "",
        nama: r.nama,
        ruteKode: r.ruteKode,
        mutasinama: r.mutasinama,
        ketcatat: r.ketcatat,
        tmss: r.tmss,
        stml: r.stml,
        stma: r.stma,
        pakaiDrd: r.pakaiDrd,
        totalTagihan: r.tjtg,
      });
    }

    const catatanReasons: string[] = [];
    if (isTupsNonDicabut) {
      const msg = `Perlu verifikasi lapangan: status mutasi '${r.mutasinama}' tetapi bacaan Oktober '${r.ketcatat}' (${r.pakaiDrd} m3)`;
      catatanReasons.push(msg);
      tupsVerifikasi6List.push({
        nolg: r.nolg,
        nprs: r.nprs || "",
        nama: r.nama,
        ruteKode: r.ruteKode,
        mutasinama: r.mutasinama,
        ketcatat: r.ketcatat,
        tmss: r.tmss,
        stml: r.stml,
        stma: r.stma,
        pakaiDrd: r.pakaiDrd,
        totalTagihan: r.tjtg,
        catatanVerifikasi: msg,
      });
    }
    if (!isValidUniqueMeter) {
      const lastAudit = invalidMeterAuditList[invalidMeterAuditList.length - 1];
      catatanReasons.push(
        `Perlu verifikasi nomor meter: ${lastAudit.keterangan}`,
      );
    }

    const perluVerifikasi = isTupsNonDicabut || !isValidUniqueMeter;
    const catatanVerifikasi =
      catatanReasons.length > 0 ? catatanReasons.join(" | ") : null;
    const noUrut = urutanByNolg.get(r.nolg) ?? 1;

    const resolvedKelKode = r.kdkel?.trim()
      ? r.kdkel.trim().toUpperCase()
      : r.ruteKode &&
          r.ruteKode.length >= 3 &&
          !isTemporaryOrSharedRuteKode(r.ruteKode) &&
          kelMap.has(r.ruteKode.slice(0, 3).toUpperCase())
        ? r.ruteKode.slice(0, 3).toUpperCase()
        : null;

    pelangganBatch.push({
      nolg: r.nolg,
      wilayahPelayananKode: effectivePw,
      nprs: r.nprs,
      nama: r.nama,
      alamat: r.almt,
      rt: r.rt,
      rw: r.rw,
      noTelp: r.noTelp,
      jmlPenghuni: 0,
      isMbr: r.ismbr,
      status: r.mutasinama || "PELANGGAN AKTIF",
      tarifKode: r.trp,
      kelurahanKode: resolvedKelKode,
      ruteKode: r.ruteKode || null,
      zonaKode: r.zonakode || null,
      dmaKode: r.dmakode || null,
      wilseksiKode: r.wilseksikode || null,
      wilseksiNama: r.wilseksinama || null,
      durasiGilir: r.durasiGilir,
      jamGilirStart: r.jamGilirStart,
      jamGilirEnd: r.jamGilirEnd,
      waktuGilir: r.waktuGilir,
      noUrutRute: noUrut,
      noMeter: validNoMeter,
      noMeterAsli: r.noMeterRaw || null,
      ukuranMeter: r.ukMeter,
      merkMeter: r.kdMerkMeter,
      tglPasangMeter: r.tglPasang,
      perluVerifikasi,
      catatanVerifikasi,
      titikLokasi: null,
    });

    // DPM Periode Closed
    dpmClosedBatch.push({
      id: `dpm-${r.thbl}-${r.nolg}`,
      periode: r.thbl,
      nolg: r.nolg,
      wilayahPelayananKode: effectivePw,
      ruteKode: r.ruteKode || null,
      petugasId: r.pencatat || null,
      urutan: noUrut,
      standAwal: String(r.stml),
      pakaiLalu: String(r.pakailalu),
      sumber: "CARRY_OVER",
      status: "DICATAT",
      selesaiAt: r.tglCatat,
      catatan: isDicabut ? "Kondisi bacaan DI CABUT; status master mengikuti data mutasi pelanggan" : null,
    });

    const resolvedKondisi = resolveKondisiCatatWithPriority(
      r.tmss,
      r.ketcatat,
      kondisiRows,
    );

    // Transaksi Catat Meter Periode Closed (LOCKED_BILLING)
    caterBatch.push({
      id: `cater-${r.thbl}-${r.nolg}`,
      thbl: r.thbl,
      nolg: r.nolg,
      wilayahPelayananKode: effectivePw,
      ruteKode: r.ruteKode || null,
      petugasId: r.pencatat || null,
      stml: String(r.stml),
      stma: String(r.stma),
      pakaiM3: String(r.pakaiDrd),
      pakaiTagih: String(r.pakaiDrd),
      pakaiLalu: String(r.pakailalu),
      tmss: resolvedKondisi.kodeTmss,
      ketCatat: resolvedKondisi.ketCatat,
      metodeCatat: r.metodeCatat,
      sumberCatat: r.sumberCatat,
      tglCatat: r.tglCatat,
      durasiDetik: 0,
      statusVerifikasi: "LOCKED_BILLING",
      catatan: resolvedKondisi.auditNote,
    });

    // Rekening DRD Periode Closed
    billingBatch.push({
      id: `drd-${r.thbl}-${r.nolg}`,
      thbl: r.thbl,
      nolg: r.nolg,
      wilayahPelayananKode: effectivePw,
      pakaiM3: String(r.pakaiDrd),
      blokM3: r.blokM3,
      jmlHargaAir: r.jmlhargaair,
      beaBeban: r.beabeban,
      beaAdmin: r.beaadmin,
      airKotor: r.airkotor,
      lainLain: r.lainlain,
      totalTagihan: r.tjtg,
      jmlRekNunggak: r.jmlreknunggak,
      tagNunggak: r.tagnunggak,
      potensialPenagihan: r.potensialPenagihan,
      potensialCater: r.potensialCater,
      statusLunas: false,
    });
  }

  // Simpan file export audit hanya bila diminta secara eksplisit (menghindari pencetakan PII pelanggan tanpa kebutuhan & tidak saling menimpa lintas-PW)
  if (options.exportAuditCsv === true) {
    const exportDir = path.resolve(__dirname, "../../data/exports");
    fs.mkdirSync(exportDir, { recursive: true });
    const pwSuffix = effectivePw ? `-${effectivePw.toLowerCase()}` : "";

    const meterCsvHeader =
      "nolg;nama;rute_kode;no_meter_asli;merk_meter;ukuran_meter;tgl_pasang_meter;alasan;jumlah_pemakai;prioritas;keterangan\n";
    const meterCsvBody = invalidMeterAuditList
      .map(
        (x) =>
          `${x.nolg};${x.nama};${x.ruteKode};${x.noMeterAsli};${x.merkMeter};${x.ukuranMeter};${x.tglPasangMeter};${x.alasan};${x.jumlahPemakai};${x.prioritasBedaAtribut};${x.keterangan}`,
      )
      .join("\n");
    fs.writeFileSync(
      path.join(exportDir, `daftar-pelanggan-tanpa-meter-valid${pwSuffix}.csv`),
      meterCsvHeader + meterCsvBody + "\n",
      "utf8",
    );

    const dicabut20Header =
      "nolg;nprs;nama;rute_kode;mutasinama;ketcatat;tmss;stml;stma;pakai_drd;total_tagihan\n";
    const dicabut20Body = dicabutSelisih20List
      .map(
        (x) =>
          `${x.nolg};${x.nprs};${x.nama};${x.ruteKode};${x.mutasinama};${x.ketcatat};${x.tmss};${x.stml};${x.stma};${x.pakaiDrd};${x.totalTagihan}`,
      )
      .join("\n");
    fs.writeFileSync(
      path.join(exportDir, `daftar-pelanggan-selisih-dicabut${pwSuffix}.csv`),
      dicabut20Header + dicabut20Body + "\n",
      "utf8",
    );

    const tups6Header =
      "nolg;nprs;nama;rute_kode;mutasinama;ketcatat;tmss;stml;stma;pakai_drd;total_tagihan;catatan_verifikasi\n";
    const tups6Body = tupsVerifikasi6List
      .map(
        (x) =>
          `${x.nolg};${x.nprs};${x.nama};${x.ruteKode};${x.mutasinama};${x.ketcatat};${x.tmss};${x.stml};${x.stma};${x.pakaiDrd};${x.totalTagihan};${x.catatanVerifikasi}`,
      )
      .join("\n");
    fs.writeFileSync(
      path.join(exportDir, `daftar-pelanggan-tups-verifikasi-lapangan${pwSuffix}.csv`),
      tups6Header + tups6Body + "\n",
      "utf8",
    );
  }

  // Upsert Referensi & Master Data (Idempoten dengan onConflictDoUpdate)
  console.log("Upserting Master Wilayah Administrasi...");
  if (wiladmMap.size > 0) {
    await database
      .insert(wilayahAdministrasi)
      .values(Array.from(wiladmMap.values()))
      .onConflictDoUpdate({
        target: wilayahAdministrasi.kode,
        set: { nama: sql`EXCLUDED.nama` },
      });
  }

  console.log("Upserting Master Kecamatan...");
  if (kecMap.size > 0) {
    await database
      .insert(kecamatan)
      .values(Array.from(kecMap.values()))
      .onConflictDoUpdate({
        target: kecamatan.kode,
        set: {
          nama: sql`EXCLUDED.nama`,
          wiladmKode: sql`EXCLUDED.wiladm_kode`,
        },
      });
  }

  console.log("Upserting Master Kelurahan...");
  if (kelMap.size > 0) {
    await database
      .insert(kelurahan)
      .values(Array.from(kelMap.values()))
      .onConflictDoUpdate({
        target: kelurahan.kode,
        set: {
          nama: sql`EXCLUDED.nama`,
          kecamatanKode: sql`EXCLUDED.kecamatan_kode`,
        },
      });
  }

  console.log("Upserting Master Zona Distribusi...");
  if (zonaMap.size > 0) {
    await database
      .insert(zonaDistribusi)
      .values(Array.from(zonaMap.values()))
      .onConflictDoUpdate({
        target: zonaDistribusi.kode,
        set: {
          nama: sql`EXCLUDED.nama`,
          wildistKode: sql`EXCLUDED.wildist_kode`,
          wildistNama: sql`EXCLUDED.wildist_nama`,
          dmaKode: sql`EXCLUDED.dma_kode`,
        },
      });
  }

  console.log("Upserting Master Petugas Cater...");
  if (petugasMap.size > 0) {
    const petugasValues = Array.from(petugasMap.values()).map((pt) => ({
      ...pt,
      wilayahPelayananKode: effectivePw,
    }));
    await database
      .insert(petugasCater)
      .values(petugasValues)
      .onConflictDoUpdate({
        target: petugasCater.id,
        set: {
          nama: sql`EXCLUDED.nama`,
          aktif: true,
          wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${petugasCater.wilayahPelayananKode})`,
        },
      });
  }

  console.log("Upserting Master Rute Cater...");
  if (ruteMap.size > 0) {
    const ruteValues = Array.from(ruteMap.values()).map((rt) => ({
      ...rt,
      wilayahPelayananKode: isTemporaryOrSharedRuteKode(rt.kode)
        ? null
        : effectivePw,
      statusSementara: isTemporaryOrSharedRuteKode(rt.kode),
    }));
    await database
      .insert(ruteCater)
      .values(ruteValues)
      .onConflictDoUpdate({
        target: ruteCater.kode,
        set: {
          wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${ruteCater.wilayahPelayananKode})`,
          seksiKode: sql`COALESCE(EXCLUDED.seksi_kode, ${ruteCater.seksiKode})`,
          seksiNama: sql`COALESCE(EXCLUDED.seksi_nama, ${ruteCater.seksiNama})`,
          pencatatDefault: sql`COALESCE(EXCLUDED.pencatat_default, ${ruteCater.pencatatDefault})`,
        },
      });
  }

  console.log("Upserting Master Golongan Tarif...");
  if (tarifMap.size > 0) {
    await database
      .insert(golonganTarif)
      .values(Array.from(tarifMap.values()))
      .onConflictDoUpdate({
        target: golonganTarif.kode,
        set: {
          beaAdmin: sql`EXCLUDED.bea_admin`,
          airKotor: sql`EXCLUDED.air_kotor`,
          lainLain: sql`EXCLUDED.lain_lain`,
        },
      });
  }

  const BATCH_SIZE = 500;

  console.log(
    `Upserting ${validMeterBatch.length} Valid Unique Water Meter assets...`,
  );
  for (let i = 0; i < validMeterBatch.length; i += BATCH_SIZE) {
    const chunk = validMeterBatch.slice(i, i + BATCH_SIZE);
    await database
      .insert(waterMeter)
      .values(chunk)
      .onConflictDoUpdate({
        target: waterMeter.noMeter,
        set: {
          merk: sql`EXCLUDED.merk`,
          ukuran: sql`EXCLUDED.ukuran`,
          noSegel: sql`EXCLUDED.no_segel`,
          tglPasang: sql`EXCLUDED.tgl_pasang`,
          umurTahun: sql`EXCLUDED.umur_tahun`,
          umurBulan: sql`EXCLUDED.umur_bulan`,
        },
      });
  }

  console.log(
    `Upserting ${pelangganBatch.length} Pelanggan records (preserving custom no_urut_rute)...`,
  );
  for (let i = 0; i < pelangganBatch.length; i += BATCH_SIZE) {
    const chunk = pelangganBatch.slice(i, i + BATCH_SIZE);
    await database
      .insert(pelanggan)
      .values(chunk)
      .onConflictDoUpdate({
        target: pelanggan.nolg,
        set: {
          wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${pelanggan.wilayahPelayananKode})`,
          nprs: sql`EXCLUDED.nprs`,
          nama: sql`EXCLUDED.nama`,
          alamat: sql`EXCLUDED.alamat`,
          rt: sql`EXCLUDED.rt`,
          rw: sql`EXCLUDED.rw`,
          noTelp: sql`EXCLUDED.no_telp`,
          isMbr: sql`EXCLUDED.is_mbr`,
          status: sql`EXCLUDED.status`,
          tarifKode: sql`EXCLUDED.tarif_kode`,
          kelurahanKode: sql`EXCLUDED.kelurahan_kode`,
          ruteKode: sql`EXCLUDED.rute_kode`,
          zonaKode: sql`EXCLUDED.zona_kode`,
          dmaKode: sql`EXCLUDED.dma_kode`,
          wilseksiKode: sql`EXCLUDED.wilseksi_kode`,
          wilseksiNama: sql`EXCLUDED.wilseksi_nama`,
          durasiGilir: sql`EXCLUDED.durasi_gilir`,
          jamGilirStart: sql`EXCLUDED.jam_gilir_start`,
          jamGilirEnd: sql`EXCLUDED.jam_gilir_end`,
          waktuGilir: sql`EXCLUDED.waktu_gilir`,
          // Jangan menimpa no_urut_rute jika sudah > 0 di database (hasil ubahan aplikasi)
          noUrutRute: sql`CASE WHEN ${pelanggan.noUrutRute} > 0 THEN ${pelanggan.noUrutRute} ELSE EXCLUDED.no_urut_rute END`,
          noMeter: sql`EXCLUDED.no_meter`,
          noMeterAsli: sql`EXCLUDED.no_meter_asli`,
          ukuranMeter: sql`EXCLUDED.ukuran_meter`,
          merkMeter: sql`EXCLUDED.merk_meter`,
          tglPasangMeter: sql`EXCLUDED.tgl_pasang_meter`,
          perluVerifikasi: sql`EXCLUDED.perlu_verifikasi`,
          catatanVerifikasi: sql`EXCLUDED.catatan_verifikasi`,
          updatedAt: new Date(),
        },
      });
  }

  // Sinkronisasi pemetaan Many-to-Many wilayah_pelayanan_kelurahan
  if (effectivePw) {
    const kelActiveCounts = new Map<string, number>();
    for (const p of pelangganBatch) {
      if (p.kelurahanKode && kelMap.has(p.kelurahanKode)) {
        const isActive =
          String(p.status || "PELANGGAN AKTIF").trim().toUpperCase() ===
          "PELANGGAN AKTIF";
        kelActiveCounts.set(
          p.kelurahanKode,
          (kelActiveCounts.get(p.kelurahanKode) ?? 0) + (isActive ? 1 : 0),
        );
      }
    }
    if (kelActiveCounts.size > 0) {
      const wpKelValues = Array.from(kelActiveCounts.entries()).map(
        ([kelKode, cnt]) => ({
          wilayahPelayananKode: effectivePw,
          kelurahanKode: kelKode,
          sumberMapping: "STI_PROGRES_CATER",
          jumlahPelangganAktif: cnt,
          updatedAt: new Date(),
        }),
      );
      await database
        .insert(wilayahPelayananKelurahan)
        .values(wpKelValues)
        .onConflictDoUpdate({
          target: [
            wilayahPelayananKelurahan.wilayahPelayananKode,
            wilayahPelayananKelurahan.kelurahanKode,
          ],
          set: {
            jumlahPelangganAktif: sql`EXCLUDED.jumlah_pelanggan_aktif`,
            sumberMapping: sql`EXCLUDED.sumber_mapping`,
            updatedAt: new Date(),
          },
        });
    }
  }

  const periodeSumber = parsedRows[0]?.thbl;
  const periodeBerikutnya = periodeSumber ? nextPeriode(periodeSumber) : "";
  let carryForwardStats: any = null;

  if (options.masterOnly) {
    console.log("Mode masterOnly aktif: Melewatkan seeding transaksi periode.");
  } else if (periodeSumber) {
    // Bila ETL dijalankan dengan wilayah pelayanan spesifik, buka sementara HANYA periode_penagihan_wilayah PW tersebut
    // tanpa membuka kunci PW lain yang sudah TERKUNCI!
    if (effectivePw) {
      await database
        .insert(periodePenagihanWilayah)
        .values({
          periode: periodeSumber,
          wilayahPelayananKode: effectivePw,
          status: "BERJALAN",
        })
        .onConflictDoUpdate({
          target: [
            periodePenagihanWilayah.periode,
            periodePenagihanWilayah.wilayahPelayananKode,
          ],
          set: { status: "BERJALAN", updatedAt: new Date() },
        });
    } else {
      await database
        .update(periodePenagihan)
        .set({ status: "BERJALAN", updatedAt: new Date() })
        .where(eq(periodePenagihan.periode, periodeSumber));
    }

    console.log(
      `Upserting ${dpmClosedBatch.length} DPM (daftar_catat) records for closed period ${periodeSumber}...`,
    );
    for (let i = 0; i < dpmClosedBatch.length; i += BATCH_SIZE) {
      const chunk = dpmClosedBatch.slice(i, i + BATCH_SIZE);
      await database
        .insert(daftarCatat)
        .values(chunk)
        .onConflictDoUpdate({
          target: [daftarCatat.periode, daftarCatat.nolg],
          set: {
            wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${daftarCatat.wilayahPelayananKode})`,
            ruteKode: sql`EXCLUDED.rute_kode`,
            petugasId: sql`EXCLUDED.petugas_id`,
            urutan: sql`CASE WHEN ${daftarCatat.urutan} > 0 THEN ${daftarCatat.urutan} ELSE EXCLUDED.urutan END`,
            standAwal: sql`EXCLUDED.stand_awal`,
            pakaiLalu: sql`EXCLUDED.pakai_lalu`,
            status: sql`EXCLUDED.status`,
            selesaiAt: sql`EXCLUDED.selesai_at`,
            catatan: sql`EXCLUDED.catatan`,
            updatedAt: new Date(),
          },
        });
    }

    console.log(
      `Upserting ${caterBatch.length} Transaksi Catat Meter (LOCKED_BILLING) for ${periodeSumber}...`,
    );
    for (let i = 0; i < caterBatch.length; i += BATCH_SIZE) {
      const chunk = caterBatch.slice(i, i + BATCH_SIZE);
      await database
        .insert(caterBacaMeter)
        .values(chunk)
        .onConflictDoUpdate({
          target: [caterBacaMeter.thbl, caterBacaMeter.nolg],
          set: {
            wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${caterBacaMeter.wilayahPelayananKode})`,
            ruteKode: sql`EXCLUDED.rute_kode`,
            petugasId: sql`EXCLUDED.petugas_id`,
            stml: sql`EXCLUDED.stml`,
            stma: sql`EXCLUDED.stma`,
            pakaiM3: sql`EXCLUDED.pakai_m3`,
            pakaiTagih: sql`EXCLUDED.pakai_tagih`,
            pakaiLalu: sql`EXCLUDED.pakai_lalu`,
            tmss: sql`EXCLUDED.tmss`,
            ketCatat: sql`EXCLUDED.ket_catat`,
            metodeCatat: sql`EXCLUDED.metode_catat`,
            sumberCatat: sql`EXCLUDED.sumber_catat`,
            tglCatat: sql`EXCLUDED.tgl_catat`,
            statusVerifikasi: "LOCKED_BILLING",
            catatan: sql`COALESCE(EXCLUDED.catatan, ${caterBacaMeter.catatan})`,
            updatedAt: new Date(),
          },
        });
    }

    console.log(
      `Upserting ${billingBatch.length} Rekening DRD Billing records for ${periodeSumber}...`,
    );
    for (let i = 0; i < billingBatch.length; i += BATCH_SIZE) {
      const chunk = billingBatch.slice(i, i + BATCH_SIZE);
      await database
        .insert(rekeningDrd)
        .values(chunk)
        .onConflictDoUpdate({
          target: [rekeningDrd.thbl, rekeningDrd.nolg],
          set: {
            wilayahPelayananKode: sql`COALESCE(EXCLUDED.wilayah_pelayanan_kode, ${rekeningDrd.wilayahPelayananKode})`,
            pakaiM3: sql`EXCLUDED.pakai_m3`,
            blokM3: sql`EXCLUDED.blok_m3`,
            jmlHargaAir: sql`EXCLUDED.jml_harga_air`,
            beaBeban: sql`EXCLUDED.bea_beban`,
            beaAdmin: sql`EXCLUDED.bea_admin`,
            airKotor: sql`EXCLUDED.air_kotor`,
            lainLain: sql`EXCLUDED.lain_lain`,
            totalTagihan: sql`EXCLUDED.total_tagihan`,
            jmlRekNunggak: sql`EXCLUDED.jml_rek_nunggak`,
            tagNunggak: sql`EXCLUDED.tag_nunggak`,
            potensialPenagihan: sql`EXCLUDED.potensial_penagihan`,
            potensialCater: sql`EXCLUDED.potensial_cater`,
            updatedAt: new Date(),
          },
        });
    }

    const yearNum = parseInt(periodeSumber.slice(0, 4), 10);
    const monthNum = parseInt(periodeSumber.slice(4, 6), 10);
    const jatuhTempoClosed = new Date(
      Date.UTC(yearNum, monthNum - 1, 20, 0, 0, 0),
    );
    const ditutupAtClosed = new Date(
      Date.UTC(yearNum, monthNum - 1, 28, 17, 0, 0),
    );

    if (effectivePw) {
      const [pwDrdAgg] = await database
        .select({
          totalSl: sql<number>`count(*)::int`,
          totalM3: sql<string>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::numeric(12,2)::text`,
          totalTagihan: sql<string>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric(15,2)::text`,
        })
        .from(rekeningDrd)
        .where(
          and(
            eq(rekeningDrd.thbl, periodeSumber),
            eq(rekeningDrd.wilayahPelayananKode, effectivePw),
          ),
        );

      await database
        .insert(periodePenagihanWilayah)
        .values({
          periode: periodeSumber,
          wilayahPelayananKode: effectivePw,
          status: "TERKUNCI",
          tanggalJatuhTempo: jatuhTempoClosed,
          ditutupAt: ditutupAtClosed,
          ditutupById: null,
          jumlahSl: pwDrdAgg.totalSl,
          totalM3: pwDrdAgg.totalM3,
          totalTagihan: pwDrdAgg.totalTagihan,
        })
        .onConflictDoUpdate({
          target: [
            periodePenagihanWilayah.periode,
            periodePenagihanWilayah.wilayahPelayananKode,
          ],
          set: {
            status: "TERKUNCI",
            tanggalJatuhTempo: jatuhTempoClosed,
            ditutupAt: ditutupAtClosed,
            jumlahSl: pwDrdAgg.totalSl,
            totalM3: pwDrdAgg.totalM3,
            totalTagihan: pwDrdAgg.totalTagihan,
            updatedAt: new Date(),
          },
        });
    }

    // Hitung agregat rollup lintas-PW dari tabel rekening_drd untuk snapshot periode_penagihan(periodeSumber)
    const [drdAgg] = await database
      .select({
        totalSl: sql<number>`count(*)::int`,
        totalM3: sql<string>`coalesce(sum(${rekeningDrd.pakaiM3}::numeric), 0)::numeric(12,2)::text`,
        totalTagihan: sql<string>`coalesce(sum(${rekeningDrd.totalTagihan}::numeric), 0)::numeric(15,2)::text`,
      })
      .from(rekeningDrd)
      .where(eq(rekeningDrd.thbl, periodeSumber));

    const openPwRows = await database
      .select({ pw: periodePenagihanWilayah.wilayahPelayananKode })
      .from(periodePenagihanWilayah)
      .where(
        and(
          eq(periodePenagihanWilayah.periode, periodeSumber),
          eq(periodePenagihanWilayah.status, "BERJALAN"),
        ),
      );
    const globalStatus = openPwRows.length > 0 ? "BERJALAN" : "TERKUNCI";

    console.log(
      `Locking closed period ${periodeSumber} (${effectivePw ?? "GLOBAL"}) with verified snapshot (${drdAgg.totalSl} total SL, ${drdAgg.totalM3} m3, Rp ${drdAgg.totalTagihan})...`,
    );
    await database
      .insert(periodePenagihan)
      .values({
        periode: periodeSumber,
        status: globalStatus,
        tanggalJatuhTempo: jatuhTempoClosed,
        ditutupAt: ditutupAtClosed,
        ditutupById: null,
        jumlahSl: drdAgg.totalSl,
        totalM3: drdAgg.totalM3,
        totalTagihan: drdAgg.totalTagihan,
      })
      .onConflictDoUpdate({
        target: periodePenagihan.periode,
        set: {
          status: globalStatus,
          tanggalJatuhTempo: jatuhTempoClosed,
          ditutupAt: ditutupAtClosed,
          jumlahSl: drdAgg.totalSl,
          totalM3: drdAgg.totalM3,
          totalTagihan: drdAgg.totalTagihan,
          updatedAt: new Date(),
        },
      });

    // Buka Periode Berikutnya (N+1) terisolasi per-PW bila effectivePw ada
    console.log(
      `Opening next period ${periodeBerikutnya} via shared carryForwardPeriode(${periodeSumber} -> ${periodeBerikutnya}, pw=${effectivePw ?? "ALL"})...`,
    );
    carryForwardStats = await carryForwardPeriode(
      {
        periodeLalu: periodeSumber,
        periodeBaru: periodeBerikutnya,
        userId: null,
        wilayahPelayananKode: effectivePw,
      },
      database,
    );
    console.log(
      `✓ Next period ${periodeBerikutnya} opened: ${carryForwardStats.totalDpmDiterbitkan} active DPM rows (${carryForwardStats.dilewatiDicabut} DICABUT skipped).`,
    );
  }

  console.log("=== ETL IMPORT COMPLETED SUCCESSFULLY! ===");
  return {
    rowsProcessed: parsedRows.length,
    wilayahPelayananKode: effectivePw,
    periodeClosed: periodeSumber,
    periodeOpen: periodeBerikutnya,
    wilayahCount: wiladmMap.size,
    kecamatanCount: kecMap.size,
    kelurahanCount: kelMap.size,
    zonaCount: zonaMap.size,
    petugasCount: petugasMap.size,
    ruteCount: ruteMap.size,
    tarifCount: tarifMap.size,
    validMeterCount: validMeterBatch.length,
    invalidMeterCount: invalidMeterAuditList.length,
    crossPwMeterCollisionCount,
    pelangganCount: pelangganBatch.length,
    activeCustomerCount,
    inactiveCustomerCount,
    withoutRuteCount,
    withoutKelurahanCount,
    dicabutTotalCount: dicabutSelisih20List.length,
    dicabutSelisih20Count: dicabutSelisih20List.length,
    tupsVerifikasi6Count: tupsVerifikasi6List.length,
    caterClosedCount: caterBatch.length,
    billingClosedCount: billingBatch.length,
    carryForwardStats,
  };
}

export interface OrchestrateMultiPwImportOptions {
  pws?: WilayahPelayananKode[];
  csvDir?: string;
  limit?: number;
  dryRun?: boolean;
  masterOnly?: boolean;
  checkDatabaseConflictsInDryRun?: boolean;
}

export async function orchestrateMultiPwImport(
  options: OrchestrateMultiPwImportOptions = {},
  database: DBExecutor = db,
) {
  const targetPws =
    options.pws ??
    (
      await database
        .select({ kode: wilayahPelayanan.kode })
        .from(wilayahPelayanan)
        .where(eq(wilayahPelayanan.aktif, true))
    ).map((row) => row.kode as WilayahPelayananKode);
  const baseDir =
    options.csvDir ?? path.resolve(__dirname, "../../data/raw/progres");

  const results: Array<{
    pw: WilayahPelayananKode;
    status: "SKIPPED_FILE_MISSING" | "PREVIEWED" | "IMPORTED";
    csvPath: string;
    summary?: ImportProgresCaterPreview | ImportProgresCaterResult;
  }> = [];

  for (const pw of targetPws) {
    const csvPath = path.join(baseDir, `ProgresCater-${pw}.csv`);
    if (!fs.existsSync(csvPath)) {
      results.push({
        pw,
        status: "SKIPPED_FILE_MISSING",
        csvPath: path.basename(csvPath),
      });
      continue;
    }

    if (options.dryRun !== false) {
      const preview = await importProgresCater(
        {
          csvPath,
          targetPw: pw,
          limit: options.limit,
          dryRun: true,
          masterOnly: options.masterOnly,
          checkDatabaseConflictsInDryRun: options.checkDatabaseConflictsInDryRun,
          exportAuditCsv: false,
        },
        database,
      );
      results.push({
        pw,
        status: "PREVIEWED",
        csvPath: path.basename(csvPath),
        summary: preview,
      });
    } else {
      const imported = await importProgresCater(
        {
          csvPath,
          targetPw: pw,
          limit: options.limit,
          dryRun: false,
          masterOnly: options.masterOnly,
          exportAuditCsv: false,
        },
        database,
      );
      results.push({
        pw,
        status: "IMPORTED",
        csvPath: path.basename(csvPath),
        summary: imported,
      });
    }
  }

  const totalCustomers = results.reduce((acc, item) => {
    if (!item.summary) return acc;
    return (
      acc +
      ("customerCount" in item.summary
        ? item.summary.customerCount
        : item.summary.pelangganCount)
    );
  }, 0);

  return {
    mode: options.dryRun !== false ? "DRY_RUN" : "IMPORTED",
    totalCustomers,
    perPw: results,
  };
}

if (import.meta.main) {
  const isFull = process.argv.includes("--all");
  const isDryRun = process.argv.includes("--dry-run");
  const isMasterOnly = process.argv.includes("--master-only");
  const isOrchestrateAll = process.argv.includes("--orchestrate-all");
  const isCheckDb = process.argv.includes("--check-db");
  const pwArg = process.argv.find((a) => a.startsWith("--pw="))?.slice(5);
  const csvArg = process.argv.find((a) => a.startsWith("--csv="))?.slice(6);
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg
    ? parseInt(limitArg.split("=")[1]!, 10)
    : isFull
      ? undefined
      : undefined;

  const runner = isOrchestrateAll
    ? orchestrateMultiPwImport({
        dryRun: isDryRun || !process.argv.includes("--apply"),
        masterOnly: isMasterOnly,
        checkDatabaseConflictsInDryRun: isCheckDb,
      })
    : isDryRun
      ? importProgresCater({
          csvPath: csvArg,
          targetPw: pwArg,
          limit,
          masterOnly: isMasterOnly,
          dryRun: true,
          checkDatabaseConflictsInDryRun: isCheckDb,
          exportAuditCsv: false,
        })
      : importProgresCater({
          csvPath: csvArg,
          targetPw: pwArg,
          limit,
          masterOnly: isMasterOnly,
          exportAuditCsv: process.argv.includes("--export-audit"),
        });

  runner
    .then((stats) => {
      console.log(JSON.stringify(stats, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("ETL Import Error:", err);
      process.exit(1);
    });
}

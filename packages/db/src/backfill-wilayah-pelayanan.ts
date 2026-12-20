import fs from 'fs';
import path from 'path';
import readline from 'readline';
import * as dotenv from 'dotenv';
import { sql, inArray } from 'drizzle-orm';
import {
  isTemporaryOrSharedRuteKode,
  normalizeWilayahPelayananKode,
  type WilayahPelayananKode,
} from '@cater/types';
import { db, conn, type DBExecutor } from './client';
import {
  pelanggan,
  ruteCater,
  petugasCater,
  kelurahan,
  kecamatan,
  areaLayanan,
  wilayahPelayananKelurahan,
  wilayahPelayanan,
  pegawai,
  userWilayahPelayananScope,
  periodePenagihan,
  periodePenagihanWilayah,
} from './schema';
import { seedWilayahPelayanan } from './seed-wilayah-pelayanan';
import { assertCurrentDatabaseAllowed } from './database-operations';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export interface WilayahEvidenceConflict {
  type: 'FILE_HEADER_MISMATCH' | 'DUPLICATE_NOLG_CROSS_PW' | 'SHARED_RUTE_CROSS_PW' | 'CUSTOMER_RUTE_PW_CONFLICT';
  key: string;
  pws: WilayahPelayananKode[];
  detail: string;
}

export interface WilayahEvidenceIndex {
  sourcesLoaded: Array<{ file: string; expectedPw: WilayahPelayananKode | null; rows: number }>;
  nolgToPws: Map<string, Set<WilayahPelayananKode>>;
  ruteToPws: Map<string, Set<WilayahPelayananKode>>;
  petugasToPws: Map<string, Set<WilayahPelayananKode>>;
  kelurahanToPwCounts: Map<string, Map<WilayahPelayananKode, number>>;
  conflicts: WilayahEvidenceConflict[];
}

export interface BackfillWilayahReport {
  mode: 'PREVIEW' | 'APPLIED';
  sourcesLoaded: Array<{ file: string; expectedPw: WilayahPelayananKode | null; rows: number }>;
  countsByPw: Record<
    WilayahPelayananKode,
    {
      rute: number;
      petugas: number;
      pelanggan: number;
      kelurahanMapped: number;
      userScopes: number;
    }
  >;
  summary: {
    totalRuteInDb: number;
    matchedRute: number;
    temporarySharedRute: number;
    unmappedRute: number;
    totalPetugasInDb: number;
    matchedPetugas: number;
    unmappedPetugas: number;
    totalPelangganInDb: number;
    matchedPelangganByDirectCsv: number;
    matchedPelangganByDefinitiveRute: number;
    unmappedPelanggan: number;
    kelurahanMappingsTotal: number;
    sharedBoundaryKelurahanCount: number;
    areaLayananLinkedCount: number;
    userScopesMapped: number;
    crossWilayahHqUsers: number;
    unmappedPegawai: number;
    dpmRowsToBackfill: number;
    caterRowsToBackfill: number;
    drdRowsToBackfill: number;
    pengaduanRowsToBackfill: number;
    periodeWilayahRowsSynced: number;
  };
  exceptions: {
    evidenceConflictsCount: number;
    evidenceConflictsSample: WilayahEvidenceConflict[];
    customerRouteConflictsCount: number;
    customerRouteConflictsSample: WilayahEvidenceConflict[];
    unmappedRuteCodes: string[];
    unmappedPelangganReasons: Record<string, number>;
  };
  reconciliation?: {
    before: {
      pelanggan: number;
      rute: number;
      dpm: number;
      cater: number;
      drd: number;
      drdTotalTagihan: string;
    };
    after: {
      pelanggan: number;
      rute: number;
      dpm: number;
      cater: number;
      drd: number;
      drdTotalTagihan: string;
    };
    verifiedZeroDataLoss: boolean;
  };
}

export interface BackfillWilayahOptions {
  apply?: boolean;
  csvPaths?: string[];
  allowApplyWithConflicts?: boolean;
  skipDatabaseAllowlistCheck?: boolean;
}

function inferExpectedPwFromFilename(filePath: string): WilayahPelayananKode | null {
  const base = path.basename(filePath).replace(/\.csv$/i, '');
  const match = /-(KA|TB|CA|[A-Z][A-Z0-9_-]*)$/i.exec(base);
  if (!match) return null;
  return normalizeWilayahPelayananKode(match[1]);
}

export function discoverDefaultEvidenceCsvPaths(baseDataDir?: string): string[] {
  const dataDir = baseDataDir ?? path.resolve(__dirname, '../data/raw');
  const candidates: string[] = [];

  const progresDir = path.join(dataDir, 'progres');
  if (fs.existsSync(progresDir)) {
    for (const file of fs.readdirSync(progresDir).sort()) {
      if (/^ProgresCater-[A-Z][A-Z0-9_-]*\.csv$/i.test(file)) {
        candidates.push(path.join(progresDir, file));
      }
    }
  }

  if (fs.existsSync(dataDir)) {
    for (const file of fs.readdirSync(dataDir).sort()) {
      if (/^(?:ProgresCater|PBPK\d*)-[A-Z][A-Z0-9_-]*\.csv$/i.test(file)) {
        candidates.push(path.join(dataDir, file));
      }
    }
  }

  return candidates;
}

export async function loadWilayahEvidenceFromCsvs(csvPaths: string[]): Promise<WilayahEvidenceIndex> {
  const nolgToPws = new Map<string, Set<WilayahPelayananKode>>();
  const ruteToPws = new Map<string, Set<WilayahPelayananKode>>();
  const petugasToPws = new Map<string, Set<WilayahPelayananKode>>();
  const kelurahanToPwCounts = new Map<string, Map<WilayahPelayananKode, number>>();
  const conflicts: WilayahEvidenceConflict[] = [];
  const sourcesLoaded: Array<{ file: string; expectedPw: WilayahPelayananKode | null; rows: number }> = [];

  for (const csvPath of csvPaths) {
    if (!fs.existsSync(csvPath)) continue;
    const expectedPw = inferExpectedPwFromFilename(csvPath);
    const rl = readline.createInterface({
      input: fs.createReadStream(csvPath),
      crlfDelay: Infinity,
    });

    let headers: string[] | null = null;
    let iNolg = -1;
    let iRute = -1;
    let iPetugas = -1;
    let iKel = -1;
    let iWp = -1;
    let rows = 0;

    for await (const rawLine of rl) {
      const line = rawLine.trim();
      if (!line) continue;
      const cols = line.split(';');

      if (!headers) {
        headers = cols.map((h) => h.trim().toLowerCase());
        iNolg = headers.indexOf('nolg');
        iRute = headers.indexOf('rute_kode') >= 0 ? headers.indexOf('rute_kode') : headers.indexOf('kd_rute');
        iPetugas = headers.indexOf('pencatat');
        iKel = headers.indexOf('kdkel') >= 0 ? headers.indexOf('kdkel') : headers.indexOf('kd_kelurahan');
        iWp = headers.indexOf('wpkode');
        continue;
      }

      rows++;
      const nolg = iNolg >= 0 ? (cols[iNolg] ?? '').trim() : '';
      const rute = iRute >= 0 ? (cols[iRute] ?? '').trim() : '';
      const petugas = iPetugas >= 0 ? (cols[iPetugas] ?? '').trim() : '';
      const kel = iKel >= 0 ? (cols[iKel] ?? '').trim() : '';
      const rawWp = iWp >= 0 ? (cols[iWp] ?? '').trim() : '';

      const rowPw = rawWp ? normalizeWilayahPelayananKode(rawWp) : expectedPw;
      if (!rowPw) continue;

      if (expectedPw && rawWp && rowPw !== expectedPw) {
        conflicts.push({
          type: 'FILE_HEADER_MISMATCH',
          key: `${path.basename(csvPath)}:${nolg || rows}`,
          pws: [expectedPw, rowPw],
          detail: `Berkas ${path.basename(csvPath)} memiliki baris dengan wpkode=${rawWp} (${rowPw}) yang berbeda dari target berkas (${expectedPw}).`,
        });
        continue;
      }

      if (nolg) {
        if (!nolgToPws.has(nolg)) nolgToPws.set(nolg, new Set());
        nolgToPws.get(nolg)!.add(rowPw);
      }

      if (rute && !isTemporaryOrSharedRuteKode(rute)) {
        if (!ruteToPws.has(rute)) ruteToPws.set(rute, new Set());
        ruteToPws.get(rute)!.add(rowPw);
      }

      if (petugas && petugas !== '-') {
        if (!petugasToPws.has(petugas)) petugasToPws.set(petugas, new Set());
        petugasToPws.get(petugas)!.add(rowPw);
      }

      if (kel) {
        if (!kelurahanToPwCounts.has(kel)) kelurahanToPwCounts.set(kel, new Map());
        const pwMap = kelurahanToPwCounts.get(kel)!;
        pwMap.set(rowPw, (pwMap.get(rowPw) ?? 0) + 1);
      }
    }

    sourcesLoaded.push({
      file: path.basename(csvPath),
      expectedPw,
      rows,
    });
  }

  for (const [nolg, pws] of nolgToPws) {
    if (pws.size > 1) {
      conflicts.push({
        type: 'DUPLICATE_NOLG_CROSS_PW',
        key: `nolg:${nolg.slice(0, 4)}***`,
        pws: [...pws],
        detail: `Pelanggan muncul pada lebih dari satu sumber PW (${[...pws].join(', ')}).`,
      });
    }
  }

  for (const [rute, pws] of ruteToPws) {
    if (pws.size > 1) {
      conflicts.push({
        type: 'SHARED_RUTE_CROSS_PW',
        key: rute,
        pws: [...pws],
        detail: `Rute ${rute} terpetakan ke lebih dari satu PW (${[...pws].join(', ')}).`,
      });
    }
  }

  return {
    sourcesLoaded,
    nolgToPws,
    ruteToPws,
    petugasToPws,
    kelurahanToPwCounts,
    conflicts,
  };
}

function normalizeGeoName(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

async function captureReconciliationSnapshot(executor: DBExecutor) {
  const [row] = await executor.execute(sql`
    SELECT
      (SELECT count(*)::int FROM pelanggan) AS pelanggan,
      (SELECT count(*)::int FROM rute_cater) AS rute,
      (SELECT count(*)::int FROM daftar_catat) AS dpm,
      (SELECT count(*)::int FROM cater_baca_meter) AS cater,
      (SELECT count(*)::int FROM rekening_drd) AS drd,
      COALESCE((SELECT sum(total_tagihan)::text FROM rekening_drd), '0') AS drd_total_tagihan
  `);
  const r = row as Record<string, unknown>;
  return {
    pelanggan: Number(r.pelanggan ?? 0),
    rute: Number(r.rute ?? 0),
    dpm: Number(r.dpm ?? 0),
    cater: Number(r.cater ?? 0),
    drd: Number(r.drd ?? 0),
    drdTotalTagihan: String(r.drd_total_tagihan ?? '0'),
  };
}

/**
 * Preflight & Backfill Wilayah Pelayanan berbasis bukti sumber CSV resmi.
 * Default berjalan dalam mode PREVIEW (tanpa menulis database).
 * Tidak pernah mengklasifikasikan seluruh data secara buta menjadi PW5.
 */
export async function backfillWilayahPelayanan(
  options: BackfillWilayahOptions = {},
  database: DBExecutor = db
): Promise<BackfillWilayahReport> {
  const isApply = Boolean(options.apply);
  if (isApply && !options.skipDatabaseAllowlistCheck) {
    await assertCurrentDatabaseAllowed('ALLOW_MIGRATE_DB');
  }

  const csvPaths = options.csvPaths ?? discoverDefaultEvidenceCsvPaths();
  const evidence = await loadWilayahEvidenceFromCsvs(csvPaths);

  const detectedPws = new Set<WilayahPelayananKode>();
  for (const source of evidence.sourcesLoaded) {
    if (source.expectedPw) detectedPws.add(source.expectedPw);
  }
  for (const pws of evidence.nolgToPws.values()) pws.forEach((pw) => detectedPws.add(pw));
  const countsByPw = Object.fromEntries(
    [...detectedPws].map((pw) => [
      pw,
      { rute: 0, petugas: 0, pelanggan: 0, kelurahanMapped: 0, userScopes: 0 },
    ])
  ) as BackfillWilayahReport['countsByPw'];

  // 1. Evaluasi Rute
  const dbRutes = await database.select().from(ruteCater);
  const resolvedRutePw = new Map<string, WilayahPelayananKode>();
  const unmappedRuteCodes: string[] = [];
  let temporarySharedRute = 0;

  for (const r of dbRutes) {
    if (isTemporaryOrSharedRuteKode(r.kode)) {
      temporarySharedRute++;
      continue;
    }
    const existingPw = normalizeWilayahPelayananKode(r.wilayahPelayananKode);
    const evPws = evidence.ruteToPws.get(r.kode);

    if (evPws && evPws.size === 1) {
      const pw = [...evPws][0]!;
      resolvedRutePw.set(r.kode, pw);
      countsByPw[pw].rute++;
    } else if (!evPws && existingPw) {
      resolvedRutePw.set(r.kode, existingPw);
      countsByPw[existingPw].rute++;
    } else {
      unmappedRuteCodes.push(r.kode);
    }
  }

  // 2. Evaluasi Petugas
  const dbPetugas = await database.select().from(petugasCater);
  const resolvedPetugasPw = new Map<string, WilayahPelayananKode>();
  let unmappedPetugas = 0;

  for (const pt of dbPetugas) {
    if (pt.id === '-') {
      unmappedPetugas++;
      continue;
    }
    const existingPw = normalizeWilayahPelayananKode(pt.wilayahPelayananKode);
    const evPws = evidence.petugasToPws.get(pt.id);
    if (evPws && evPws.size === 1) {
      const pw = [...evPws][0]!;
      resolvedPetugasPw.set(pt.id, pw);
      countsByPw[pw].petugas++;
    } else if (!evPws && existingPw) {
      resolvedPetugasPw.set(pt.id, existingPw);
      countsByPw[existingPw].petugas++;
    } else {
      // Coba turunkan dari rute_cater yang ditugaskan secara bulat ke 1 PW
      const assignedPws = new Set<WilayahPelayananKode>();
      for (const r of dbRutes) {
        if (r.pencatatDefault === pt.id && resolvedRutePw.has(r.kode)) {
          assignedPws.add(resolvedRutePw.get(r.kode)!);
        }
      }
      if (assignedPws.size === 1) {
        const pw = [...assignedPws][0]!;
        resolvedPetugasPw.set(pt.id, pw);
        countsByPw[pw].petugas++;
      } else {
        unmappedPetugas++;
      }
    }
  }

  // 3. Evaluasi Pelanggan per record dari bukti sumber (tanpa auto-fallback ke PW5!)
  const dbPelanggan = await database
    .select({
      nolg: pelanggan.nolg,
      ruteKode: pelanggan.ruteKode,
      kelurahanKode: pelanggan.kelurahanKode,
      wilayahPelayananKode: pelanggan.wilayahPelayananKode,
    })
    .from(pelanggan);

  const resolvedPelangganPw = new Map<string, WilayahPelayananKode>();
  const customerRouteConflicts: WilayahEvidenceConflict[] = [];
  const unmappedPelangganReasons: Record<string, number> = {};
  let matchedByDirectCsv = 0;
  let matchedByDefinitiveRute = 0;
  let unmappedPelanggan = 0;

  const dbKelurahanPwCounts = new Map<string, Map<WilayahPelayananKode, number>>();

  for (const p of dbPelanggan) {
    const directPws = evidence.nolgToPws.get(p.nolg);
    const rutePw =
      p.ruteKode && !isTemporaryOrSharedRuteKode(p.ruteKode)
        ? resolvedRutePw.get(p.ruteKode) ?? null
        : null;
    const existingPw = normalizeWilayahPelayananKode(p.wilayahPelayananKode);

    let chosenPw: WilayahPelayananKode | null = null;

    if (directPws && directPws.size > 1) {
      unmappedPelanggan++;
      unmappedPelangganReasons['KONFLIK_NOLG_LINTAS_PW'] =
        (unmappedPelangganReasons['KONFLIK_NOLG_LINTAS_PW'] ?? 0) + 1;
      continue;
    }

    if (directPws && directPws.size === 1) {
      const csvPw = [...directPws][0]!;
      if (rutePw && rutePw !== csvPw) {
        customerRouteConflicts.push({
          type: 'CUSTOMER_RUTE_PW_CONFLICT',
          key: `rute:${p.ruteKode}`,
          pws: [csvPw, rutePw],
          detail: `Bukti CSV pelanggan (${csvPw}) berbeda dengan PW rute ${p.ruteKode} (${rutePw}).`,
        });
        unmappedPelanggan++;
        unmappedPelangganReasons['KONFLIK_PELANGGAN_VS_RUTE'] =
          (unmappedPelangganReasons['KONFLIK_PELANGGAN_VS_RUTE'] ?? 0) + 1;
        continue;
      }
      chosenPw = csvPw;
      matchedByDirectCsv++;
    } else if (rutePw) {
      chosenPw = rutePw;
      matchedByDefinitiveRute++;
    } else if (existingPw) {
      chosenPw = existingPw;
      matchedByDirectCsv++;
    } else {
      unmappedPelanggan++;
      const reason = !p.ruteKode
        ? 'TANPA_RUTE_DAN_TANPA_BUKTI_CSV'
        : isTemporaryOrSharedRuteKode(p.ruteKode)
          ? 'RUTE_SEMENTARA_99999_TANPA_BUKTI_CSV'
          : 'RUTE_DAN_NOLG_TIDAK_ADA_DI_SUMBER_RESMI';
      unmappedPelangganReasons[reason] = (unmappedPelangganReasons[reason] ?? 0) + 1;
      continue;
    }

    resolvedPelangganPw.set(p.nolg, chosenPw);
    countsByPw[chosenPw].pelanggan++;

    if (p.kelurahanKode) {
      if (!dbKelurahanPwCounts.has(p.kelurahanKode)) {
        dbKelurahanPwCounts.set(p.kelurahanKode, new Map());
      }
      const m = dbKelurahanPwCounts.get(p.kelurahanKode)!;
      m.set(chosenPw, (m.get(chosenPw) ?? 0) + 1);
    }
  }

  // 4. Evaluasi Pemetaan Kelurahan <-> PW (M:N) & Area Layanan
  const dbKelurahans = await database
    .select({
      kode: kelurahan.kode,
      nama: kelurahan.nama,
      kecamatanNama: kecamatan.nama,
    })
    .from(kelurahan)
    .leftJoin(kecamatan, sql`${kelurahan.kecamatanKode} = ${kecamatan.kode}`);

  const kelurahanCodeSet = new Set(dbKelurahans.map((k) => k.kode));
  const kelurahanByNormKey = new Map<string, string>();
  const kelurahanByNameOnly = new Map<string, string[]>();

  for (const k of dbKelurahans) {
    const kName = normalizeGeoName(k.nama);
    const kecName = normalizeGeoName(k.kecamatanNama);
    if (kName && kecName) {
      kelurahanByNormKey.set(`${kecName}::${kName}`, k.kode);
    }
    if (kName) {
      if (!kelurahanByNameOnly.has(kName)) kelurahanByNameOnly.set(kName, []);
      kelurahanByNameOnly.get(kName)!.push(k.kode);
    }
  }

  const wpKelurahanPairs: Array<{
    wilayahPelayananKode: WilayahPelayananKode;
    kelurahanKode: string;
    jumlahPelangganAktif: number;
    sumberMapping: string;
  }> = [];

  for (const [kelKode, pwMap] of dbKelurahanPwCounts) {
    if (!kelurahanCodeSet.has(kelKode)) continue;
    for (const [pw, cnt] of pwMap) {
      wpKelurahanPairs.push({
        wilayahPelayananKode: pw,
        kelurahanKode: kelKode,
        jumlahPelangganAktif: cnt,
        sumberMapping: 'DB_PELANGGAN_TERVERIFIKASI',
      });
      countsByPw[pw].kelurahanMapped++;
    }
  }

  let sharedBoundaryKelurahanCount = 0;
  for (const [, pwMap] of dbKelurahanPwCounts) {
    if (pwMap.size > 1) sharedBoundaryKelurahanCount++;
  }

  const dbAreas = await database.select().from(areaLayanan);
  const resolvedAreaLinks: Array<{
    kodeDesa: string;
    kelurahanKode: string | null;
    wilayahPelayananKode: WilayahPelayananKode | null;
  }> = [];

  for (const area of dbAreas) {
    let kelKode: string | null = null;
    if (kelurahanCodeSet.has(area.kodeDesa)) {
      kelKode = area.kodeDesa;
    } else {
      const key = `${normalizeGeoName(area.kecamatan)}::${normalizeGeoName(area.kelurahan)}`;
      if (kelurahanByNormKey.has(key)) {
        kelKode = kelurahanByNormKey.get(key)!;
      } else {
        const byName = kelurahanByNameOnly.get(normalizeGeoName(area.kelurahan));
        if (byName && byName.length === 1) {
          kelKode = byName[0]!;
        }
      }
    }

    let areaPw: WilayahPelayananKode | null = null;
    if (kelKode && dbKelurahanPwCounts.has(kelKode)) {
      const servingPws = [...dbKelurahanPwCounts.get(kelKode)!.keys()];
      if (servingPws.length === 1) {
        areaPw = servingPws[0]!;
      }
    } else if (area.wilayah) {
      areaPw = normalizeWilayahPelayananKode(area.wilayah);
    }

    if (kelKode || areaPw) {
      resolvedAreaLinks.push({
        kodeDesa: area.kodeDesa,
        kelurahanKode: kelKode,
        wilayahPelayananKode: areaPw,
      });
    }
  }

  // 5. Evaluasi Scope Pengguna dari Pegawai
  const dbPegawai = await database.select().from(pegawai);
  const userScopesToUpsert: Array<{ userId: string; pw: WilayahPelayananKode }> = [];
  let crossWilayahHqUsers = 0;
  let unmappedPegawai = 0;

  for (const pg of dbPegawai) {
    const rawWk = (pg.wilayahKerja ?? '').trim().toUpperCase();
    if (rawWk === 'KANTOR_PUSAT') {
      crossWilayahHqUsers++;
      continue;
    }
    const pw = normalizeWilayahPelayananKode(rawWk);
    if (pw && pg.userId) {
      userScopesToUpsert.push({ userId: pg.userId, pw });
      countsByPw[pw].userScopes++;
    } else if (!pw) {
      unmappedPegawai++;
    }
  }

  // 6. Hitung baris transaksi yang masih NULL wilayah_pelayanan_kode
  const [txNullCounts] = await database.execute(sql`
    SELECT
      (SELECT count(*)::int FROM daftar_catat WHERE wilayah_pelayanan_kode IS NULL) AS dpm_null,
      (SELECT count(*)::int FROM cater_baca_meter WHERE wilayah_pelayanan_kode IS NULL) AS cater_null,
      (SELECT count(*)::int FROM rekening_drd WHERE wilayah_pelayanan_kode IS NULL) AS drd_null,
      (SELECT count(*)::int FROM pengaduan WHERE wilayah_pelayanan_kode IS NULL AND pelanggan_id IS NOT NULL) AS pengaduan_null
  `);
  const txNull = txNullCounts as Record<string, unknown>;

  const dbPeriodes = await database.select().from(periodePenagihan);

  const report: BackfillWilayahReport = {
    mode: isApply ? 'APPLIED' : 'PREVIEW',
    sourcesLoaded: evidence.sourcesLoaded,
    countsByPw,
    summary: {
      totalRuteInDb: dbRutes.length,
      matchedRute: resolvedRutePw.size,
      temporarySharedRute,
      unmappedRute: unmappedRuteCodes.length,
      totalPetugasInDb: dbPetugas.length,
      matchedPetugas: resolvedPetugasPw.size,
      unmappedPetugas,
      totalPelangganInDb: dbPelanggan.length,
      matchedPelangganByDirectCsv: matchedByDirectCsv,
      matchedPelangganByDefinitiveRute: matchedByDefinitiveRute,
      unmappedPelanggan,
      kelurahanMappingsTotal: wpKelurahanPairs.length,
      sharedBoundaryKelurahanCount,
      areaLayananLinkedCount: resolvedAreaLinks.length,
      userScopesMapped: userScopesToUpsert.length,
      crossWilayahHqUsers,
      unmappedPegawai,
      dpmRowsToBackfill: Number(txNull.dpm_null ?? 0),
      caterRowsToBackfill: Number(txNull.cater_null ?? 0),
      drdRowsToBackfill: Number(txNull.drd_null ?? 0),
      pengaduanRowsToBackfill: Number(txNull.pengaduan_null ?? 0),
      periodeWilayahRowsSynced: 0,
    },
    exceptions: {
      evidenceConflictsCount: evidence.conflicts.length,
      evidenceConflictsSample: evidence.conflicts.slice(0, 20),
      customerRouteConflictsCount: customerRouteConflicts.length,
      customerRouteConflictsSample: customerRouteConflicts.slice(0, 20),
      unmappedRuteCodes: unmappedRuteCodes.slice(0, 50),
      unmappedPelangganReasons,
    },
  };

  if (!isApply) {
    return report;
  }

  if (
    (evidence.conflicts.length > 0 || customerRouteConflicts.length > 0) &&
    !options.allowApplyWithConflicts
  ) {
    throw new Error(
      `Backfill dibatalkan karena ditemukan konflik pemetaan (${evidence.conflicts.length} konflik sumber, ${customerRouteConflicts.length} konflik rute pelanggan). Selesaikan konflik terlebih dahulu.`
    );
  }

  const beforeSnap = await captureReconciliationSnapshot(database);

  let periodeWilayahSynced = 0;

  await database.transaction(async (tx) => {
    await seedWilayahPelayanan(tx);
    const activeDetectedPws = new Set<WilayahPelayananKode>([
      ...resolvedRutePw.values(),
      ...resolvedPetugasPw.values(),
      ...resolvedPelangganPw.values(),
    ]);
    for (const pw of activeDetectedPws) {
      await tx
        .insert(wilayahPelayanan)
        .values({
          kode: pw,
          wpNomor: /^PW[1-9][0-9]*$/.test(pw) ? pw.slice(2) : pw,
          nama: `Pelayanan Wilayah ${pw}`,
          aktif: true,
          urutan: /^PW[1-9][0-9]*$/.test(pw) ? Number(pw.slice(2)) : 1000,
        })
        .onConflictDoNothing({ target: wilayahPelayanan.kode });
    }

    // 1. Update rute_cater per-PW batch
    for (const pw of activeDetectedPws) {
      const kodes = [...resolvedRutePw.entries()]
        .filter(([, targetPw]) => targetPw === pw)
        .map(([kode]) => kode);
      if (kodes.length > 0) {
        await tx
          .update(ruteCater)
          .set({ wilayahPelayananKode: pw })
          .where(inArray(ruteCater.kode, kodes));
      }
    }

    // 2. Update petugas_cater per-PW batch
    for (const pw of activeDetectedPws) {
      const ids = [...resolvedPetugasPw.entries()]
        .filter(([, targetPw]) => targetPw === pw)
        .map(([id]) => id);
      if (ids.length > 0) {
        await tx
          .update(petugasCater)
          .set({ wilayahPelayananKode: pw })
          .where(inArray(petugasCater.id, ids));
      }
    }

    // 3. Update pelanggan dalam batch 2.500 baris per-PW
    const BATCH_SIZE = 2500;
    for (const pw of activeDetectedPws) {
      const nolgs = [...resolvedPelangganPw.entries()]
        .filter(([, targetPw]) => targetPw === pw)
        .map(([nolg]) => nolg);

      for (let i = 0; i < nolgs.length; i += BATCH_SIZE) {
        const chunk = nolgs.slice(i, i + BATCH_SIZE);
        await tx
          .update(pelanggan)
          .set({ wilayahPelayananKode: pw })
          .where(inArray(pelanggan.nolg, chunk));
      }
    }

    // 4. Upsert wilayah_pelayanan_kelurahan
    for (const pair of wpKelurahanPairs) {
      await tx
        .insert(wilayahPelayananKelurahan)
        .values({
          wilayahPelayananKode: pair.wilayahPelayananKode,
          kelurahanKode: pair.kelurahanKode,
          sumberMapping: pair.sumberMapping,
          jumlahPelangganAktif: pair.jumlahPelangganAktif,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            wilayahPelayananKelurahan.wilayahPelayananKode,
            wilayahPelayananKelurahan.kelurahanKode,
          ],
          set: {
            jumlahPelangganAktif: pair.jumlahPelangganAktif,
            sumberMapping: pair.sumberMapping,
            updatedAt: new Date(),
          },
        });
    }

    // 5. Update area_layanan links
    for (const link of resolvedAreaLinks) {
      await tx.execute(sql`
        UPDATE area_layanan
        SET
          kelurahan_kode = COALESCE(${link.kelurahanKode}, kelurahan_kode),
          wilayah_pelayanan_kode = COALESCE(${link.wilayahPelayananKode}, wilayah_pelayanan_kode)
        WHERE kode_desa = ${link.kodeDesa}
      `);
    }

    // 6. Upsert user_wilayah_pelayanan_scope dari pegawai
    for (const scopeItem of userScopesToUpsert) {
      await tx
        .insert(userWilayahPelayananScope)
        .values({
          userId: scopeItem.userId,
          wilayahPelayananKode: scopeItem.pw,
          isPrimary: true,
          catatan: 'Backfill dari pegawai.wilayah_kerja',
        })
        .onConflictDoUpdate({
          target: [
            userWilayahPelayananScope.userId,
            userWilayahPelayananScope.wilayahPelayananKode,
          ],
          set: {
            isPrimary: true,
            updatedAt: new Date(),
          },
        });
    }

    // 7. Backfill snapshot wilayah_pelayanan_kode pada transaksi (hanya baris yang masih NULL;
    // diizinkan oleh trigger 0031 karena tidak memodifikasi angka tagihan/bacaan sama sekali)
    await tx.execute(sql`
      UPDATE daftar_catat d
      SET wilayah_pelayanan_kode = p.wilayah_pelayanan_kode
      FROM pelanggan p
      WHERE d.nolg = p.nolg
        AND d.wilayah_pelayanan_kode IS NULL
        AND p.wilayah_pelayanan_kode IS NOT NULL
    `);

    await tx.execute(sql`
      UPDATE cater_baca_meter c
      SET wilayah_pelayanan_kode = p.wilayah_pelayanan_kode
      FROM pelanggan p
      WHERE c.nolg = p.nolg
        AND c.wilayah_pelayanan_kode IS NULL
        AND p.wilayah_pelayanan_kode IS NOT NULL
    `);

    await tx.execute(sql`
      UPDATE rekening_drd r
      SET wilayah_pelayanan_kode = p.wilayah_pelayanan_kode
      FROM pelanggan p
      WHERE r.nolg = p.nolg
        AND r.wilayah_pelayanan_kode IS NULL
        AND p.wilayah_pelayanan_kode IS NOT NULL
    `);

    await tx.execute(sql`
      UPDATE pengaduan g
      SET wilayah_pelayanan_kode = p.wilayah_pelayanan_kode
      FROM pelanggan p
      WHERE g.pelanggan_id = p.nolg
        AND g.wilayah_pelayanan_kode IS NULL
        AND p.wilayah_pelayanan_kode IS NOT NULL
    `);

    // 8. Sinkronisasi periode_penagihan_wilayah hanya untuk PW yang memiliki data di masing-masing periode
    for (const per of dbPeriodes) {
      const pwStats = await tx.execute(sql`
        WITH active_pws AS (
          SELECT DISTINCT wilayah_pelayanan_kode AS pw
          FROM daftar_catat
          WHERE periode = ${per.periode} AND wilayah_pelayanan_kode IS NOT NULL
          UNION
          SELECT DISTINCT wilayah_pelayanan_kode AS pw
          FROM rekening_drd
          WHERE thbl = ${per.periode} AND wilayah_pelayanan_kode IS NOT NULL
        )
        SELECT
          ap.pw,
          COALESCE(
            (SELECT count(*)::int FROM rekening_drd r WHERE r.thbl = ${per.periode} AND r.wilayah_pelayanan_kode = ap.pw),
            0
          ) AS drd_sl,
          (SELECT count(*)::int FROM daftar_catat d WHERE d.periode = ${per.periode} AND d.wilayah_pelayanan_kode = ap.pw) AS dpm_sl,
          (SELECT sum(r.pakai_m3)::numeric(12,2)::text FROM rekening_drd r WHERE r.thbl = ${per.periode} AND r.wilayah_pelayanan_kode = ap.pw) AS total_m3,
          (SELECT sum(r.total_tagihan)::numeric(15,2)::text FROM rekening_drd r WHERE r.thbl = ${per.periode} AND r.wilayah_pelayanan_kode = ap.pw) AS total_tagihan
        FROM active_pws ap
      `);

      for (const row of pwStats as unknown as Array<Record<string, unknown>>) {
        const pw = normalizeWilayahPelayananKode(row.pw);
        if (!pw) continue;
        const drdSl = Number(row.drd_sl ?? 0);
        const dpmSl = Number(row.dpm_sl ?? 0);

        await tx
          .insert(periodePenagihanWilayah)
          .values({
            periode: per.periode,
            wilayahPelayananKode: pw,
            status: per.status,
            tanggalJatuhTempo: per.tanggalJatuhTempo,
            ditutupAt: per.ditutupAt,
            ditutupById: per.ditutupById,
            dibukaAt: per.dibukaAt,
            dibukaById: per.dibukaById,
            alasanBuka: per.alasanBuka,
            masterPelUploadedAt: per.masterPelUploadedAt,
            masterPelConfirmedAt: per.masterPelConfirmedAt,
            masterPelTarget: per.masterPelTarget,
            jumlahSl: drdSl > 0 ? drdSl : dpmSl,
            totalM3: row.total_m3 ? String(row.total_m3) : null,
            totalTagihan: row.total_tagihan ? String(row.total_tagihan) : null,
          })
          .onConflictDoUpdate({
            target: [
              periodePenagihanWilayah.periode,
              periodePenagihanWilayah.wilayahPelayananKode,
            ],
            set: {
              jumlahSl: drdSl > 0 ? drdSl : dpmSl,
              totalM3: row.total_m3 ? String(row.total_m3) : null,
              totalTagihan: row.total_tagihan ? String(row.total_tagihan) : null,
              updatedAt: new Date(),
            },
          });
        periodeWilayahSynced++;
      }
    }
  });

  const afterSnap = await captureReconciliationSnapshot(database);
  const verifiedZeroDataLoss =
    beforeSnap.pelanggan === afterSnap.pelanggan &&
    beforeSnap.rute === afterSnap.rute &&
    beforeSnap.dpm === afterSnap.dpm &&
    beforeSnap.cater === afterSnap.cater &&
    beforeSnap.drd === afterSnap.drd &&
    beforeSnap.drdTotalTagihan === afterSnap.drdTotalTagihan;

  if (!verifiedZeroDataLoss) {
    throw new Error(
      'Rekonsiliasi pasca-backfill mendeteksi selisih jumlah baris atau total tagihan!'
    );
  }

  report.summary.periodeWilayahRowsSynced = periodeWilayahSynced;
  report.reconciliation = {
    before: beforeSnap,
    after: afterSnap,
    verifiedZeroDataLoss,
  };

  return report;
}

if (import.meta.main) {
  const apply = process.argv.includes('--apply');
  backfillWilayahPelayanan({ apply })
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
    })
    .catch((error) => {
      console.error('Backfill wilayah pelayanan gagal:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await conn.end({ timeout: 5 });
    });
}

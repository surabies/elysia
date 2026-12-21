import { createReadStream, createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { inArray, sql } from 'drizzle-orm';
import {
  conn,
  db,
  kecamatan,
  kelurahan,
  importCustomerVerificationGeoJson,
  importProgresCater,
  pipaJaringan,
  parseAreaLayananCollection,
  parseCustomerVerificationGeoJson,
  pelanggan,
  wilayahPelayanan,
  upsertAreaLayanan,
  type AreaLayananCollection,
  type CustomerVerificationGeoJsonParseResult,
  type DBExecutor,
  type ImportProgresCaterPreview,
  type NewPipaJaringan,
} from '@cater/db';
import {
  isWilayahPelayananKode,
  type WilayahPelayananKode,
} from '@cater/types';

const CSV_MAX_BYTES = 50 * 1024 * 1024;
const GEOJSON_MAX_BYTES = 20 * 1024 * 1024;
const VERIFICATION_SCOPE_LOOKUP_BATCH_SIZE = 500;
const PIPE_FEATURE_MAX_COUNT = 50_000;
const PIPE_IMPORT_BATCH_SIZE = 300;

type PipeNetworkRecord = Omit<NewPipaJaringan, 'createdAt' | 'updatedAt'>;

interface PipeNetworkGeometry {
  type: 'MultiLineString';
  coordinates: number[][][];
}

interface PipeNetworkParseResult {
  records: PipeNetworkRecord[];
  totalFeatureCount: number;
  skippedMissingGeometryCount: number;
  skippedInvalidGeometryCount: number;
}

interface PipeNetworkImportSummary
  extends Omit<PipeNetworkParseResult, 'records'> {
  importableFeatureCount: number;
  insertCount: number;
  updateCount: number;
  unchangedCount: number;
  fingerprint: string;
}

export interface InitialMasterImportFiles {
  customerImports?: Array<{
    file: File;
    targetPw: string;
  }>;
  areaGeoJson?: File;
  verificationGeoJson?: File;
}

export interface InitialMasterImportPreviewOptions {
  checkDatabaseConflicts?: boolean;
  database?: DBExecutor;
}

export class InitialMasterImportValidationError extends Error {}

export class InitialMasterImportBusyError extends Error {}

function asImportValidationError(error: unknown) {
  if (error instanceof InitialMasterImportValidationError) return error;
  return new InitialMasterImportValidationError(
    error instanceof Error ? error.message : 'Isi paket impor tidak valid.',
  );
}

function assertUploadFile(
  file: File | undefined,
  label: string,
  extensions: string[],
  maxBytes: number,
): asserts file is File {
  if (!file || typeof file.size !== 'number' || typeof file.name !== 'string') {
    throw new InitialMasterImportValidationError(`Berkas ${label} wajib dipilih.`);
  }
  if (file.size === 0) {
    throw new InitialMasterImportValidationError(`Berkas ${label} kosong.`);
  }
  if (file.size > maxBytes) {
    throw new InitialMasterImportValidationError(
      `Berkas ${label} melebihi batas ${Math.round(maxBytes / 1024 / 1024)} MB.`,
    );
  }
  if (!extensions.some((extension) => file.name.toLowerCase().endsWith(extension))) {
    throw new InitialMasterImportValidationError(
      `Berkas ${label} harus memakai ekstensi ${extensions.join(' atau ')}.`,
    );
  }
}

async function writeUpload(file: File, destination: string) {
  async function* readChunks() {
    const reader = file.stream().getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) return;
        yield value;
      }
    } finally {
      reader.releaseLock();
    }
  }

  await pipeline(Readable.from(readChunks()), createWriteStream(destination, { flags: 'wx' }));
}

async function readGeoJson(filePath: string, label: string): Promise<unknown> {
  try {
    return JSON.parse((await readFile(filePath, 'utf8')).replace(/^\uFEFF/, '')) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new InitialMasterImportValidationError(
        `Berkas ${label} bukan JSON yang valid.`,
      );
    }
    throw error;
  }
}

function normalizeAreaName(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pipeText(
  properties: Record<string, unknown>,
  propertyName: string,
  maxLength: number | null,
  featureNumber: number,
) {
  const value = properties[propertyName];
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new InitialMasterImportValidationError(
      `Feature pipa ke-${featureNumber}: properti "${propertyName}" harus berupa teks atau angka.`,
    );
  }

  const normalized = String(value).trim();
  if (!normalized) return null;
  if (maxLength !== null && normalized.length > maxLength) {
    throw new InitialMasterImportValidationError(
      `Feature pipa ke-${featureNumber}: properti "${propertyName}" melebihi ${maxLength} karakter.`,
    );
  }
  return normalized;
}

function pipeInteger(
  value: unknown,
  propertyName: string,
  featureNumber: number,
  required = false,
) {
  if (value === null || value === undefined || value === '') {
    if (required) {
      throw new InitialMasterImportValidationError(
        `Feature pipa ke-${featureNumber}: properti "${propertyName}" wajib diisi.`,
      );
    }
    return null;
  }
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new InitialMasterImportValidationError(
      `Feature pipa ke-${featureNumber}: properti "${propertyName}" harus berupa bilangan bulat.`,
    );
  }
  if (typeof value === 'string' && !/^-?\d+$/.test(value.trim())) {
    throw new InitialMasterImportValidationError(
      `Feature pipa ke-${featureNumber}: properti "${propertyName}" harus berupa bilangan bulat.`,
    );
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  if (
    !Number.isSafeInteger(parsed) ||
    (required && (parsed < 1 || parsed > 2_147_483_647))
  ) {
    throw new InitialMasterImportValidationError(
      `Feature pipa ke-${featureNumber}: properti "${propertyName}" harus berupa bilangan bulat${required ? ' positif dalam rentang kolom database' : ''}.`,
    );
  }
  return parsed;
}

function pipeLength(value: unknown, featureNumber: number) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new InitialMasterImportValidationError(
      `Feature pipa ke-${featureNumber}: "Panjang (m)" harus berupa angka nol atau lebih.`,
    );
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new InitialMasterImportValidationError(
      `Feature pipa ke-${featureNumber}: "Panjang (m)" harus berupa angka nol atau lebih.`,
    );
  }
  return parsed;
}

function isCoordinatePosition(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value.every(
      (coordinate) =>
        typeof coordinate === 'number' && Number.isFinite(coordinate),
    )
  );
}

function parsePipeGeometry(value: unknown): {
  geometry: PipeNetworkGeometry | null;
  reason: 'missing' | 'invalid' | null;
} {
  if (value === null || value === undefined) {
    return { geometry: null, reason: 'missing' };
  }
  if (!isRecord(value)) return { geometry: null, reason: 'invalid' };

  let lines: unknown[];
  if (value.type === 'LineString' && Array.isArray(value.coordinates)) {
    lines = [value.coordinates];
  } else if (value.type === 'MultiLineString' && Array.isArray(value.coordinates)) {
    lines = value.coordinates;
  } else {
    return { geometry: null, reason: 'invalid' };
  }

  if (lines.length === 0) return { geometry: null, reason: 'invalid' };
  const coordinates: number[][][] = [];

  for (const line of lines) {
    if (!Array.isArray(line) || line.length < 2) {
      return { geometry: null, reason: 'invalid' };
    }
    const positions: number[][] = [];
    for (const position of line) {
      if (!isCoordinatePosition(position)) {
        return { geometry: null, reason: 'invalid' };
      }
      if (
        position[0] < -180 ||
        position[0] > 180 ||
        position[1] < -90 ||
        position[1] > 90
      ) {
        return { geometry: null, reason: 'invalid' };
      }
      positions.push(position);
    }
    coordinates.push(positions);
  }

  return {
    geometry: { type: 'MultiLineString', coordinates },
    reason: null,
  };
}

export function parsePipeNetworkGeoJson(source: unknown): PipeNetworkParseResult {
  if (
    !isRecord(source) ||
    source.type !== 'FeatureCollection' ||
    !Array.isArray(source.features)
  ) {
    throw new InitialMasterImportValidationError(
      'Berkas jaringan pipa harus berupa GeoJSON FeatureCollection.',
    );
  }
  if (source.features.length === 0) {
    throw new InitialMasterImportValidationError(
      'FeatureCollection jaringan pipa tidak berisi segmen.',
    );
  }
  if (source.features.length > PIPE_FEATURE_MAX_COUNT) {
    throw new InitialMasterImportValidationError(
      `Jumlah feature jaringan pipa melebihi batas ${PIPE_FEATURE_MAX_COUNT.toLocaleString('id-ID')}.`,
    );
  }

  const seenIds = new Set<number>();
  const records: PipeNetworkRecord[] = [];
  let skippedMissingGeometryCount = 0;
  let skippedInvalidGeometryCount = 0;

  for (const [index, rawFeature] of source.features.entries()) {
    const featureNumber = index + 1;
    if (!isRecord(rawFeature) || rawFeature.type !== 'Feature' || !isRecord(rawFeature.properties)) {
      throw new InitialMasterImportValidationError(
        `Feature pipa ke-${featureNumber} tidak memiliki struktur Feature dan properties yang valid.`,
      );
    }

    const properties = rawFeature.properties;
    const id = pipeInteger(properties.id, 'id', featureNumber, true);
    if (id === null) {
      throw new InitialMasterImportValidationError(
        `Feature pipa ke-${featureNumber} tidak memiliki id yang valid.`,
      );
    }
    if (seenIds.has(id)) {
      throw new InitialMasterImportValidationError(
        `ID pipa ${id} muncul lebih dari satu kali. Perbaiki duplikasi sebelum impor.`,
      );
    }
    seenIds.add(id);

    const parsedGeometry = parsePipeGeometry(rawFeature.geometry);
    if (!parsedGeometry.geometry) {
      if (parsedGeometry.reason === 'missing') skippedMissingGeometryCount++;
      else skippedInvalidGeometryCount++;
      continue;
    }

    const fid =
      properties.fid === null || properties.fid === undefined || properties.fid === ''
        ? null
        : pipeInteger(properties.fid, 'fid', featureNumber);
    const panjangMeter = pipeLength(properties['Panjang (m)'], featureNumber);
    const pelayanan = pipeText(properties, 'Pelayanan', 100, featureNumber);
    const sumberData =
      pipeText(properties, 'Sumber Data', 100, featureNumber) ?? 'GIS STI';
    const statusPipa =
      pipeText(properties, 'Status Pipa', 100, featureNumber) ?? 'Aktif';

    records.push({
      id,
      fid,
      kodePipa: pipeText(properties, 'Kode Pipa', 100, featureNumber),
      jenisPipa: pipeText(properties, 'Jenis Pipa', 100, featureNumber),
      material: pipeText(properties, 'Material Pipa', 100, featureNumber),
      diameter: pipeText(properties, 'Diameter Pipa', 100, featureNumber),
      diameterDalam: pipeText(properties, 'Diameter Dalam', 100, featureNumber),
      kedalaman: pipeText(properties, 'Kedalaman Pipa', 100, featureNumber),
      tahunPasang: pipeText(properties, 'Tahun Pasang', 50, featureNumber),
      tahunGanti: pipeText(properties, 'Tahun Ganti', 50, featureNumber),
      lokasi: pipeText(properties, 'Lokasi', null, featureNumber),
      pelaksana: pipeText(properties, 'Pelaksana', 150, featureNumber),
      pelayanan,
      jenisJaringan: pipeText(properties, 'Jenis Jaringan', 100, featureNumber),
      jenisMaterial: pipeText(properties, 'Jenis Material', 150, featureNumber),
      sumberData,
      posisiPipa: pipeText(properties, 'Posisi Pipa', 100, featureNumber),
      fungsi: pipeText(properties, 'Fungsi', 100, featureNumber),
      steptest: pipeText(properties, 'Steptest', 100, featureNumber),
      jaringanDma: pipeText(properties, 'Jaringan DMA', 100, featureNumber),
      dma: pipeText(properties, 'DMA', 100, featureNumber),
      sumberAir: pipeText(properties, 'Sumber Air', 150, featureNumber),
      petugasUpdate: pipeText(properties, 'Petugas Update QGIS', 150, featureNumber),
      panjangMeter,
      statusPipa,
      keterangan: pipeText(properties, 'Keterangan', null, featureNumber),
      geometry: parsedGeometry.geometry,
    });
  }

  if (records.length === 0) {
    throw new InitialMasterImportValidationError(
      'Tidak ada segmen jaringan pipa dengan geometri yang valid untuk diproses.',
    );
  }

  return {
    records,
    totalFeatureCount: source.features.length,
    skippedMissingGeometryCount,
    skippedInvalidGeometryCount,
  };
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(',')}]`;
  }
  if (isRecord(value)) {
    const entries = Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableSerialize(item)}`);
    return `{${entries.join(',')}}`;
  }
  return value === undefined ? 'undefined' : (JSON.stringify(value) ?? 'undefined');
}

function samePipeRecord(left: PipeNetworkRecord, right: PipeNetworkRecord) {
  return stableSerialize(left) === stableSerialize(right);
}

async function withTemporaryPipeUpload<T>(
  file: File,
  callback: (filePath: string) => Promise<T>,
) {
  assertUploadFile(
    file,
    'jaringan pipa GeoJSON',
    ['.geojson', '.json'],
    GEOJSON_MAX_BYTES,
  );
  const temporaryDirectory = await mkdtemp(
    path.join(os.tmpdir(), 'cater-pipe-import-'),
  );
  try {
    const filePath = path.join(temporaryDirectory, 'pipe-network.geojson');
    await writeUpload(file, filePath);
    return await callback(filePath);
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

async function fingerprintFile(filePath: string) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(filePath), hash);
  return hash.digest('hex');
}

async function preparePipeNetworkImport(filePath: string) {
  const source = await readGeoJson(filePath, 'jaringan pipa GeoJSON');
  let parsed: PipeNetworkParseResult;
  try {
    parsed = parsePipeNetworkGeoJson(source);
  } catch (error) {
    throw asImportValidationError(error);
  }

  const fingerprint = await fingerprintFile(filePath);
  const ids = parsed.records.map((record) => record.id);
  const existingRows = await db
    .select()
    .from(pipaJaringan)
    .where(inArray(pipaJaringan.id, ids));
  const existingById = new Map(existingRows.map((record) => [record.id, record]));
  let insertCount = 0;
  let updateCount = 0;
  let unchangedCount = 0;

  for (const record of parsed.records) {
    const existing = existingById.get(record.id);
    if (!existing) {
      insertCount++;
    } else if (samePipeRecord(record, existing)) {
      unchangedCount++;
    } else {
      updateCount++;
    }
  }

  return {
    ...parsed,
    fingerprint,
    importableFeatureCount: parsed.records.length,
    insertCount,
    updateCount,
    unchangedCount,
  } satisfies PipeNetworkImportSummary;
}

export async function previewPipeNetworkImport(file: File) {
  return withTemporaryPipeUpload(file, async (filePath) => {
    const prepared = await preparePipeNetworkImport(filePath);
    return {
      totalFeatureCount: prepared.totalFeatureCount,
      skippedMissingGeometryCount: prepared.skippedMissingGeometryCount,
      skippedInvalidGeometryCount: prepared.skippedInvalidGeometryCount,
      importableFeatureCount: prepared.importableFeatureCount,
      insertCount: prepared.insertCount,
      updateCount: prepared.updateCount,
      unchangedCount: prepared.unchangedCount,
      fingerprint: prepared.fingerprint,
    };
  });
}

export function mapAreasToKelurahan(
  collection: AreaLayananCollection,
  kelurahans: Array<{ kode: string; nama: string; kecamatanKode: string }>,
  kecamatans: Array<{ kode: string; nama: string }>,
) {
  const kecamatanNames = new Map(
    kecamatans.map((kecamatan) => [kecamatan.kode, kecamatan.nama]),
  );
  const kelurahanByName = new Map<string, typeof kelurahans>();

  for (const kelurahan of kelurahans) {
    const key = normalizeAreaName(kelurahan.nama);
    const matches = kelurahanByName.get(key) ?? [];
    matches.push(kelurahan);
    kelurahanByName.set(key, matches);
  }

  const features: AreaLayananCollection['features'] = [];
  let unmatchedAreaCount = 0;

  for (const feature of collection.features) {
    const candidates = kelurahanByName.get(
      normalizeAreaName(feature.properties.DESA_KELUR),
    );
    const matches = candidates?.filter(
      (kelurahan) =>
        normalizeAreaName(
          kecamatanNames.get(kelurahan.kecamatanKode) ?? '',
        ) === normalizeAreaName(feature.properties.KECAMATAN),
    );

    if (matches && matches.length > 1) {
      throw new InitialMasterImportValidationError(
        `Nama area "${feature.properties.DESA_KELUR}" cocok dengan lebih dari satu kelurahan pada master yang tersedia.`,
      );
    }

    const matched = matches?.[0];
    if (!matched) {
      unmatchedAreaCount++;
      continue;
    }

    const kecamatan = kecamatanNames.get(matched.kecamatanKode);
    if (!kecamatan) {
      unmatchedAreaCount++;
      continue;
    }

    features.push({
      ...feature,
      properties: {
        KODE_DESA: matched.kode,
        DESA_KELUR: matched.nama,
        KECAMATAN: kecamatan,
      },
    });
  }

  if (features.length === 0) {
    throw new InitialMasterImportValidationError(
      'Tidak ada area GeoJSON yang cocok dengan master kelurahan dan kecamatan yang tersedia.',
    );
  }

  return {
    collection: parseAreaLayananCollection({
      type: 'FeatureCollection',
      features,
    }),
    unmatchedAreaCount,
  };
}

interface InitialMasterImportPaths {
  customerImports: Array<{
    csvPath: string;
    fileName: string;
    targetPw: WilayahPelayananKode;
  }>;
  areaGeoJsonPath?: string;
  verificationGeoJsonPath?: string;
}

async function withTemporaryUploads<T>(
  files: InitialMasterImportFiles,
  callback: (paths: InitialMasterImportPaths) => Promise<T>,
) {
  const customerImports = files.customerImports ?? [];
  if (
    customerImports.length === 0 &&
    !files.areaGeoJson &&
    !files.verificationGeoJson
  ) {
    throw new InitialMasterImportValidationError(
      'Pilih setidaknya satu berkas data untuk divalidasi.',
    );
  }
  if (customerImports.length > 100) {
    throw new InitialMasterImportValidationError(
      'Batch hanya dapat memuat maksimal 100 wilayah dalam satu operasi.',
    );
  }
  const seenTargets = new Set<WilayahPelayananKode>();
  for (const [index, customerImport] of customerImports.entries()) {
    if (!isWilayahPelayananKode(customerImport.targetPw)) {
      throw new InitialMasterImportValidationError(
        `Target CSV ke-${index + 1} harus berupa kode wilayah aktif, mis. PW1 atau PW12.`,
      );
    }
    if (seenTargets.has(customerImport.targetPw)) {
      throw new InitialMasterImportValidationError(
        `Batch memiliki lebih dari satu CSV untuk ${customerImport.targetPw}.`,
      );
    }
    seenTargets.add(customerImport.targetPw);
    assertUploadFile(
      customerImport.file,
      `CSV ProgresCater ${customerImport.targetPw}`,
      ['.csv'],
      CSV_MAX_BYTES,
    );
  }
  if (files.verificationGeoJson && customerImports.length === 0) {
    throw new InitialMasterImportValidationError(
      'GeoJSON verifikasi harus dibatasi oleh batch CSV pelanggan dengan target PW yang eksplisit.',
    );
  }
  if (files.areaGeoJson) {
    assertUploadFile(
      files.areaGeoJson,
      'area layanan GeoJSON',
      ['.geojson', '.json'],
      GEOJSON_MAX_BYTES,
    );
  }
  if (files.verificationGeoJson) {
    assertUploadFile(
      files.verificationGeoJson,
      'verifikasi GeoJSON',
      ['.geojson', '.json'],
      GEOJSON_MAX_BYTES,
    );
  }

  const temporaryDirectory = await mkdtemp(
    path.join(os.tmpdir(), 'cater-initial-master-'),
  );
  try {
    const paths: InitialMasterImportPaths = {
      customerImports: [],
    };
    for (const [index, customerImport] of customerImports.entries()) {
      if (!isWilayahPelayananKode(customerImport.targetPw)) {
        throw new InitialMasterImportValidationError(
          `Target CSV ke-${index + 1} harus berupa kode wilayah aktif, mis. PW1 atau PW12.`,
        );
      }
      const safeName = customerImport.file.name
        .replace(/[\\/]/g, '_')
        .replace(/[^A-Za-z0-9._-]/g, '_');
      const csvPath = path.join(
        temporaryDirectory,
        `${index + 1}-${safeName}`,
      );
      await writeUpload(customerImport.file, csvPath);
      paths.customerImports.push({
        csvPath,
        fileName: customerImport.file.name,
        targetPw: customerImport.targetPw,
      });
    }
    if (files.areaGeoJson) {
      paths.areaGeoJsonPath = path.join(temporaryDirectory, 'areas.geojson');
      await writeUpload(files.areaGeoJson, paths.areaGeoJsonPath);
    }
    if (files.verificationGeoJson) {
      paths.verificationGeoJsonPath = path.join(
        temporaryDirectory,
        'verification.geojson',
      );
      await writeUpload(
        files.verificationGeoJson,
        paths.verificationGeoJsonPath,
      );
    }

    return await callback(paths);
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

async function prepareImport(
  paths: InitialMasterImportPaths,
  options: InitialMasterImportPreviewOptions = {},
) {
  const database = options.database ?? db;
  const [areaSource, verificationSource] = await Promise.all([
    paths.areaGeoJsonPath
      ? readGeoJson(paths.areaGeoJsonPath, 'area layanan GeoJSON')
      : Promise.resolve(undefined),
    paths.verificationGeoJsonPath
      ? readGeoJson(paths.verificationGeoJsonPath, 'verifikasi GeoJSON')
      : Promise.resolve(undefined),
  ]);
  let mappedAreas: ReturnType<typeof mapAreasToKelurahan> | undefined;
  let verificationParseResult: CustomerVerificationGeoJsonParseResult;
  let verificationOutOfScopeCount = 0;
  let verificationUnmatchedCustomerCount = 0;
  const customerPreviews: Array<{
    fileName: string;
    targetPw: WilayahPelayananKode;
    preview: ImportProgresCaterPreview;
  }> = [];
  const blockingIssues: string[] = [];
  const seenCustomerKeys = new Set<string>();
  const customerKeyDuplicates = new Set<string>();
  const routeOwners = new Map<string, WilayahPelayananKode>();
  const conflictingRoutes = new Set<string>();
  const kelurahansByCode = new Map<
    string,
    { kode: string; nama: string; kecamatanKode: string }
  >();
  const kecamatansByCode = new Map<
    string,
    { kode: string; nama: string; wiladmKode: string }
  >();

  try {
    for (const customerImport of paths.customerImports) {
      const csvPreview = await importProgresCater({
        csvPath: customerImport.csvPath,
        targetPw: customerImport.targetPw,
        masterOnly: true,
        dryRun: true,
        exportAuditCsv: false,
        checkDatabaseConflictsInDryRun:
          options.checkDatabaseConflicts ?? false,
      }, database) as ImportProgresCaterPreview;

      customerPreviews.push({
        fileName: customerImport.fileName,
        targetPw: customerImport.targetPw,
        preview: csvPreview,
      });

      for (const keyHash of csvPreview.customerKeyHashes) {
        if (seenCustomerKeys.has(keyHash)) customerKeyDuplicates.add(keyHash);
        seenCustomerKeys.add(keyHash);
      }

      for (const routeCode of csvPreview.definitiveRuteCodes) {
        const owner = routeOwners.get(routeCode);
        if (owner && owner !== customerImport.targetPw) {
          conflictingRoutes.add(`${routeCode} (${owner} vs ${customerImport.targetPw})`);
        } else {
          routeOwners.set(routeCode, customerImport.targetPw);
        }
      }

      for (const record of csvPreview.kelurahans) {
        const existing = kelurahansByCode.get(record.kode);
        if (
          existing &&
          (normalizeAreaName(existing.nama) !== normalizeAreaName(record.nama) ||
            existing.kecamatanKode !== record.kecamatanKode)
        ) {
          blockingIssues.push(
            `Master kelurahan ${record.kode} berbeda antar-CSV (${existing.nama} / ${record.nama}).`,
          );
        } else {
          kelurahansByCode.set(record.kode, record);
        }
      }
      for (const record of csvPreview.kecamatans) {
        const existing = kecamatansByCode.get(record.kode);
        if (
          existing &&
          (normalizeAreaName(existing.nama) !== normalizeAreaName(record.nama) ||
            existing.wiladmKode !== record.wiladmKode)
        ) {
          blockingIssues.push(
            `Master kecamatan ${record.kode} berbeda antar-CSV (${existing.nama} / ${record.nama}).`,
          );
        } else {
          kecamatansByCode.set(record.kode, record);
        }
      }

      if ((csvPreview.crossPwCustomerMoveCount ?? 0) > 0) {
        blockingIssues.push(
          `${csvPreview.crossPwCustomerMoveCount} pelanggan target ${customerImport.targetPw} sudah tercatat di PW lain; perpindahan wilayah harus ditangani melalui proses mutasi resmi.`,
        );
      }
      if ((csvPreview.crossPwRouteConflictCodes?.length ?? 0) > 0) {
        blockingIssues.push(
          `Rute target ${customerImport.targetPw} sudah terdaftar pada PW lain: ${csvPreview.crossPwRouteConflictCodes!.slice(0, 5).join(', ')}.`,
        );
      }
    }

    if (areaSource !== undefined) {
      const areaSourceCollection = parseAreaLayananCollection(areaSource);
      if (customerPreviews.length > 0) {
        mappedAreas = mapAreasToKelurahan(
          areaSourceCollection,
          [...kelurahansByCode.values()],
          [...kecamatansByCode.values()],
        );
      } else {
        const [existingKelurahans, existingKecamatans] = await Promise.all([
          database
            .select({
              kode: kelurahan.kode,
              nama: kelurahan.nama,
              kecamatanKode: kelurahan.kecamatanKode,
            })
            .from(kelurahan),
          database
            .select({
              kode: kecamatan.kode,
              nama: kecamatan.nama,
              wiladmKode: kecamatan.wiladmKode,
            })
            .from(kecamatan),
        ]);
        const linkedKelurahans = existingKelurahans.flatMap(
          ({ kecamatanKode, ...record }) =>
            kecamatanKode === null ? [] : [{ ...record, kecamatanKode }],
        );
        mappedAreas = mapAreasToKelurahan(
          areaSourceCollection,
          linkedKelurahans,
          existingKecamatans,
        );
      }
    }

    verificationParseResult = verificationSource
      ? parseCustomerVerificationGeoJson(verificationSource)
      : {
          points: [],
          skippedFeatureCount: 0,
          duplicateCustomerFeatureCount: 0,
        } satisfies CustomerVerificationGeoJsonParseResult;

  } catch (error) {
    throw asImportValidationError(error);
  }

  if (
    verificationSource &&
    options.checkDatabaseConflicts !== false &&
    verificationParseResult.points.length > 0
  ) {
    const customersByNolg = new Map<
      string,
      { nolg: string; wilayahPelayananKode: string | null }
    >();
    for (
      let offset = 0;
      offset < verificationParseResult.points.length;
      offset += VERIFICATION_SCOPE_LOOKUP_BATCH_SIZE
    ) {
      const batch = verificationParseResult.points.slice(
        offset,
        offset + VERIFICATION_SCOPE_LOOKUP_BATCH_SIZE,
      );
      const customerRows = await database
        .select({
          nolg: pelanggan.nolg,
          wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        })
        .from(pelanggan)
        .where(inArray(pelanggan.nolg, batch.map((point) => point.nolg)));
      for (const customer of customerRows) {
        customersByNolg.set(customer.nolg, customer);
      }
    }
    const targetPws = customerPreviews.map((item) => item.targetPw);
    for (const point of verificationParseResult.points) {
      const customer = customersByNolg.get(point.nolg);
      if (!customer) {
        verificationUnmatchedCustomerCount++;
      } else if (
        !customer.wilayahPelayananKode ||
        !targetPws.some((pw) => pw === customer.wilayahPelayananKode)
      ) {
        verificationOutOfScopeCount++;
      }
    }
  }

  if (customerKeyDuplicates.size > 0) {
    blockingIssues.push(
      `${customerKeyDuplicates.size} nomor pelanggan muncul pada lebih dari satu CSV. Setiap pelanggan hanya boleh berada di satu PW dalam satu batch.`,
    );
  }
  if (conflictingRoutes.size > 0) {
    blockingIssues.push(
      `Kode rute dipakai oleh beberapa PW dalam batch: ${[...conflictingRoutes].slice(0, 5).join(', ')}.`,
    );
  }

  return {
    customerPreviews,
    customerCount: customerPreviews.reduce(
      (total, item) => total + item.preview.customerCount,
      0,
    ),
    targetPws: customerPreviews.map((item) => item.targetPw),
    missingPws: [],
    blockingIssues: [...new Set(blockingIssues)],
    areaCollection: mappedAreas?.collection,
    unmatchedAreaCount: mappedAreas?.unmatchedAreaCount ?? 0,
    verificationSource,
    verificationPointCount: verificationParseResult.points.length,
    verificationSkippedFeatureCount:
      verificationParseResult.skippedFeatureCount,
    verificationDuplicateFeatureCount:
      verificationParseResult.duplicateCustomerFeatureCount,
    verificationOutOfScopeCount,
    verificationUnmatchedCustomerCount,
  };
}

async function fingerprintInitialMasterImport(paths: InitialMasterImportPaths) {
  const files = await Promise.all([
    ...paths.customerImports.map(async (customerImport) => ({
      domain: 'customer',
      targetPw: customerImport.targetPw,
      fileName: customerImport.fileName,
      hash: await fingerprintFile(customerImport.csvPath),
    })),
    ...(paths.areaGeoJsonPath
      ? [{
          domain: 'area',
          hash: await fingerprintFile(paths.areaGeoJsonPath),
        }]
      : []),
    ...(paths.verificationGeoJsonPath
      ? [{
          domain: 'verification',
          hash: await fingerprintFile(paths.verificationGeoJsonPath),
        }]
      : []),
  ]);
  return createHash('sha256')
    .update(stableSerialize({ version: 1, files }))
    .digest('hex');
}

export async function previewInitialMasterImport(
  files: InitialMasterImportFiles,
  options: InitialMasterImportPreviewOptions = {},
) {
  return withTemporaryUploads(files, async (paths) => {
    const prepared = await prepareImport(paths, {
      ...options,
      checkDatabaseConflicts: options.checkDatabaseConflicts ?? true,
    });
    return {
      customerCount: prepared.customerCount,
      customerImports: prepared.customerPreviews.map((item) => ({
        fileName: item.fileName,
        targetPw: item.targetPw,
        detectedPw: item.preview.detectedPw,
        effectivePw: item.preview.effectivePw,
        sourcePeriod: item.preview.sourcePeriod,
        rowsProcessed: item.preview.rowsProcessed,
        customerCount: item.preview.customerCount,
        wilayahCount: item.preview.wilayahCount,
        kecamatanCount: item.preview.kecamatanCount,
        kelurahanCount: item.preview.kelurahanCount,
        zonaCount: item.preview.zonaCount,
        petugasCount: item.preview.petugasCount,
        ruteCount: item.preview.ruteCount,
        tarifCount: item.preview.tarifCount,
        activeCustomerCount: item.preview.activeCustomerCount,
        inactiveCustomerCount: item.preview.inactiveCustomerCount,
        withoutRuteCount: item.preview.withoutRuteCount,
        withoutKelurahanCount: item.preview.withoutKelurahanCount,
        validMeterCandidateCount: item.preview.validMeterCandidateCount,
        invalidMeterCandidateCount: item.preview.invalidMeterCandidateCount,
        kecamatans: item.preview.kecamatans,
        kelurahans: item.preview.kelurahans,
        definitiveRuteCodes: item.preview.definitiveRuteCodes,
        existingCustomerCount: item.preview.existingCustomerCount ?? null,
        newCustomerCount: item.preview.newCustomerCount ?? null,
        crossPwCustomerMoveCount:
          item.preview.crossPwCustomerMoveCount ?? 0,
        crossPwRouteConflictCodes:
          item.preview.crossPwRouteConflictCodes ?? [],
      })),
      targetPws: prepared.targetPws,
      missingPws: prepared.missingPws,
      blockingIssues: prepared.blockingIssues,
      fingerprint: await fingerprintInitialMasterImport(paths),
      wilayahCount: prepared.customerPreviews.reduce(
        (total, item) => total + item.preview.wilayahCount,
        0,
      ),
      kecamatanCount: prepared.customerPreviews.reduce(
        (total, item) => total + item.preview.kecamatanCount,
        0,
      ),
      kelurahanCount: prepared.customerPreviews.reduce(
        (total, item) => total + item.preview.kelurahanCount,
        0,
      ),
      zonaCount: prepared.customerPreviews.reduce(
        (total, item) => total + item.preview.zonaCount,
        0,
      ),
      ruteCount: prepared.customerPreviews.reduce(
        (total, item) => total + item.preview.ruteCount,
        0,
      ),
      tarifCount: prepared.customerPreviews.reduce(
        (total, item) => total + item.preview.tarifCount,
        0,
      ),
      areaCount: prepared.areaCollection?.features.length ?? 0,
      missingAreaGeometryCount:
        prepared.areaCollection?.features.filter(
          (feature) => feature.geometry === null,
        ).length ?? 0,
      unmatchedAreaCount: prepared.unmatchedAreaCount,
      verificationPointCount: prepared.verificationPointCount,
      verificationSkippedFeatureCount:
        prepared.verificationSkippedFeatureCount,
      verificationDuplicateFeatureCount:
        prepared.verificationDuplicateFeatureCount,
      verificationOutOfScopeCount: prepared.verificationOutOfScopeCount,
      verificationUnmatchedCustomerCount:
        prepared.verificationUnmatchedCustomerCount,
    };
  });
}

async function withImportLock<T>(callback: () => Promise<T>) {
  const lockConnection = await conn.reserve();
  let acquired = false;

  try {
    const [lockResult] = await lockConnection`
      SELECT pg_try_advisory_lock(hashtext('cater-initial-master-import'), 1) AS acquired
    `;
    if (!lockResult?.acquired) {
      throw new InitialMasterImportBusyError(
        'Impor data master lain sedang berjalan. Coba lagi setelah proses tersebut selesai.',
      );
    }
    acquired = true;
    return await callback();
  } finally {
    try {
      if (acquired) {
        await lockConnection`
          SELECT pg_advisory_unlock(hashtext('cater-initial-master-import'), 1)
        `;
      }
    } finally {
      lockConnection.release();
    }
  }
}

export async function executeInitialMasterImport(
  files: InitialMasterImportFiles,
  confirmation: string,
  expectedFingerprint: string,
) {
  if (confirmation !== 'IMPOR_MASTER') {
    throw new InitialMasterImportValidationError(
      'Konfirmasi impor data master belum diberikan.',
    );
  }

  if (!/^[a-f0-9]{64}$/i.test(expectedFingerprint)) {
    throw new InitialMasterImportValidationError(
      'Sidik pratinjau impor tidak valid. Jalankan validasi ulang sebelum menerapkan data.',
    );
  }

  return withImportLock(() =>
    withTemporaryUploads(files, async (paths) => {
      const prepared = await prepareImport(paths, {
        checkDatabaseConflicts: true,
      });
      if (prepared.blockingIssues.length > 0) {
        throw new InitialMasterImportValidationError(
          `Impor diblokir oleh konflik data: ${prepared.blockingIssues.join(' ')}`,
        );
      }
      const currentFingerprint = await fingerprintInitialMasterImport(paths);
      if (currentFingerprint !== expectedFingerprint) {
        throw new InitialMasterImportValidationError(
          'Berkas atau target PW berubah setelah pratinjau. Jalankan validasi ulang sebelum menerapkan data.',
        );
      }

      return db.transaction(async (transaction) => {
        const customerResults: Array<{
          wilayahPelayananKode: WilayahPelayananKode;
          customerCount: number;
        }> = [];
        for (const customerImport of paths.customerImports) {
          const wpNomor = /^PW[1-9][0-9]*$/.test(customerImport.targetPw)
            ? customerImport.targetPw.slice(2)
            : customerImport.targetPw;
          await transaction
            .insert(wilayahPelayanan)
            .values({
              kode: customerImport.targetPw,
              wpNomor,
              nama: `Pelayanan Wilayah ${wpNomor}`,
              aktif: true,
              urutan: Number(wpNomor),
            })
            .onConflictDoUpdate({
              target: wilayahPelayanan.kode,
              set: {
                aktif: true,
                updatedAt: new Date(),
              },
            });

          const etlResult = await importProgresCater(
            {
              csvPath: customerImport.csvPath,
              targetPw: customerImport.targetPw,
              masterOnly: true,
              exportAuditCsv: false,
            },
            transaction,
          );
          customerResults.push({
            wilayahPelayananKode: customerImport.targetPw,
            customerCount: etlResult.pelangganCount,
          });
        }
        const areaResult = prepared.areaCollection
          ? await upsertAreaLayanan(prepared.areaCollection, transaction)
          : null;
        const verificationResult = prepared.verificationSource
          ? await importCustomerVerificationGeoJson(
              prepared.verificationSource,
              transaction,
              prepared.targetPws,
            )
          : null;

        return {
          wilayahPelayananKodes: customerResults.map(
            (item) => item.wilayahPelayananKode,
          ),
          customerImports: customerResults,
          customerCount: customerResults.reduce(
            (total, item) => total + item.customerCount,
            0,
          ),
          areaCount: areaResult?.areaCount ?? 0,
          missingAreaGeometryCount: areaResult?.missingGeometryCount ?? 0,
          unmatchedAreaCount: prepared.unmatchedAreaCount,
          verificationPointCount: verificationResult?.pointCount ?? 0,
          verificationSkippedFeatureCount:
            verificationResult?.skippedFeatureCount ?? 0,
          verificationDuplicateFeatureCount:
            verificationResult?.duplicateCustomerFeatureCount ?? 0,
          verificationOutOfScopeCount:
            verificationResult?.outOfScopeCustomerFeatureCount ?? 0,
          verificationUnmatchedCustomerCount:
            verificationResult?.unmatchedCustomerFeatureCount ?? 0,
          updatedCustomerLocationCount:
            verificationResult?.updatedCustomerCount ?? 0,
        };
      });
    }),
  );
}

export async function executePipeNetworkImport(
    file: File,
    confirmation: string,
    expectedFingerprint: string,
  ) {
    return withImportLock(() =>
      withTemporaryPipeUpload(file, async (filePath) => {
        const prepared = await preparePipeNetworkImport(filePath);
        const requiredConfirmation = `TERAPKAN_PIPA_${prepared.importableFeatureCount}`;
        if (confirmation !== requiredConfirmation) {
          throw new InitialMasterImportValidationError(
            `Ketik ${requiredConfirmation} untuk mengonfirmasi pembaruan ${prepared.importableFeatureCount.toLocaleString('id-ID')} segmen pipa.`,
          );
        }
        if (
          !/^[a-f0-9]{64}$/i.test(expectedFingerprint) ||
          expectedFingerprint !== prepared.fingerprint
        ) {
          throw new InitialMasterImportValidationError(
            'Berkas berubah setelah pratinjau. Jalankan validasi ulang sebelum menerapkan data.',
          );
        }

        return db.transaction(async (transaction) => {
          const existingRows = await transaction
            .select()
            .from(pipaJaringan)
            .where(
              inArray(
                pipaJaringan.id,
                prepared.records.map((record) => record.id),
              ),
            );
          const existingById = new Map(
            existingRows.map((record) => [record.id, record]),
          );
          const recordsToApply: PipeNetworkRecord[] = [];
          let insertCount = 0;
          let updateCount = 0;
          let unchangedCount = 0;

          for (const record of prepared.records) {
            const existing = existingById.get(record.id);
            if (!existing) {
              insertCount++;
              recordsToApply.push(record);
            } else if (samePipeRecord(record, existing)) {
              unchangedCount++;
            } else {
              updateCount++;
              recordsToApply.push(record);
            }
          }

          const updateSet = {
            fid: sql`EXCLUDED.fid`,
            kodePipa: sql`EXCLUDED.kode_pipa`,
            jenisPipa: sql`EXCLUDED.jenis_pipa`,
            material: sql`EXCLUDED.material`,
            diameter: sql`EXCLUDED.diameter`,
            diameterDalam: sql`EXCLUDED.diameter_dalam`,
            kedalaman: sql`EXCLUDED.kedalaman`,
            tahunPasang: sql`EXCLUDED.tahun_pasang`,
            tahunGanti: sql`EXCLUDED.tahun_ganti`,
            lokasi: sql`EXCLUDED.lokasi`,
            pelaksana: sql`EXCLUDED.pelaksana`,
            pelayanan: sql`EXCLUDED.pelayanan`,
            jenisJaringan: sql`EXCLUDED.jenis_jaringan`,
            jenisMaterial: sql`EXCLUDED.jenis_material`,
            sumberData: sql`EXCLUDED.sumber_data`,
            posisiPipa: sql`EXCLUDED.posisi_pipa`,
            fungsi: sql`EXCLUDED.fungsi`,
            steptest: sql`EXCLUDED.steptest`,
            jaringanDma: sql`EXCLUDED.jaringan_dma`,
            dma: sql`EXCLUDED.dma`,
            sumberAir: sql`EXCLUDED.sumber_air`,
            petugasUpdate: sql`EXCLUDED.petugas_update`,
            panjangMeter: sql`EXCLUDED.panjang_meter`,
            statusPipa: sql`EXCLUDED.status_pipa`,
            keterangan: sql`EXCLUDED.keterangan`,
            geometry: sql`EXCLUDED.geometry`,
            updatedAt: new Date(),
          };

          for (
            let offset = 0;
            offset < recordsToApply.length;
            offset += PIPE_IMPORT_BATCH_SIZE
          ) {
            const batch = recordsToApply.slice(
              offset,
              offset + PIPE_IMPORT_BATCH_SIZE,
            );
            await transaction
              .insert(pipaJaringan)
              .values(batch)
              .onConflictDoUpdate({
                target: pipaJaringan.id,
                set: updateSet,
              });
          }

          return {
            totalFeatureCount: prepared.totalFeatureCount,
            importableFeatureCount: prepared.importableFeatureCount,
            appliedCount: recordsToApply.length,
            insertCount,
            updateCount,
            unchangedCount,
            skippedMissingGeometryCount:
              prepared.skippedMissingGeometryCount,
            skippedInvalidGeometryCount:
              prepared.skippedInvalidGeometryCount,
          };
        });
      }),
    );
  }

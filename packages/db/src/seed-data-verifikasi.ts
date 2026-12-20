import fs from 'fs';
import path from 'path';
import { db, type DBExecutor } from './client';
import { pelanggan, areaLayanan, kelurahan, kecamatan } from './schema';
import { and, inArray, sql } from 'drizzle-orm';
import type { WilayahPelayananKode } from '@cater/types';

const CUSTOMER_LOCATION_BATCH_SIZE = 500;

interface CustomerVerificationPoint {
  nolg: string;
  longitude: number;
  latitude: number;
}

export interface CustomerVerificationGeoJsonParseResult {
  points: CustomerVerificationPoint[];
  skippedFeatureCount: number;
  duplicateCustomerFeatureCount: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseCustomerVerificationGeoJson(
  value: unknown,
): CustomerVerificationGeoJsonParseResult {
  if (
    !isRecord(value) ||
    value.type !== 'FeatureCollection' ||
    !Array.isArray(value.features)
  ) {
    throw new Error('Verifikasi GeoJSON harus berupa FeatureCollection.');
  }

  const candidates: CustomerVerificationPoint[] = [];
  let skippedFeatureCount = 0;

  for (const [index, feature] of value.features.entries()) {
    if (
      !isRecord(feature) ||
      feature.type !== 'Feature' ||
      !isRecord(feature.properties)
    ) {
      throw new Error(`Feature verifikasi pada indeks ${index} tidak valid.`);
    }

    if (feature.properties['Status Kepelangganan'] !== 'Pelanggan') continue;

    const rawNolg = feature.properties['Nomor Pelanggan'];
    const nolg = typeof rawNolg === 'string' ? rawNolg.trim() : '';
    const geometry = feature.geometry;
    if (
      !nolg ||
      !isRecord(geometry) ||
      geometry.type !== 'Point' ||
      !Array.isArray(geometry.coordinates) ||
      geometry.coordinates.length < 2
    ) {
      skippedFeatureCount++;
      continue;
    }

    const [longitude, latitude] = geometry.coordinates;
    if (
      typeof longitude !== 'number' ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      typeof latitude !== 'number' ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      skippedFeatureCount++;
      continue;
    }

    candidates.push({ nolg, longitude, latitude });
  }

  const occurrences = new Map<string, number>();
  for (const point of candidates) {
    occurrences.set(point.nolg, (occurrences.get(point.nolg) ?? 0) + 1);
  }
  const points = candidates.filter((point) => occurrences.get(point.nolg) === 1);
  const duplicateCustomerFeatureCount = candidates.length - points.length;

  if (points.length === 0) {
    throw new Error('GeoJSON verifikasi tidak memiliki titik pelanggan yang dapat diimpor.');
  }

  return {
    points,
    skippedFeatureCount,
    duplicateCustomerFeatureCount,
  };
}

export async function importCustomerVerificationGeoJson(
  value: unknown,
  database: DBExecutor = db,
  targetPws?: readonly WilayahPelayananKode[],
) {
  const {
    points,
    skippedFeatureCount,
    duplicateCustomerFeatureCount,
  } = parseCustomerVerificationGeoJson(value);
  if (targetPws && targetPws.length === 0) {
    throw new Error('Target PW wajib diisi untuk impor GeoJSON verifikasi.');
  }

  const existingByNolg = new Map<
    string,
    { nolg: string; wilayahPelayananKode: string | null }
  >();
  for (
    let offset = 0;
    offset < points.length;
    offset += CUSTOMER_LOCATION_BATCH_SIZE
  ) {
    const batch = points.slice(offset, offset + CUSTOMER_LOCATION_BATCH_SIZE);
    const existingCustomers = await database
      .select({
        nolg: pelanggan.nolg,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
      })
      .from(pelanggan)
      .where(inArray(pelanggan.nolg, batch.map((point) => point.nolg)));
    for (const customer of existingCustomers) {
      existingByNolg.set(customer.nolg, customer);
    }
  }
  const inScopePoints: CustomerVerificationPoint[] = [];
  let outOfScopeCustomerFeatureCount = 0;
  let unmatchedCustomerFeatureCount = 0;

  for (const point of points) {
    const customer = existingByNolg.get(point.nolg);
    if (!customer) {
      unmatchedCustomerFeatureCount++;
    } else if (
      targetPws &&
      !targetPws.some((pw) => pw === customer.wilayahPelayananKode)
    ) {
      outOfScopeCustomerFeatureCount++;
    } else {
      inScopePoints.push(point);
    }
  }

  let updatedCustomerCount = 0;

  for (
    let offset = 0;
    offset < inScopePoints.length;
    offset += CUSTOMER_LOCATION_BATCH_SIZE
  ) {
    const batch = inScopePoints.slice(
      offset,
      offset + CUSTOMER_LOCATION_BATCH_SIZE,
    );
    const pointCases = sql.join(
      batch.map(
        (point) =>
          sql`WHEN ${point.nolg} THEN ST_SetSRID(ST_MakePoint(${point.longitude}, ${point.latitude}), 4326)`,
      ),
      sql` `,
    );
    const updatedRows = await database
      .update(pelanggan)
      .set({
        titikLokasi: sql`CASE ${pelanggan.nolg} ${pointCases} ELSE ${pelanggan.titikLokasi} END`,
        updatedAt: new Date(),
      })
      .where(
        targetPws
          ? and(
              inArray(pelanggan.nolg, batch.map((point) => point.nolg)),
              inArray(pelanggan.wilayahPelayananKode, [...targetPws]),
            )
          : inArray(pelanggan.nolg, batch.map((point) => point.nolg)),
      )
      .returning({ nolg: pelanggan.nolg });
    updatedCustomerCount += updatedRows.length;
  }

  return {
    pointCount: points.length,
    skippedFeatureCount,
    duplicateCustomerFeatureCount,
    outOfScopeCustomerFeatureCount,
    unmatchedCustomerFeatureCount,
    updatedCustomerCount,
  };
}

export async function seedDataVerifikasi() {
  console.log('=== SEEDING DATA VERIFIKASI SPASIAL (mWater) ===');
  const geojsonPath = path.resolve(__dirname, '../data/Data_verifikasi.geojson');
  if (!fs.existsSync(geojsonPath)) {
    console.warn('Data_verifikasi.geojson not found at:', geojsonPath);
    return;
  }

  const raw = JSON.parse(fs.readFileSync(geojsonPath, 'utf-8')) as unknown;
  const result = await importCustomerVerificationGeoJson(raw);
  console.log(
    `Updated ${result.updatedCustomerCount} of ${result.pointCount} customer coordinates from verification data; skipped ${result.skippedFeatureCount} incomplete and ${result.duplicateCustomerFeatureCount} duplicate customer features.`,
  );
}

export async function syncAreaLayanan21Kelurahan() {
  console.log('=== SYNC AREA LAYANAN (7 KECAMATAN, 21 KELURAHAN) ===');
  const areaPath = path.resolve(__dirname, '../data/Area_layanan.geojson');
  if (!fs.existsSync(areaPath)) return;

  const raw = JSON.parse(fs.readFileSync(areaPath, 'utf-8'));
  const kels = await db.select().from(kelurahan);
  const kecs = await db.select().from(kecamatan);
  const kecMap = new Map(kecs.map(k => [k.kode, k.nama]));

  const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const geoMap = new Map<string, any>();
  for (const f of raw.features) {
    const desa = f.properties?.DESA_KELUR || f.properties?.DESA || '';
    geoMap.set(normalize(desa), f);
  }

  // Sinkronisasi idempoten tanpa menghapus area_layanan wilayah lain
  let inserted = 0;
  for (const k of kels) {
    const n = normalize(k.nama);
    const feat = geoMap.get(n);
    if (feat && feat.geometry) {
      const namaKec = (k.kecamatanKode ? kecMap.get(k.kecamatanKode) : null) || 'BANDUNG';
      await db
        .insert(areaLayanan)
        .values({
          kodeDesa: k.kode,
          kelurahanKode: k.kode,
          kelurahan: k.nama,
          kecamatan: namaKec,
          geometry: feat.geometry,
        })
        .onConflictDoUpdate({
          target: areaLayanan.kodeDesa,
          set: {
            kelurahanKode: k.kode,
            kelurahan: k.nama,
            kecamatan: namaKec,
            geometry: feat.geometry,
            updatedAt: new Date(),
          },
        });
      inserted++;
    }
  }

  console.log(`Synced ${inserted} kelurahan polygons into area_layanan!`);
}

async function main() {
  await syncAreaLayanan21Kelurahan();
  await seedDataVerifikasi();
  console.log('=== SEED COMPLETED SUCCESSFULLY ===');
  process.exit(0);
}

if (import.meta.main) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

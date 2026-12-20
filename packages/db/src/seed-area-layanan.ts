import fs from 'fs';
import path from 'path';
import { inArray, sql } from 'drizzle-orm';
import { db, type DBExecutor } from './client';
import { areaLayanan, kelurahan, type MultiPolygonGeometry } from './schema';

const AREA_LAYANAN_BATCH_SIZE = 500;

interface AreaLayananFeature {
  type: 'Feature';
  properties: {
    KODE_DESA: string;
    DESA_KELUR: string;
    KECAMATAN: string;
  };
  geometry: MultiPolygonGeometry | null;
}

export interface AreaLayananCollection {
  type: 'FeatureCollection';
  features: AreaLayananFeature[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMultiPolygonGeometry(value: unknown): value is MultiPolygonGeometry {
  if (
    !isRecord(value) ||
    value.type !== 'MultiPolygon' ||
    !Array.isArray(value.coordinates) ||
    value.coordinates.length === 0
  ) {
    return false;
  }

  return value.coordinates.every(
    (polygon) =>
      Array.isArray(polygon) &&
      polygon.length > 0 &&
      polygon.every(
        (ring) => {
          if (
            !Array.isArray(ring) ||
            ring.length < 4 ||
            !ring.every(
              (position) =>
                Array.isArray(position) &&
                position.length >= 2 &&
                typeof position[0] === 'number' &&
                Number.isFinite(position[0]) &&
                position[0] >= -180 &&
                position[0] <= 180 &&
                typeof position[1] === 'number' &&
                Number.isFinite(position[1]) &&
                position[1] >= -90 &&
                position[1] <= 90 &&
                position.every(
                  (coordinate) =>
                    typeof coordinate === 'number' && Number.isFinite(coordinate),
                ),
            )
          ) {
            return false;
          }

          const first = ring[0];
          const last = ring[ring.length - 1];
          return (
            Array.isArray(first) &&
            Array.isArray(last) &&
            first[0] === last[0] &&
            first[1] === last[1]
          );
        },
      ),
  );
}

export function parseAreaLayananCollection(value: unknown): AreaLayananCollection {
  if (!isRecord(value) || value.type !== 'FeatureCollection' || !Array.isArray(value.features)) {
    throw new Error('GeoJSON area layanan harus berupa FeatureCollection.');
  }
  if (value.features.length === 0) {
    throw new Error('GeoJSON area layanan harus memiliki setidaknya satu feature.');
  }

  const features = value.features.map((feature, index): AreaLayananFeature => {
    if (
      !isRecord(feature) ||
      feature.type !== 'Feature' ||
      !isRecord(feature.properties) ||
      !isRecord(feature.geometry)
    ) {
      throw new Error(`Feature area layanan pada indeks ${index} tidak valid.`);
    }

    const { KODE_DESA, DESA_KELUR, KECAMATAN } = feature.properties;
    const geometry = feature.geometry;
    if (
      typeof KODE_DESA !== 'string' ||
      !KODE_DESA.trim() ||
      typeof DESA_KELUR !== 'string' ||
      !DESA_KELUR.trim() ||
      typeof KECAMATAN !== 'string' ||
      !KECAMATAN.trim() ||
      geometry.type !== 'MultiPolygon' ||
      !Array.isArray(geometry.coordinates)
    ) {
      throw new Error(
        `Feature area layanan pada indeks ${index} kekurangan properti atau geometri.`,
      );
    }

    const validGeometry =
      geometry.coordinates.length === 0
        ? null
        : isMultiPolygonGeometry(geometry)
          ? geometry
          : null;
    if (geometry.coordinates.length > 0 && validGeometry === null) {
      throw new Error(`Koordinat MultiPolygon pada feature indeks ${index} tidak valid.`);
    }

    return {
      type: 'Feature',
      properties: {
        KODE_DESA: KODE_DESA.trim(),
        DESA_KELUR: DESA_KELUR.trim(),
        KECAMATAN: KECAMATAN.trim(),
      },
      geometry: validGeometry,
    };
  });

  const codes = new Set(features.map((feature) => feature.properties.KODE_DESA));
  if (codes.size !== features.length) {
    throw new Error('GeoJSON area layanan memiliki nilai KODE_DESA duplikat.');
  }

  return { type: 'FeatureCollection', features };
}

export async function upsertAreaLayanan(
  collection: AreaLayananCollection,
  database: DBExecutor = db,
) {
  const missingGeometry = collection.features.filter(
    (feature) => feature.geometry === null,
  );

  const candidateCodes = collection.features
    .map((f) => f.properties.KODE_DESA)
    .filter((code) => code.length <= 10);
  const existingKelSet = new Set<string>();
  if (candidateCodes.length > 0) {
    const matchedKels = await database
      .select({ kode: kelurahan.kode })
      .from(kelurahan)
      .where(inArray(kelurahan.kode, candidateCodes));
    for (const k of matchedKels) {
      existingKelSet.add(k.kode);
    }
  }

  for (
    let offset = 0;
    offset < collection.features.length;
    offset += AREA_LAYANAN_BATCH_SIZE
  ) {
    const batch = collection.features.slice(
      offset,
      offset + AREA_LAYANAN_BATCH_SIZE,
    );
    await database
      .insert(areaLayanan)
      .values(
        batch.map((feature) => ({
          kodeDesa: feature.properties.KODE_DESA,
          kelurahanKode: existingKelSet.has(feature.properties.KODE_DESA)
            ? feature.properties.KODE_DESA
            : null,
          kelurahan: feature.properties.DESA_KELUR,
          kecamatan: feature.properties.KECAMATAN,
          geometry: feature.geometry,
        })),
      )
      .onConflictDoUpdate({
        target: areaLayanan.kodeDesa,
        set: {
          kelurahanKode: sql`COALESCE(excluded."kelurahan_kode", ${areaLayanan.kelurahanKode})`,
          kelurahan: sql`excluded."kelurahan"`,
          kecamatan: sql`excluded."kecamatan"`,
          geometry: sql`excluded."geometry"`,
          updatedAt: new Date(),
        },
      });
  }

  return {
    areaCount: collection.features.length,
    missingGeometryCount: missingGeometry.length,
  };
}

async function seedAreaLayanan() {
  const sourcePath = path.resolve(__dirname, '../data/Area_layanan.geojson');
  const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8')) as unknown;
  const collection = parseAreaLayananCollection(source);
  const missingGeometry = collection.features.filter(
    (feature) => feature.geometry === null,
  );

  if (process.argv.includes('--dry-run')) {
    console.log(
      `Validated ${collection.features.length} service areas; ${missingGeometry.length} have empty geometry and will not be drawn (${missingGeometry.map((feature) => feature.properties.DESA_KELUR).join(', ')}). Database was not changed.`,
    );
    return;
  }

  await upsertAreaLayanan(collection);

  console.log(
    `Seeded ${collection.features.length} service areas; ${missingGeometry.length} have empty geometry (${missingGeometry.map((feature) => feature.properties.DESA_KELUR).join(', ')}).`,
  );
}

if (import.meta.main) {
  seedAreaLayanan().catch((error: unknown) => {
    console.error('Area layanan seeding failed:', error);
    process.exitCode = 1;
  });
}

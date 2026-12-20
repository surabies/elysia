import { describe, expect, it } from 'bun:test';
import {
  InitialMasterImportValidationError,
  mapAreasToKelurahan,
  parsePipeNetworkGeoJson,
  previewInitialMasterImport,
} from './initial-master-import.service';

function makeCustomerCsv(pw?: string, nolg = '00123') {
  const columns = Array.from({ length: 85 }, () => '');
  columns[0] = '202501';
  columns[1] = nolg;
  columns[3] = 'Nama Contoh';
  columns[4] = 'Alamat Contoh';
  columns[5] = 'A1';
  columns[6] = 'Golongan A1';
  columns[24] = 'K1';
  columns[25] = 'Kecamatan Contoh';
  columns[26] = 'L1';
  columns[27] = 'Kelurahan Contoh';
  columns[32] = 'R001';
  columns[78] = pw ?? '';

  const header = Array.from({ length: 85 }, (_, index) => `kolom${index + 1}`);
  return `${header.join(';')}\n${columns.join(';')}`;
}

function makeAreaGeoJson(kelurahan = 'Kelurahan Contoh') {
  return JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          KODE_DESA: 'external-code',
          DESA_KELUR: kelurahan,
          KECAMATAN: 'Kecamatan Contoh',
        },
        geometry: {
          type: 'MultiPolygon',
          coordinates: [[[[106, -6], [106.1, -6], [106.1, -6.1], [106, -6]]]],
        },
      },
    ],
  });
}

describe('previewInitialMasterImport', () => {
  it('validates uploaded CSV and maps service areas to CSV kelurahan codes', async () => {
    const preview = await previewInitialMasterImport({
      customerImports: [{
        file: new File([makeCustomerCsv()], 'customers.csv'),
        targetPw: 'PW2',
      }],
      areaGeoJson: new File([makeAreaGeoJson()], 'areas.geojson'),
    }, { checkDatabaseConflicts: false });

    expect(preview).toMatchObject({
      customerCount: 1,
      targetPws: ['PW2'],
      missingPws: [],
      areaCount: 1,
      unmatchedAreaCount: 0,
    });
    expect(preview.customerImports[0]).toMatchObject({
      rowsProcessed: 1,
      customerCount: 1,
      kecamatanCount: 1,
      kelurahanCount: 1,
      ruteCount: 1,
      kecamatans: [{ kode: 'K1', nama: 'Kecamatan Contoh' }],
      kelurahans: [{ kode: 'L1', nama: 'Kelurahan Contoh' }],
      definitiveRuteCodes: ['R001'],
    });
  });

  it('validates a customer CSV without requiring either GeoJSON file', async () => {
    const preview = await previewInitialMasterImport({
      customerImports: [{
        file: new File([makeCustomerCsv()], 'customers.csv'),
        targetPw: 'PW2',
      }],
    }, { checkDatabaseConflicts: false });

    expect(preview).toMatchObject({
      customerCount: 1,
      areaCount: 0,
      verificationPointCount: 0,
      targetPws: ['PW2'],
    });
  });

  it('uses the explicitly selected PW when CSV rows do not contain a PW code', async () => {
    const preview = await previewInitialMasterImport({
      customerImports: [{
        file: new File([makeCustomerCsv()], 'customers.csv'),
        targetPw: 'PW2',
      }],
    }, { checkDatabaseConflicts: false });

    expect(preview.customerImports[0]).toMatchObject({
      detectedPw: null,
      targetPw: 'PW2',
      effectivePw: 'PW2',
    });
  });

  it('rejects a CSV whose PW code conflicts with the selected target', async () => {
    await expect(
      previewInitialMasterImport({
        customerImports: [{
          file: new File([makeCustomerCsv('PW1')], 'customers.csv'),
          targetPw: 'PW2',
        }],
      }, { checkDatabaseConflicts: false }),
    ).rejects.toThrow('menunjukkan PW1, tetapi target impor disetel ke PW2');
  });

  it('requires an explicit customer-PW batch to scope verification points', async () => {
    const verificationGeoJson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            'Status Kepelangganan': 'Pelanggan',
            'Nomor Pelanggan': '00123',
          },
          geometry: { type: 'Point', coordinates: [107.6, -6.9] },
        },
      ],
    };
    await expect(previewInitialMasterImport({
      verificationGeoJson: new File(
        [JSON.stringify(verificationGeoJson)],
        'verification.geojson',
      ),
    }, { checkDatabaseConflicts: false })).rejects.toThrow(
      'harus dibatasi oleh batch CSV pelanggan',
    );
  });

  it('previews verification data only with an explicit target-PW batch', async () => {
    const verificationGeoJson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            'Status Kepelangganan': 'Pelanggan',
            'Nomor Pelanggan': '00123',
          },
          geometry: { type: 'Point', coordinates: [107.6, -6.9] },
        },
      ],
    };
    const preview = await previewInitialMasterImport({
      customerImports: [{
        file: new File([makeCustomerCsv()], 'customers.csv'),
        targetPw: 'PW2',
      }],
      verificationGeoJson: new File(
        [JSON.stringify(verificationGeoJson)],
        'verification.geojson',
      ),
    }, { checkDatabaseConflicts: false });

    expect(preview).toMatchObject({
      verificationPointCount: 1,
      targetPws: ['PW2'],
    });
  });

  it('reports a partial batch and blocks duplicate customers across different PW files', async () => {
    const preview = await previewInitialMasterImport({
      customerImports: [
        {
          file: new File([makeCustomerCsv(undefined, '00123')], 'pw1.csv'),
          targetPw: 'PW1',
        },
        {
          file: new File([makeCustomerCsv(undefined, '00123')], 'pw3.csv'),
          targetPw: 'PW3',
        },
      ],
    }, { checkDatabaseConflicts: false });

    expect(preview.targetPws).toEqual(['PW1', 'PW3']);
    expect(preview.missingPws).toEqual([]);
    expect(preview.blockingIssues.join(' ')).toContain(
      'nomor pelanggan muncul pada lebih dari satu CSV',
    );
  });

  it('rejects more than one CSV assigned to the same PW', async () => {
    const file = new File([makeCustomerCsv()], 'customers.csv');
    await expect(
      previewInitialMasterImport({
        customerImports: [
          { file, targetPw: 'PW2' },
          { file, targetPw: 'PW2' },
        ],
      }, { checkDatabaseConflicts: false }),
    ).rejects.toThrow('lebih dari satu CSV untuk PW2');
  });

  it('binds the preview fingerprint to each CSV target', async () => {
    const file = new File([makeCustomerCsv()], 'customers.csv');
    const pw1Preview = await previewInitialMasterImport({
      customerImports: [{ file, targetPw: 'PW1' }],
    }, { checkDatabaseConflicts: false });
    const pw2Preview = await previewInitialMasterImport({
      customerImports: [{ file, targetPw: 'PW2' }],
    }, { checkDatabaseConflicts: false });

    expect(pw1Preview.fingerprint).not.toBe(pw2Preview.fingerprint);
  });

  it('maps standalone area data using available database master records', () => {
    const mapped = mapAreasToKelurahan(
      {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {
              KODE_DESA: 'external-code',
              DESA_KELUR: 'Kelurahan Contoh',
              KECAMATAN: 'Kecamatan Contoh',
            },
            geometry: {
              type: 'MultiPolygon',
              coordinates: [
                [[[106, -6], [106.1, -6], [106.1, -6.1], [106, -6]]],
              ],
            },
          },
        ],
      },
      [{ kode: 'L1', nama: 'Kelurahan Contoh', kecamatanKode: 'K1' }],
      [{ kode: 'K1', nama: 'Kecamatan Contoh' }],
    );

    expect(mapped.collection.features[0]?.properties.KODE_DESA).toBe('L1');
    expect(mapped.unmatchedAreaCount).toBe(0);
  });

  it('rejects a request with no selected import files', async () => {
    await expect(previewInitialMasterImport({})).rejects.toMatchObject({
      message: expect.stringContaining('setidaknya satu berkas'),
    });
  });

  describe('parsePipeNetworkGeoJson', () => {
    const validGeometry = {
      type: 'MultiLineString',
      coordinates: [
        [
          [107.6, -6.9],
          [107.61, -6.91],
        ],
      ],
    };

    it('maps pipe properties, normalizes LineString, and reports empty geometry', () => {
      const parsed = parsePipeNetworkGeoJson({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {
              id: 11,
              fid: 0,
              'Kode Pipa': 'P-11',
              'Panjang (m)': '12.5',
              Pelayanan: 'Wilayah 5',
            },
            geometry: validGeometry,
          },
          {
            type: 'Feature',
            properties: { id: 12, fid: 0 },
            geometry: {
              type: 'LineString',
              coordinates: [
                [107.6, -6.9],
                [107.61, -6.91],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { id: 13 },
            geometry: { type: 'MultiLineString', coordinates: [] },
          },
        ],
      });

      expect(parsed).toMatchObject({
        totalFeatureCount: 3,
        skippedMissingGeometryCount: 0,
        skippedInvalidGeometryCount: 1,
        records: [
          {
            id: 11,
            fid: 0,
            kodePipa: 'P-11',
            panjangMeter: 12.5,
            pelayanan: 'Wilayah 5',
          },
          {
            id: 12,
            geometry: {
              type: 'MultiLineString',
              coordinates: [
                [
                  [107.6, -6.9],
                  [107.61, -6.91],
                ],
              ],
            },
          },
        ],
      });
    });

    it('rejects duplicate primary keys rather than choosing an arbitrary segment', () => {
      expect(() =>
        parsePipeNetworkGeoJson({
          type: 'FeatureCollection',
          features: [
            { type: 'Feature', properties: { id: 11 }, geometry: validGeometry },
            { type: 'Feature', properties: { id: 11 }, geometry: validGeometry },
          ],
        }),
      ).toThrow('muncul lebih dari satu kali');
    });

    it('rejects invalid collection and coordinate ranges', () => {
      expect(() => parsePipeNetworkGeoJson({ type: 'FeatureCollection', features: [] }))
        .toThrow(InitialMasterImportValidationError);

      const parsed = parsePipeNetworkGeoJson({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { id: 1 },
            geometry: {
              type: 'LineString',
              coordinates: [
                [181, -6],
                [107, -6],
              ],
            },
          },
          {
            type: 'Feature',
            properties: { id: 2 },
            geometry: validGeometry,
          },
        ],
      });

      expect(parsed.skippedInvalidGeometryCount).toBe(1);
      expect(parsed.records).toHaveLength(1);
    });
  });

  it('rejects area files that do not match the CSV master list', async () => {
    await expect(
      previewInitialMasterImport({
        customerImports: [{
          file: new File([makeCustomerCsv()], 'customers.csv'),
          targetPw: 'PW2',
        }],
        areaGeoJson: new File([makeAreaGeoJson('Kelurahan Tidak Dikenal')], 'areas.geojson'),
      }, { checkDatabaseConflicts: false }),
    ).rejects.toBeInstanceOf(InitialMasterImportValidationError);
  });

  it('surfaces invalid uploaded CSV as a user validation error', async () => {
    try {
      await previewInitialMasterImport({
        customerImports: [{
          file: new File(['header\ninvalid'], 'customers.csv'),
          targetPw: 'PW2',
        }],
        areaGeoJson: new File([makeAreaGeoJson()], 'areas.geojson'),
      }, { checkDatabaseConflicts: false });
      throw new Error('Expected invalid CSV to be rejected.');
    } catch (error) {
      expect(error).toBeInstanceOf(InitialMasterImportValidationError);
      expect(error).toMatchObject({
        message: expect.stringContaining('85 kolom'),
      });
    }
  });
});

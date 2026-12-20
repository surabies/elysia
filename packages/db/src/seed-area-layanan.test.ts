import { describe, expect, it } from 'bun:test';
import { parseAreaLayananCollection } from './seed-area-layanan';

const validArea = {
  type: 'Feature',
  properties: {
    KODE_DESA: '001',
    DESA_KELUR: 'Kelurahan A',
    KECAMATAN: 'Kecamatan A',
  },
  geometry: {
    type: 'MultiPolygon',
    coordinates: [[[[106, -6], [106.1, -6], [106.1, -6.1], [106, -6]]]],
  },
};

describe('parseAreaLayananCollection', () => {
  it('accepts a valid service area FeatureCollection', () => {
    const result = parseAreaLayananCollection({
      type: 'FeatureCollection',
      features: [validArea],
    });

    expect(result.features).toHaveLength(1);
    expect(result.features[0]?.properties.KODE_DESA).toBe('001');
  });

  it('rejects duplicate area codes and empty collections', () => {
    expect(() =>
      parseAreaLayananCollection({
        type: 'FeatureCollection',
        features: [validArea, validArea],
      }),
    ).toThrow(/KODE_DESA duplikat/);

    expect(() =>
      parseAreaLayananCollection({ type: 'FeatureCollection', features: [] }),
    ).toThrow(/setidaknya satu feature/);
  });

  it('rejects polygons with out-of-range or open coordinates', () => {
    const invalidArea = {
      ...validArea,
      geometry: {
        type: 'MultiPolygon',
        coordinates: [[[[190, -6], [106.1, -6], [106.1, -6.1], [190, -6]]]],
      },
    };

    expect(() =>
      parseAreaLayananCollection({
        type: 'FeatureCollection',
        features: [invalidArea],
      }),
    ).toThrow(/Koordinat MultiPolygon/);

    const openArea = {
      ...validArea,
      geometry: {
        type: 'MultiPolygon',
        coordinates: [[[[106, -6], [106.1, -6], [106.1, -6.1], [106, -6.2]]]],
      },
    };
    expect(() =>
      parseAreaLayananCollection({
        type: 'FeatureCollection',
        features: [openArea],
      }),
    ).toThrow(/Koordinat MultiPolygon/);
  });
});

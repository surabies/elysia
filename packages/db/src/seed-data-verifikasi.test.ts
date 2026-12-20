import { describe, expect, it } from 'bun:test';
import {
  importCustomerVerificationGeoJson,
  parseCustomerVerificationGeoJson,
} from './seed-data-verifikasi';
import type { DBExecutor } from './client';

const validFeature = {
  type: 'Feature',
  properties: {
    'Status Kepelangganan': 'Pelanggan',
    'Nomor Pelanggan': '00123',
  },
  geometry: { type: 'Point', coordinates: [107.6, -6.9] },
};

describe('parseCustomerVerificationGeoJson', () => {
  it('returns validated customer points without changing data', () => {
    expect(
      parseCustomerVerificationGeoJson({
        type: 'FeatureCollection',
        features: [validFeature],
      }),
    ).toEqual({
      points: [{ nolg: '00123', longitude: 107.6, latitude: -6.9 }],
      skippedFeatureCount: 0,
      duplicateCustomerFeatureCount: 0,
    });
  });

  describe('importCustomerVerificationGeoJson', () => {
    it('updates only customers within the requested PW scope and reports unmatched points', async () => {
      const updatedNolgs: string[] = [];
      const database = {
        select: () => ({
          from: () => ({
            where: async () => [
              { nolg: '00123', wilayahPelayananKode: 'PW1' },
              { nolg: '00456', wilayahPelayananKode: 'PW2' },
            ],
          }),
        }),
        update: () => ({
          set: () => ({
            where: () => ({
              returning: async () => {
                updatedNolgs.push('00123');
                return [{ nolg: '00123' }];
              },
            }),
          }),
        }),
      } as unknown as DBExecutor;

      const result = await importCustomerVerificationGeoJson(
        {
          type: 'FeatureCollection',
          features: [
            validFeature,
            {
              ...validFeature,
              properties: { ...validFeature.properties, 'Nomor Pelanggan': '00456' },
            },
            {
              ...validFeature,
              properties: { ...validFeature.properties, 'Nomor Pelanggan': '00789' },
            },
          ],
        },
        database,
        ['PW1'],
      );

      expect(updatedNolgs).toEqual(['00123']);
      expect(result).toMatchObject({
        pointCount: 3,
        outOfScopeCustomerFeatureCount: 1,
        unmatchedCustomerFeatureCount: 1,
        updatedCustomerCount: 1,
      });
    });
  });

  it('skips incomplete features and every feature with a duplicate customer number', () => {
    expect(
      parseCustomerVerificationGeoJson({
        type: 'FeatureCollection',
        features: [
          validFeature,
          {
            ...validFeature,
            properties: { ...validFeature.properties, 'Nomor Pelanggan': null },
          },
          {
            ...validFeature,
            properties: { ...validFeature.properties, 'Nomor Pelanggan': '00456' },
          },
          {
            ...validFeature,
            properties: { ...validFeature.properties, 'Nomor Pelanggan': '00456' },
          },
        ],
      }),
    ).toEqual({
      points: [{ nolg: '00123', longitude: 107.6, latitude: -6.9 }],
      skippedFeatureCount: 1,
      duplicateCustomerFeatureCount: 2,
    });
  });

  it('rejects a verification collection with no valid customer coordinates', () => {
    expect(
      () =>
        parseCustomerVerificationGeoJson({
          type: 'FeatureCollection',
          features: [
            {
              ...validFeature,
              geometry: { type: 'Point', coordinates: [181, 0] },
            },
          ],
        }),
    ).toThrow(/tidak memiliki titik pelanggan/);
  });
});

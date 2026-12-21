import { describe, expect, it } from 'bun:test';
import type { DBExecutor } from '@cater/db';
import {
  listMasterWilayahPelayanan,
  resolveScopedWilayahList,
  resolveUserWilayahScope,
} from './wilayah-scope';
import { WilayahValidationError } from '@cater/types';

function createDatabase(results: unknown[][]): DBExecutor {
  let resultIndex = 0;
  const database = {
    select() {
      const result = results[resultIndex++] ?? [];
      const query = {
        from: () => query,
        where: () => query,
        limit: async () => result,
        orderBy: async () => result,
        then: (
          resolve: (value: unknown[]) => unknown,
          reject?: (reason: unknown) => unknown,
        ) => Promise.resolve(result).then(resolve, reject),
      };
      return query;
    },
  };

  return database as unknown as DBExecutor;
}

describe('dynamic wilayah scope options', () => {
  it('restores automatic cross-wilayah access for internal Kantor Pusat employees', async () => {
    const scope = await resolveUserWilayahScope(
      'user-hq',
      ['STAFF'],
      createDatabase([[], [{ wilayahKerja: 'KANTOR_PUSAT' }], [{ kode: 'PW1' }]])
    );

    expect(scope.isCrossWilayah).toBe(true);
    expect(scope.allowedWilayah).toEqual(['PW1']);
  });

  it('fails closed when a service has no wilayah scope', () => {
    expect(resolveScopedWilayahList(undefined)).toEqual([]);
    expect(() => resolveScopedWilayahList(undefined, 'PW1')).toThrow(
      WilayahValidationError
    );
    expect(() => resolveScopedWilayahList(undefined, 'ALL')).toThrow(
      WilayahValidationError
    );
  });

  it('includes an active PW5 master row without requiring separate evidence rows', async () => {
    const pw5 = {
      kode: 'PW5',
      wpNomor: '5',
      nama: 'Pelayanan Wilayah 5',
      namaKantor: null,
      alamatKantor: null,
      teleponKantor: null,
      latitude: null,
      longitude: null,
      aktif: true,
      urutan: 5,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const scope = await resolveUserWilayahScope(
      'user-1',
      ['SUPERADMIN'],
      createDatabase([[], [], [pw5]])
    );
    const options = await listMasterWilayahPelayanan(
      { scope },
      createDatabase([[pw5]])
    );

    expect(scope.allowedWilayah).toEqual(['PW5']);
    expect(options.map((option) => option.kode)).toEqual(['PW5']);
  });
});

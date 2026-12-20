import { describe, expect, it } from 'bun:test';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { WilayahPelayananKode } from '@cater/types';
import {
  buildLockedPwReconciliationQuery,
  buildClosingPreviewReadingPwMismatchCount,
  buildClosingPreviewReadingDpmInsert,
  buildClosingPreviewReadingDpmUpdate,
  buildPbpkReadingDpmInsert,
  buildPbpkReadingPwMismatchCount,
  executeReadingDpmReconciliation,
  getLockedPwReconciliationError,
} from './reading-dpm-reconciliation';

const dialect = new PgDialect();
const scopedPws = ['PW1', 'PW2'] as WilayahPelayananKode[];

function compile(query: Parameters<typeof dialect.sqlToQuery>[0]) {
  return dialect.sqlToQuery(query);
}

describe('reading-backed DPM reconciliation SQL', () => {
  it('rejects the whole operation and names every locked target PW', () => {
    const scopedLockQuery = compile(
      buildLockedPwReconciliationQuery('202612', scopedPws),
    );
    const globalLockQuery = compile(
      buildLockedPwReconciliationQuery('202612', null),
    );

    expect(scopedLockQuery.sql).toContain("status = 'TERKUNCI'");
    expect(scopedLockQuery.sql).toContain('wilayah_pelayanan_kode IN');
    expect(scopedLockQuery.params).toContain('PW1');
    expect(scopedLockQuery.params).toContain('PW2');
    expect(globalLockQuery.sql).toContain('TRUE');

    expect(getLockedPwReconciliationError('202612', [])).toBeNull();
    expect(getLockedPwReconciliationError('202612', ['PW2', 'PW1'])).toContain(
      'PW terkunci: PW1, PW2. Kebijakan all-or-nothing: tidak ada perubahan DPM',
    );
  });

  it('keeps PBPK reconciliation scoped, eligible, period-bound, and idempotent', async () => {
    const query = buildPbpkReadingDpmInsert('202612', scopedPws);
    const compiled = compile(query);
    const executed: typeof compiled[] = [];

    await executeReadingDpmReconciliation(async (sqlQuery) => {
      executed.push(compile(sqlQuery));
    }, [query]);
    await executeReadingDpmReconciliation(async (sqlQuery) => {
      executed.push(compile(sqlQuery));
    }, [query]);

    expect(compiled.sql).toContain('p.wilayah_pelayanan_kode IN');
    expect(compiled.sql).toContain("p.status != 'DICABUT'");
    expect(compiled.sql).toContain(
      'c.wilayah_pelayanan_kode IS NOT DISTINCT FROM p.wilayah_pelayanan_kode',
    );
    expect(compiled.sql).toContain("ppw.status = 'TERKUNCI'");
    expect(compiled.sql).toContain('ON CONFLICT (periode, nolg) DO NOTHING');
    expect(compiled.sql).toContain('NOW()');
    expect(compiled.sql).not.toContain('p.created_at');
    expect(compiled.params).toContain('PW1');
    expect(compiled.params).toContain('PW2');
    expect(compiled.params).toContain('202612');
    expect(executed).toEqual([compiled, compiled]);

    const mismatchQuery = compile(
      buildPbpkReadingPwMismatchCount('202612', scopedPws),
    );
    expect(mismatchQuery.sql).toContain(
      'c.wilayah_pelayanan_kode IS DISTINCT FROM p.wilayah_pelayanan_kode',
    );
    expect(mismatchQuery.sql).toContain('p.wilayah_pelayanan_kode IN');
    expect(mismatchQuery.params).toContain('PW1');
    expect(mismatchQuery.params).toContain('PW2');
  });

  it('keeps preview reconciliation eligibility and locked-PW guards on insert and update', () => {
    const insert = compile(
      buildClosingPreviewReadingDpmInsert('202612', scopedPws),
    );
    const update = compile(
      buildClosingPreviewReadingDpmUpdate('202612', scopedPws),
    );

    expect(insert.sql).toContain('p.wilayah_pelayanan_kode IN');
    expect(insert.sql).toContain("dpm_r_nomor.sumber = 'R_NOMOR'");
    expect(insert.sql).toContain("ppw.status = 'TERKUNCI'");
    expect(insert.sql).toContain('ON CONFLICT (periode, nolg) DO NOTHING');
    expect(insert.sql).toContain(
      'c.wilayah_pelayanan_kode IS NOT DISTINCT FROM p.wilayah_pelayanan_kode',
    );
    expect(insert.sql).toContain('NOW()');
    expect(insert.sql).not.toContain('p.created_at');
    expect(insert.params).toContain('PW1');
    expect(insert.params).toContain('PW2');

    expect(update.sql).toContain('dc.wilayah_pelayanan_kode IN');
    expect(update.sql).toContain("dc.status = 'BELUM_DICATAT'");
    expect(update.sql).toContain('INNER JOIN pelanggan AS p');
    expect(update.sql).toContain(
      'c.wilayah_pelayanan_kode IS NOT DISTINCT FROM dc.wilayah_pelayanan_kode',
    );
    expect(update.sql).toContain(
      'p.wilayah_pelayanan_kode IS NOT DISTINCT FROM dc.wilayah_pelayanan_kode',
    );
    expect(update.sql).toContain("ppw.status = 'TERKUNCI'");
    expect(update.params).toContain('PW1');
    expect(update.params).toContain('PW2');

    const mismatchQuery = compile(
      buildClosingPreviewReadingPwMismatchCount('202612', scopedPws),
    );
    expect(mismatchQuery.sql).toContain('p.wilayah_pelayanan_kode IN');
    expect(mismatchQuery.sql).toContain('dc.wilayah_pelayanan_kode IN');
    expect(mismatchQuery.sql).toContain('IS DISTINCT FROM');
    expect(mismatchQuery.params).toContain('PW1');
    expect(mismatchQuery.params).toContain('PW2');
  });
});

import { describe, expect, it } from 'bun:test';
import {
  assertImportTargetWilayah,
  buildScopedBillingLockCondition,
  resolveRNomorDate,
} from './import-data.service';
import { PgDialect } from 'drizzle-orm/pg-core';

const dialect = new PgDialect();

describe('resolveRNomorDate', () => {
  it('schedules the final reading for the following month, including year rollover', () => {
    expect(resolveRNomorDate('2026-11-30')).toEqual({
      tanggalPutus: '2026-11-30',
      periodeBacaanAkhir: '202612',
    });

    expect(resolveRNomorDate('31/12/2026')).toEqual({
      tanggalPutus: '2026-12-31',
      periodeBacaanAkhir: '202701',
    });
  });

  it('rejects invalid calendar dates instead of inventing a date', () => {
    expect(() => resolveRNomorDate('2026-02-29')).toThrow('Tanggal putus tidak valid');
  });
});

describe('assertImportTargetWilayah', () => {
  it('rejects rows outside the selected PW and rows with unknown PW', () => {
    expect(() => assertImportTargetWilayah('PW2', ['PW1'], 'Import row')).toThrow(
      'tidak termasuk wilayah pelayanan yang dipilih',
    );
    expect(() => assertImportTargetWilayah(null, ['PW1'], 'Import row')).toThrow(
      'tidak termasuk wilayah pelayanan yang dipilih',
    );
  });

  it('allows only selected regions unless the caller has an unrestricted PW filter', () => {
    expect(assertImportTargetWilayah('PW1', ['PW1'], 'Import row')).toBe('PW1');
    expect(assertImportTargetWilayah('PW2', null, 'Import row')).toBe('PW2');
  });
});

describe('buildScopedBillingLockCondition', () => {
  it('limits locked billing checks to the effective PW set', () => {
    const condition = buildScopedBillingLockCondition('202612', ['PW2', 'PW4']);
    expect(condition).toBeDefined();
    const query = dialect.sqlToQuery(
      condition!,
    );

    expect(query.params).toContain('PW2');
    expect(query.params).toContain('PW4');
  });

  it('leaves cross-wilayah checks unrestricted only for a null effective scope', () => {
    const condition = buildScopedBillingLockCondition('202612', null);
    expect(condition).toBeDefined();
    const query = dialect.sqlToQuery(
      condition!,
    );

    expect(query.params).not.toContain('PW1');
    expect(query.params).not.toContain('PW6');
  });
});

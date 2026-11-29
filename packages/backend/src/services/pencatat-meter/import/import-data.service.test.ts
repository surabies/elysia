import { describe, expect, it } from 'bun:test';
import { resolveRNomorDate } from './import-data.service';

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

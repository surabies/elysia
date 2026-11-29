import { describe, expect, it } from 'bun:test';
import { normalizeNolgPdam, parsePbpkCsv } from './import-parsers';

describe('PBPK account number parsing', () => {
  it('preserves alphanumeric NOPel values through normalization and import parsing', () => {
    expect(normalizeNolgPdam('00A06100820')).toBe('00A06100820');
    expect(
      parsePbpkCsv('NOPel;Nama;Alamat\n00A06100820;Pelanggan Uji;Jalan Uji'),
    ).toEqual([
      expect.objectContaining({
        nolg: '00A06100820',
        nama: 'Pelanggan Uji',
      }),
    ]);
  });
});

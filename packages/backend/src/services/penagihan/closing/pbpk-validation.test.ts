import { describe, expect, test } from 'bun:test';
import { validatePbpkChangeItems } from './pbpk-validation';

describe('validatePbpkChangeItems', () => {
  test('accepts route-only corrections and stand-only updates', () => {
    expect(() =>
      validatePbpkChangeItems([
        { nolg: '00001', ruteKode: 'CD105', noUrutRute: 12 },
        { nolg: '00002', standAwal: 3, standAkhir: 8 },
      ])
    ).not.toThrow();
  });

  test('rejects duplicate route order assignments in one batch', () => {
    expect(() =>
      validatePbpkChangeItems([
        { nolg: '00001', ruteKode: 'CD105', noUrutRute: 12 },
        { nolg: '00002', ruteKode: 'CD105', noUrutRute: 12 },
      ])
    ).toThrow('memiliki nomor urut 12 lebih dari satu kali');
  });

  test('rejects non-positive or fractional route order values', () => {
    expect(() =>
      validatePbpkChangeItems([
        { nolg: '00001', ruteKode: 'CD105', noUrutRute: 0 },
      ])
    ).toThrow('bilangan bulat positif');
    expect(() =>
      validatePbpkChangeItems([
        { nolg: '00001', ruteKode: 'CD105', noUrutRute: 1.5 },
      ])
    ).toThrow('bilangan bulat positif');
  });

  test('requires stand values in pairs', () => {
    expect(() =>
      validatePbpkChangeItems([{ nolg: '00001', standAwal: 3 }])
    ).toThrow('harus dikirim berpasangan');
  });
});

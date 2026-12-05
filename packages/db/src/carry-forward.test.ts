import { describe, expect, it } from 'bun:test';
import {
  isIncludedInCarryForward,
  rankRouteReadingOrder,
} from './carry-forward';

describe('rankRouteReadingOrder', () => {
  it('orders each route by the previous reading timestamp and falls back to the saved order', () => {
    const ranks = rankRouteReadingOrder([
      {
        nolg: 'R1-02',
        ruteKode: 'R1',
        urutanSaatIni: 1,
        tglCatatSebelumnya: new Date('2026-03-02T10:30:00Z'),
        ruteCatatSebelumnya: 'R1',
      },
      {
        nolg: 'R1-01',
        ruteKode: 'R1',
        urutanSaatIni: 3,
        tglCatatSebelumnya: new Date('2026-03-02T09:15:00Z'),
        ruteCatatSebelumnya: 'R1',
      },
      {
        nolg: 'R1-03',
        ruteKode: 'R1',
        urutanSaatIni: 2,
        tglCatatSebelumnya: null,
        ruteCatatSebelumnya: null,
      },
      {
        nolg: 'R2-01',
        ruteKode: 'R2',
        urutanSaatIni: 8,
        tglCatatSebelumnya: new Date('2026-03-02T08:00:00Z'),
        ruteCatatSebelumnya: 'R2',
      },
    ]);

    expect(ranks.get('R1-01')).toBe(1);
    expect(ranks.get('R1-02')).toBe(2);
    expect(ranks.get('R1-03')).toBe(3);
    expect(ranks.get('R2-01')).toBe(1);
  });

  it('uses the saved order for timestamp ties and readings from a different route', () => {
    const timestamp = new Date('2026-03-02T09:15:00Z');
    const ranks = rankRouteReadingOrder([
      {
        nolg: 'R1-02',
        ruteKode: 'R1',
        urutanSaatIni: 2,
        tglCatatSebelumnya: timestamp,
        ruteCatatSebelumnya: 'R1',
      },
      {
        nolg: 'R1-01',
        ruteKode: 'R1',
        urutanSaatIni: 1,
        tglCatatSebelumnya: timestamp,
        ruteCatatSebelumnya: 'R1',
      },
      {
        nolg: 'R1-03',
        ruteKode: 'R1',
        urutanSaatIni: 0,
        tglCatatSebelumnya: new Date('2026-03-01T08:00:00Z'),
        ruteCatatSebelumnya: 'R2',
      },
    ]);

    expect(ranks.get('R1-01')).toBe(1);
    expect(ranks.get('R1-02')).toBe(2);
    expect(ranks.get('R1-03')).toBe(3);
  });
});

describe('isIncludedInCarryForward', () => {
  it('includes active customers by default', () => {
    expect(
      isIncludedInCarryForward({
        status: 'PELANGGAN AKTIF',
        hasFinalRNomor: false,
        hasRNomorTarget: false,
      }),
    ).toBe(true);
  });

  it('excludes inactive customers and completed R-Nomor records without a target', () => {
    expect(
      isIncludedInCarryForward({
        status: 'DICABUT',
        hasFinalRNomor: false,
        hasRNomorTarget: false,
      }),
    ).toBe(false);
    expect(
      isIncludedInCarryForward({
        status: 'PELANGGAN AKTIF',
        hasFinalRNomor: true,
        hasRNomorTarget: false,
      }),
    ).toBe(false);
  });

  it('includes scheduled R-Nomor targets and confirmed PEL overrides', () => {
    expect(
      isIncludedInCarryForward({
        status: 'DICABUT',
        hasFinalRNomor: true,
        hasRNomorTarget: true,
      }),
    ).toBe(true);
    expect(
      isIncludedInCarryForward({
        status: 'DICABUT',
        hasFinalRNomor: true,
        hasRNomorTarget: false,
        isIncludedByConfirmedPel: true,
      }),
    ).toBe(true);
  });
});

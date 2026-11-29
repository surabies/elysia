import { describe, expect, it } from 'bun:test';
import { isIncludedInCarryForward } from './carry-forward';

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

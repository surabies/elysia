import { describe, expect, it } from 'bun:test';
import { isExplicitSameUsageOverrideForReversedStand } from './reversed-meter-correction';

describe('isExplicitSameUsageOverrideForReversedStand', () => {
  it('preserves an explicitly confirmed usage equal to the imported value when the stand decreases', () => {
    expect(
      isExplicitSameUsageOverrideForReversedStand({
        standAwal: 57,
        standAkhir: 0,
        pemakaianAsli: 10,
        pemakaianRevisi: 10,
      }),
    ).toBe(true);
  });

  it('does not treat an unchanged usage as an override when the stand did not decrease', () => {
    expect(
      isExplicitSameUsageOverrideForReversedStand({
        standAwal: 100,
        standAkhir: 117,
        pemakaianAsli: 17,
        pemakaianRevisi: 17,
      }),
    ).toBe(false);
  });

  it('does not preserve an unchanged usage unless an explicit revision was submitted', () => {
    expect(
      isExplicitSameUsageOverrideForReversedStand({
        standAwal: 57,
        standAkhir: 0,
        pemakaianAsli: 10,
        pemakaianRevisi: null,
      }),
    ).toBe(false);
  });
});

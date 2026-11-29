import { describe, expect, it } from 'bun:test';
import {
  getAffectedMasterDpmAccounts,
  reconcileMasterDpm,
} from './closing-reconciliation';

describe('reconcileMasterDpm', () => {
  it('flags missing and unexpected account IDs even when total counts match', () => {
    const result = reconcileMasterDpm(
      ['00A06100820', '00000000002', '00000000003'],
      ['00000000001', '00000000002', '00000000003'],
      ['00000000001', '00000000002', '00000000003'],
    );

    expect(result.matches).toBe(false);
    expect(result.masterWithoutDpm).toEqual(['00A06100820']);
    expect(result.dpmWithoutMaster).toEqual(['00000000001']);
    expect(result.dpmWithoutReading).toEqual([]);
    expect(result.readingWithoutDpm).toEqual([]);
  });

  it('treats identical account rosters as reconciled', () => {
    const result = reconcileMasterDpm(
      ['00A06100820', '00000000002'],
      ['00000000002', '00A06100820'],
      ['00000000002', '00A06100820'],
    );

    expect(result).toEqual({
      masterWithoutDpm: [],
      dpmWithoutMaster: [],
      dpmWithoutReading: [],
      readingWithoutDpm: [],
      matches: true,
    });
  });

  it('flags missing or extra reading IDs even when aggregate totals match', () => {
    const result = reconcileMasterDpm(
      ['00000000001', '00000000002'],
      ['00000000001', '00000000002'],
      ['00000000001', '00A06100820'],
    );

    expect(result.matches).toBe(false);
    expect(result.dpmWithoutReading).toEqual(['00000000002']);
    expect(result.readingWithoutDpm).toEqual(['00A06100820']);
  });

  it('counts each affected account once across overlapping mismatch categories', () => {
    const result = reconcileMasterDpm(
      ['00000000001'],
      ['00000000002'],
      [],
    );

    expect(getAffectedMasterDpmAccounts(result)).toEqual([
      '00000000001',
      '00000000002',
    ]);
  });

  it('counts a DPM entry as read even when the reading is not eligible for billing', () => {
    const result = reconcileMasterDpm(
      ['00000000001'],
      ['00000000002'],
      ['00000000002'],
      [],
    );

    expect(result.dpmWithoutMaster).toEqual(['00000000002']);
    expect(result.dpmWithoutReading).toEqual([]);
    expect(result.readingWithoutDpm).toEqual([]);
  });
});

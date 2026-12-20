import { describe, expect, it } from 'bun:test';
import { assertPetugasRuteWilayahMatch } from './master-petugas.service';

describe('assertPetugasRuteWilayahMatch', () => {
  it('accepts a route and officer assigned to the same PW', () => {
    expect(() =>
      assertPetugasRuteWilayahMatch('CD104', 'PW2', 'PTG-02', 'PW2')
    ).not.toThrow();
  });

  it('rejects cross-PW assignments even for cross-region administrators', () => {
    expect(() =>
      assertPetugasRuteWilayahMatch('CD104', 'PW2', 'PTG-05', 'PW5')
    ).toThrow('Penugasan harus berada pada PW yang sama.');
  });

  it('allows a temporary route without a PW to remain unassigned to a specific PW', () => {
    expect(() =>
      assertPetugasRuteWilayahMatch('99999', null, 'PTG-05', 'PW5')
    ).not.toThrow();
  });
});

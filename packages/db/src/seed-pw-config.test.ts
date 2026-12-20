import { describe, expect, it } from 'bun:test';
import { resolveSeedPws } from './seed-pw-config';

describe('resolveSeedPws', () => {
  it('requires an explicit target list', () => {
    expect(() => resolveSeedPws('')).toThrow(/SEED_PWS wajib diisi/);
  });

  it('normalizes and returns an explicit subset of regions', () => {
    expect(resolveSeedPws('pw2, PW5')).toEqual(['PW2', 'PW5']);
  });

  it('rejects empty and duplicate entries', () => {
    expect(() => resolveSeedPws('PW2,,PW3')).toThrow(/entri kosong/);
    expect(() => resolveSeedPws('PW2,pw2')).toThrow(/duplikat/);
  });
});

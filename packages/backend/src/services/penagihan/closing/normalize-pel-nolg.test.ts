import { describe, expect, it } from 'bun:test';
import { normalizePelNolg } from './normalize-pel-nolg';

describe('normalizePelNolg', () => {
  it('preserves alphanumeric account numbers', () => {
    expect(normalizePelNolg('00A06100820')).toBe('00A06100820');
  });

  it('pads numeric account numbers without changing existing digits', () => {
    expect(normalizePelNolg('901000440')).toBe('00901000440');
    expect(normalizePelNolg('00901000440')).toBe('00901000440');
  });

  it('rejects empty or malformed account numbers', () => {
    expect(normalizePelNolg('')).toBeNull();
    expect(normalizePelNolg('00A-06100820')).toBeNull();
  });
});

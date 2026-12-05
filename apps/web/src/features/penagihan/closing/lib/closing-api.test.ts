import { describe, expect, it } from 'bun:test';
import { extractClosingApiErrorMessage } from './closing-api';

describe('Closing API errors', () => {
  it('extracts readable messages from string and nested API errors', () => {
    expect(extractClosingApiErrorMessage('Periode tidak valid')).toBe(
      'Periode tidak valid',
    );
    expect(
      extractClosingApiErrorMessage({
        code: 'VALIDATION_ERROR',
        message: 'Data periode tidak valid.',
      }),
    ).toBe('Data periode tidak valid.');
    expect(
      extractClosingApiErrorMessage({
        error: { message: 'Akses ditolak.' },
      }),
    ).toBe('Akses ditolak.');
  });

  it('does not stringify unrecognized error objects', () => {
    expect(extractClosingApiErrorMessage({ code: 'UNKNOWN' })).toBeUndefined();
  });
});

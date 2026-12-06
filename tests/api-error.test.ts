import { describe, expect, it } from 'bun:test';
import { getApiErrorMessage } from '../apps/web/src/lib/api-error';

describe('getApiErrorMessage', () => {
  it('reads the message from backend error envelopes', () => {
    expect(
      getApiErrorMessage(
        { code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable' },
        'Fallback'
      )
    ).toBe('Database unavailable');
  });

  it('preserves string errors and uses a fallback for invalid payloads', () => {
    expect(getApiErrorMessage('Request failed', 'Fallback')).toBe('Request failed');
    expect(getApiErrorMessage({ code: 'UNKNOWN' }, 'Fallback')).toBe('Fallback');
  });
});

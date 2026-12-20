import { afterEach, describe, expect, it } from 'bun:test';
import {
  executeClosingPreviewReadingReconciliation,
  executePbpkReadingReconciliation,
  extractClosingApiErrorMessage,
  fetchClosingBundle,
  fetchPbpkData,
} from './closing-api';

const originalFetch = globalThis.fetch;

afterEach(() => {
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: originalFetch,
  });
});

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

  it('does not turn a failed closing sub-request into empty data', async () => {
    const failedRequests: string[] = [];
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: URL | RequestInfo) => {
        const url = String(input);
        if (url.includes('/workflow-status/')) {
          failedRequests.push(url);
          return Response.json({
            success: false,
            error: { message: 'Status workflow tidak tersedia.' },
          });
        }
        if (url.includes('/pratinjau/')) {
          return Response.json({ success: true, data: {} });
        }
        if (url.includes('/stand-angkat/')) {
          return Response.json({ success: true, data: [] });
        }
        return Response.json({ success: true, data: {} });
      },
    });

    await expect(fetchClosingBundle('209911', { force: true })).rejects.toThrow(
      'Status workflow tidak tersedia.',
    );
    expect(failedRequests).toHaveLength(1);
  });
});

describe('read-backed DPM reconciliation API', () => {
  it('keeps PBPK and closing preview data loads read-only', async () => {
    const calls: Array<{ url: string; method: string }> = [];
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, method: init?.method ?? 'GET' });
        if (url.includes('/workflow-status/')) {
          return Response.json({ success: true, data: { stages: [] } });
        }
        if (url.includes('/pratinjau/')) {
          return Response.json({ success: true, data: { periode: '209912' } });
        }
        if (url.includes('/stand-angkat/')) {
          return Response.json({ success: true, data: [] });
        }
        if (url.includes('/perbandingan/')) {
          return Response.json({ success: true, data: {} });
        }
        return Response.json({
          success: true,
          data: { periode: '209912', ringkasan: {}, daftarPasangBaru: [] },
        });
      },
    });

    await fetchClosingBundle('209912', { force: true });
    await fetchPbpkData('209912', { force: true });

    expect(calls.length).toBeGreaterThan(1);
    expect(calls.every((call) => call.method === 'GET')).toBe(true);
    expect(calls.some((call) => call.url.includes('/pbpk/reconcile-readings'))).toBe(
      false,
    );
    expect(
      calls.some((call) =>
        call.url.includes('/pratinjau/reconcile-readings'),
      ),
    ).toBe(false);
  });

  it('requires an explicit confirmed POST for each reconciliation action', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: URL | RequestInfo, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        return Response.json({
          success: true,
          data: { message: 'Rekonsiliasi selesai.' },
        });
      },
    });

    await executePbpkReadingReconciliation('202612');
    await executeClosingPreviewReadingReconciliation('202612');

    expect(calls.map((call) => call.url)).toEqual([
      '/api/closing/pbpk/reconcile-readings',
      '/api/closing/pratinjau/reconcile-readings',
    ]);
    for (const call of calls) {
      expect(call.init?.method).toBe('POST');
      expect(JSON.parse(String(call.init?.body))).toEqual({
        periode: '202612',
        konfirmasi: true,
      });
    }
  });
});

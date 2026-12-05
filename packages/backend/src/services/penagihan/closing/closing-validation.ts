import { ClosingError } from './closing-errors';

const PERIODE_PATTERN = /^20\d{2}(0[1-9]|1[0-2])$/;

/** Pastikan periode berformat THBL valid (YYYYMM, bulan 01-12). */
export function assertPeriodeValid(periode: string, label = 'Periode'): void {
  if (!PERIODE_PATTERN.test(periode)) {
    throw new ClosingError(
      'VALIDATION',
      `${label} '${periode}' tidak valid. Gunakan format THBL YYYYMM, contoh 202601.`,
    );
  }
}

/** Parse tanggal jatuh tempo dari input klien; tolak tanggal tidak valid / di luar rentang wajar. */
export function parseTanggalJatuhTempo(raw: string): Date {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ClosingError(
      'VALIDATION',
      'Tanggal jatuh tempo tidak valid. Gunakan format tanggal ISO, contoh 2026-02-20.',
    );
  }
  const year = parsed.getUTCFullYear();
  if (year < 2000 || year > 2100) {
    throw new ClosingError(
      'VALIDATION',
      'Tanggal jatuh tempo berada di luar rentang yang wajar (tahun 2000-2100).',
    );
  }
  return parsed;
}

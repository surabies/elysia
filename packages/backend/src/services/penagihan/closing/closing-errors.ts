/**
 * Galat domain Konsol Tutup Bulan.
 *
 * Service melempar `ClosingError` untuk penolakan yang disengaja (izin, konflik,
 * validasi, aturan bisnis). Lapisan HTTP (router) memetakannya ke status HTTP
 * di satu tempat sehingga tidak ada lagi pencocokan teks pesan yang rapuh.
 */
export type ClosingErrorKind =
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'BUSINESS_RULE';

const STATUS_BY_KIND: Record<ClosingErrorKind, 403 | 409 | 400 | 404> = {
  FORBIDDEN: 403,
  CONFLICT: 409,
  VALIDATION: 400,
  NOT_FOUND: 404,
  BUSINESS_RULE: 400,
};

export class ClosingError extends Error {
  readonly kind: ClosingErrorKind;
  readonly status: 403 | 409 | 400 | 404;

  constructor(kind: ClosingErrorKind, message: string) {
    super(message);
    this.name = 'ClosingError';
    this.kind = kind;
    this.status = STATUS_BY_KIND[kind];
  }
}

/** Pola pesan lama (service yang belum dimigrasi ke `ClosingError`) yang berarti konflik status. */
const LEGACY_CONFLICT_PATTERN =
  /sudah (pernah )?(ditutup|terkunci)|sedang (berlangsung|berjalan)/i;

/** Galat dari driver Postgres membawa SQLSTATE 5 karakter; jangan bocorkan teks SQL ke klien. */
function isDatabaseError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: unknown }).code;
  return (
    error.name === 'PostgresError' ||
    error.name === 'DrizzleQueryError' ||
    (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code))
  );
}

export interface ClosingErrorResponse {
  status: number;
  body: { success: false; error: string; code: string };
}

/**
 * Memetakan galat apa pun ke respons HTTP yang aman.
 * - `ClosingError`            -> status sesuai jenisnya.
 * - Galat database / tak terduga -> 500 dengan pesan generik (detail hanya di log).
 * - `Error` biasa pada operasi tulis -> penolakan aturan bisnis (400/409) agar
 *   pesan operator dari service lama tetap tampil.
 * - `Error` biasa pada operasi baca  -> 500 generik.
 */
import { WilayahValidationError } from '@cater/types';

export function toClosingErrorResponse(
  error: unknown,
  method: string,
): ClosingErrorResponse {
  if (error instanceof WilayahValidationError) {
    return {
      status: error.statusCode,
      body: { success: false, error: error.message, code: error.code },
    };
  }

  if (error instanceof ClosingError) {
    return {
      status: error.status,
      body: { success: false, error: error.message, code: error.kind },
    };
  }

  const isRead = method.toUpperCase() === 'GET';
  if (isRead || isDatabaseError(error) || !(error instanceof Error)) {
    console.error('[CLOSING_ERROR]', error);
    return {
      status: 500,
      body: {
        success: false,
        error:
          'Terjadi gangguan saat memproses data tutup bulan. Data Anda tidak berubah. Silakan coba lagi; jika berlanjut hubungi administrator.',
        code: 'INTERNAL_ERROR',
      },
    };
  }

  const conflict = LEGACY_CONFLICT_PATTERN.test(error.message);
  return {
    status: conflict ? 409 : 400,
    body: {
      success: false,
      error: error.message,
      code: conflict ? 'CONFLICT' : 'BUSINESS_RULE',
    },
  };
}

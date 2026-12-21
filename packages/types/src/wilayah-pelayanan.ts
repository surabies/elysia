import type { AppRole } from './index';

/**
 * Kode wilayah berasal dari master `wilayah_pelayanan`.
 * PW1-PW6 adalah seed awal; sistem tetap menerima PW7, PW12, dan kode masa depan.
 */
export const WILAYAH_PELAYANAN_KODES: readonly string[] = [];

export type WilayahPelayananKode = string;

export type WilayahPelayananWpNomor = string;

export type WilayahPelayananFilterValue = WilayahPelayananKode | 'ALL';

export type WilayahKerjaPegawai = 'KANTOR_PUSAT' | string;

export interface WilayahPelayananMaster {
  kode: WilayahPelayananKode;
  wpNomor: WilayahPelayananWpNomor;
  nama: string;
  namaKantor: string | null;
  alamatKantor: string | null;
  teleponKantor: string | null;
  latitude: number | null;
  longitude: number | null;
  aktif: boolean;
  urutan: number;
}

/**
 * Definisi seed master kanonis PW1-PW6.
 * CATATAN: Metadata alamat/telepon/koordinat kantor sengaja NULL agar tidak mengarang data contoh
 * yang belum disahkan pemilik data.
 */
export const MASTER_WILAYAH_PELAYANAN_SEED: readonly WilayahPelayananMaster[] = [];

export const TEMPORARY_SHARED_RUTE_KODES = new Set(['99999', '00000', '-']);

/**
 * Role puncak yang secara default memiliki otoritas lintas-wilayah (Kantor Pusat / Direksi).
 */
export const DEFAULT_CROSS_WILAYAH_ROLES: readonly AppRole[] = [
  'SUPERADMIN',
  'DIREKSI',
  'EXECUTIVE',
] as const;

export class WilayahValidationError extends Error {
  public readonly statusCode: number;
  public readonly code: 'INVALID_WILAYAH_KODE' | 'FORBIDDEN_WILAYAH_SCOPE' | 'AMBIGUOUS_WILAYAH_MAPPING';

  constructor(
    message: string,
    code: 'INVALID_WILAYAH_KODE' | 'FORBIDDEN_WILAYAH_SCOPE' | 'AMBIGUOUS_WILAYAH_MAPPING' = 'INVALID_WILAYAH_KODE',
    statusCode = 400
  ) {
    super(message);
    this.name = 'WilayahValidationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface WilayahScopeContext {
  userId: string | null;
  roles: AppRole[];
  wilayahKerja: string | null;
  isCrossWilayah: boolean;
  allowedWilayah: WilayahPelayananKode[];
  primaryWilayah: WilayahPelayananKode | null;
  selectedWilayah?: WilayahPelayananFilterValue;
}

export function isWilayahPelayananKode(value: unknown): value is WilayahPelayananKode {
  if (typeof value !== 'string') return false;
  const code = value.trim().toUpperCase();
  return (
    /^[A-Z][A-Z0-9_-]{1,19}$/.test(code) &&
    !['ALL', 'SEMUA', 'KANTOR_PUSAT', 'NONE', 'MULTI_WILAYAH', 'PW'].includes(code)
  );
}

/**
 * Menormalisasi representasi legacy (STI `wpkode`, pegawai `wilayah_kerja`,
 * format `WILAYAH_1`, `WP 1`, dan label numerik) ke kode kompatibel.
 * Nama/kode arbitrer seperti `KA`, `TB`, atau `CA` dipertahankan apa adanya.
 * Mengembalikan `null` jika input kosong atau merupakan kode lintas/HQ.
 * Angka wilayah tidak dibatasi 1..6; kode dinamis mendukung PW7, PW12, dan seterusnya.
 */
export function normalizeWilayahPelayananKode(raw: unknown): WilayahPelayananKode | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).trim().toUpperCase().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  if (cleaned === 'ALL' || cleaned === 'SEMUA' || cleaned === 'KANTOR_PUSAT' || cleaned === 'NONE' || cleaned === 'MULTI_WILAYAH') return null;

  // Konversi kompatibilitas legacy.
  if (/^PW[1-9][0-9]*$/.test(cleaned)) return cleaned as WilayahPelayananKode;
  // Format STI wpkode dan nomor wilayah legacy: "7", "07", "12".
  if (/^0*[1-9][0-9]*$/.test(cleaned)) {
    const num = String(Number(cleaned));
    return `PW${num}` as WilayahPelayananKode;
  }

  // Format: "PW 7", "WP12", "WP 12".
  const shortMatch = /^(?:PW|WP)\s*0*([1-9][0-9]*)$/.exec(cleaned);
  if (shortMatch) {
    return `PW${String(Number(shortMatch[1]))}` as WilayahPelayananKode;
  }

  // Format pegawai.wilayah_kerja / slug / label lengkap: dinamis.
  const wilayahMatch =
    /^WILAYAH(?:[\s_-]+PELAYANAN)?[\s_-]+0*([1-9][0-9]*)$/.exec(cleaned) ??
    /^PELAYANAN[\s_-]+WILAYAH[\s_-]+0*([1-9][0-9]*)/.exec(cleaned) ??
    /^WILAYAH[\s_-]+PELAYANAN[\s_-]+0*([1-9][0-9]*)/.exec(cleaned);
  if (wilayahMatch) {
    return `PW${String(Number(wilayahMatch[1]))}` as WilayahPelayananKode;
  }

  const arbitraryWilayahMatch = /^WILAYAH[\s_-]+([A-Z][A-Z0-9_-]*)$/.exec(cleaned);
  if (arbitraryWilayahMatch) {
    return arbitraryWilayahMatch[1] as WilayahPelayananKode;
  }

  // Nama/kode wilayah arbitrer dari master: tidak diubah menjadi PWn.
  if (isWilayahPelayananKode(cleaned)) {
    return cleaned as WilayahPelayananKode;
  }

  return null;
}

/**
 * Validasi ketat kode PW (melempar WilayahValidationError 400 jika tidak valid).
 */
export function parseWilayahPelayananKodeOrThrow(
  raw: unknown,
  fieldName = 'pw'
): WilayahPelayananKode {
  const normalized = normalizeWilayahPelayananKode(raw);
  if (!normalized) {
    if (String(raw ?? '').trim().toUpperCase() === 'PW') {
      throw new WilayahValidationError(
        'Kode PW belum lengkap. Tambahkan nomor, misalnya PW2 atau PW12.',
        'INVALID_WILAYAH_KODE',
        400,
      );
    }
    throw new WilayahValidationError(
      `Parameter ${fieldName} tidak valid: "${String(raw ?? '')}". Gunakan kode wilayah aktif dari master, mis. PW1 atau PW12.`,
      'INVALID_WILAYAH_KODE',
      400
    );
  }
  return normalized;
}

/**
 * Mem-parse parameter filter wilayah dari query string API.
 * - undefined / null / '' -> undefined (mengikuti default scope user)
 * - 'ALL' / 'SEMUA' -> 'ALL'
 * - kode wilayah aktif dinamis -> misalnya 'PW1', 'PW12'
 * - nilai lain -> lempar WilayahValidationError (400)
 */
export function parseWilayahFilterParam(
  raw: unknown,
  fieldName = 'pw'
): WilayahPelayananFilterValue | undefined {
  if (raw === undefined || raw === null) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) return undefined;

  const upper = trimmed.toUpperCase();
  if (upper === 'ALL' || upper === 'SEMUA') {
    return 'ALL';
  }

  return parseWilayahPelayananKodeOrThrow(trimmed, fieldName);
}

export function wilayahPelayananToWpNomor(kode: WilayahPelayananKode): WilayahPelayananWpNomor {
  return /^PW[1-9][0-9]*$/.test(kode) ? kode.slice(2) : kode;
}

export function wilayahPelayananToWilayahKerja(
  kode: WilayahPelayananKode
): Exclude<WilayahKerjaPegawai, 'KANTOR_PUSAT'> {
  if (/^PW[1-9][0-9]*$/.test(kode)) {
    return `WILAYAH_${kode.slice(2)}` as Exclude<WilayahKerjaPegawai, 'KANTOR_PUSAT'>;
  }
  return `WILAYAH_${kode}` as Exclude<WilayahKerjaPegawai, 'KANTOR_PUSAT'>;
}

export function getWilayahPelayananNama(kode: WilayahPelayananKode): string {
  return /^PW[1-9][0-9]*$/.test(kode)
    ? `Pelayanan Wilayah ${kode.slice(2)}`
    : `Wilayah ${kode}`;
}

export function isTemporaryOrSharedRuteKode(ruteKode: string | null | undefined): boolean {
  if (!ruteKode) return true;
  const trimmed = ruteKode.trim();
  return !trimmed || TEMPORARY_SHARED_RUTE_KODES.has(trimmed);
}

/**
 * Validasi nomor pelanggan (nolg) lintas-PW.
 * Di PW2 & PW3 terdapat nolg 11 karakter alfanumerik seperti '00A00101132' (bukan hanya digit!).
 */
export function isValidNolgFormat(nolg: unknown): boolean {
  if (typeof nolg !== 'string') return false;
  const trimmed = nolg.trim();
  return /^[A-Za-z0-9._-]{5,20}$/.test(trimmed);
}

/**
 * Menyelesaikan daftar kode PW efektif yang harus diterapkan pada query database
 * berdasarkan WilayahScopeContext pengguna dan parameter filter yang diminta client.
 *
 * - Melempar WilayahValidationError (403) apabila pengguna meminta PW di luar scope-nya,
 *   atau meminta 'ALL' padahal bukan user lintas-wilayah.
 * - Mengembalikan `null` HANYA jika pengguna berhak lintas-wilayah (`isCrossWilayah = true`)
 *   dan tidak membatasi filter ke satu PW tertentu (`requested === undefined || requested === 'ALL'`),
 *   yang berarti query mencakup semua wilayah aktif dalam scope, tanpa klausa WHERE pembatas PW.
 * - Mengembalikan array `WilayahPelayananKode[]` (1 atau lebih PW) untuk pengguna scoped
 *   atau ketika satu PW spesifik dipilih. Jika array kosong (`[]`), caller wajib mengembalikan hasil kosong.
 */
export function resolveEffectiveWilayahFilter(
  scope: WilayahScopeContext,
  requestedRaw?: unknown
): WilayahPelayananKode[] | null {
  const requested = parseWilayahFilterParam(requestedRaw) ?? scope.selectedWilayah;

  if (requested && requested !== 'ALL') {
    if (scope.allowedWilayah.length === 0) {
      throw new WilayahValidationError(
        'Tidak ada wilayah pelayanan aktif yang tersedia untuk akun ini.',
        'FORBIDDEN_WILAYAH_SCOPE',
        403,
      );
    }
    if (!scope.allowedWilayah.includes(requested) && scope.allowedWilayah.length > 0) {
      throw new WilayahValidationError(
        `Akses ditolak: akun Anda tidak memiliki otorisasi untuk wilayah ${requested}.`,
        'FORBIDDEN_WILAYAH_SCOPE',
        403
      );
    }
    return [requested];
  }

  if (requested === 'ALL') {
    if (scope.isCrossWilayah) {
      if (scope.allowedWilayah.length === 0) return [];
      return null; // Seluruh wilayah (tanpa filter PW)
    }
    if (scope.allowedWilayah.length > 1) {
      return [...scope.allowedWilayah]; // Semua wilayah dalam scope multi-PW user
    }
    if (scope.allowedWilayah.length === 1) {
      throw new WilayahValidationError(
        `Akses ditolak: akun wilayah tunggal (${scope.allowedWilayah[0]}) tidak diizinkan mengakses seluruh wilayah.`,
        'FORBIDDEN_WILAYAH_SCOPE',
        403
      );
    }
    throw new WilayahValidationError(
      'Akses ditolak: akun Anda belum memiliki penugasan wilayah pelayanan.',
      'FORBIDDEN_WILAYAH_SCOPE',
      403
    );
  }

  // requested === undefined (tanpa parameter ?pw)
  if (scope.isCrossWilayah) {
    if (scope.allowedWilayah.length === 0) return [];
    return null;
  }
  return [...scope.allowedWilayah];
}

/**
 * Memastikan sebuah record dengan wilayah tertentu boleh diakses/dimodifikasi oleh pengguna.
 */
export function assertRecordWilayahAccessible(
  scope: WilayahScopeContext,
  recordWilayahRaw: string | null | undefined,
  resourceLabel = 'Data'
): void {
  if (scope.isCrossWilayah) return;
  const recordPw = normalizeWilayahPelayananKode(recordWilayahRaw);
  if (!recordPw || !scope.allowedWilayah.includes(recordPw)) {
    throw new WilayahValidationError(
      `Akses ditolak: ${resourceLabel} berada di luar cakupan wilayah pelayanan akun Anda.`,
      'FORBIDDEN_WILAYAH_SCOPE',
      403
    );
  }
}

/**
 * Memastikan record berada dalam filter wilayah efektif yang dipakai query pemanggil.
 * Berbeda dari otorisasi akun, filter ini juga menghormati pilihan PW aktif.
 */
export function assertRecordWithinWilayahFilter(
  effectivePws: WilayahPelayananKode[] | null,
  recordWilayahRaw: string | null | undefined,
  resourceLabel = 'Data'
): void {
  if (effectivePws === null) return;

  const recordPw = normalizeWilayahPelayananKode(recordWilayahRaw);
  if (!recordPw || !effectivePws.includes(recordPw)) {
    throw new WilayahValidationError(
      `Akses ditolak: ${resourceLabel} berada di luar filter wilayah pelayanan yang dipilih.`,
      'FORBIDDEN_WILAYAH_SCOPE',
      403
    );
  }
}

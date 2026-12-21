import crypto from 'node:crypto';

/**
 * Modul In-Memory Rate Limiter & Verifikasi Kontak Publik (Fase 5)
 * Keterbatasan: In-memory pada proses server tunggal (tidak terdistribusi antar multi-instance).
 */

interface PercobaanRecord {
  count: number;
  resetAt: number;
}

const percobaanMap = new Map<string, PercobaanRecord>();
const percobaanTiketMap = new Map<string, PercobaanRecord>();
const WINDOW_MS = 15 * 60 * 1000;

export class PublicLookupError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
    this.name = 'PublicLookupError';
  }
}

/**
 * Membatasi percobaan berdasarkan IP dan tiket, juga memberi batas gabungan per tiket
 * agar rotasi atau pemalsuan X-Forwarded-For tidak membuka percobaan tanpa batas.
 */
export function cekBatasPercobaan(
  ip: string,
  nomorTiket: string
): { boleh: boolean; sisaDetik?: number } {
  const key = `${ip}:${nomorTiket}`;
  const now = Date.now();
  const records = [
    { record: percobaanMap.get(key), limit: 5 },
    { record: percobaanTiketMap.get(nomorTiket), limit: 20 },
  ];

  for (const { record, limit } of records) {
    if (!record || now > record.resetAt) continue;
    if (record.count >= limit) {
      return {
        boleh: false,
        sisaDetik: Math.ceil((record.resetAt - now) / 1000),
      };
    }
  }

  return { boleh: true };
}

function catatPercobaan(map: Map<string, PercobaanRecord>, key: string, now: number): void {
  const record = map.get(key);
  if (!record || now > record.resetAt) {
    map.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    record.count++;
  }
}

/**
 * Mencatat percobaan verifikasi yang gagal
 */
export function catatKegagalanPercobaan(ip: string, nomorTiket: string): void {
  const key = `${ip}:${nomorTiket}`;
  const now = Date.now();
  catatPercobaan(percobaanMap, key, now);
  catatPercobaan(percobaanTiketMap, nomorTiket, now);
}

/**
 * Menghapus catatan percobaan saat verifikasi berhasil
 */
export function resetPercobaan(ip: string, nomorTiket: string): void {
  percobaanMap.delete(`${ip}:${nomorTiket}`);
  percobaanTiketMap.delete(nomorTiket);
}

/**
 * Verifikasi 4 digit terakhir kontak pelapor menggunakan perbandingan waktu konstan (timing-safe)
 */
export function verifikasiEmpatDigitKontak(
  kontakAsli: string | null | undefined,
  empatDigitInput: string
): boolean {
  if (!kontakAsli || typeof kontakAsli !== 'string') return false;

  const digits = kontakAsli.replace(/\D/g, '');
  if (digits.length < 4) return false;

  const fourLastExpected = digits.slice(-4);
  const inputDigits = (empatDigitInput ?? '').replace(/\D/g, '');
  if (inputDigits.length !== 4) return false;

  const bufA = Buffer.from(fourLastExpected, 'utf8');
  const bufB = Buffer.from(inputDigits, 'utf8');

  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalisasiNomorTelepon(nomor: string): string {
  const digits = nomor.replace(/\D/g, '');
  return digits.startsWith('62') ? `0${digits.slice(2)}` : digits;
}

export function verifikasiNomorTelepon(
  kontakAsli: string | null | undefined,
  nomorInput: string
): boolean {
  if (!kontakAsli || typeof kontakAsli !== 'string') return false;

  const expected = normalisasiNomorTelepon(kontakAsli);
  const input = normalisasiNomorTelepon(nomorInput ?? '');
  if (expected.length < 8 || input.length < 8 || expected.length !== input.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expected, 'utf8'),
    Buffer.from(input, 'utf8')
  );
}

/**
 * Menyamarkan nama pelapor untuk respon publik (contoh: "Ahmad Dani" -> "Ahm*** Da**")
 */
export function samarkanNama(nama: string): string {
  if (!nama) return 'Warga';
  const parts = nama.trim().split(/\s+/);
  return parts
    .map((p) => {
      if (p.length <= 2) return p[0] + '*';
      if (p.length <= 4) return p.slice(0, 2) + '*'.repeat(p.length - 2);
      return p.slice(0, 3) + '*'.repeat(p.length - 3);
    })
    .join(' ');
}

/**
 * Konfigurasi dan Standarisasi Periode (THBL) PDAM Tirtawening
 * Sinkron antara PC Kantor (Data Operasional Riil) dan PC Rumah (Development)
 */

export const PERIODE_BERJALAN_AKTIF = '202611'; // November 2026 (Live Catat Meter)
export const PERIODE_TERKUNCI_KANTOR = '202610'; // Oktober 2026 (Data Riil ProgresCater PW5)

/**
 * Konversi THBL 'YYYYMM' menjadi label human-readable dalam bahasa Indonesia.
 */
export function formatThblToLabel(thbl: string): string {
  if (!thbl || thbl.length !== 6) return thbl;
  const year = thbl.slice(0, 4);
  const monthNum = parseInt(thbl.slice(4, 6), 10);
  const bulanNama = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const bulan = bulanNama[monthNum - 1] || 'Bulan';
  return `${bulan} ${year}`;
}

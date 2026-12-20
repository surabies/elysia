import {
  getCachedCekSelisihData,
  getCachedClosingBundle,
  getCachedPbpkData,
  getCachedPeriodeInfo,
  getSharedClosingPeriode,
  invalidateClosingCaches,
  isCekSelisihDataFresh,
  isClosingBundleFresh,
  isPbpkDataFresh,
  isPeriodeInfoFresh,
  setCachedCekSelisihData,
  setCachedClosingBundle,
  setCachedPbpkData,
  setCachedPeriodeInfo,
  setSharedClosingPeriode,
} from './closing-cache';
import { isValidIsoCalendarDate } from './closing-format';
import type {
  CekSelisihData,
  CreatePasangBaruPayload,
  CreatePerubahanKategoriPayload,
  PbpkData,
  PerbandinganPeriodeData,
  PeriodeKerjaInfo,
  PratinjauData,
  StandAngkatDecisionStatus,
  StandAngkatMutasiItem,
  SimpanBacaanPbpkItem,
  WorkflowStageItem,
} from '../types';

export interface ClosingBundleResponse {
  stages: WorkflowStageItem[];
  pratinjau: PratinjauData | null;
  standAngkatList: StandAngkatMutasiItem[];
  perbandingan: PerbandinganPeriodeData | null;
}

interface StandardApiEnvelope<T = unknown> {
  success?: boolean;
  data?: T;
  error?: string;
  message?: string;
  tersimpan?: number;
}

export function extractClosingApiErrorMessage(
  error: unknown,
): string | undefined {
  if (typeof error === 'string' && error.trim()) return error;
  if (!error || typeof error !== 'object') return undefined;

  const record = error as Record<string, unknown>;
  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message;
  }
  return extractClosingApiErrorMessage(record.error);
}

async function safeFetchJson<T = unknown>(
  url: string,
  init?: RequestInit,
  fallbackError = 'Terjadi gangguan komunikasi dengan server.',
): Promise<StandardApiEnvelope<T>> {
  const res = await fetch(url, init);
  let json: StandardApiEnvelope<T>;
  try {
    const parsed = (await res.json()) as StandardApiEnvelope<T> & {
      error?: unknown;
    };
    json = {
      ...parsed,
      error: extractClosingApiErrorMessage(parsed.error),
    };
  } catch {
    throw new Error(
      res.status === 401 || res.status === 403
        ? 'AKSES_DITOLAK: Sesi Anda berakhir atau tidak memiliki izin akses.'
        : `${fallbackError} (HTTP ${res.status})`,
    );
  }
  return json;
}

let inFlightPeriodeInfo: Promise<PeriodeKerjaInfo | null> | null = null;
const inFlightBundle = new Map<string, Promise<ClosingBundleResponse>>();
const inFlightPbpk = new Map<string, Promise<PbpkData>>();
const inFlightCekSelisih = new Map<string, Promise<CekSelisihData>>();

export async function fetchPeriodeKerjaInfo(options?: {
  force?: boolean;
}): Promise<PeriodeKerjaInfo | null> {
  if (!options?.force && isPeriodeInfoFresh()) {
    return getCachedPeriodeInfo();
  }
  if (inFlightPeriodeInfo) {
    return inFlightPeriodeInfo;
  }

  inFlightPeriodeInfo = (async () => {
    try {
      const json = await safeFetchJson<PeriodeKerjaInfo>(
        '/api/closing/periode-kerja',
      );
      if (json.success && json.data) {
        const info = json.data;
        setCachedPeriodeInfo(info);
        if (info.periodeAktif && /^\d{6}$/.test(info.periodeAktif)) {
          setSharedClosingPeriode(info.periodeAktif, {
            fromServerDefault: true,
          });
        }
        return info;
      }
      return getCachedPeriodeInfo();
    } catch {
      return getCachedPeriodeInfo();
    } finally {
      inFlightPeriodeInfo = null;
    }
  })();

  return inFlightPeriodeInfo;
}

export async function fetchClosingBundle(
  periode: string,
  options?: { force?: boolean },
): Promise<ClosingBundleResponse> {
  if (!options?.force && isClosingBundleFresh(periode)) {
    const cached = getCachedClosingBundle(periode);
    if (cached) return cached;
  }

  const existing = inFlightBundle.get(periode);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const [resStages, resPratinjau, resStandAngkat, resPerbandingan] =
        await Promise.all([
          safeFetchJson<{ stages: WorkflowStageItem[] }>(
            `/api/closing/workflow-status/${periode}`,
          ),
          safeFetchJson<PratinjauData>(`/api/closing/pratinjau/${periode}`),
          safeFetchJson<StandAngkatMutasiItem[]>(
            `/api/closing/stand-angkat/${periode}`,
          ),
          safeFetchJson<PerbandinganPeriodeData>(
            `/api/closing/perbandingan/${periode}`,
          ),
        ]);

      if (!resPratinjau.success || !resPratinjau.data) {
        throw new Error(
          resPratinjau.error ||
            `Gagal memuat pratinjau kesiapan tutup bulan periode ${periode}.`,
        );
      }

      if (!resStages.success || !Array.isArray(resStages.data?.stages)) {
        throw new Error(
          resStages.error ||
            `Gagal memuat status workflow tutup bulan periode ${periode}.`,
        );
      }
      if (!resStandAngkat.success || !Array.isArray(resStandAngkat.data)) {
        throw new Error(
          resStandAngkat.error ||
            `Gagal memuat daftar stand angkat periode ${periode}.`,
        );
      }
      if (!resPerbandingan.success || !resPerbandingan.data) {
        throw new Error(
          resPerbandingan.error ||
            `Gagal memuat perbandingan periode ${periode}.`,
        );
      }

      const bundle: ClosingBundleResponse = {
        stages: resStages.data.stages,
        pratinjau: resPratinjau.data,
        standAngkatList: resStandAngkat.data,
        perbandingan: resPerbandingan.data,
      };
      setCachedClosingBundle(periode, bundle);
      return bundle;
    } finally {
      inFlightBundle.delete(periode);
    }
  })();

  inFlightBundle.set(periode, promise);
  return promise;
}

export async function fetchPbpkData(
  periode: string,
  options?: { force?: boolean },
): Promise<PbpkData> {
  if (!options?.force && isPbpkDataFresh(periode)) {
    const cached = getCachedPbpkData(periode);
    if (cached) return cached;
  }

  const existing = inFlightPbpk.get(periode);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const json = await safeFetchJson<PbpkData>(`/api/closing/pbpk/${periode}`);
      if (!json.success || !json.data) {
        throw new Error(json.error || 'Gagal memuat data PBPK.');
      }
      const data = json.data;
      setCachedPbpkData(periode, data);
      return data;
    } finally {
      inFlightPbpk.delete(periode);
    }
  })();

  inFlightPbpk.set(periode, promise);
  return promise;
}

export async function fetchCekSelisihData(
  periode: string,
  options?: { force?: boolean },
): Promise<CekSelisihData> {
  if (!options?.force && isCekSelisihDataFresh(periode)) {
    const cached = getCachedCekSelisihData(periode);
    if (cached) return cached;
  }

  const existing = inFlightCekSelisih.get(periode);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const json = await safeFetchJson<CekSelisihData>(
        `/api/closing/cek-selisih/${periode}`,
      );
      if (!json.success || !json.data) {
        throw new Error(
          json.error || 'Gagal memuat data rekonsiliasi pelanggan.',
        );
      }
      const data = json.data;
      setCachedCekSelisihData(periode, data);
      return data;
    } finally {
      inFlightCekSelisih.delete(periode);
    }
  })();

  inFlightCekSelisih.set(periode, promise);
  return promise;
}

/**
 * Memanaskan cache tab tujuan saat hover/idle agar perpindahan tab 0ms tanpa kedipan.
 */
export function prefetchClosingRouteData(href: string, periode?: string) {
  const targetPeriode = periode || getSharedClosingPeriode();
  if (!/^\d{6}$/.test(targetPeriode)) return;

  if (href.includes('/pbpk')) {
    void fetchPbpkData(targetPeriode).catch(() => undefined);
  } else if (href.includes('/cek-selisih')) {
    void fetchCekSelisihData(targetPeriode).catch(() => undefined);
  } else {
    void fetchClosingBundle(targetPeriode).catch(() => undefined);
  }
}

export async function postDatameterMassal(
  periode: string,
): Promise<{ message: string }> {
  const json = await safeFetchJson<{ message: string }>(
    '/api/closing/posting-datameter',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periode }),
    },
    'Gagal memposting datameter.',
  );
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Gagal memposting datameter.');
  }
  invalidateClosingCaches(periode);
  return json.data;
}

export async function executeClosingPeriode(
  periode: string,
  tanggalJatuhTempo: string,
): Promise<{ jumlahSl: number; totalM3?: number; totalTagihan?: number }> {
  if (!isValidIsoCalendarDate(tanggalJatuhTempo)) {
    throw new Error(
      'Format tanggal jatuh tempo tidak valid. Gunakan tanggal kalender yang sah (YYYY-MM-DD).',
    );
  }

  const json = await safeFetchJson<{
    jumlahSl: number;
    totalM3?: number;
    totalTagihan?: number;
  }>(
    '/api/closing/eksekusi',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        periode,
        tanggalJatuhTempo: new Date(`${tanggalJatuhTempo}T00:00:00.000Z`).toISOString(),
      }),
    },
    'Eksekusi closing gagal.',
  );
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Eksekusi closing gagal.');
  }
  invalidateClosingCaches();
  return json.data;
}

export async function initializeBulanBaru(
  periodeLalu: string,
  periodeBaru: string,
): Promise<{ message: string }> {
  const json = await safeFetchJson(
    '/api/closing/bulan-baru',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodeLalu, periodeBaru }),
    },
    'Gagal membuka bulan baru.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal membuka bulan baru.');
  }
  invalidateClosingCaches();
  return { message: json.message ?? `Jadwal ${periodeBaru} berhasil dibuka.` };
}

export async function verifyStandAngkatMutasi(
  id: string,
  status: StandAngkatDecisionStatus,
): Promise<{ message: string }> {
  const json = await safeFetchJson<{ message: string }>(
    '/api/closing/stand-angkat/verifikasi',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    },
    'Gagal memverifikasi mutasi stand angkat.',
  );
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Gagal memverifikasi mutasi stand angkat.');
  }
  invalidateClosingCaches();
  return json.data;
}

export async function submitPasangBaru(
  payload: CreatePasangBaruPayload,
): Promise<{ message: string }> {
  const json = await safeFetchJson(
    '/api/closing/pbpk/pasang-baru',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Gagal menyimpan sambungan pasang baru.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal menyimpan sambungan pasang baru.');
  }
  invalidateClosingCaches(payload.periode);
  return { message: json.message ?? 'Sambungan pasang baru berhasil disimpan.' };
}

export async function submitPerubahanKategori(
  payload: CreatePerubahanKategoriPayload,
): Promise<{ message: string }> {
  const json = await safeFetchJson(
    '/api/closing/pbpk/perubahan-kategori',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Gagal mengubah kategori tarif.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal mengubah kategori tarif.');
  }
  invalidateClosingCaches(payload.periode);
  return { message: json.message ?? 'Pemasangan kembali berhasil disimpan.' };
}

export interface PelangganPkPreview {
  nolg: string;
  nama: string;
  alamat: string;
  status: string;
  tarifKode?: string | null;
  ruteKode?: string | null;
  noMeter?: string | null;
  noTelp?: string | null;
}

export async function fetchPelangganUntukPk(
  nolg: string,
): Promise<PelangganPkPreview> {
  const cleanNolg = nolg.trim();
  const json = await safeFetchJson<PelangganPkPreview>(
    `/api/closing/pbpk/pelanggan/${encodeURIComponent(cleanNolg)}`,
    undefined,
    `Pelanggan dengan nomor ${cleanNolg} tidak ditemukan.`,
  );
  if (!json.success || !json.data) {
    throw new Error(
      json.error || `Pelanggan dengan nomor ${cleanNolg} tidak ditemukan.`,
    );
  }
  return json.data;
}

export async function submitBacaanPbpk(payload: {
  periode: string;
  items: SimpanBacaanPbpkItem[];
}): Promise<{ message: string; tersimpan: number }> {
  const json = await safeFetchJson(
    '/api/closing/pbpk/baca-meter',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Gagal menyimpan angka stand meter PBPK.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal menyimpan angka stand meter PBPK.');
  }
  invalidateClosingCaches(payload.periode);
  return {
    message: json.message ?? 'Stand PBPK berhasil disimpan.',
    tersimpan: json.tersimpan ?? payload.items.length,
  };
}

export async function executeUpdateZonasi(
  periode: string,
): Promise<{ message: string }> {
  const json = await safeFetchJson<{ message?: string }>(
    '/api/closing/update-zonasi',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periode }),
    },
    'Gagal menyelaraskan zonasi & rute.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal menyelaraskan zonasi & rute.');
  }
  invalidateClosingCaches(periode);
  return {
    message:
      json.message ?? json.data?.message ?? 'Zonasi & rute berhasil diselaraskan.',
  };
}

export async function executeUploadMasterPelanggan(
  periode: string,
): Promise<{ message: string }> {
  const json = await safeFetchJson<{ message?: string }>(
    '/api/closing/upload-master-pelanggan',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periode }),
    },
    'Gagal memvalidasi master pelanggan.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal memvalidasi master pelanggan.');
  }
  invalidateClosingCaches(periode);
  return {
    message:
      json.message ?? json.data?.message ?? 'Master pelanggan berhasil divalidasi.',
  };
}

export async function executeSyncPelangganBaru(
  periode: string,
): Promise<{ message: string }> {
  const json = await safeFetchJson<{ message?: string }>(
    '/api/closing/sync-pelanggan-baru',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periode }),
    },
    'Gagal menyinkronkan pelanggan baru ke DPM.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal menyinkronkan pelanggan baru ke DPM.');
  }
  invalidateClosingCaches(periode);
  return {
    message:
      json.message ??
      json.data?.message ??
      'Pelanggan baru berhasil disinkronkan ke DPM.',
  };
}

async function executeReadingDpmReconciliation(
  path: string,
  periode: string,
  fallback: string,
): Promise<{ message: string }> {
  const json = await safeFetchJson<{ message?: string }>(
    path,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periode, konfirmasi: true }),
    },
    fallback,
  );
  if (!json.success || !json.data) {
    throw new Error(json.error || fallback);
  }
  invalidateClosingCaches(periode);
  return { message: json.message ?? json.data.message ?? fallback };
}

export function executePbpkReadingReconciliation(
  periode: string,
): Promise<{ message: string }> {
  return executeReadingDpmReconciliation(
    '/api/closing/pbpk/reconcile-readings',
    periode,
    'Gagal merekonsiliasi bacaan PBPK ke DPM.',
  );
}

export function executeClosingPreviewReadingReconciliation(
  periode: string,
): Promise<{ message: string }> {
  return executeReadingDpmReconciliation(
    '/api/closing/pratinjau/reconcile-readings',
    periode,
    'Gagal merekonsiliasi bacaan pratinjau ke DPM.',
  );
}

export async function executeUpdateDataPelanggan(
  periode: string,
): Promise<{ message: string }> {
  const json = await safeFetchJson<{ message?: string }>(
    '/api/closing/update-data-pelanggan',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periode }),
    },
    'Gagal menormalisasi urutan pelanggan.',
  );
  if (!json.success) {
    throw new Error(json.error || 'Gagal menormalisasi urutan pelanggan.');
  }
  invalidateClosingCaches(periode);
  return {
    message:
      json.message ??
      json.data?.message ??
      'Urutan pelanggan pada rute berhasil dirapikan.',
  };
}

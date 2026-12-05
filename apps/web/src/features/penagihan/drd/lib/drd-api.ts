import type {
  DrdColumn,
  DrdPageData,
  DrdRekeningDetail,
  DrdRow,
  DrdTab,
  DrdWorkbookExportData,
} from "@/server/services/dashboard/drd.service";

export interface DrdConsoleRequest {
  periode?: string;
  tab: DrdTab;
  page?: number;
  pageSize?: number;
  q?: string;
  tarif?: string;
  rute?: string;
  kelurahan?: string;
  kondisi?: string;
}

export type DrdExportResponse =
  | {
      mode: "tab";
      periode: string;
      tab: Exclude<DrdTab, "ringkasan">;
      kolom: DrdColumn[];
      baris: DrdRow[];
    }
  | ({ mode: "workbook" } & DrdWorkbookExportData);

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const FRESH_TTL_MS = 25_000;
const pageCache = new Map<string, CacheEntry<DrdPageData>>();
const detailCache = new Map<string, CacheEntry<DrdRekeningDetail>>();
const inFlightPage = new Map<string, Promise<DrdPageData>>();

function buildCacheKey(req: DrdConsoleRequest): string {
  return JSON.stringify({
    periode: req.periode ?? "",
    tab: req.tab,
    page: req.page ?? 1,
    pageSize: req.pageSize ?? 100,
    q: (req.q ?? "").trim(),
    tarif: req.tarif ?? "",
    rute: req.rute ?? "",
    kelurahan: req.kelurahan ?? "",
    kondisi: req.kondisi ?? "",
  });
}

export function seedDrdPageCache(data: DrdPageData) {
  const key = buildCacheKey({
    periode: data.periodeAktif,
    tab: data.tab,
    page: data.halaman,
    pageSize: data.ukuranHalaman,
    q: data.pencarian,
  });
  pageCache.set(key, { data, fetchedAt: Date.now() });
}

export function getCachedDrdPage(req: DrdConsoleRequest): DrdPageData | null {
  return pageCache.get(buildCacheKey(req))?.data ?? null;
}

export function isDrdPageFresh(req: DrdConsoleRequest): boolean {
  const entry = pageCache.get(buildCacheKey(req));
  return Boolean(entry && Date.now() - entry.fetchedAt < FRESH_TTL_MS);
}

export function invalidateDrdCache() {
  for (const entry of pageCache.values()) {
    entry.fetchedAt = 0;
  }
  detailCache.clear();
}

export async function fetchDrdConsoleData(
  req: DrdConsoleRequest,
  options?: { force?: boolean },
): Promise<DrdPageData> {
  const key = buildCacheKey(req);
  if (!options?.force && isDrdPageFresh(req)) {
    const cached = pageCache.get(key)?.data;
    if (cached) return cached;
  }

  const existing = inFlightPage.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const qs = new URLSearchParams();
      if (req.periode) qs.set("periode", req.periode);
      qs.set("tab", req.tab);
      qs.set("page", String(req.page ?? 1));
      qs.set("pageSize", String(req.pageSize ?? 100));
      if (req.q?.trim()) qs.set("q", req.q.trim());
      if (req.tarif && req.tarif !== "SEMUA") qs.set("tarif", req.tarif);
      if (req.rute && req.rute !== "SEMUA") qs.set("rute", req.rute);
      if (req.kelurahan && req.kelurahan !== "SEMUA") {
        qs.set("kelurahan", req.kelurahan);
      }
      if (req.kondisi && req.kondisi !== "SEMUA") {
        qs.set("kondisi", req.kondisi);
      }

      const res = await fetch(`/api/v1/drd/console?${qs.toString()}`);
      const json = (await res.json()) as {
        success: boolean;
        data?: DrdPageData;
        error?: { message?: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(
          json.error?.message || "Gagal memuat data Laporan DRD.",
        );
      }
      pageCache.set(key, { data: json.data, fetchedAt: Date.now() });
      return json.data;
    } finally {
      inFlightPage.delete(key);
    }
  })();

  inFlightPage.set(key, promise);
  return promise;
}

export function prefetchDrdTab(periode: string, tab: DrdTab) {
  if (!/^\d{6}$/.test(periode)) return;
  void fetchDrdConsoleData({ periode, tab, page: 1, pageSize: 100 }).catch(
    () => undefined,
  );
}

export async function fetchDrdRekeningDetail(
  thbl: string,
  nolg: string,
): Promise<DrdRekeningDetail> {
  const key = `${thbl}:${nolg}`;
  const cached = detailCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < FRESH_TTL_MS) {
    return cached.data;
  }

  const res = await fetch(
    `/api/v1/drd/rekening/${encodeURIComponent(thbl)}/${encodeURIComponent(nolg)}`,
  );
  const json = (await res.json()) as {
    success: boolean;
    data?: DrdRekeningDetail;
    error?: { message?: string };
  };
  if (!res.ok || !json.success || !json.data) {
    throw new Error(
      json.error?.message || "Gagal memuat rincian lembar rekening DRD.",
    );
  }
  detailCache.set(key, { data: json.data, fetchedAt: Date.now() });
  return json.data;
}

export async function fetchDrdExportDataset(params: {
  periode: string;
  mode: "tab" | "workbook";
  tab?: Exclude<DrdTab, "ringkasan">;
  q?: string;
  tarif?: string;
  rute?: string;
  kelurahan?: string;
  kondisi?: string;
  signal?: AbortSignal;
}): Promise<DrdExportResponse> {
  const qs = new URLSearchParams({
    periode: params.periode,
    mode: params.mode,
  });
  if (params.tab) qs.set("tab", params.tab);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.tarif && params.tarif !== "SEMUA") qs.set("tarif", params.tarif);
  if (params.rute && params.rute !== "SEMUA") qs.set("rute", params.rute);
  if (params.kelurahan && params.kelurahan !== "SEMUA") {
    qs.set("kelurahan", params.kelurahan);
  }
  if (params.kondisi && params.kondisi !== "SEMUA") {
    qs.set("kondisi", params.kondisi);
  }

  const res = await fetch(`/api/v1/drd/export?${qs.toString()}`, {
    signal: params.signal,
  });
  const json = (await res.json()) as {
    success: boolean;
    data?: DrdExportResponse;
    error?: { message?: string };
  };
  if (!res.ok || !json.success || !json.data) {
    throw new Error(
      json.error?.message || "Gagal mengambil dataset ekspor Laporan DRD.",
    );
  }
  return json.data;
}

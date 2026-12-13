"use client";

import * as React from "react";
import { Lock, Search, Unlock, FlaskConical, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PageContainer } from "@/components/layout/page/PageContainer";
import { cn } from "@/lib/utils";
import {
  ClosingSmoothPanel,
  EnterpriseTransferProgress,
  notifyFeedbackToast,
  PageSectionHeader,
  PeriodFilterBar,
  StatusFeedbackBanner,
  type FeedbackNotice,
} from "@/features/penagihan/closing/components/shared";
import {
  getSharedClosingPeriode,
  setSharedClosingPeriode,
  subscribeSharedClosingPeriode,
} from "@/features/penagihan/closing/lib/closing-cache";
import { formatPeriodeLabelId } from "@/features/penagihan/closing/lib/closing-format";
import type {
  DrdPageData,
  DrdSummary,
  DrdTab,
} from "@/server/services/dashboard/drd.service";
import { useDrdExport } from "../hooks/use-drd-export";
import {
  fetchDrdConsoleData,
  getCachedDrdPage,
  isDrdPageFresh,
  seedDrdPageCache,
  type DrdConsoleRequest,
} from "../lib/drd-api";
import { DrdBillInspector } from "./DrdBillInspector";
import { DrdCharts } from "./DrdCharts";
import { DrdClosingBanner } from "./DrdClosingBanner";
import { DrdExportMenu } from "./DrdExportMenu";
import { DrdSubNavBar, resolvePillarFromTab } from "./DrdSubNavBar";
import { DrdTable } from "./DrdTable";
import { DrdTelemetryStrip } from "./DrdTelemetryStrip";
import { TaaKelurahanChart, TaaServiceRatioChart } from "./charts";

type TableTab = Exclude<DrdTab, "ringkasan">;

const SEGMENTS: Partial<
  Record<ReturnType<typeof resolvePillarFromTab>, Array<{ tab: DrdTab; label: string }>>
> = {
  "buku-besar": [
    { tab: "tagihan", label: "Lembar Tagihan" },
    { tab: "pelanggan", label: "Daftar Pelanggan" },
  ],
  "tarif-blok": [
    { tab: "tarif", label: "Semua Golongan Tarif" },
    { tab: "domestik", label: "Khusus Domestik" },
  ],
  kewilayahan: [
    { tab: "kelurahan", label: "Per Kelurahan" },
    { tab: "rute", label: "Per Rute Baca" },
    { tab: "cakupan", label: "Cakupan Layanan" },
  ],
};

const KONDISI = [
  { value: "SEMUA", label: "Semua" },
  { value: "NORMAL", label: "Normal" },
  { value: "NOL_PAKAI", label: "Nol Pakai" },
  { value: "TAA", label: "TAA" },
];

const ROW_TABS: ReadonlySet<DrdTab> = new Set(["tagihan", "pelanggan", "taa"]);
const TARIF_FILTER_TABS: ReadonlySet<DrdTab> = new Set(["tagihan", "pelanggan"]);
const RUTE_FILTER_TABS: ReadonlySet<DrdTab> = new Set(["tagihan", "taa"]);
const KELURAHAN_FILTER_TABS: ReadonlySet<DrdTab> = new Set(["tagihan", "taa"]);
const KONDISI_TABS: ReadonlySet<DrdTab> = new Set(["tagihan"]);
const NO_SEARCH_TABS: ReadonlySet<DrdTab> = new Set(["ringkasan", "cakupan"]);

function isRequest(a: DrdConsoleRequest, b: DrdConsoleRequest) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function DrdConsoleView({
  initialData,
  hasPeriodeParam = false,
  initialFilters,
}: {
  initialData: DrdPageData;
  hasPeriodeParam?: boolean;
  initialFilters?: Pick<DrdConsoleRequest, "tarif" | "rute" | "kelurahan" | "kondisi">;
}) {
  const [data, setData] = React.useState<DrdPageData>(initialData);
  const [req, setReq] = React.useState<DrdConsoleRequest>(() => ({
    periode: initialData.periodeAktif,
    tab: initialData.tab,
    page: initialData.halaman,
    pageSize: initialData.ukuranHalaman,
    q: initialData.pencarian,
    ...initialFilters,
  }));
  const [searchInput, setSearchInput] = React.useState(initialData.pencarian);
  const [loading, setLoading] = React.useState(false);
  const feedback: FeedbackNotice | null = null;
  const setFeedback = React.useCallback((notice: FeedbackNotice | null) => {
    notifyFeedbackToast(notice);
  }, []);
  const [inspectNolg, setInspectNolg] = React.useState<string | null>(null);
  const [summary, setSummary] = React.useState<{
    periode: string;
    value: DrdSummary;
  } | null>(
    initialData.ringkasan
      ? { periode: initialData.periodeAktif, value: initialData.ringkasan }
      : null,
  );

  const seqRef = React.useRef(0);
  const reqRef = React.useRef(req);
  const searchTimerRef = React.useRef<number | null>(null);
  const summaryPeriodeRef = React.useRef<string | null>(summary?.periode ?? null);
  const exporter = useDrdExport();

  // Sinkronkan ringkasan (untuk telemetri & grafik TAA) tanpa memblokir tab aktif.
  const ensureSummary = React.useCallback(async (periode: string) => {
    if (summaryPeriodeRef.current === periode) return;
    try {
      const page = await fetchDrdConsoleData({
        periode,
        tab: "ringkasan",
        page: 1,
        pageSize: 100,
      });
      if (page.ringkasan && reqRef.current.periode === periode) {
        summaryPeriodeRef.current = periode;
        setSummary({ periode, value: page.ringkasan });
      }
    } catch {
      // Ringkasan sekunder: kegagalan tidak mengganggu tab aktif.
    }
  }, []);

  const syncUrl = React.useCallback((next: DrdConsoleRequest) => {
    const qs = new URLSearchParams();
    if (next.periode) qs.set("periode", next.periode);
    qs.set("tab", next.tab);
    if ((next.page ?? 1) > 1) qs.set("page", String(next.page));
    if (next.pageSize && next.pageSize !== 100) qs.set("pageSize", String(next.pageSize));
    if (next.q?.trim()) qs.set("q", next.q.trim());
    for (const key of ["tarif", "rute", "kelurahan", "kondisi"] as const) {
      const v = next[key];
      if (v && v !== "SEMUA") qs.set(key, v);
    }
    window.history.replaceState(null, "", `?${qs.toString()}`);
  }, []);

  const load = React.useCallback(
    async (next: DrdConsoleRequest, options?: { force?: boolean }) => {
      const seq = ++seqRef.current;
      reqRef.current = next;
      setReq(next);
      syncUrl(next);
      setFeedback(null);

      const cached = getCachedDrdPage(next);
      if (cached) setData(cached);
      const fresh = isDrdPageFresh(next) && !options?.force;
      setLoading(!fresh);

      try {
        const result = await fetchDrdConsoleData(next, options);
        if (seq !== seqRef.current) return;
        setData(result);
        if (result.ringkasan) {
          summaryPeriodeRef.current = result.periodeAktif;
          setSummary({ periode: result.periodeAktif, value: result.ringkasan });
        } else {
          void ensureSummary(result.periodeAktif);
        }
        if (result.periodeAktif && result.periodeAktif !== next.periode) {
          const aligned = { ...next, periode: result.periodeAktif };
          reqRef.current = aligned;
          setReq(aligned);
        }
        setSharedClosingPeriode(result.periodeAktif);
      } catch (err) {
        if (seq !== seqRef.current) return;
        setFeedback({
          type: "error",
          title: "Laporan DRD gagal dimuat",
          message:
            err instanceof Error ? err.message : "Terjadi kesalahan jaringan.",
          nextAction: "Klik Muat Ulang untuk mencoba lagi.",
        });
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    },
    [ensureSummary, syncUrl],
  );

  // Inisialisasi: seed cache SSR + sinkron periode bersama Konsol Tutup Bulan.
  React.useEffect(() => {
    seedDrdPageCache(initialData);
    const timer = window.setTimeout(() => {
      const shared = getSharedClosingPeriode();
      const known = initialData.periodes.includes(shared);
      if (!hasPeriodeParam && known && shared !== initialData.periodeAktif) {
        void load({ ...reqRef.current, periode: shared, page: 1 });
      } else {
        setSharedClosingPeriode(initialData.periodeAktif);
        if (!initialData.ringkasan) void ensureSummary(initialData.periodeAktif);
      }
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    return subscribeSharedClosingPeriode((p) => {
      if (p !== reqRef.current.periode) {
        void load({ ...reqRef.current, periode: p, page: 1 });
      }
    });
  }, [load]);

  React.useEffect(
    () => () => {
      if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    },
    [],
  );

  const navigate = React.useCallback(
    (patch: Partial<DrdConsoleRequest>, options?: { resetFilters?: boolean }) => {
      const base = reqRef.current;
      const next: DrdConsoleRequest = {
        ...base,
        ...(options?.resetFilters
          ? { q: "", tarif: undefined, rute: undefined, kelurahan: undefined, kondisi: undefined }
          : {}),
        page: 1,
        ...patch,
      };
      if (isRequest(base, next)) return;
      void load(next);
    },
    [load],
  );

  const selectTab = (tab: DrdTab) => {
    if (tab === reqRef.current.tab) return;
    setSearchInput("");
    navigate({ tab }, { resetFilters: true });
  };

  const onSearchChange = (value: string) => {
    setSearchInput(value);
    if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    searchTimerRef.current = window.setTimeout(
      () => navigate({ q: value }),
      300,
    );
  };

  const ready = data.tab === req.tab && data.periodeAktif === req.periode;
  const pillar = resolvePillarFromTab(req.tab);
  const segments = SEGMENTS[pillar];
  const isSimulasi = data.auditClosing.sumberData === "SIMULASI_PRA_CLOSING";
  const isTerkunci = data.auditClosing.statusBuku === "TERKUNCI";
  const summaryForPeriode =
    summary && summary.periode === data.periodeAktif ? summary.value : null;

  const periodOptions = React.useMemo(
    () =>
      data.daftarPeriodeMeta.map((p) => ({
        periode: p.periode,
        status: p.statusBuku,
        jumlahSl: p.jumlahSl,
      })),
    [data.daftarPeriodeMeta],
  );

  const handleExport = (mode: "workbook" | "tab") =>
    void exporter.run(mode, {
      periode: data.periodeAktif,
      tab: req.tab,
      q: req.q,
      tarif: req.tarif,
      rute: req.rute,
      kelurahan: req.kelurahan,
      kondisi: req.kondisi,
    });

  const openRow = ROW_TABS.has(req.tab)
    ? (row: Record<string, string | number | null>) => {
        const nolg = row.nomorLangganan;
        if (nolg !== null && nolg !== undefined && String(nolg).length > 0) {
          setInspectNolg(String(nolg));
        }
      }
    : undefined;

  const hasEmpty = data.periodeAktif === "" || data.periodes.length === 0;

  return (
    <PageContainer className="space-y-4">
      <PageSectionHeader
        title="Laporan DRD & Pendapatan Air"
        description="Daftar Rekening Ditagih resmi: struktur tarif progresif, kewilayahan, audit TAA, dan struk rekening per pelanggan — sinkron dengan Konsol Tutup Bulan."
        badge={
          <Badge variant={isSimulasi ? "amber-subtle" : "gray-subtle"} size="md">
            {isSimulasi ? (
              <FlaskConical className="size-3" />
            ) : isTerkunci ? (
              <Lock className="size-3" />
            ) : (
              <Unlock className="size-3" />
            )}
            <span>
              {data.periodeAktif ? formatPeriodeLabelId(data.periodeAktif) : "-"} ·{" "}
              {isSimulasi ? "Simulasi Pra-Closing" : "DRD Resmi · Terkunci"}
            </span>
          </Badge>
        }
        actions={
          <PeriodFilterBar
            periode={req.periode ?? data.periodeAktif}
            options={periodOptions}
            onPeriodeChange={(p) => navigate({ periode: p })}
            onRefresh={() => void load(reqRef.current, { force: true })}
            loading={loading}
            label="Periode Laporan"
            extraActions={
              <DrdExportMenu
                tab={req.tab}
                disabled={hasEmpty || loading}
                busy={exporter.busy}
                onExport={handleExport}
              />
            }
          />
        }
      />

      <DrdSubNavBar
        periode={data.periodeAktif}
        activeTab={req.tab}
        onSelectTab={selectTab}
      />

      <ClosingSmoothPanel refreshing={loading}>
        <StatusFeedbackBanner
          feedback={feedback}
          onDismiss={() => setFeedback(null)}
        />

        {exporter.transfer && (
          <EnterpriseTransferProgress
            transfer={exporter.transfer}
            onDismiss={exporter.dismiss}
            onCancel={exporter.cancel}
          />
        )}

        {hasEmpty ? (
          <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            Belum ada periode penagihan. Mulai siklus pertama dari Konsol Tutup Bulan.
          </div>
        ) : (
          <>
            <DrdClosingBanner audit={data.auditClosing} />

            {summaryForPeriode && (
              <DrdTelemetryStrip
                summary={summaryForPeriode}
                komparasi={data.komparasiLalu}
                unitMetrik={data.unitMetrik}
                onJumpToTaa={() => selectTab("taa")}
              />
            )}

            {segments && (
              <div
                role="tablist"
                aria-label="Sub-tampilan pilar"
                className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-(--ds-gray-100)/70 p-0.5"
              >
                {segments.map((s) => (
                  <button
                    key={s.tab}
                    type="button"
                    role="tab"
                    aria-selected={req.tab === s.tab}
                    onClick={() => selectTab(s.tab)}
                    className={cn(
                      "h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors",
                      req.tab === s.tab
                        ? "border border-border bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            {req.tab !== "ringkasan" && !NO_SEARCH_TABS.has(req.tab) && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2">
                <div className="relative min-w-52 flex-1 sm:max-w-sm">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    value={searchInput}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Cari nama, no. langganan, alamat..."
                    aria-label="Cari data DRD"
                    size="sm"
                    className="pl-8"
                  />
                </div>

                {TARIF_FILTER_TABS.has(req.tab) && (
                  <NativeSelect
                    size="sm"
                    aria-label="Filter tarif"
                    value={req.tarif ?? "SEMUA"}
                    onChange={(e) => navigate({ tarif: e.target.value })}
                  >
                    <NativeSelectOption value="SEMUA">Semua Tarif</NativeSelectOption>
                    {data.opsiFilter.tarifList.map((t) => (
                      <NativeSelectOption key={t.kode} value={t.kode}>
                        {t.kode} · {t.nama}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
                {RUTE_FILTER_TABS.has(req.tab) && (
                  <NativeSelect
                    size="sm"
                    aria-label="Filter rute"
                    value={req.rute ?? "SEMUA"}
                    onChange={(e) => navigate({ rute: e.target.value })}
                  >
                    <NativeSelectOption value="SEMUA">Semua Rute</NativeSelectOption>
                    {data.opsiFilter.ruteList.map((r) => (
                      <NativeSelectOption key={r} value={r}>
                        {r}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
                {KELURAHAN_FILTER_TABS.has(req.tab) && (
                  <NativeSelect
                    size="sm"
                    aria-label="Filter kelurahan"
                    value={req.kelurahan ?? "SEMUA"}
                    onChange={(e) => navigate({ kelurahan: e.target.value })}
                  >
                    <NativeSelectOption value="SEMUA">Semua Kelurahan</NativeSelectOption>
                    {data.opsiFilter.kelurahanList.map((k) => (
                      <NativeSelectOption key={k} value={k}>
                        {k}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
                {KONDISI_TABS.has(req.tab) && (
                  <div className="inline-flex items-center gap-0.5 rounded-md border border-border bg-(--ds-gray-100)/70 p-0.5">
                    {KONDISI.map((k) => (
                      <button
                        key={k.value}
                        type="button"
                        aria-pressed={(req.kondisi ?? "SEMUA") === k.value}
                        onClick={() => navigate({ kondisi: k.value })}
                        className={cn(
                          "h-6 cursor-pointer rounded px-2 text-[11px] font-medium transition-colors",
                          (req.kondisi ?? "SEMUA") === k.value
                            ? "border border-border bg-card text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                )}

                {ROW_TABS.has(req.tab) && (
                  <div className="ml-auto flex items-center gap-2">
                    <NativeSelect
                      size="sm"
                      aria-label="Baris per halaman"
                      value={String(req.pageSize ?? 100)}
                      onChange={(e) => navigate({ pageSize: Number(e.target.value) })}
                    >
                      {[50, 100, 200, 500].map((n) => (
                        <NativeSelectOption key={n} value={n}>
                          {n} / hal
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {data.total.toLocaleString("id-ID")} baris · hal {data.halaman}/
                      {Math.max(1, data.totalHalaman)}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Halaman sebelumnya"
                      disabled={loading || data.halaman <= 1}
                      onClick={() => navigate({ page: data.halaman - 1 })}
                    >
                      <ChevronLeft className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Halaman berikutnya"
                      disabled={loading || data.halaman >= data.totalHalaman}
                      onClick={() => navigate({ page: data.halaman + 1 })}
                    >
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            )}

            {req.tab === "taa" && summaryForPeriode && (
              <div className="grid gap-4 xl:grid-cols-2">
                <TaaServiceRatioChart data={summaryForPeriode.dataTaaStatus} />
                <TaaKelurahanChart data={summaryForPeriode.dataTaaKelurahan} />
              </div>
            )}

            {!ready ? (
              <div className="h-80 animate-pulse rounded-lg border border-border bg-(--ds-gray-100)" />
            ) : req.tab === "ringkasan" ? (
              data.ringkasan ? (
                <DrdCharts data={data.ringkasan} />
              ) : (
                <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
                  Ringkasan belum tersedia untuk periode ini.
                </div>
              )
            ) : (
              <div className="flex min-h-96 flex-col overflow-hidden rounded-lg border border-border bg-card">
                {openRow && (
                  <p className="border-b border-border bg-(--ds-gray-100)/60 px-4 py-1.5 text-[11px] text-muted-foreground">
                    Klik baris untuk melihat struk rekening, foto meter, dan riwayat 6 bulan.
                  </p>
                )}
                <DrdTable
                  columns={data.kolom}
                  rows={data.baris}
                  footer={data.barisFooter}
                  period={data.periodeAktif}
                  tab={req.tab as TableTab}
                  onRowClick={openRow}
                />
              </div>
            )}
          </>
        )}
      </ClosingSmoothPanel>

      <DrdBillInspector
        periode={data.periodeAktif}
        nolg={inspectNolg}
        onClose={() => setInspectNolg(null)}
      />
    </PageContainer>
  );
}

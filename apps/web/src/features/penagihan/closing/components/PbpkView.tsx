'use client';

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Info,
  Lock,
  RotateCcw,
  Save,
  Search,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  MiddleTruncate,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@cater/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageContainer } from '@/components/layout/page/PageContainer';
import {
  ClosingSmoothPanel,
  EnterpriseTransferProgress,
  PageSectionHeader,
  PeriodFilterBar,
} from '@/features/penagihan/closing/components/shared';
import { cn } from '@/lib/utils';
import { usePbpkManager } from '../hooks/use-pbpk-manager';
import {
  computeNextPeriode,
  formatAngkaId,
  formatPeriodeLabelId,
} from '../lib/closing-format';
import {
  exportCsvEnterprise,
  type EnterpriseTransferState,
} from '../lib/closing-transfer';
import type { PasangBaruItem, SimpanBacaanPbpkItem } from '../types';
import { ClosingSubNavBar } from './ClosingSubNavBar';

function CompactTruncateCell({
  text,
  maxWidthClass = 'max-w-[160px]',
  mono = false,
  className,
}: {
  text: string;
  maxWidthClass?: string;
  mono?: boolean;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'block cursor-default truncate text-xs',
            maxWidthClass,
            mono && 'font-mono tabular-nums',
            className,
          )}
        >
          {text}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs break-words text-xs">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

interface DraftStandState {
  standAwal: string;
  standAkhir: string;
  ruteKode: string;
  noUrutRute: string;
  routeOrderTouched: boolean;
  standTouched: boolean;
}

function buildInitialDraft(item: PasangBaruItem): DraftStandState {
  const initAwal = item.stml ?? item.dpmStandAwal ?? 0;
  const initAkhir =
    item.stma !== null && item.stma !== undefined ? String(item.stma) : '';
  return {
    standAwal: String(initAwal),
    standAkhir: initAkhir,
    ruteKode: item.ruteKode ?? item.masterRuteKode ?? '',
    noUrutRute:
      item.noUrutRute !== null && item.noUrutRute !== undefined
        ? String(item.noUrutRute)
        : item.masterNoUrutRute !== null && item.masterNoUrutRute !== undefined
          ? String(item.masterNoUrutRute)
          : '',
    routeOrderTouched: false,
    standTouched: false,
  };
}

export function PbpkView() {
  const {
    periode,
    daftarPeriode,
    setPeriode,
    data,
    loading,
    refreshing,
    actionLoading,
    searchQuery,
    setSearchQuery,
    filteredPb,
    loadData,
    handleSimpanBacaanPbpk,
    handleReconcileReadingDpm,
  } = usePbpkManager();

  const nextPeriode = data?.periodeDepan || computeNextPeriode(periode);
  const [filterStand, setFilterStand] = React.useState<
    'ALL' | 'BELUM_INPUT' | 'TERCATAT'
  >('ALL');
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  const [draftStands, setDraftStands] = React.useState<
    Record<string, DraftStandState>
  >({});
  const lastDraftPeriodeRef = React.useRef(periode);

  // Sinkronkan draft dengan server TANPA menghapus ketikan belum tersimpan milik operator saat revalidasi latar belakang
  React.useEffect(() => {
    const isPeriodeChanged = lastDraftPeriodeRef.current !== periode;
    lastDraftPeriodeRef.current = periode;
    const serverItems = data?.daftarPasangBaru ?? [];

    setDraftStands((prev) => {
      const nextMap: Record<string, DraftStandState> = {};
      for (const item of serverItems) {
        const fresh = buildInitialDraft(item);
        if (isPeriodeChanged) {
          nextMap[item.nolg] = fresh;
          continue;
        }
        const existing = prev[item.nolg];
        if (!existing || (!existing.standTouched && !existing.routeOrderTouched)) {
          nextMap[item.nolg] = fresh;
          continue;
        }
        // Jika nilai yang baru dimuat server sudah sama dengan draft operator (baru saja tersimpan), bersihkan flag dirty
        const serverMatchesStand =
          existing.standAwal === fresh.standAwal &&
          existing.standAkhir === fresh.standAkhir;
        const serverMatchesRoute =
          existing.ruteKode === fresh.ruteKode &&
          existing.noUrutRute === fresh.noUrutRute;

        nextMap[item.nolg] = {
          standAwal: serverMatchesStand ? fresh.standAwal : existing.standAwal,
          standAkhir: serverMatchesStand ? fresh.standAkhir : existing.standAkhir,
          ruteKode: serverMatchesRoute ? fresh.ruteKode : existing.ruteKode,
          noUrutRute: serverMatchesRoute ? fresh.noUrutRute : existing.noUrutRute,
          standTouched: serverMatchesStand ? false : existing.standTouched,
          routeOrderTouched: serverMatchesRoute
            ? false
            : existing.routeOrderTouched,
        };
      }
      return nextMap;
    });
  }, [data?.daftarPasangBaru, periode]);

  const handleResetAllDrafts = React.useCallback(() => {
    const nextMap: Record<string, DraftStandState> = {};
    for (const item of data?.daftarPasangBaru ?? []) {
      nextMap[item.nolg] = buildInitialDraft(item);
    }
    setDraftStands(nextMap);
    toast.info('Perubahan stand yang belum disimpan telah direset.');
  }, [data?.daftarPasangBaru]);

  const periodOptionsWithNext = React.useMemo(() => {
    const list = [...daftarPeriode];
    if (nextPeriode && !list.some((p) => p.periode === nextPeriode)) {
      list.unshift({ periode: nextPeriode, status: 'BERJALAN' });
    }
    return list;
  }, [daftarPeriode, nextPeriode]);

  const isPeriodeTerkunci = React.useMemo(
    () =>
      daftarPeriode.some(
        (item) => item.periode === periode && item.status === 'TERKUNCI',
      ),
    [daftarPeriode, periode],
  );

  const periodeBerjalanAktif = React.useMemo(
    () => daftarPeriode.find((item) => item.status === 'BERJALAN')?.periode ?? null,
    [daftarPeriode],
  );

  const lastLockedToastPeriodeRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!isPeriodeTerkunci) {
      lastLockedToastPeriodeRef.current = null;
      return;
    }
    if (lastLockedToastPeriodeRef.current === periode) return;
    lastLockedToastPeriodeRef.current = periode;
    toast.info(
      `Periode ${formatPeriodeLabelId(periode)} (${periode}) berstatus TERKUNCI`,
      {
        description:
          'Mode baca-saja: tutup buku & rekening DRD telah dikunci rapat. Impor CSV PBPK, mutasi baru, dan perubahan angka stand dinonaktifkan.',
      },
    );
  }, [isPeriodeTerkunci, periode]);

  const belumInputStandCount = React.useMemo(
    () =>
      (data?.daftarPasangBaru ?? []).filter(
        (p) => p.stma === null || p.stma === undefined,
      ).length,
    [data?.daftarPasangBaru],
  );

  const displayedRows = React.useMemo(() => {
    if (filterStand === 'BELUM_INPUT') {
      return filteredPb.filter((p) => p.stma === null || p.stma === undefined);
    }
    if (filterStand === 'TERCATAT') {
      return filteredPb.filter((p) => p.stma !== null && p.stma !== undefined);
    }
    return filteredPb;
  }, [filteredPb, filterStand]);

  const isStandDirtyOrNew = React.useCallback(
    (p: PasangBaruItem): boolean => {
      const draft = draftStands[p.nolg];
      if (!draft || draft.standAkhir.trim() === '') return false;
      const awalNum = Number(draft.standAwal);
      const akhirNum = Number(draft.standAkhir);
      if (
        Number.isNaN(awalNum) ||
        Number.isNaN(akhirNum) ||
        awalNum < 0 ||
        akhirNum < awalNum
      ) {
        return false;
      }
      if (p.stma === null || p.stma === undefined) {
        return true;
      }
      return awalNum !== (p.stml ?? 0) || akhirNum !== p.stma;
    },
    [draftStands],
  );

  const hasInvalidStandInput = React.useCallback(
    (p: PasangBaruItem): boolean => {
      const draft = draftStands[p.nolg];
      if (!draft || draft.standAkhir.trim() === '') return false;
      const awalNum = Number(draft.standAwal);
      const akhirNum = Number(draft.standAkhir);
      return (
        Number.isNaN(awalNum) ||
        Number.isNaN(akhirNum) ||
        awalNum < 0 ||
        akhirNum < awalNum
      );
    },
    [draftStands],
  );

  const isRouteOrderDirty = React.useCallback(
    (p: PasangBaruItem): boolean => {
      const draft = draftStands[p.nolg];
      if (!draft?.routeOrderTouched) return false;
      const noUrutRute = Number(draft.noUrutRute);
      return (
        draft.ruteKode !== (p.ruteKode ?? '') ||
        draft.ruteKode !== (p.masterRuteKode ?? '') ||
        noUrutRute !== p.noUrutRute ||
        noUrutRute !== p.masterNoUrutRute
      );
    },
    [draftStands],
  );

  const buildSaveItem = React.useCallback(
    (p: PasangBaruItem): SimpanBacaanPbpkItem | null => {
      const draft = draftStands[p.nolg];
      if (!draft) return null;

      // Cegah simpan parsial apabila angka stand pada baris yang sama tidak valid (mundur/negatif)
      if (hasInvalidStandInput(p)) {
        return null;
      }

      const item: SimpanBacaanPbpkItem = { nolg: p.nolg };
      if (isRouteOrderDirty(p)) {
        const noUrutRute = Number(draft.noUrutRute);
        if (!draft.ruteKode || !Number.isInteger(noUrutRute) || noUrutRute < 1) {
          return null;
        }
        item.ruteKode = draft.ruteKode;
        item.noUrutRute = noUrutRute;
      }

      if (isStandDirtyOrNew(p)) {
        item.standAwal = Number(draft.standAwal);
        item.standAkhir = Number(draft.standAkhir);
      }

      return item.standAwal !== undefined || item.ruteKode !== undefined
        ? item
        : null;
    },
    [draftStands, hasInvalidStandInput, isRouteOrderDirty, isStandDirtyOrNew],
  );

  const isRowDirtyOrNew = React.useCallback(
    (p: PasangBaruItem): boolean =>
      isStandDirtyOrNew(p) || isRouteOrderDirty(p) || hasInvalidStandInput(p),
    [hasInvalidStandInput, isRouteOrderDirty, isStandDirtyOrNew],
  );

  const dirtyItemsToSave = React.useMemo<SimpanBacaanPbpkItem[]>(() => {
    const items: SimpanBacaanPbpkItem[] = [];
    for (const p of data?.daftarPasangBaru ?? []) {
      const item = buildSaveItem(p);
      if (item) items.push(item);
    }
    return items;
  }, [data?.daftarPasangBaru, buildSaveItem]);

  const anyTouchedCount = React.useMemo(
    () =>
      Object.values(draftStands).filter(
        (d) => d.standTouched || d.routeOrderTouched,
      ).length,
    [draftStands],
  );

  const handleSaveSingleRow = async (p: PasangBaruItem) => {
    const item = buildSaveItem(p);
    if (!item) return;
    const ok = await handleSimpanBacaanPbpk([item]);
    if (ok) {
      setDraftStands((prev) => ({
        ...prev,
        [p.nolg]: prev[p.nolg]
          ? { ...prev[p.nolg], standTouched: false, routeOrderTouched: false }
          : buildInitialDraft(p),
      }));
    }
  };

  const handleSaveBatch = async () => {
    if (dirtyItemsToSave.length === 0) return;
    const startedAtMs = Date.now();
    const count = dirtyItemsToSave.length;

    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'process',
      phase: 'processing',
      title: `Menyimpan Pemakaian Stand PBPK (${count} SL)`,
      totalRows: count,
      processedRows: 0,
      percent: 35,
      statusDetail: `Menyinkronkan stand awal, stand akhir, dan urutan rute pada DPM ${periode}...`,
      startedAtMs,
    });

    const ok = await handleSimpanBacaanPbpk(dirtyItemsToSave);
    if (ok) {
      setDraftStands((prev) => {
        const next = { ...prev };
        for (const saved of dirtyItemsToSave) {
          if (next[saved.nolg]) {
            next[saved.nolg] = {
              ...next[saved.nolg],
              standTouched: false,
              routeOrderTouched: false,
            };
          }
        }
        return next;
      });
      setTransfer({
        isActive: true,
        mode: 'inline',
        kind: 'process',
        phase: 'completed',
        title: `Stand PBPK Tersimpan (${count} SL)`,
        totalRows: count,
        processedRows: count,
        successRows: count,
        percent: 100,
        statusDetail: `${count} sambungan PBPK telah diperbarui ke tabel baca meter periode ${periode}.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });
    } else {
      setTransfer(null);
    }
  };

  const handleExportCsv = async () => {
    if (displayedRows.length === 0) return;
    const filename = `daftar-pbpk-${periode}.csv`;
    const startedAtMs = Date.now();
    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'download',
      phase: 'processing',
      title: `Mengekspor Daftar Mutasi PBPK (${periode})`,
      fileName: filename,
      totalRows: displayedRows.length,
      processedRows: 0,
      percent: 15,
      startedAtMs,
    });

    try {
      const { byteSize } = await exportCsvEnterprise({
        filename,
        headers: [
          'Tipe',
          'NOLG',
          'Nama Pelanggan',
          'Alamat',
          'Tarif',
          'Rute DPM',
          'No Urut Rute',
          'No Meter',
          'Stand Awal',
          'Stand Akhir',
          'Pemakaian (m3)',
          'Status Baca',
        ],
        rows: displayedRows.map((p) => [
          p.mutasian ?? 'PB',
          p.nolg,
          p.nama,
          p.alamat,
          p.tarifKode ?? '',
          p.ruteKode ?? p.masterRuteKode ?? '',
          p.noUrutRute ?? p.masterNoUrutRute ?? '',
          p.noMeter ?? '',
          p.stml ?? p.dpmStandAwal ?? 0,
          p.stma ?? '',
          p.pakaiM3 ?? '',
          p.stma !== null && p.stma !== undefined ? 'TERCATAT' : 'BELUM_BACA',
        ]),
      });

      setTransfer({
        isActive: true,
        mode: 'inline',
        kind: 'download',
        phase: 'completed',
        title: 'Unduhan CSV PBPK Selesai',
        fileName: filename,
        fileSizeBytes: byteSize,
        totalRows: displayedRows.length,
        processedRows: displayedRows.length,
        successRows: displayedRows.length,
        percent: 100,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.success(`Berhasil mengunduh ${filename}`);
    } catch (err) {
      setTransfer(null);
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor CSV.');
    }
  };

  return (
    <TooltipProvider delayDuration={150}>
      <PageContainer className="space-y-4">
        <PageSectionHeader
          title="2. PBPK"
          description={`Daftar mutasi Pasang Baru & Pasang Kembali pada DPM ${formatPeriodeLabelId(periode)} beserta input pemakaian stand meter.`}
          badge={
            <Badge
              variant={isPeriodeTerkunci ? 'secondary' : 'blue-subtle'}
              size="md"
            >
              Periode {periode}
              {isPeriodeTerkunci ? ' · TERKUNCI' : ''}
            </Badge>
          }
          actions={
            <PeriodFilterBar
              periode={periode}
              options={periodOptionsWithNext}
              onPeriodeChange={setPeriode}
              onRefresh={loadData}
              loading={loading || refreshing}
              label="Periode DPM"
              extraActions={
                <div className="flex flex-wrap items-center gap-1.5">
                  {!isPeriodeTerkunci && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loading || refreshing || actionLoading}
                      onClick={() => {
                        const confirmed = window.confirm(
                          `Rekonsiliasi bacaan periode ${periode} ke DPM? Pelanggan dengan status selain DICABUT yang memiliki bacaan dan belum tercatat pada DPM periode ini akan ditambahkan. Bacaan dengan PW berbeda dari master pelanggan akan menghentikan seluruh operasi tanpa perubahan. Pastikan periode dan scope PW sudah benar.`,
                        );
                        if (confirmed) void handleReconcileReadingDpm();
                      }}
                      className="bg-card"
                    >
                      <RotateCcw className="size-3.5" />
                      <span className="hidden sm:inline">
                        Sinkronkan Bacaan ke DPM
                      </span>
                    </Button>
                  )}
                  {isPeriodeTerkunci &&
                    periodeBerjalanAktif &&
                    periodeBerjalanAktif !== periode && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPeriode(periodeBerjalanAktif)}
                        className="bg-card text-xs"
                      >
                        <span>
                          Buka Periode Aktif{' '}
                          {formatPeriodeLabelId(periodeBerjalanAktif)} (
                          {periodeBerjalanAktif})
                        </span>
                      </Button>
                    )}
                  {displayedRows.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleExportCsv()}
                      className="bg-card"
                    >
                      <Download className="size-3.5" />
                      <span className="hidden sm:inline">Unduh CSV</span>
                    </Button>
                  )}
                </div>
              }
            />
          }
        />

        <ClosingSubNavBar />

        <ClosingSmoothPanel refreshing={refreshing}>
          {transfer && (
            <EnterpriseTransferProgress
              transfer={transfer}
              onDismiss={() => setTransfer(null)}
            />
          )}

          {/* Strip Telemetri Geist Hairline */}
          <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="space-y-1 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Pelanggan Aktif Saat Ini
                </span>
                <Users className="size-3.5 text-muted-foreground" />
              </div>
              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-base font-semibold text-foreground">
                  {loading
                    ? '—'
                    : formatAngkaId(data?.ringkasan.totalMasterPelanggan ?? 0)}
                </span>
                <span className="text-xs text-muted-foreground">SL</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Diluar sambungan berstatus DICABUT
              </p>
            </div>

            <div className="space-y-1 border-border px-4 py-3 sm:border-l lg:border-l-0">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Pasang Baru (PB) · {periode}
                </span>
                <UserPlus className="size-3.5 text-(--ds-blue-700)" />
              </div>
              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-base font-semibold text-foreground">
                  {loading
                    ? '—'
                    : formatAngkaId(data?.ringkasan.totalPasangBaru ?? 0)}
                </span>
                <span className="text-xs text-muted-foreground">SL</span>
              </div>
              <p
                className={cn(
                  'text-[11px]',
                  belumInputStandCount > 0
                    ? 'font-medium text-(--ds-amber-900)'
                    : 'text-(--ds-green-900)',
                )}
              >
                {belumInputStandCount > 0
                  ? `${belumInputStandCount} SL menunggu input stand`
                  : 'Seluruh PB sudah tercatat stand'}
              </p>
            </div>

            <div className="space-y-1 border-border px-4 py-3 sm:border-t lg:border-t-0">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Pasang Kembali (PK) · {periode}
                </span>
                <CheckCircle2 className="size-3.5 text-(--ds-green-700)" />
              </div>
              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-base font-semibold text-foreground">
                  {loading
                    ? '—'
                    : formatAngkaId(data?.ringkasan.totalPerubahanKategori ?? 0)}
                </span>
                <span className="text-xs text-muted-foreground">SL</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Reaktivasi sambungan periode ini
              </p>
            </div>

            <div className="space-y-1 border-border px-4 py-3 sm:border-t sm:border-l lg:border-t-0 lg:border-l-0">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Sisa Laporan Petugas DPM
                </span>
                <Clock className="size-3.5 text-(--ds-amber-700)" />
              </div>
              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-base font-semibold text-foreground">
                  {loading
                    ? '—'
                    : formatAngkaId(data?.ringkasan.belumDilaporkanPetugas ?? 0)}
                </span>
                <span className="text-xs text-muted-foreground">SL</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Masuk:{' '}
                {formatAngkaId(data?.ringkasan.sudahDilaporkanPetugas ?? 0)} SL
              </p>
            </div>
          </div>

          {/* Panel Toolbar Vercel Geist Terpadu */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-(--ds-gray-100)/65 p-2 sm:p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-md border border-border bg-card p-0.5 text-xs">
                {(
                  [
                    { id: 'ALL', label: `Semua (${filteredPb.length})` },
                    {
                      id: 'BELUM_INPUT',
                      label: `Belum Baca (${belumInputStandCount})`,
                    },
                    {
                      id: 'TERCATAT',
                      label: `Tercatat (${Math.max(0, filteredPb.length - belumInputStandCount)})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterStand(f.id)}
                    className={cn(
                      'cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition-colors',
                      filterStand === f.id
                        ? 'bg-(--ds-gray-200) font-semibold text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {belumInputStandCount > 0 && (
                <Badge
                  variant="amber-subtle"
                  size="sm"
                  className="hidden sm:inline-flex"
                >
                  {belumInputStandCount} Belum Input Stand
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex w-48 items-center sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  size="sm"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari NOLG / nama..."
                  className="h-8 bg-card pl-8 font-mono text-xs"
                />
              </div>

              {!isPeriodeTerkunci && anyTouchedCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetAllDrafts}
                  disabled={actionLoading}
                  className="h-8"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Reset</span>
                </Button>
              )}

              {!isPeriodeTerkunci && dirtyItemsToSave.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleSaveBatch()}
                  disabled={actionLoading}
                  className="h-8"
                >
                  {actionLoading ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <Save className="size-3.5" />
                  )}
                  <span>
                    Simpan Perubahan ({dirtyItemsToSave.length} SL)
                  </span>
                </Button>
              )}

              {isPeriodeTerkunci ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled
                  title={`Periode ${periode} sudah TERKUNCI. Impor PBPK tidak diizinkan.`}
                  className="h-8 bg-card"
                >
                  <Lock className="size-3.5" />
                  <span>Import CSV PBPK (Terkunci)</span>
                </Button>
              ) : (
                <Button asChild variant="outline" size="sm" className="h-8 bg-card">
                  <Link href="/import/pbpk">
                    <Upload className="size-3.5" />
                    <span>Import CSV PBPK</span>
                  </Link>
                </Button>
              )}

              {isPeriodeTerkunci ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled
                  title={`Periode ${periode} sudah TERKUNCI. Penambahan mutasi PBPK tidak diizinkan.`}
                  className="h-8 gap-1.5 bg-card"
                >
                  <Lock className="size-3.5" />
                  <span>Mutasi PBPK (Terkunci)</span>
                </Button>
              ) : (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 bg-card"
                >
                  <Link href="/pelanggan/mutasi-pbpk">
                    <UserPlus className="size-3.5" />
                    <span>Kelola di Langganan · Mutasi PBPK</span>
                    <ArrowUpRight className="size-3" />
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* Tabel High-Density Berdiri Sendiri */}
          <div className="space-y-2.5">
            <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-2xs">
              <Table className="text-xs">
                <TableHeader className="bg-(--ds-gray-100)/60">
                  <TableRow className="h-8">
                    <TableHead className="h-8 w-12 px-2.5 text-[11px] font-semibold">
                      Tipe
                    </TableHead>
                    <TableHead className="h-8 w-28 px-2.5 text-[11px] font-semibold">
                      NOLG
                    </TableHead>
                    <TableHead className="h-8 px-2.5 text-[11px] font-semibold">
                      Nama Pelanggan
                    </TableHead>
                    <TableHead className="h-8 px-2.5 text-[11px] font-semibold">
                      Alamat
                    </TableHead>
                    <TableHead className="h-8 w-16 px-2 text-center text-[11px] font-semibold">
                      Tarif
                    </TableHead>
                    <TableHead className="h-8 w-32 px-2 text-center text-[11px] font-semibold">
                      Rute
                    </TableHead>
                    <TableHead className="h-8 w-24 px-2 text-center text-[11px] font-semibold">
                      No. Urut Rute
                    </TableHead>
                    <TableHead className="h-8 w-28 px-2.5 text-[11px] font-semibold">
                      No. Meter
                    </TableHead>
                    <TableHead className="h-8 w-24 px-2 text-right text-[11px] font-semibold">
                      Stand Awal
                    </TableHead>
                    <TableHead className="h-8 w-24 px-2 text-right text-[11px] font-semibold">
                      Stand Akhir
                    </TableHead>
                    <TableHead className="h-8 w-22 px-2.5 text-right text-[11px] font-semibold">
                      Pemakaian
                    </TableHead>
                    <TableHead className="h-8 w-28 px-2.5 text-center text-[11px] font-semibold">
                      Status / Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={12}
                        className="py-8 text-center text-xs text-muted-foreground"
                      >
                        Memuat data mutasi PBPK periode {periode}...
                      </TableCell>
                    </TableRow>
                  ) : displayedRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={12}
                        className="py-8 text-center text-xs text-muted-foreground"
                      >
                        Tidak ada data PBPK sesuai filter pada periode{' '}
                        {formatPeriodeLabelId(periode)} ({periode}).
                      </TableCell>
                    </TableRow>
                  ) : (
                    displayedRows.map((p) => {
                      const isPlaceholderAddress =
                        p.alamat === 'Alamat Terdata LapDataMeter';
                      const draft = draftStands[p.nolg] ?? buildInitialDraft(p);

                      const awalNum = Number(draft.standAwal);
                      const akhirNum =
                        draft.standAkhir.trim() === ''
                          ? null
                          : Number(draft.standAkhir);
                      const isStandMundur =
                        akhirNum !== null &&
                        !Number.isNaN(akhirNum) &&
                        (akhirNum < awalNum || awalNum < 0);
                      const noUrutNum = Number(draft.noUrutRute);
                      const isRouteOrderInvalid =
                        draft.routeOrderTouched &&
                        (!draft.ruteKode ||
                          !Number.isInteger(noUrutNum) ||
                          noUrutNum < 1);
                      const livePakai =
                        akhirNum !== null &&
                        !Number.isNaN(akhirNum) &&
                        !isStandMundur
                          ? Math.max(0, Number((akhirNum - awalNum).toFixed(2)))
                          : p.pakaiM3;
                      const dirty = isRowDirtyOrNew(p);
                      const canSave = buildSaveItem(p) !== null;
                      const sudahTercatat =
                        p.stma !== null && p.stma !== undefined;
                      const hasDraftRoute =
                        data?.masterRute.some(
                          (route) => route.kode === draft.ruteKode,
                        ) ?? false;
                      const assignmentMismatch =
                        p.ruteKode !== p.masterRuteKode ||
                        p.noUrutRute !== p.masterNoUrutRute;
                      const mismatchHint = assignmentMismatch
                        ? `DPM: ${p.ruteKode ?? '—'} / ${p.noUrutRute ?? '—'} · Master: ${p.masterRuteKode ?? '—'} / ${p.masterNoUrutRute ?? '—'}. Ubah rute/urutan untuk menyelaraskan.`
                        : undefined;

                      return (
                        <TableRow
                          key={p.nolg}
                          className={cn(
                            'h-9 transition-colors',
                            !sudahTercatat && 'bg-(--ds-amber-100)/35',
                          )}
                        >
                          <TableCell className="px-2.5 py-1.5">
                            <Badge
                              variant={
                                p.mutasian === 'PK'
                                  ? 'green-subtle'
                                  : 'blue-subtle'
                              }
                              size="sm"
                              className="px-1.5 py-0 font-mono text-[10px]"
                            >
                              {p.mutasian ?? 'PB'}
                            </Badge>
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums text-foreground">
                            {p.nolg}
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5">
                            <CompactTruncateCell
                              text={p.nama}
                              maxWidthClass="max-w-[145px]"
                              className="font-medium text-foreground"
                            />
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5">
                            <CompactTruncateCell
                              text={p.alamat}
                              maxWidthClass="max-w-[175px]"
                              className={
                                isPlaceholderAddress
                                  ? 'italic text-(--ds-amber-900)'
                                  : 'text-muted-foreground'
                              }
                            />
                          </TableCell>

                          <TableCell className="px-2 py-1.5 text-center">
                            <Badge
                              variant="outline"
                              size="sm"
                              className="px-1.5 py-0 font-mono text-[11px]"
                            >
                              {p.tarifKode ?? '—'}
                            </Badge>
                          </TableCell>

                          <TableCell className="px-2 py-1">
                            <Select
                              disabled={isPeriodeTerkunci}
                              value={draft.ruteKode || undefined}
                              onValueChange={(ruteKode) =>
                                setDraftStands((prev) => ({
                                  ...prev,
                                  [p.nolg]: {
                                    ...draft,
                                    ruteKode,
                                    routeOrderTouched: true,
                                  },
                                }))
                              }
                            >
                              <SelectTrigger
                                size="sm"
                                aria-label={`Rute ${p.nolg}`}
                                title={mismatchHint}
                                className={cn(
                                  'h-7 w-32 text-xs',
                                  assignmentMismatch && 'border-(--ds-amber-600)',
                                )}
                              >
                                <SelectValue placeholder="Pilih rute" />
                              </SelectTrigger>
                              <SelectContent>
                                {draft.ruteKode && !hasDraftRoute && (
                                  <SelectItem value={draft.ruteKode}>
                                    {draft.ruteKode} · tidak dikenal
                                  </SelectItem>
                                )}
                                {(data?.masterRute ?? []).map((route) => (
                                  <SelectItem key={route.kode} value={route.kode}>
                                    {route.wilayahPelayananKode ?? 'PW—'} ·{' '}
                                    {route.kode} · {route.nama}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <span className="mt-0.5 block text-center font-mono text-[9px] text-muted-foreground">
                              {p.wilayahPelayananKode ?? 'PW—'}
                            </span>
                          </TableCell>

                          <TableCell className="px-2 py-1">
                            <Input
                              type="number"
                              min={1}
                              step={1}
                              disabled={isPeriodeTerkunci}
                              aria-label={`Nomor urut rute ${p.nolg}`}
                              title={
                                isRouteOrderInvalid
                                  ? 'Nomor urut rute wajib bilangan bulat >= 1'
                                  : mismatchHint
                              }
                              value={draft.noUrutRute}
                              onChange={(e) =>
                                setDraftStands((prev) => ({
                                  ...prev,
                                  [p.nolg]: {
                                    ...draft,
                                    noUrutRute: e.target.value,
                                    routeOrderTouched: true,
                                  },
                                }))
                              }
                              className={cn(
                                'mx-auto h-7 w-20 px-2 text-center font-mono text-xs tabular-nums',
                                isRouteOrderInvalid
                                  ? 'border-(--ds-red-700) text-(--ds-red-900)'
                                  : assignmentMismatch && 'border-(--ds-amber-600)',
                              )}
                            />
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5">
                            {p.noMeter ? (
                              <MiddleTruncate
                                text={p.noMeter}
                                start={5}
                                end={5}
                                className="text-xs text-foreground"
                              />
                            ) : (
                              <span className="font-mono text-[11px] text-(--ds-amber-900)">
                                Belum isi
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="px-2 py-1 text-right">
                            <Input
                              type="number"
                              min={0}
                              step="any"
                              disabled={isPeriodeTerkunci}
                              aria-label={`Stand awal ${p.nolg}`}
                              value={draft.standAwal}
                              onChange={(e) =>
                                setDraftStands((prev) => ({
                                  ...prev,
                                  [p.nolg]: {
                                    ...draft,
                                    standAwal: e.target.value,
                                    standTouched: true,
                                  },
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && canSave) {
                                  e.preventDefault();
                                  void handleSaveSingleRow(p);
                                }
                              }}
                              className="ml-auto h-7 w-20 px-2 text-right font-mono text-xs tabular-nums"
                            />
                          </TableCell>

                          <TableCell className="px-2 py-1 text-right">
                            <Input
                              type="number"
                              min={0}
                              step="any"
                              disabled={isPeriodeTerkunci}
                              placeholder={isPeriodeTerkunci ? '—' : 'Isi...'}
                              aria-label={`Stand akhir ${p.nolg}`}
                              value={draft.standAkhir}
                              onChange={(e) =>
                                setDraftStands((prev) => ({
                                  ...prev,
                                  [p.nolg]: {
                                    ...draft,
                                    standAkhir: e.target.value,
                                    standTouched: true,
                                  },
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && canSave) {
                                  e.preventDefault();
                                  void handleSaveSingleRow(p);
                                }
                              }}
                              className={cn(
                                'ml-auto h-7 w-20 px-2 text-right font-mono text-xs tabular-nums',
                                !sudahTercatat &&
                                  draft.standAkhir === '' &&
                                  'border-(--ds-amber-600) bg-card',
                                isStandMundur &&
                                  'border-(--ds-red-700) text-(--ds-red-900)',
                              )}
                            />
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums">
                            {isStandMundur ? (
                              <span className="text-[11px] text-(--ds-red-900)">
                                Stand &lt; Awal
                              </span>
                            ) : livePakai !== null &&
                              livePakai !== undefined ? (
                              <span className="text-(--ds-green-900)">
                                {formatAngkaId(livePakai)} m³
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>

                          <TableCell className="px-2 py-1 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {dirty ? (
                                <Button
                                  type="button"
                                  size="xs"
                                  disabled={actionLoading || !canSave}
                                  onClick={() => void handleSaveSingleRow(p)}
                                  className="h-6 px-2 text-[11px]"
                                >
                                  <Check className="size-3" />
                                  <span>Simpan</span>
                                </Button>
                              ) : assignmentMismatch ? (
                                <Badge
                                  variant="amber-subtle"
                                  size="sm"
                                  className="px-1.5 py-0 text-[10px]"
                                  title={mismatchHint}
                                >
                                  Beda master
                                </Badge>
                              ) : sudahTercatat ? (
                                <Badge
                                  variant="green-subtle"
                                  size="sm"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  Tercatat
                                </Badge>
                              ) : (
                                <Badge
                                  variant="amber-subtle"
                                  size="sm"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  Isi Stand
                                </Badge>
                              )}

                              {!isPeriodeTerkunci && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      asChild
                                      variant="ghost"
                                      size="icon-xs"
                                      aria-label={`Edit atribut ${p.nolg} di Langganan`}
                                      className="size-6 text-muted-foreground hover:text-foreground"
                                    >
                                      <Link href={`/pelanggan/mutasi-pbpk?edit=${encodeURIComponent(p.nolg)}`}>
                                        <Edit3 className="size-3" />
                                      </Link>
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top" className="text-xs">
                                    Edit Atribut di Menu Langganan · Mutasi PBPK
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
              <Info className="size-3.5 shrink-0 text-(--ds-blue-700)" />
              <span>
                Tekan{' '}
                <kbd className="rounded border border-border bg-(--ds-gray-100) px-1 font-mono text-[10px]">
                  Enter
                </kbd>{' '}
                pada kolom stand untuk menyimpan baris. Ketikan yang belum
                disimpan terlindungi otomatis saat penyegaran latar belakang.
              </span>
            </div>
          </div>
        </ClosingSmoothPanel>
      </PageContainer>
    </TooltipProvider>
  );
}

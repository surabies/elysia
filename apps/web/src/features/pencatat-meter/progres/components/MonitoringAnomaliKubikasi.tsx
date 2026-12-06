'use client';

import * as React from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Filter,
  Gauge,
  HelpCircle,
  MapPin,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
  type DataGridFeatures,
} from '@/components/reui/data-grid/data-grid';
import { DataGridColumnHeader } from '@/components/reui/data-grid/data-grid-column-header';
import { DataGridScrollArea } from '@/components/reui/data-grid/data-grid-scroll-area';
import { DataGridTableVirtual } from '@/components/reui/data-grid/data-grid-table-virtual';
import {
  DataGridTableRowSelect,
  DataGridTableRowSelectAll,
} from '@/components/reui/data-grid/data-grid-table';
import type { ColumnDef, SortingState } from '@tanstack/react-table';
import { useTable } from '@tanstack/react-table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { PageContainer } from '@/components/layout/page/PageContainer';
import { PERIODE_TERKUNCI_KANTOR } from '@/config/periode';
import { cn } from '@/lib/utils';
import type { PeriodeOption } from '@/server/services/dashboard/dashboard.service';
import type {
  AnomaliKubikasiItem,
  AnomaliKubikasiResult,
  JenisAnomali,
} from '@/server/services/cater/cater-progress.service';
import { AnomaliKubikasiHeader } from './AnomaliKubikasiHeader';

const numberFormat = new Intl.NumberFormat('id-ID');

export interface MonitoringAnomaliKubikasiProps {
  initialPeriode?: string;
  availablePeriods?: PeriodeOption[];
}

export function MonitoringAnomaliKubikasi({
  initialPeriode,
  availablePeriods = [],
}: MonitoringAnomaliKubikasiProps) {
  const router = useRouter();
  const [data, setData] = React.useState<AnomaliKubikasiResult | null>(null);
  const [initialLoading, setInitialLoading] = React.useState(true);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [periode, setPeriode] = React.useState(initialPeriode || PERIODE_TERKUNCI_KANTOR);
  const [jenisFilter, setJenisFilter] = React.useState<'all' | 'ekstrim' | 'nol' | 'turun'>('all');
  const [search, setSearch] = React.useState('');
  const [selectedItem, setSelectedItem] = React.useState<AnomaliKubikasiItem | null>(null);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [initialPeriodeTerakhir, setInitialPeriodeTerakhir] =
    React.useState(initialPeriode);
  if (initialPeriode && initialPeriode !== initialPeriodeTerakhir) {
    setInitialPeriodeTerakhir(initialPeriode);
    setPeriode(initialPeriode);
  }

  const columns = React.useMemo<ColumnDef<DataGridFeatures, AnomaliKubikasiItem>[]>(
    () => [
      {
        id: 'selection',
        header: () => (
          <div className="flex h-full w-full items-center justify-center">
            <DataGridTableRowSelectAll />
          </div>
        ),
        cell: ({ row }) => (
          <div className="flex w-full items-center justify-center">
            <DataGridTableRowSelect row={row} />
          </div>
        ),
        size: 44,
        minSize: 44,
        maxSize: 44,
        enableSorting: false,
        enableResizing: false,
        enableHiding: false,
        meta: { headerClassName: 'px-0', cellClassName: 'px-0' },
      },
      {
        accessorKey: 'nolg',
        id: 'nolg',
        header: ({ column }) => <DataGridColumnHeader title="No. Langganan" column={column} />,
        cell: ({ row }) => <span className="font-mono font-medium">{row.original.nolg}</span>,
        size: 125,
        minSize: 100,
        maxSize: 180,
      },
      {
        accessorKey: 'nama',
        id: 'nama',
        header: ({ column }) => <DataGridColumnHeader title="Pelanggan" column={column} />,
        cell: ({ row }) => (
          <span className="block truncate font-medium" title={row.original.nama}>
            {row.original.nama}
          </span>
        ),
        size: 180,
        minSize: 130,
        maxSize: 300,
      },
      {
        accessorKey: 'alamat',
        id: 'alamat',
        header: ({ column }) => <DataGridColumnHeader title="Alamat" column={column} />,
        cell: ({ row }) => (
          <span className="block truncate text-muted-foreground" title={row.original.alamat}>
            {row.original.alamat || '-'}
          </span>
        ),
        size: 220,
        minSize: 100,
        enableResizing: true,
        meta: { autoSize: true },
      },
      {
        accessorKey: 'stml',
        id: 'stml',
        header: ({ column }) => <DataGridColumnHeader title="Stand Awal" column={column} className="justify-end" />,
        cell: ({ row }) => numberFormat.format(row.original.stml),
        size: 110,
        minSize: 90,
        maxSize: 170,
        meta: { headerClassName: 'text-right', cellClassName: 'text-right font-mono tabular-nums text-muted-foreground' },
      },
      {
        accessorKey: 'stma',
        id: 'stma',
        header: ({ column }) => <DataGridColumnHeader title="Stand Akhir" column={column} className="justify-end" />,
        cell: ({ row }) => numberFormat.format(row.original.stma),
        size: 110,
        minSize: 90,
        maxSize: 170,
        meta: { headerClassName: 'text-right', cellClassName: 'text-right font-mono tabular-nums font-medium' },
      },
      {
        accessorKey: 'pakaiM3',
        id: 'pakaiM3',
        header: ({ column }) => <DataGridColumnHeader title="Pakai m³" column={column} className="justify-end" />,
        cell: ({ row }) => <span className="font-semibold">{numberFormat.format(row.original.pakaiM3)} m³</span>,
        size: 100,
        minSize: 80,
        maxSize: 160,
        meta: { headerClassName: 'text-right', cellClassName: 'text-right font-mono tabular-nums' },
      },
      {
        accessorKey: 'pakaiLalu',
        id: 'pakaiLalu',
        header: ({ column }) => <DataGridColumnHeader title="Pakai Lalu" column={column} className="justify-end" />,
        cell: ({ row }) => <span className="text-muted-foreground">{numberFormat.format(row.original.pakaiLalu)} m³</span>,
        size: 110,
        minSize: 90,
        maxSize: 170,
        meta: { headerClassName: 'text-right', cellClassName: 'text-right font-mono tabular-nums' },
      },
      {
        accessorKey: 'selisihM3',
        id: 'selisihM3',
        header: ({ column }) => <DataGridColumnHeader title="Deviasi" column={column} className="justify-end" />,
        cell: ({ row }) => {
          const item = row.original;
          if (item.selisihM3 > 0) {
            return (
              <span className="inline-flex max-w-full items-center gap-0.5 truncate font-medium text-(--ds-red-900)" title={`+${item.selisihM3} (+${item.persenDeviasi}%)`}>
                <ArrowUpRight className="size-3 shrink-0 text-(--ds-red-700)" />
                +{item.selisihM3} (+{item.persenDeviasi}%)
              </span>
            );
          }
          if (item.selisihM3 < 0) {
            return (
              <span className="inline-flex max-w-full items-center gap-0.5 truncate font-medium text-(--ds-blue-900)" title={`${item.selisihM3} (${item.persenDeviasi}%)`}>
                <ArrowDownRight className="size-3 shrink-0 text-(--ds-blue-700)" />
                {item.selisihM3} ({item.persenDeviasi}%)
              </span>
            );
          }
          return <span className="text-muted-foreground">0%</span>;
        },
        size: 140,
        minSize: 100,
        maxSize: 240,
        meta: { headerClassName: 'text-right', cellClassName: 'text-right font-mono tabular-nums' },
      },
      {
        accessorKey: 'jenisAnomali',
        id: 'jenisAnomali',
        header: ({ column }) => <DataGridColumnHeader title="Jenis Anomali" column={column} />,
        cell: ({ row }) => {
          const { jenisAnomali } = row.original;
          if (jenisAnomali === 'EKSTRIM') return <Badge variant="red-subtle" size="sm">Lonjakan Ekstrem</Badge>;
          if (jenisAnomali === 'NOL') return <Badge variant="amber-subtle" size="sm">Stand 0 m³</Badge>;
          if (jenisAnomali === 'TURUN') return <Badge variant="blue-subtle" size="sm">Turun Drastis</Badge>;
          return null;
        },
        size: 160,
        minSize: 130,
        maxSize: 240,
      },
      {
        id: 'actions',
        header: () => <span className="block text-center">Aksi</span>,
        cell: ({ row }) => (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="Lihat detail"
            aria-label={`Lihat detail ${row.original.nolg}`}
            onClick={(event) => {
              event.stopPropagation();
              setSelectedItem(row.original);
            }}
          >
            <Eye className="size-3.5 text-muted-foreground" />
          </Button>
        ),
        size: 56,
        minSize: 52,
        maxSize: 72,
        enableSorting: false,
        enableResizing: false,
        enableHiding: false,
        meta: { headerClassName: 'text-center', cellClassName: 'text-center' },
      },
    ],
    [setSelectedItem]
  );
  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: data?.items ?? [],
    getRowId: (row: AnomaliKubikasiItem) => row.id,
    manualPagination: true,
    enableRowSelection: true,
    state: { sorting },
    onSortingChange: setSorting,
  });

  const periodeLabel = React.useMemo(() => {
    const found = availablePeriods.find((p) => p.thbl === periode);
    if (found) return found.label;
    if (periode.length === 6) {
      const yr = periode.substring(0, 4);
      const mo = parseInt(periode.substring(4, 6), 10);
      const monthNames = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
      ];
      if (mo >= 1 && mo <= 12) {
        return `${monthNames[mo - 1]} ${yr}`;
      }
    }
    return periode;
  }, [periode, availablePeriods]);

  const handlePeriodChange = (nextThbl: string) => {
    if (!nextThbl || nextThbl === periode) return;
    setPeriode(nextThbl);
    router.push(`/progres/ekstrim?periode=${encodeURIComponent(nextThbl)}`, {
      scroll: false,
    });
  };

  const hasFetchedRef = React.useRef(false);
  const fetchData = React.useCallback(async (isFirst = false) => {
    if (isFirst) setInitialLoading(true);
    else setIsUpdating(true);
    try {
      const q = search.trim() ? `&search=${encodeURIComponent(search.trim())}` : '';
      const filterParam = jenisFilter !== 'all' ? `&jenis=${jenisFilter}` : '';
      const res = await fetch(
        `/api/cater/progress/anomali?thbl=${periode}${filterParam}${q}&limit=150`
      );
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch (err) {
      console.error('Failed to fetch anomali kubikasi:', err);
    } finally {
      hasFetchedRef.current = true;
      setInitialLoading(false);
      setIsUpdating(false);
    }
  }, [periode, jenisFilter, search]);

  React.useEffect(() => {
    React.startTransition(() => {
      void fetchData(!hasFetchedRef.current);
    });
  }, [fetchData]);

  return (
    <PageContainer className="space-y-6">
      {/* 1. Header Toolbar Vercel Geist Telemetry */}
      <AnomaliKubikasiHeader
        periodeThbl={periode}
        periodeLabel={periodeLabel}
        availablePeriods={availablePeriods}
        onPeriodChange={handlePeriodChange}
        onRefresh={() => fetchData(false)}
        loading={isUpdating || initialLoading}
        kpi={data?.kpi}
      />

      {/* 2. KPI Cards (Filter Triggers - Vercel Geist Subtle Background Style Tanpa Border Kaku) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {/* Total Anomali */}
        <div
          onClick={() => setJenisFilter('all')}
          className={cn(
            'p-4 rounded-lg border border-transparent cursor-pointer transition-all',
            jenisFilter === 'all'
              ? 'bg-(--ds-red-200) ring-1 ring-(--ds-red-700)/25 shadow-xs'
              : 'bg-(--ds-red-100) hover:bg-(--ds-red-200)'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-label-12 font-medium text-(--ds-red-900)">Total Anomali Terdeteksi</span>
            <div className="flex items-center gap-1.5">
              {jenisFilter === 'all' && (
                <span className="size-1.5 rounded-full bg-(--ds-red-700) animate-pulse" />
              )}
              <AlertTriangle className="size-4 text-(--ds-red-700)" />
            </div>
          </div>
          <div className="mt-2 text-heading-24 text-(--ds-red-900) font-mono font-bold tabular-nums">
            {data ? numberFormat.format(data.kpi.totalAnomali) : '...'}
            <span className="text-label-12 font-normal text-(--ds-red-900)/70 ml-1.5 font-sans">kasus</span>
          </div>
          <p className="mt-1 text-copy-12 text-(--ds-red-900)/80">
            Rekening berpotensi kelainan catat
          </p>
        </div>

        {/* Lonjakan Ekstrem */}
        <div
          onClick={() => setJenisFilter('ekstrim')}
          className={cn(
            'p-4 rounded-lg border border-transparent cursor-pointer transition-all',
            jenisFilter === 'ekstrim'
              ? 'bg-(--ds-red-200) ring-1 ring-(--ds-red-700)/25 shadow-xs'
              : 'bg-(--ds-red-100) hover:bg-(--ds-red-200)'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-label-12 font-medium text-(--ds-red-900)">Lonjakan Ekstrem (&gt;50 m³)</span>
            <div className="flex items-center gap-1.5">
              {jenisFilter === 'ekstrim' && (
                <span className="size-1.5 rounded-full bg-(--ds-red-700) animate-pulse" />
              )}
              <TrendingUp className="size-4 text-(--ds-red-700)" />
            </div>
          </div>
          <div className="mt-2 text-heading-24 text-(--ds-red-900) font-mono font-bold tabular-nums">
            {data ? numberFormat.format(data.kpi.totalEkstrim) : '...'}
            <span className="text-label-12 font-normal text-(--ds-red-900)/70 ml-1.5 font-sans">kasus</span>
          </div>
          <p className="mt-1 text-copy-12 text-(--ds-red-900)/80">
            Pemakaian melompat tinggi
          </p>
        </div>

        {/* Pemakaian Nol */}
        <div
          onClick={() => setJenisFilter('nol')}
          className={cn(
            'p-4 rounded-lg border border-transparent cursor-pointer transition-all',
            jenisFilter === 'nol'
              ? 'bg-(--ds-amber-200) ring-1 ring-(--ds-amber-700)/25 shadow-xs'
              : 'bg-(--ds-amber-100) hover:bg-(--ds-amber-200)'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-label-12 font-medium text-(--ds-amber-900)">Stand 0 m³ (Nihil / Macet)</span>
            <div className="flex items-center gap-1.5">
              {jenisFilter === 'nol' && (
                <span className="size-1.5 rounded-full bg-(--ds-amber-700) animate-pulse" />
              )}
              <HelpCircle className="size-4 text-(--ds-amber-700)" />
            </div>
          </div>
          <div className="mt-2 text-heading-24 text-(--ds-amber-900) font-mono font-bold tabular-nums">
            {data ? numberFormat.format(data.kpi.totalNol) : '...'}
            <span className="text-label-12 font-normal text-(--ds-amber-900)/70 ml-1.5 font-sans">kasus</span>
          </div>
          <p className="mt-1 text-copy-12 text-(--ds-amber-900)/80">
            Meter tidak bergerak / rumah kosong
          </p>
        </div>

        {/* Pemakaian Turun */}
        <div
          onClick={() => setJenisFilter('turun')}
          className={cn(
            'p-4 rounded-lg border border-transparent cursor-pointer transition-all',
            jenisFilter === 'turun'
              ? 'bg-(--ds-blue-200) ring-1 ring-(--ds-blue-700)/25 shadow-xs'
              : 'bg-(--ds-blue-100) hover:bg-(--ds-blue-200)'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-label-12 font-medium text-(--ds-blue-900)">Pemakaian Turun Drastis</span>
            <div className="flex items-center gap-1.5">
              {jenisFilter === 'turun' && (
                <span className="size-1.5 rounded-full bg-(--ds-blue-700) animate-pulse" />
              )}
              <TrendingDown className="size-4 text-(--ds-blue-700)" />
            </div>
          </div>
          <div className="mt-2 text-heading-24 text-(--ds-blue-900) font-mono font-bold tabular-nums">
            {data ? numberFormat.format(data.kpi.totalTurun) : '...'}
            <span className="text-label-12 font-normal text-(--ds-blue-900)/70 ml-1.5 font-sans">kasus</span>
          </div>
          <p className="mt-1 text-copy-12 text-(--ds-blue-900)/80">
            Turun &gt; 50% dari bulan lalu
          </p>
        </div>
      </div>

      {/* 3. Daftar kasus: toolbar minimal dan tabel langsung di halaman */}
      <div className="space-y-3">
        <div className="flex justify-start">
          <div className="relative w-full sm:w-[260px]">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              size="sm"
              placeholder="Cari NOLG, nama, atau rute…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 pr-7 text-xs bg-background border-border shadow-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-2 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 4. Anomaly Data Table (Transisi Mulus Tanpa Unmount) */}
        {initialLoading && !data ? (
          <div className="flex h-64 w-full items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <Spinner className="size-6 text-primary" />
              <p className="text-copy-12 text-muted-foreground">Memuat daftar kasus anomali...</p>
            </div>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-copy-13 text-muted-foreground">
            Tidak ditemukan kasus anomali pada filter ini.
          </div>
        ) : (
          <DataGrid
            table={table}
            recordCount={data.items.length}
            onRowClick={setSelectedItem}
            tableLayout={{
              dense: true,
              headerBackground: true,
              headerSticky: true,
              rowBorder: true,
              width: 'fixed',
              columnsResizable: true,
              columnsResizeMode: 'onEnd',
            }}
          >
            <DataGridContainer
              className={cn(
                'rounded-lg border border-border bg-card transition-opacity duration-150',
                isUpdating && 'opacity-60'
              )}
            >
              <DataGridScrollArea className="h-[min(70vh,680px)] w-full max-w-full">
                <DataGridTableVirtual estimateSize={44} overscan={8} />
              </DataGridScrollArea>
            </DataGridContainer>
          </DataGrid>
        )}
      </div>

      {/* 5. Detail Modal Preview using shadcn Dialog */}
      <Dialog open={Boolean(selectedItem)} onOpenChange={(open) => !open && setSelectedItem(null)}>
        {selectedItem && (
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <div className="text-label-11 font-mono text-muted-foreground uppercase">
                NOLG: {selectedItem.nolg} • Periode {selectedItem.thbl}
              </div>
              <DialogTitle className="mt-0.5">
                {selectedItem.nama}
              </DialogTitle>
              <DialogDescription>
                {selectedItem.alamat}
              </DialogDescription>
            </DialogHeader>

            {/* Stand comparison */}
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-(--ds-gray-100) p-3 text-center font-mono tabular-nums">
              <div>
                <span className="block text-label-11 text-muted-foreground font-sans">Stand Lalu</span>
                <span className="text-heading-16 text-foreground">
                  {numberFormat.format(selectedItem.stml)}
                </span>
              </div>
              <div>
                <span className="block text-label-11 text-muted-foreground font-sans">Stand Akhir</span>
                <span className="text-heading-16 text-(--ds-blue-900)">
                  {numberFormat.format(selectedItem.stma)}
                </span>
              </div>
              <div>
                <span className="block text-label-11 text-muted-foreground font-sans">Pemakaian</span>
                <span className="text-heading-16 text-foreground">
                  {numberFormat.format(selectedItem.pakaiM3)} m³
                </span>
              </div>
            </div>

            {/* Anomaly summary box */}
            <div className="rounded-lg border border-border p-3 space-y-2 text-copy-12">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Kategori Anomali:</span>
                <Badge
                  variant={
                    selectedItem.jenisAnomali.toLowerCase().includes('ekstrim')
                      ? 'red-subtle'
                      : selectedItem.jenisAnomali.toLowerCase().includes('nol')
                      ? 'amber-subtle'
                      : 'blue-subtle'
                  }
                  size="sm"
                >
                  {selectedItem.jenisAnomali}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Deviasi dari Bulan Lalu:</span>
                <span className="font-mono font-semibold">
                  {selectedItem.selisihM3 > 0 ? `+${selectedItem.selisihM3} m³` : `${selectedItem.selisihM3} m³`}{' '}
                  ({selectedItem.persenDeviasi}%)
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Keterangan Petugas:</span>
                <span className="font-medium text-foreground">{selectedItem.ketCatat ?? 'Normal'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Petugas Lapangan:</span>
                <span className="font-medium text-foreground">{selectedItem.petugasNama ?? '-'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Rute & Kelurahan:</span>
                <span className="font-medium text-foreground">
                  {selectedItem.ruteKode ?? '-'} • {selectedItem.kelurahanNama ?? '-'}
                </span>
              </div>
            </div>

            {/* Photo fallback preview */}
            <div className="rounded-lg border border-dashed border-border bg-(--ds-gray-100) p-3 text-center">
              <div className="relative mx-auto h-40 w-full max-w-80 overflow-hidden rounded-md border border-border">
                <Image
                  src={selectedItem.fotoMeterUrl || '/images/meter/petugas.jpg'}
                  alt="Foto bukti meter"
                  fill
                  sizes="320px"
                  unoptimized
                  className="object-cover"
                />
              </div>
              <p className="mt-1.5 text-copy-12 text-muted-foreground">
                Dokumentasi fisik meter pelanggan
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedItem(null)}
              >
                Tutup
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </PageContainer>
  );
}

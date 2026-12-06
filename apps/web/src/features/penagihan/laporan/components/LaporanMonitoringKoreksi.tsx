'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  FileText,
  TrendingUp,
  TrendingDown,
  Scale,
  Search,
  RefreshCw,
  Download,
  Calendar,
  ExternalLink,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { PageContainer } from '@/components/layout/page/PageContainer';
import { PERIODE_BERJALAN_AKTIF } from '@/config/periode';
import { useAvailablePeriods } from '@/hooks/use-available-periods';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export interface KoreksiItem {
  id: string;
  nolg: string;
  nama: string;
  alamat: string | null;
  tarifKode: string | null;
  ruteKode: string | null;
  petugasId: string | null;
  namaPetugas: string;
  thbl: string;
  stml: number;
  stmaAwal: number;
  pakaiM3Awal: number;
  stmaRevisi: number;
  pakaiM3Revisi: number;
  selisihM3: number;
  alasanKoreksi: string | null;
  catatanAudit: string | null;
  statusVerifikasi: string;
  tglCatat: string | null;
  updatedAt: string;
}

export interface LaporanKoreksiData {
  periode: string;
  summary: {
    totalKoreksi: number;
    totalM3Tambah: number;
    totalM3Kurang: number;
    nettoM3: number;
  };
  items: KoreksiItem[];
}

export function LaporanMonitoringKoreksi() {
  const [data, setData] = React.useState<LaporanKoreksiData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [periode, setPeriode] = React.useState(PERIODE_BERJALAN_AKTIF);
  const { availablePeriods } = useAvailablePeriods(periode);
  const [search, setSearch] = React.useState('');
  const [filterSelisih, setFilterSelisih] = React.useState<'ALL' | 'PLUS' | 'MINUS'>('ALL');

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cater/laporan/monitoring-koreksi?thbl=${periode}`);
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch (err) {
      console.error('Failed to load koreksi report:', err);
    } finally {
      setLoading(false);
    }
  }, [periode]);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/cater/laporan/monitoring-koreksi?thbl=${periode}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Gagal memuat laporan koreksi.');
        }
        return json;
      })
      .then((json) => {
        if (active && json.data) setData(json.data);
      })
      .catch((err: unknown) => {
        if (active) {
          toast.error(
            err instanceof Error ? err.message : 'Gagal memuat laporan koreksi.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [periode]);

  const exportCsv = () => {
    if (!data?.items.length) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }

    const headers = [
      'NOLG',
      'Nama Pelanggan',
      'Tarif',
      'Rute',
      'Stand Lalu',
      'Stand Kini Awal',
      'Stand Kini Revisi',
      'Pakai Awal (m3)',
      'Pakai Revisi (m3)',
      'Selisih (m3)',
      'Alasan Koreksi',
      'Catatan Audit',
      'Waktu Update',
    ];

    const rows = filteredItems.map((item) => [
      `"${item.nolg}"`,
      `"${item.nama.replace(/"/g, '""')}"`,
      item.tarifKode ?? '',
      item.ruteKode ?? '',
      item.stml,
      item.stmaAwal,
      item.stmaRevisi,
      item.pakaiM3Awal,
      item.pakaiM3Revisi,
      item.selisihM3,
      `"${(item.alasanKoreksi ?? '').replace(/"/g, '""')}"`,
      `"${(item.catatanAudit ?? '').replace(/"/g, '""')}"`,
      item.updatedAt,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `laporan-koreksi-kubikasi-${periode}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Laporan berhasil diekspor ke CSV');
  };

  const items = data?.items;
  const filteredItems = (() => {
    if (!items) return [];
    return items.filter((item) => {
      const matchSearch =
        !search.trim() ||
        item.nolg.toLowerCase().includes(search.toLowerCase()) ||
        item.nama.toLowerCase().includes(search.toLowerCase()) ||
        (item.ruteKode && item.ruteKode.toLowerCase().includes(search.toLowerCase())) ||
        (item.alasanKoreksi && item.alasanKoreksi.toLowerCase().includes(search.toLowerCase()));

      const matchSelisih =
        filterSelisih === 'ALL'
          ? true
          : filterSelisih === 'PLUS'
          ? item.selisihM3 > 0
          : item.selisihM3 < 0;

      return matchSearch && matchSelisih;
    });
  })();

  return (
    <PageContainer className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-heading-20 text-foreground">
            Laporan Monitoring Kubikasi Koreksi
          </h1>
          <p className="text-copy-13 text-muted-foreground mt-1">
            Audit trail rekapitulasi penyesuaian angka stand meter dan selisih kubikasi pemakaian air
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-card border border-border rounded-md px-2.5 py-1 text-label-12">
            <Calendar className="size-3.5 text-muted-foreground" />
            <span className="text-muted-foreground mr-1">Periode:</span>
            <NativeSelect
              value={periode}
              onChange={(e) => setPeriode(e.target.value)}
              size="xs"
              className="border-none shadow-none font-semibold text-foreground focus-visible:ring-0 p-0 pr-6"
            >
              {availablePeriods.map((opt) => (
                <NativeSelectOption key={opt.thbl} value={opt.thbl}>
                  {opt.label} ({opt.thbl})
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={loading}
          >
            <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
            Segarkan
          </Button>

          <Button
            size="sm"
            onClick={exportCsv}
            disabled={loading || !data?.items.length}
          >
            <Download className="size-3.5" />
            Ekspor CSV
          </Button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 border-border bg-card">
          <div className="flex items-center justify-between text-label-12 text-muted-foreground">
            <span>Total Laporan Dikoreksi</span>
            <FileText className="size-4 text-muted-foreground" />
          </div>
          <div className="mt-2 text-heading-24 font-mono tabular-nums text-foreground">
            {data?.summary.totalKoreksi ?? 0}
          </div>
          <p className="mt-1 text-copy-12 text-muted-foreground">Sambungan Langganan</p>
        </Card>

        <Card className="p-4 border-border bg-card">
          <div className="flex items-center justify-between text-label-12 text-muted-foreground">
            <span>Koreksi Tambah (+)</span>
            <TrendingUp className="size-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-heading-24 font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            +{data?.summary.totalM3Tambah.toLocaleString('id-ID') ?? 0} m³
          </div>
          <p className="mt-1 text-copy-12 text-muted-foreground">Penyesuaian stand bertambah</p>
        </Card>

        <Card className="p-4 border-border bg-card">
          <div className="flex items-center justify-between text-label-12 text-muted-foreground">
            <span>Koreksi Kurang (-)</span>
            <TrendingDown className="size-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-heading-24 font-mono tabular-nums text-amber-600 dark:text-amber-400">
            -{data?.summary.totalM3Kurang.toLocaleString('id-ID') ?? 0} m³
          </div>
          <p className="mt-1 text-copy-12 text-muted-foreground">Penyesuaian stand berkurang</p>
        </Card>

        <Card className="p-4 border-border bg-card">
          <div className="flex items-center justify-between text-label-12 text-muted-foreground">
            <span>Netto Dampak Kubikasi</span>
            <Scale className="size-4 text-(--ds-blue-900)" />
          </div>
          <div
            className={cn(
              'mt-2 text-heading-24 font-mono tabular-nums',
              (data?.summary.nettoM3 ?? 0) >= 0 ? 'text-(--ds-blue-900)' : 'text-rose-600 dark:text-rose-400'
            )}
          >
            {(data?.summary.nettoM3 ?? 0) >= 0 ? '+' : ''}
            {data?.summary.nettoM3.toLocaleString('id-ID') ?? 0} m³
          </div>
          <p className="mt-1 text-copy-12 text-muted-foreground">Total selisih volume air DRD</p>
        </Card>
      </div>

      {/* Main Table */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-72">
            <Search className="absolute left-2.5 top-2 size-3.5 text-muted-foreground" />
            <Input
              size="sm"
              type="text"
              placeholder="Cari NOLG, nama pelanggan, alasan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 bg-card"
            />
          </div>

          <div className="inline-flex rounded-md border border-border bg-(--ds-gray-100) p-0.5">
            <Button
              size="xs"
              variant={filterSelisih === 'ALL' ? 'secondary' : 'ghost'}
              onClick={() => setFilterSelisih('ALL')}
            >
              Semua ({data?.items.length ?? 0})
            </Button>
            <Button
              size="xs"
              variant={filterSelisih === 'PLUS' ? 'secondary' : 'ghost'}
              onClick={() => setFilterSelisih('PLUS')}
              className="text-emerald-600 dark:text-emerald-400"
            >
              Koreksi Tambah (+)
            </Button>
            <Button
              size="xs"
              variant={filterSelisih === 'MINUS' ? 'secondary' : 'ghost'}
              onClick={() => setFilterSelisih('MINUS')}
              className="text-amber-600 dark:text-amber-400"
            >
              Koreksi Kurang (-)
            </Button>
          </div>
        </div>

        <Card className="border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>NOLG / Pelanggan</TableHead>
                <TableHead>Tarif / Rute</TableHead>
                <TableHead className="text-right">Stand Lalu</TableHead>
                <TableHead className="text-right">Stand Awal</TableHead>
                <TableHead className="text-right">Stand Revisi</TableHead>
                <TableHead className="text-right">Pakai Awal</TableHead>
                <TableHead className="text-right">Pakai Revisi</TableHead>
                <TableHead className="text-center">Selisih (m³)</TableHead>
                <TableHead>Alasan & Catatan Audit</TableHead>
                <TableHead className="text-right">Waktu Koreksi</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium text-foreground">
                    <div className="font-mono text-label-12">{item.nolg}</div>
                    <div className="text-foreground truncate max-w-[180px]">{item.nama}</div>
                  </TableCell>
                  <TableCell className="font-mono text-label-12 text-muted-foreground">
                    <div>{item.tarifKode || '—'}</div>
                    <div className="text-label-11">{item.ruteKode || '—'}</div>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                    {item.stml}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                    {item.stmaAwal}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums font-medium text-foreground">
                    {item.stmaRevisi}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                    {item.pakaiM3Awal} m³
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums font-medium text-foreground">
                    {item.pakaiM3Revisi} m³
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant="outline"
                      className={cn(
                        'font-mono',
                        item.selisihM3 > 0
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25 dark:text-emerald-400'
                          : item.selisihM3 < 0
                          ? 'bg-amber-500/10 text-amber-600 border-amber-500/25 dark:text-amber-400'
                          : 'bg-(--ds-gray-100) text-muted-foreground'
                      )}
                    >
                      {item.selisihM3 > 0 ? `+${item.selisihM3}` : item.selisihM3} m³
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <div className="font-medium text-foreground line-clamp-1">
                      {item.alasanKoreksi || 'Koreksi Stand Meter'}
                    </div>
                    <div className="text-copy-12 text-muted-foreground line-clamp-1">
                      {item.catatanAudit || '—'}
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground font-mono text-label-12">
                    {new Date(item.updatedAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/verifikasi/baca-petugas?q=${item.nolg}`}
                      className="inline-flex items-center gap-1 text-label-12 text-(--ds-blue-900) hover:underline"
                    >
                      Verifikasi
                      <ArrowUpRight className="size-3" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </PageContainer>
  );
}

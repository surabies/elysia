'use client';

import * as React from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  GitBranch,
  Search,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@cater/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { EnterpriseTransferProgress } from './shared';
import { formatAngkaId, formatPeriodeLabelId } from '../lib/closing-format';
import {
  exportCsvEnterprise,
  type EnterpriseTransferState,
} from '../lib/closing-transfer';
import type {
  StandAngkatDecisionStatus,
  StandAngkatMutasiItem,
} from '../types';

interface ClosingStandAngkatSectionProps {
  periode: string;
  standAngkatList: StandAngkatMutasiItem[];
  loading: boolean;
  actionLoading: boolean;
  onVerifyStandAngkat: (
    id: string,
    status: StandAngkatDecisionStatus,
  ) => void;
}

type MutasiFilter = 'SEMUA' | 'PENDING' | 'APPROVED' | 'BELUM_LENGKAP';

export function ClosingStandAngkatSection({
  periode,
  standAngkatList,
  loading,
  actionLoading,
  onVerifyStandAngkat,
}: ClosingStandAngkatSectionProps) {
  const [filter, setFilter] = React.useState<MutasiFilter>('SEMUA');
  const [search, setSearch] = React.useState('');
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  const totalMutasi = standAngkatList.length;
  const totalPending = standAngkatList.filter(
    (m) => m.statusVerifikasi === 'PENDING',
  ).length;
  const totalApproved = standAngkatList.filter(
    (m) => m.statusVerifikasi === 'APPROVED',
  ).length;
  const totalBelumLengkap = standAngkatList.filter(
    (m) => m.statusVerifikasi === 'DATA_METER_BELUM_LENGKAP',
  ).length;

  const filteredList = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return standAngkatList.filter((m) => {
      if (filter === 'PENDING' && m.statusVerifikasi !== 'PENDING') return false;
      if (filter === 'APPROVED' && m.statusVerifikasi !== 'APPROVED') return false;
      if (
        filter === 'BELUM_LENGKAP' &&
        m.statusVerifikasi !== 'DATA_METER_BELUM_LENGKAP'
      ) {
        return false;
      }
      if (!q) return true;
      return [
        m.nolg,
        m.namaPelanggan ?? '',
        m.noMeterLama,
        m.noMeterBaru ?? '',
        m.alasan,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [standAngkatList, filter, search]);

  const handleExportCsv = async () => {
    if (filteredList.length === 0) return;
    const filename = `ganti-meter-stand-angkat-${periode}.csv`;
    const startedAtMs = Date.now();
    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'download',
      phase: 'processing',
      title: `Mengekspor Daftar Mutasi Ganti Meter (${periode})`,
      fileName: filename,
      totalRows: filteredList.length,
      processedRows: 0,
      percent: 10,
      startedAtMs,
    });

    try {
      const { byteSize } = await exportCsvEnterprise({
        filename,
        headers: [
          'NOLG',
          'Nama Pelanggan',
          'Tanggal Ganti',
          'Alasan',
          'No Meter Lama',
          'Stand Angkat',
          'No Meter Baru',
          'Stand Pasang',
          'Status Verifikasi',
        ],
        rows: filteredList.map((m) => [
          m.nolg,
          m.namaPelanggan ?? '',
          m.tglGanti,
          m.alasan,
          m.noMeterLama,
          m.standAngkat ?? '',
          m.noMeterBaru ?? '',
          m.standPasang,
          m.statusVerifikasi,
        ]),
        onProgress: (processed, _total, pct) => {
          setTransfer((prev) =>
            prev ? { ...prev, processedRows: processed, percent: pct } : null,
          );
        },
      });
      setTransfer({
        isActive: true,
        mode: 'inline',
        kind: 'download',
        phase: 'completed',
        title: 'Unduhan CSV Ganti Meter Selesai',
        fileName: filename,
        fileSizeBytes: byteSize,
        totalRows: filteredList.length,
        processedRows: filteredList.length,
        successRows: filteredList.length,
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
      <section
        aria-labelledby="stand-angkat-section-title"
        className="space-y-4"
      >
        {transfer && (
          <EnterpriseTransferProgress
            transfer={transfer}
            onDismiss={() => setTransfer(null)}
          />
        )}

        {/* Strip Telemetri Geist Hairline */}
        <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="space-y-1 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Total Pergantian Meter
              </span>
              <GitBranch className="size-3.5 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading ? '—' : formatAngkaId(totalMutasi)}
              </span>
              <span className="text-xs text-muted-foreground">transaksi</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Periode {formatPeriodeLabelId(periode)} ({periode})
            </p>
          </div>

          <div className="space-y-1 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Menunggu Persetujuan
              </span>
              <Clock className="size-3.5 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span
                className={
                  totalPending > 0
                    ? 'text-base font-semibold text-(--ds-amber-900)'
                    : 'text-base font-semibold text-foreground'
                }
              >
                {loading ? '—' : formatAngkaId(totalPending)}
              </span>
              <span className="text-xs text-muted-foreground">pending</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {totalPending === 0
                ? 'Tidak ada antrean penghambat tutup buku'
                : 'Wajib disetujui/ditolak sebelum kunci DRD'}
            </p>
          </div>

          <div className="space-y-1 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Disetujui &amp; Siap Hitung
              </span>
              <CheckCircle2 className="size-3.5 text-(--ds-green-700)" />
            </div>
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-base font-semibold text-(--ds-green-900)">
                {loading ? '—' : formatAngkaId(totalApproved)}
              </span>
              <span className="text-xs text-muted-foreground">disetujui</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {totalBelumLengkap > 0
                ? `${totalBelumLengkap} menunggu kelengkapan data teknik`
                : 'Rumus: (Stand Angkat − STML) + (STMA − Stand Pasang)'}
            </p>
          </div>
        </div>

        {/* Tabel Compact Geist + Filter & Unduh CSV */}
        <Card className="overflow-hidden border-border p-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-(--ds-gray-100)/60 px-4 py-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="stand-angkat-section-title"
                  className="text-xs font-semibold text-foreground sm:text-sm"
                >
                  Daftar Mutasi Ganti Meter ({formatPeriodeLabelId(periode)})
                </h2>
                <Badge
                  variant={totalPending === 0 ? 'green-subtle' : 'amber-subtle'}
                  size="sm"
                  className="font-mono tabular-nums"
                >
                  {totalPending === 0
                    ? '0 Pending'
                    : `${totalPending} Perlu Verifikasi`}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Pastikan nomor meter baru dan angka fisik Stand Angkat sesuai
                berita acara lapangan sebelum menyetujui.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-md border border-border bg-card p-0.5 text-xs">
                {(
                  [
                    { id: 'SEMUA', label: `Semua (${totalMutasi})` },
                    { id: 'PENDING', label: `Pending (${totalPending})` },
                    { id: 'APPROVED', label: `Disetujui (${totalApproved})` },
                    ...(totalBelumLengkap > 0
                      ? [
                          {
                            id: 'BELUM_LENGKAP' as const,
                            label: `Belum Lengkap (${totalBelumLengkap})`,
                          },
                        ]
                      : []),
                  ] as Array<{ id: MutasiFilter; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={cn(
                      'cursor-pointer rounded px-2 py-1 text-[11px] font-medium tabular-nums transition-colors',
                      filter === item.id
                        ? 'bg-(--ds-gray-200) font-semibold text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-44">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  size="sm"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari NOLG / meter..."
                  className="h-7.5 bg-card pl-8 font-mono text-xs"
                />
              </div>

              {filteredList.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleExportCsv()}
                  className="h-7.5 bg-card text-xs"
                >
                  <Download className="size-3.5" />
                  <span>Unduh CSV</span>
                </Button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-(--ds-gray-100)/45 hover:bg-(--ds-gray-100)/45">
                  <TableHead className="h-8 text-[11px]">NOLG</TableHead>
                  <TableHead className="h-8 text-[11px]">
                    Nama Pelanggan
                  </TableHead>
                  <TableHead className="h-8 text-[11px]">Alasan</TableHead>
                  <TableHead className="h-8 text-[11px]">Meter Lama</TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Stand Angkat
                  </TableHead>
                  <TableHead className="h-8 text-[11px]">Meter Baru</TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Stand Pasang
                  </TableHead>
                  <TableHead className="h-8 text-center text-[11px]">
                    Status
                  </TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Tindakan
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      Memuat daftar pergantian meter...
                    </TableCell>
                  </TableRow>
                ) : filteredList.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      {standAngkatList.length === 0
                        ? `Tidak ada transaksi ganti meter air pada periode ${formatPeriodeLabelId(periode)}. Syarat Ganti Meter otomatis terpenuhi.`
                        : 'Tidak ada mutasi ganti meter yang cocok dengan filter pencarian.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredList.map((m) => {
                    const isDataLengkap =
                      Boolean(m.noMeterBaru) && m.standAngkat !== null;

                    return (
                      <TableRow key={m.id} className="h-9">
                        <TableCell className="py-1.5 font-mono text-xs font-medium tabular-nums text-foreground">
                          {m.nolg}
                        </TableCell>
                        <TableCell className="max-w-44 truncate py-1.5 text-xs text-foreground">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="block truncate">
                                {m.namaPelanggan ?? '—'}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="text-xs">
                              {m.namaPelanggan ?? '—'}
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="py-1.5">
                          <Badge variant="gray-subtle" size="sm">
                            {m.alasan}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-1.5 font-mono text-xs text-muted-foreground">
                          {m.noMeterLama || '—'}
                        </TableCell>
                        <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums text-foreground">
                          {m.standAngkat !== null
                            ? formatAngkaId(m.standAngkat)
                            : '—'}
                        </TableCell>
                        <TableCell className="py-1.5 font-mono text-xs text-foreground">
                          {m.noMeterBaru ?? '—'}
                        </TableCell>
                        <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums text-foreground">
                          {formatAngkaId(m.standPasang)}
                        </TableCell>
                        <TableCell className="py-1.5 text-center">
                          <Badge
                            variant={
                              m.statusVerifikasi === 'APPROVED'
                                ? 'green-subtle'
                                : m.statusVerifikasi === 'REJECTED'
                                  ? 'red-subtle'
                                  : m.statusVerifikasi ===
                                      'DATA_METER_BELUM_LENGKAP'
                                    ? 'blue-subtle'
                                    : 'amber-subtle'
                            }
                            size="sm"
                          >
                            {m.statusVerifikasi === 'APPROVED'
                              ? 'Disetujui'
                              : m.statusVerifikasi === 'REJECTED'
                                ? 'Ditolak'
                                : m.statusVerifikasi ===
                                    'DATA_METER_BELUM_LENGKAP'
                                  ? 'Belum Lengkap'
                                  : 'Menunggu'}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-1.5 text-right">
                          {m.statusVerifikasi === 'PENDING' ? (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={actionLoading || !isDataLengkap}
                                title={
                                  !isDataLengkap
                                    ? 'No. Meter Baru dan Stand Angkat wajib lengkap sebelum disetujui'
                                    : undefined
                                }
                                onClick={() =>
                                  onVerifyStandAngkat(m.id, 'APPROVED')
                                }
                              >
                                <Check className="size-3 text-(--ds-green-700)" />
                                <span>Setujui</span>
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                disabled={actionLoading}
                                onClick={() =>
                                  onVerifyStandAngkat(m.id, 'REJECTED')
                                }
                              >
                                <X className="size-3 text-(--ds-red-700)" />
                                <span>Tolak</span>
                              </Button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </section>
    </TooltipProvider>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileCheck2,
  PlusCircle,
  Receipt,
  Search,
  Users,
} from 'lucide-react';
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
import { PageContainer } from '@/components/layout/page/PageContainer';
import {
  ClosingSmoothPanel,
  EnterpriseTransferProgress,
  PageSectionHeader,
  PeriodFilterBar,
  StatusFeedbackBanner,
} from '@/features/penagihan/closing/components/shared';
import { cn } from '@/lib/utils';
import {
  useCekSelisih,
  type FilterRekonsiliasiStatus,
} from '../hooks/use-cek-selisih';
import { formatAngkaId, formatPeriodeLabelId } from '../lib/closing-format';
import {
  exportCsvEnterprise,
  type EnterpriseTransferState,
} from '../lib/closing-transfer';
import { ClosingSubNavBar } from './ClosingSubNavBar';

export function CekSelisihPelanggan() {
  const {
    periode,
    daftarPeriode,
    setPeriode,
    data,
    loading,
    refreshing,
    feedback,
    setFeedback,
    searchRute,
    setSearchRute,
    filterStatus,
    setFilterStatus,
    filteredRutes,
    isMatch,
    loadCekSelisih,
  } = useCekSelisih();

  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  const isPraClosing = data?.modeAudit !== 'PASCA_CLOSING';
  const totalMaster = data?.ringkasan.totalMasterPelanggan ?? 0;
  const totalDpm = data?.ringkasan.totalDpmTarget ?? 0;
  const totalTerbaca = data?.ringkasan.totalTerbaca ?? 0;
  const totalDrd = data?.ringkasan.totalTerbitDrd ?? 0;
  const totalBelumBaca =
    data?.ringkasan.totalBelumTerbaca ?? Math.max(0, totalDpm - totalTerbaca);
  const totalSelisih = data?.ringkasan.totalSelisihUnbilled ?? 0;
  const totalSelisihMasterDpm = Math.abs(totalMaster - totalDpm);
  const isuPraClosing = [
    totalSelisihMasterDpm > 0
      ? `${formatAngkaId(totalSelisihMasterDpm)} SL selisih Master–DPM`
      : null,
    totalBelumBaca > 0
      ? `${formatAngkaId(totalBelumBaca)} target DPM belum terbaca`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const selisihRuteCount = (data?.ruteBreakdown ?? []).filter(
    (r) => r.status === 'SELISIH',
  ).length;
  const seimbangRuteCount = (data?.ruteBreakdown ?? []).filter(
    (r) => r.status === 'SEIMBANG',
  ).length;

  const handleExportRutesCsv = async () => {
    if (filteredRutes.length === 0) return;
    const filename = `rekonsiliasi-rute-${periode}.csv`;
    const startedAtMs = Date.now();
    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'download',
      phase: 'processing',
      title: `Mengekspor Audit Rekonsiliasi per Rute (${periode})`,
      fileName: filename,
      totalRows: filteredRutes.length,
      processedRows: 0,
      percent: 10,
      startedAtMs,
    });

    try {
      const { byteSize } = await exportCsvEnterprise({
        filename,
        headers: [
          'Kode Rute',
          'Nama Wilayah',
          'Master Periode',
          'Target DPM',
          'Terbaca',
          'Belum Baca',
          'Terbit DRD',
          'Selisih Master-DPM',
          'Status',
        ],
        rows: filteredRutes.map((r) => [
          r.ruteKode,
          r.namaRute,
          r.totalMasterPelanggan,
          r.totalDpmTarget,
          r.terbaca,
          r.belumTerbaca ?? Math.max(0, r.totalDpmTarget - r.terbaca),
          r.terbitDrd,
          r.selisihMasterDpm,
          r.status,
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
        title: 'Unduhan CSV Rekonsiliasi Rute Selesai',
        fileName: filename,
        fileSizeBytes: byteSize,
        totalRows: filteredRutes.length,
        processedRows: filteredRutes.length,
        successRows: filteredRutes.length,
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

  const handleExportUnbilledCsv = async () => {
    const rows = data?.daftarUnbilled ?? [];
    if (rows.length === 0) return;
    const filename = `daftar-unbilled-belum-baca-${periode}.csv`;
    await exportCsvEnterprise({
      filename,
      headers: [
        'NOLG',
        'Nama Pelanggan',
        'Rute',
        'Stand Awal',
        'Stand Akhir',
        'Pemakaian (m3)',
        'Status Verifikasi',
      ],
      rows: rows.map((u) => [
        u.nolg,
        u.nama,
        u.ruteKode,
        u.stml,
        u.stma,
        u.pakaiM3,
        u.statusVerifikasi,
      ]),
    });
    toast.success(`Berhasil mengunduh ${filename}`);
  };

  return (
    <PageContainer className="space-y-4">
      <PageSectionHeader
        title="3. Cek Selisih"
        description="Audit rekonsiliasi roster periode per rute: Master vs Target DPM vs Realisasi Baca vs Rekening DRD."
        badge={
          <Badge variant={isPraClosing ? 'blue-subtle' : 'gray-subtle'} size="md">
            {isPraClosing ? 'Mode Pra-Closing' : 'Mode Pasca-Closing'}
          </Badge>
        }
        actions={
          <PeriodFilterBar
            periode={periode}
            options={daftarPeriode}
            onPeriodeChange={setPeriode}
            onRefresh={loadCekSelisih}
            loading={loading || refreshing}
            label="Periode"
            extraActions={
              filteredRutes.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleExportRutesCsv()}
                  className="bg-card"
                >
                  <Download className="size-3.5" />
                  <span className="hidden sm:inline">Unduh Audit CSV</span>
                </Button>
              ) : undefined
            }
          />
        }
      />

      <ClosingSubNavBar />

      <ClosingSmoothPanel refreshing={refreshing}>
        <StatusFeedbackBanner
          feedback={feedback}
          onDismiss={() => setFeedback(null)}
        />

        {transfer && (
          <EnterpriseTransferProgress
            transfer={transfer}
            onDismiss={() => setTransfer(null)}
          />
        )}

        {/* Strip Telemetri 4 Pilar (Geist Hairline) */}
        <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="space-y-1 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                1. Master Pelanggan Aktif
              </span>
              <Users className="size-3.5 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading ? '—' : formatAngkaId(totalMaster)}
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
                2. Target DPM ({periode})
              </span>
              <ClipboardList className="size-3.5 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading ? '—' : formatAngkaId(totalDpm)}
              </span>
              <span className="text-xs text-muted-foreground">SL</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {totalMaster === totalDpm
                ? 'Sinkron 100% dengan roster Master periode'
                : `Selisih ${formatAngkaId(Math.abs(totalMaster - totalDpm))} SL dari Master`}
            </p>
          </div>

          <div className="space-y-1 border-border px-4 py-3 sm:border-t lg:border-t-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                3. Realisasi Terbaca
              </span>
              <FileCheck2 className="size-3.5 text-(--ds-blue-700)" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading ? '—' : formatAngkaId(totalTerbaca)}
              </span>
              <span className="text-xs text-muted-foreground">SL</span>
            </div>
            <p
              className={cn(
                'text-[11px]',
                totalBelumBaca > 0
                  ? 'font-medium text-(--ds-amber-900)'
                  : 'text-(--ds-green-900)',
              )}
            >
              {loading
                ? '...'
                : totalBelumBaca > 0
                  ? `${formatAngkaId(totalBelumBaca)} SL belum tercatat`
                  : '100% target DPM sudah terbaca'}
            </p>
          </div>

          <div className="space-y-1 border-border px-4 py-3 sm:border-t sm:border-l lg:border-t-0 lg:border-l-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                4. Rekening DRD Resmi
              </span>
              <Receipt className="size-3.5 text-(--ds-green-700)" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading ? '—' : formatAngkaId(totalDrd)}
              </span>
              <span className="text-xs text-muted-foreground">SL</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {isPraClosing
                ? 'Terbit otomatis saat Kunci Buku (Tab 5)'
                : totalDrd === totalTerbaca
                  ? '100% bacaan telah terbit DRD'
                  : `Selisih ${formatAngkaId(Math.abs(totalTerbaca - totalDrd))} SL`}
            </p>
          </div>
        </div>

        {/* Banner Ringkas Status Rekonsiliasi + Tombol Tindak Lanjut */}
        {!loading && (
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3',
              isMatch
                ? 'border-(--ds-green-400) bg-(--ds-green-100) text-(--ds-green-900)'
                : 'border-(--ds-amber-400) bg-(--ds-amber-100) text-(--ds-amber-900)',
            )}
          >
            <div className="flex items-start gap-2.5">
              {isMatch ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-(--ds-green-700)" />
              ) : (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-(--ds-amber-700)" />
              )}
              <div className="text-xs">
                <p className="font-semibold">
                  {isMatch
                    ? isPraClosing
                      ? `100% Rute Seimbang — Siap Lanjut ke 4. Perbandingan & 5. Tutup Bulan`
                      : `Rekonsiliasi 4 Pilar Seimbang 100% (0 Unbilled)`
                    : isPraClosing
                      ? `Perlu rekonsiliasi: ${isuPraClosing}`
                      : `Ditemukan selisih ${formatAngkaId(totalSelisih)} SL antara bacaan dan rekening DRD`}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {isMatch
                    ? `Seluruh ${formatAngkaId(totalMaster)} pelanggan dalam roster periode ${formatPeriodeLabelId(periode)} telah selaras tanpa selisih.`
                    : isPraClosing
                      ? totalBelumBaca > 0
                        ? 'Lengkapi bacaan untuk pelanggan yang memang tercantum pada DPM. Selisih Master–DPM harus direkonsiliasi terpisah.'
                        : 'Semua target DPM sudah terbaca. Selisih yang tersisa ada pada roster Master–DPM; periksa status dan nomor pelanggan.'
                      : 'Periksa daftar pelanggan unbilled pada tabel rincian di bagian bawah halaman ini.'}
                </p>
              </div>
            </div>

            {!isMatch && isPraClosing && totalBelumBaca > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button asChild variant="outline" size="xs" className="bg-card">
                  <Link href="/tools-tutup/pbpk">
                    <span>Input Stand PBPK</span>
                    <ExternalLink className="size-3" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="xs" className="bg-card">
                  <Link href="/meter/hitung-rata-rata">
                    <Calculator className="size-3" />
                    <span>Rata-Rata</span>
                  </Link>
                </Button>
                <Button asChild variant="outline" size="xs" className="bg-card">
                  <Link href="/pelanggan/manual-add">
                    <PlusCircle className="size-3" />
                    <span>Manual ADD</span>
                  </Link>
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Tabel Rekonsiliasi Rute Compact */}
        <Card className="overflow-hidden border-border p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-(--ds-gray-100)/60 px-4 py-3">
            <div>
              <h2 className="text-xs font-semibold text-foreground sm:text-sm">
                Rekonsiliasi per Rute Pembacaan ({filteredRutes.length} Rute)
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Perbandingan target pelanggan aktif terhadap realisasi baca di
                masing-masing rute.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-md border border-border bg-card p-0.5 text-xs">
                {(
                  [
                    {
                      id: 'SEMUA',
                      label: `Semua (${data?.ruteBreakdown.length ?? 0})`,
                    },
                    {
                      id: 'SELISIH',
                      label: `Selisih (${selisihRuteCount})`,
                    },
                    {
                      id: 'SEIMBANG',
                      label: `Seimbang (${seimbangRuteCount})`,
                    },
                  ] as { id: FilterRekonsiliasiStatus; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterStatus(tab.id)}
                    className={cn(
                      'cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium tabular-nums transition-colors',
                      filterStatus === tab.id
                        ? 'bg-(--ds-gray-200) font-semibold text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-48">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  size="sm"
                  value={searchRute}
                  onChange={(e) => setSearchRute(e.target.value)}
                  placeholder="Cari rute (CD104)..."
                  className="h-7.5 bg-card pl-8 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <div className="max-h-105 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-(--ds-gray-100)/45 hover:bg-(--ds-gray-100)/45">
                  <TableHead className="h-8 text-[11px]">Rute</TableHead>
                  <TableHead className="h-8 text-[11px]">Wilayah</TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Master Periode
                  </TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Target DPM
                  </TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Terbaca
                  </TableHead>
                  <TableHead className="h-8 w-28 text-[11px]">
                    Cakupan
                  </TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Belum Baca
                  </TableHead>
                  <TableHead className="h-8 text-right text-[11px]">
                    Terbit DRD
                  </TableHead>
                  <TableHead className="h-8 text-center text-[11px]">
                    Status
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
                      Memuat rekonsiliasi per rute...
                    </TableCell>
                  </TableRow>
                ) : filteredRutes.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      Tidak ada rute yang cocok dengan filter pencarian.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRutes.map((r) => {
                    const belum =
                      r.belumTerbaca ??
                      Math.max(0, r.totalDpmTarget - r.terbaca);
                    const pct =
                      r.totalDpmTarget > 0
                        ? Math.min(
                            100,
                            Math.round((r.terbaca / r.totalDpmTarget) * 100),
                          )
                        : 100;
                    const statusLabel = isPraClosing
                      ? [
                          r.selisihMasterDpm > 0
                            ? `Master–DPM ${formatAngkaId(r.selisihMasterDpm)}`
                            : null,
                          belum > 0
                            ? `Belum baca ${formatAngkaId(belum)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Seimbang'
                      : r.status === 'SEIMBANG'
                        ? 'Seimbang'
                        : `Selisih ${formatAngkaId(r.selisih)}`;
                    return (
                      <TableRow key={r.ruteKode} className="h-8.5">
                        <TableCell className="py-1.5 font-mono text-xs font-medium text-foreground">
                          {r.ruteKode}
                        </TableCell>
                        <TableCell className="max-w-52 truncate py-1.5 text-xs text-muted-foreground">
                          {r.namaRute}
                        </TableCell>
                        <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums text-foreground">
                          {formatAngkaId(r.totalMasterPelanggan)}
                        </TableCell>
                        <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums text-foreground">
                          {formatAngkaId(r.totalDpmTarget)}
                        </TableCell>
                        <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums text-(--ds-blue-900)">
                          {formatAngkaId(r.terbaca)}
                        </TableCell>
                        <TableCell className="py-1.5">
                          <div className="flex items-center gap-1.5">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-(--ds-gray-200)">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all',
                                  pct >= 100
                                    ? 'bg-(--ds-green-700)'
                                    : 'bg-(--ds-amber-700)',
                                )}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                              {pct}%
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums">
                          <span
                            className={cn(
                              belum > 0
                                ? 'font-semibold text-(--ds-amber-900)'
                                : 'text-muted-foreground',
                            )}
                          >
                            {formatAngkaId(belum)}
                          </span>
                        </TableCell>
                        <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums text-(--ds-green-900)">
                          {isPraClosing && r.terbitDrd === 0
                            ? '—'
                            : formatAngkaId(r.terbitDrd)}
                        </TableCell>
                        <TableCell className="py-1.5 text-center">
                          <Badge
                            variant={
                              r.status === 'SEIMBANG'
                                ? 'green-subtle'
                                : 'amber-subtle'
                            }
                            size="sm"
                          >
                            {r.status === 'SEIMBANG'
                              ? 'Seimbang'
                              : statusLabel}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* Tabel Drilldown Sampel Pelanggan Belum Baca / Unbilled */}
        {data && data.daftarUnbilled.length > 0 && (
          <Card className="overflow-hidden border-border p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-(--ds-gray-100)/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-3.5 shrink-0 text-(--ds-amber-700)" />
                <h3 className="text-xs font-semibold text-foreground sm:text-sm">
                  {isPraClosing
                    ? `Sampel Pelanggan Belum Tercatat di DPM (${data.daftarUnbilled.length} dari ${formatAngkaId(totalBelumBaca)} SL)`
                    : `Daftar Pelanggan Unbilled (${data.daftarUnbilled.length} SL)`}
                </h3>
              </div>

              <Button
                type="button"
                variant="outline"
                size="xs"
                className="bg-card"
                onClick={() => void handleExportUnbilledCsv()}
              >
                <Download className="size-3" />
                <span>Unduh CSV Sampel</span>
              </Button>
            </div>

            <div className="max-h-80 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-(--ds-gray-100)/45 hover:bg-(--ds-gray-100)/45">
                    <TableHead className="h-8 text-[11px]">NOLG</TableHead>
                    <TableHead className="h-8 text-[11px]">
                      Nama Pelanggan
                    </TableHead>
                    <TableHead className="h-8 text-[11px]">Rute</TableHead>
                    <TableHead className="h-8 text-right text-[11px]">
                      Stand Awal
                    </TableHead>
                    <TableHead className="h-8 text-right text-[11px]">
                      Stand Akhir
                    </TableHead>
                    <TableHead className="h-8 text-right text-[11px]">
                      Pemakaian
                    </TableHead>
                    <TableHead className="h-8 text-[11px]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.daftarUnbilled.map((u) => (
                    <TableRow key={u.nolg} className="h-8.5">
                      <TableCell className="py-1.5 font-mono text-xs font-medium text-foreground">
                        {u.nolg}
                      </TableCell>
                      <TableCell className="max-w-56 truncate py-1.5 text-xs text-foreground">
                        {u.nama}
                      </TableCell>
                      <TableCell className="py-1.5 font-mono text-xs text-muted-foreground">
                        {u.ruteKode}
                      </TableCell>
                      <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums">
                        {formatAngkaId(u.stml)}
                      </TableCell>
                      <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums">
                        {u.statusVerifikasi.includes('BELUM')
                          ? '—'
                          : formatAngkaId(u.stma)}
                      </TableCell>
                      <TableCell className="py-1.5 text-right font-mono text-xs tabular-nums">
                        {u.statusVerifikasi.includes('BELUM')
                          ? '—'
                          : `${formatAngkaId(u.pakaiM3)} m³`}
                      </TableCell>
                      <TableCell className="py-1.5">
                        <Badge
                          variant={
                            u.statusVerifikasi === 'PBPK_BELUM_BACA'
                              ? 'blue-subtle'
                              : 'amber-subtle'
                          }
                          size="sm"
                        >
                          {u.statusVerifikasi === 'PBPK_BELUM_BACA'
                            ? 'PBPK Belum Stand'
                            : u.statusVerifikasi === 'BELUM_DICATAT'
                              ? 'Belum Dicatat'
                              : u.statusVerifikasi}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}
      </ClosingSmoothPanel>
    </PageContainer>
  );
}

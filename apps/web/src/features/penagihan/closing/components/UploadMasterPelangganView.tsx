'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  Lock,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { invalidateClosingCaches } from '../lib/closing-cache';
import { formatAngkaId, formatPeriodeLabelId } from '../lib/closing-format';
import {
  detectCsvTextMetadata,
  exportCsvEnterprise,
  postJsonWithProgress,
  readTextFileWithProgress,
  type EnterpriseTransferState,
  type InspectedFileMetadata,
} from '../lib/closing-transfer';
import {
  EnterpriseFileDropzone,
  EnterpriseTransferProgress,
  notifyFeedbackToast,
  StatusFeedbackBanner,
  type FeedbackNotice,
} from './shared';

interface PreviewResult {
  periode: string;
  periodeTarget: string;
  mode: 'PRATINJAU' | 'DIKONFIRMASI';
  totalPel: number;
  totalAktifPel: number;
  tutupanPs: number;
  tambah: number;
  kurang: number;
  perubahanStatus: number;
  duplikat: number;
  daftarTidakAdaDiPel: Array<{
    nolg: string;
    nama: string;
    alamat: string;
    status: string;
  }>;
  daftarTargetPel?: Array<{
    nolg: string;
    nama: string;
    alamat: string;
    ruteKode: string | null;
    noUrutRute: number;
    statusTarget: string;
  }>;
  message: string;
}

export interface UploadMasterPelangganViewProps {
  periode?: string;
  isSourceLocked: boolean;
  isConfirmedForNext?: boolean;
  highlighted?: boolean;
  embeddedInConsole?: boolean;
  onConfirmed?: () => void | Promise<void>;
}

export function UploadMasterPelangganView({
  periode: periodeProp,
  isSourceLocked,
  isConfirmedForNext = false,
  highlighted = false,
  embeddedInConsole = false,
  onConfirmed,
}: UploadMasterPelangganViewProps) {
  const sectionRef = React.useRef<HTMLDivElement | null>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  const [localPeriode, setLocalPeriode] = React.useState(periodeProp ?? '202611');
  const effectivePeriode = periodeProp ?? localPeriode;

  const [csvText, setCsvText] = React.useState('');
  const [fileMeta, setFileMeta] = React.useState<InspectedFileMetadata | null>(
    null,
  );
  const [preview, setPreview] = React.useState<PreviewResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const feedback: FeedbackNotice | null = null;
  const setFeedback = React.useCallback((notice: FeedbackNotice | null) => {
    notifyFeedbackToast(notice);
  }, []);

  const [userExpandedOverride, setUserExpandedOverride] = React.useState<
    boolean | null
  >(null);
  const isExpanded =
    userExpandedOverride ??
    (!embeddedInConsole ||
      isSourceLocked ||
      highlighted ||
      Boolean(preview) ||
      Boolean(fileMeta));
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [confirmPhrase, setConfirmPhrase] = React.useState('');
  const [targetListOpen, setTargetListOpen] = React.useState(false);
  const [targetSearch, setTargetSearch] = React.useState('');
  const [targetVisibleCount, setTargetVisibleCount] = React.useState(100);
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  // Sinkronkan dan bersihkan pratinjau lama bila periode konsol berubah agar tidak terjadi salah periode
  const prevPeriodeRef = React.useRef(effectivePeriode);
  React.useEffect(() => {
    if (prevPeriodeRef.current !== effectivePeriode) {
      prevPeriodeRef.current = effectivePeriode;
      abortControllerRef.current?.abort();
      setCsvText('');
      setFileMeta(null);
      setPreview(null);
      setFeedback(null);
      setTransfer(null);
      setConfirmPhrase('');
      setConfirmOpen(false);
      setUserExpandedOverride(null);
    }
  }, [effectivePeriode]);

  // Gulir ke panel bila navigasi menyorot upload-master-pelanggan
  React.useEffect(() => {
    if (highlighted && sectionRef.current) {
      sectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlighted]);

  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleFileSelected = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.txt')) {
      toast.error('Gunakan berkas CSV / TXT resmi untuk Master PEL.');
      return;
    }

    const startedAtMs = Date.now();
    setFeedback(null);
    setPreview(null);
    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'upload',
      phase: 'validating',
      title: 'Membaca & Memeriksa Struktur CSV PEL',
      description: 'Memvalidasi karakter UTF-8, baris pelanggan, dan pemisah kolom.',
      fileName: file.name,
      fileSizeBytes: file.size,
      percent: 5,
      startedAtMs,
    });

    try {
      const text = await readTextFileWithProgress(file, (_loaded, _total, pct) => {
        setTransfer((prev) =>
          prev
            ? {
                ...prev,
                percent: Math.max(8, pct),
                statusDetail: `Membaca berkas lokal (${pct}%)...`,
              }
            : null,
        );
      });

      const meta = detectCsvTextMetadata(text, file);
      if (meta.rowCount === 0) {
        throw new Error('Berkas CSV kosong atau tidak memiliki baris data pelanggan.');
      }

      setCsvText(text);
      setFileMeta(meta);
      setUserExpandedOverride(true);
      setTransfer({
        isActive: true,
        mode: 'inline',
        kind: 'upload',
        phase: 'completed',
        title: 'Berkas PEL Siap Direkonsiliasi',
        fileName: meta.name,
        fileSizeBytes: meta.sizeBytes,
        totalRows: meta.rowCount,
        processedRows: meta.rowCount,
        successRows: meta.rowCount,
        percent: 100,
        statusDetail: `Terdeteksi ${formatAngkaId(meta.rowCount)} baris data pelanggan · Klik "Pratinjau Rekonsiliasi" untuk membandingkan dengan Master.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membaca berkas PEL.';
      setCsvText('');
      setFileMeta(null);
      setTransfer({
        isActive: true,
        mode: 'inline',
        kind: 'upload',
        phase: 'failed',
        title: 'Gagal Membaca Berkas PEL',
        fileName: file.name,
        fileSizeBytes: file.size,
        percent: 0,
        statusDetail: message,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.error(message);
    }
  };

  const clearFile = () => {
    abortControllerRef.current?.abort();
    setCsvText('');
    setFileMeta(null);
    setPreview(null);
    setFeedback(null);
    setTransfer(null);
    setConfirmPhrase('');
  };

  const handleCancelTransfer = () => {
    if (!abortControllerRef.current) return;
    setTransfer((prev) => (prev ? { ...prev, isCancelling: true } : null));
    abortControllerRef.current.abort();
  };

  const postUpload = async (konfirmasi: boolean) => {
    if (!csvText) {
      toast.error('Pilih berkas CSV PEL terlebih dahulu.');
      return;
    }
    if (!/^\d{6}$/.test(effectivePeriode)) {
      toast.error('Kode periode THBL harus 6 digit angka (contoh: 202611).');
      return;
    }
    if (konfirmasi && !isSourceLocked) {
      toast.error(
        'Tutup dan kunci buku periode sumber terlebih dahulu sebelum menerapkan PEL.',
      );
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const startedAtMs = Date.now();
    const estimatedRows = preview?.totalPel ?? fileMeta?.rowCount ?? 0;

    setLoading(true);
    setFeedback(null);
    setTransfer({
      isActive: true,
      mode: konfirmasi ? 'modal' : 'inline',
      kind: 'import',
      phase: 'uploading',
      title: konfirmasi
        ? `Menerapkan Master Pelanggan PEL (${effectivePeriode})`
        : `Menganalisis Pratinjau Rekonsiliasi PEL (${effectivePeriode})`,
      description: konfirmasi
        ? 'Memperbarui master pelanggan secara atomik dan menyiapkan target DPM bulan berikutnya.'
        : 'Membandingkan seluruh NOLG berkas PEL terhadap database master tanpa mengubah data.',
      fileName: fileMeta?.name,
      fileSizeBytes: fileMeta?.sizeBytes,
      totalRows: estimatedRows,
      processedRows: 0,
      percent: 10,
      statusDetail: 'Mengunggah berkas CSV PEL ke server...',
      startedAtMs,
      canCancel: !konfirmasi,
    });

    try {
      const json = await postJsonWithProgress<{
        success: boolean;
        data: PreviewResult;
        error?: string;
      }>(
        '/api/closing/upload-master-pelanggan',
        { periode: effectivePeriode, csvText, konfirmasi },
        {
          signal: controller.signal,
          fallbackError: 'Gagal memproses master PEL.',
          onUploadProgress: (_loaded, _total, uploadPct) => {
            const mappedPct = Math.min(58, Math.max(12, Math.round(uploadPct * 0.58)));
            setTransfer((prev) =>
              prev
                ? {
                    ...prev,
                    phase: 'uploading',
                    percent: mappedPct,
                    statusDetail: `Mengirim payload CSV ke server (${uploadPct}%)...`,
                  }
                : null,
            );
          },
          onServerProcessing: () => {
            setTransfer((prev) =>
              prev
                ? {
                    ...prev,
                    phase: 'processing',
                    percent: 74,
                    canCancel: false,
                    statusDetail: konfirmasi
                      ? `Menjalankan transaksi database pada ${formatAngkaId(estimatedRows)} rekening PEL...`
                      : `Mencocokkan ${formatAngkaId(estimatedRows)} rekening PEL terhadap roster Master...`,
                  }
                : null,
            );
          },
        },
      );

      const result = json.data;
      setPreview((current) => ({
        ...result,
        daftarTargetPel: result.daftarTargetPel ?? current?.daftarTargetPel,
      }));

      const totalDiff = result.tambah + result.kurang + result.perubahanStatus;

      if (konfirmasi) {
        invalidateClosingCaches();
        await onConfirmed?.();
        setConfirmPhrase('');
        setTransfer({
          isActive: true,
          mode: 'modal',
          kind: 'import',
          phase: 'completed',
          title: `Master PEL ${result.periodeTarget} Berhasil Diterapkan`,
          description:
            'Roster master pelanggan telah selaras dan siap digunakan untuk membuka jadwal DPM bulan baru.',
          fileName: fileMeta?.name,
          fileSizeBytes: fileMeta?.sizeBytes,
          totalRows: result.totalPel,
          processedRows: result.totalPel,
          successRows: result.totalPel,
          warningRows: result.kurang,
          failedRows: 0,
          percent: 100,
          statusDetail: result.message,
          startedAtMs,
          completedAtMs: Date.now(),
        });
        setFeedback({
          type: 'success',
          title: `Master PEL Dikonfirmasi untuk Periode ${result.periodeTarget}`,
          message: result.message,
          nextAction: `Klik tombol "Buka Jadwal ${formatPeriodeLabelId(result.periodeTarget)}" pada panel Siklus Baru di bawah.`,
        });
      } else {
        setTransfer({
          isActive: true,
          mode: 'inline',
          kind: 'import',
          phase: 'completed',
          title: `Pratinjau PEL Selesai · Target ${result.periodeTarget}`,
          fileName: fileMeta?.name,
          fileSizeBytes: fileMeta?.sizeBytes,
          totalRows: result.totalPel,
          processedRows: result.totalPel,
          successRows: result.totalAktifPel,
          warningRows: totalDiff,
          failedRows: 0,
          percent: 100,
          statusDetail: result.message,
          startedAtMs,
          completedAtMs: Date.now(),
        });
      }

      toast.success(
        konfirmasi
          ? `Master PEL ${result.periodeTarget} berhasil diterapkan.`
          : `Pratinjau selesai: ${formatAngkaId(result.totalPel)} rekening PEL dipetakan.`,
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setTransfer({
          isActive: true,
          mode: 'inline',
          kind: 'import',
          phase: 'cancelled',
          title: 'Pratinjau PEL Dibatalkan',
          percent: 0,
          statusDetail: 'Permintaan dihentikan oleh operator. Tidak ada perubahan data.',
          startedAtMs,
          completedAtMs: Date.now(),
        });
        return;
      }

      const message =
        error instanceof Error ? error.message : 'Gagal memproses master PEL.';
      toast.error(message);

      setTransfer({
        isActive: true,
        mode: konfirmasi ? 'modal' : 'inline',
        kind: 'import',
        phase: 'failed',
        title: konfirmasi
          ? 'Penerapan Master PEL Gagal'
          : 'Pratinjau Rekonsiliasi PEL Gagal',
        fileName: fileMeta?.name,
        fileSizeBytes: fileMeta?.sizeBytes,
        totalRows: estimatedRows,
        processedRows: 0,
        failedRows: estimatedRows || 1,
        percent: 0,
        statusDetail: message,
        errorHint:
          'Pastikan THBL pada berkas PEL sesuai periode kerja dan seluruh kode golongan tarif sudah terdaftar di Master Tarif.',
        startedAtMs,
        completedAtMs: Date.now(),
      });
    } finally {
      setLoading(false);
    }
  };

  const requiredConfirmPhrase = preview?.kurang
    ? `TERAPKAN ${effectivePeriode} NONAKTIFKAN ${preview.kurang}`
    : `TERAPKAN ${effectivePeriode}`;
  const canConfirm = confirmPhrase.trim() === requiredConfirmPhrase;

  const filteredTargetRows = React.useMemo(() => {
    const query = targetSearch.trim().toLocaleLowerCase('id-ID');
    const rows = preview?.daftarTargetPel ?? [];
    if (!query) return rows;
    return rows.filter((row) =>
      [row.nolg, row.nama, row.alamat, row.ruteKode ?? '', row.statusTarget]
        .join(' ')
        .toLocaleLowerCase('id-ID')
        .includes(query),
    );
  }, [preview, targetSearch]);

  const handleDownloadTargetCsv = async () => {
    const rows = preview?.daftarTargetPel;
    if (!rows || rows.length === 0) return;

    const targetCode = preview?.periodeTarget ?? effectivePeriode;
    const outName = `target-pel-${targetCode}.csv`;
    const startedAtMs = Date.now();

    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'download',
      phase: 'processing',
      title: `Mengekspor Daftar Target PEL ${targetCode}`,
      fileName: outName,
      totalRows: rows.length,
      processedRows: 0,
      percent: 5,
      startedAtMs,
    });

    try {
      const { byteSize } = await exportCsvEnterprise({
        filename: outName,
        headers: ['NOLG', 'Nama', 'Alamat', 'Rute', 'Urutan', 'Status Target'],
        rows: rows.map((row) => [
          row.nolg,
          row.nama,
          row.alamat,
          row.ruteKode ?? '',
          row.noUrutRute,
          row.statusTarget,
        ]),
        onProgress: (processed, total, pct) => {
          setTransfer((prev) =>
            prev
              ? {
                  ...prev,
                  processedRows: processed,
                  percent: pct,
                  statusDetail: `Menyusun baris CSV (${formatAngkaId(processed)} / ${formatAngkaId(total)})...`,
                }
              : null,
          );
        },
      });

      setTransfer({
        isActive: true,
        mode: 'inline',
        kind: 'download',
        phase: 'completed',
        title: `Unduhan CSV Target PEL Selesai`,
        fileName: outName,
        fileSizeBytes: byteSize,
        totalRows: rows.length,
        processedRows: rows.length,
        successRows: rows.length,
        percent: 100,
        statusDetail: `${formatAngkaId(rows.length)} baris target PEL berhasil diunduh ke perangkat Anda.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.success(`Berhasil mengunduh ${outName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor CSV.');
    }
  };

  const handleDownloadDiffCsv = async () => {
    const rows = preview?.daftarTidakAdaDiPel;
    if (!rows || rows.length === 0) return;

    const targetCode = preview?.periodeTarget ?? effectivePeriode;
    const outName = `selisih-nonaktif-pel-${targetCode}.csv`;
    await exportCsvEnterprise({
      filename: outName,
      headers: ['NOLG', 'Nama', 'Alamat', 'Status Master Sebelumnya'],
      rows: rows.map((r) => [r.nolg, r.nama, r.alamat, r.status]),
    });
    toast.success(`Berhasil mengunduh ${outName}`);
  };

  const totalSelisihMaster = preview
    ? preview.tambah + preview.kurang + preview.perubahanStatus
    : 0;
  const isConfirmedState =
    preview?.mode === 'DIKONFIRMASI' || isConfirmedForNext;

  return (
    <div ref={sectionRef} className="space-y-3">
      <Card
        className={cn(
          'overflow-hidden border p-0 transition-colors',
          highlighted && 'ring-1 ring-foreground/35',
          isConfirmedState
            ? 'border-(--ds-green-400)'
            : isSourceLocked
              ? 'border-(--ds-blue-400)'
              : 'border-border',
        )}
      >
        {/* Header Bar Ringkas Satu Tema dengan Control Plane */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-(--ds-gray-100)/60 px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Database className="size-3.5 shrink-0 text-foreground" />
              <h2 className="text-xs font-semibold text-foreground sm:text-sm">
                Rekonsiliasi Master Pelanggan PEL (Carry-Forward N+1)
              </h2>
              <Badge variant="gray-subtle" size="sm" className="font-mono">
                THBL {effectivePeriode}
              </Badge>
              <Badge
                variant={
                  isConfirmedState
                    ? 'green-subtle'
                    : isSourceLocked
                      ? 'blue-subtle'
                      : 'amber-subtle'
                }
                size="sm"
              >
                {isConfirmedState ? (
                  <>
                    <CheckCircle2 className="size-3" />
                    <span>PEL Dikonfirmasi</span>
                  </>
                ) : isSourceLocked ? (
                  <>
                    <Sparkles className="size-3" />
                    <span>Siap Terapkan PEL</span>
                  </>
                ) : (
                  <>
                    <Lock className="size-3" />
                    <span>Mode Pratinjau Pra-Closing</span>
                  </>
                )}
              </Badge>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Setelah buku periode {formatPeriodeLabelId(effectivePeriode)} terkunci,
              berkas PEL menjadi acuan resmi target DPM &amp; tagihan N+1. Anda
              tetap dapat melakukan pratinjau selisih kapan saja.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!embeddedInConsole && periodeProp === undefined && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">THBL</span>
                <Input
                  value={localPeriode}
                  onChange={(e) => setLocalPeriode(e.target.value)}
                  className="h-7.5 w-24 bg-card font-mono text-xs"
                  inputMode="numeric"
                  maxLength={6}
                  disabled={loading}
                />
              </div>
            )}

            {embeddedInConsole && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setUserExpandedOverride(!isExpanded)}
                aria-expanded={isExpanded}
                className="bg-card"
              >
                <span>{isExpanded ? 'Ringkas Panel' : 'Buka Rekonsiliasi PEL'}</span>
                <ChevronDown
                  className={cn(
                    'size-3.5 transition-transform duration-150',
                    isExpanded && 'rotate-180',
                  )}
                />
              </Button>
            )}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="pel-workbench-body"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="space-y-3.5 p-4">
                <StatusFeedbackBanner
                  feedback={feedback}
                  onDismiss={() => setFeedback(null)}
                />

                {/* Strip Telemetri 4 Pilar Geist Hairline (Seragam dengan Konsol) */}
                <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
                  <div className="space-y-1 px-3.5 py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Rekening PEL
                      </span>
                      <FileSpreadsheet className="size-3.5 text-muted-foreground" />
                    </div>
                    <div className="flex items-baseline gap-1 font-mono tabular-nums">
                      <span className="text-base font-semibold text-foreground">
                        {preview
                          ? formatAngkaId(preview.totalPel)
                          : fileMeta
                            ? formatAngkaId(fileMeta.rowCount)
                            : '—'}
                      </span>
                      <span className="text-xs text-muted-foreground">SL</span>
                    </div>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {fileMeta
                        ? `${fileMeta.name} (${fileMeta.sizeFormatted})`
                        : 'Belum ada berkas CSV dipilih'}
                    </p>
                  </div>

                  <div className="space-y-1 border-border px-3.5 py-2.5 sm:border-l lg:border-l-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Pelanggan Aktif PEL
                      </span>
                      <Users className="size-3.5 text-(--ds-green-700)" />
                    </div>
                    <div className="flex items-baseline gap-1 font-mono tabular-nums">
                      <span className="text-base font-semibold text-foreground">
                        {preview ? formatAngkaId(preview.totalAktifPel) : '—'}
                      </span>
                      <span className="text-xs text-muted-foreground">SL</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {preview
                        ? `Target periode ${preview.periodeTarget}`
                        : 'Baseline aktif roster N+1'}
                    </p>
                  </div>

                  <div className="space-y-1 border-border px-3.5 py-2.5 sm:border-t lg:border-t-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Tutupan PS
                      </span>
                      <AlertTriangle className="size-3.5 text-(--ds-amber-700)" />
                    </div>
                    <div className="flex items-baseline gap-1 font-mono tabular-nums">
                      <span className="text-base font-semibold text-foreground">
                        {preview ? formatAngkaId(preview.tutupanPs) : '—'}
                      </span>
                      <span className="text-xs text-muted-foreground">SL</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Tetap masuk DPM &amp; ditagih N+1
                    </p>
                  </div>

                  <div className="space-y-1 border-border px-3.5 py-2.5 sm:border-t sm:border-l lg:border-t-0 lg:border-l-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Selisih vs Master
                      </span>
                      <Database className="size-3.5 text-(--ds-blue-700)" />
                    </div>
                    <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                      <span className="text-base font-semibold text-foreground">
                        {preview ? formatAngkaId(totalSelisihMaster) : '—'}
                      </span>
                      <span className="text-xs text-muted-foreground">SL</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {preview
                        ? `+${formatAngkaId(preview.tambah)} baru · -${formatAngkaId(preview.kurang)} nonaktif · ~${formatAngkaId(preview.perubahanStatus)} status`
                        : 'Tambah, nonaktif, & ubah status'}
                    </p>
                  </div>
                </div>

                {/* Dropzone Enterprise + Tombol Pratinjau & Konfirmasi */}
                <EnterpriseFileDropzone
                  compact
                  accept=".csv,.txt,text/csv"
                  label="Unggah Berkas Master Pelanggan PEL"
                  hint={`Tarik & lepas CSV PEL periode ${effectivePeriode} (pemisah titik koma ';'), atau klik Pilih Berkas`}
                  disabled={loading}
                  fileMeta={fileMeta}
                  onFileSelected={handleFileSelected}
                  onClear={clearFile}
                  extraActions={
                    <Button
                      type="button"
                      size="sm"
                      variant={preview ? 'outline' : 'default'}
                      onClick={() => void postUpload(false)}
                      disabled={loading || !csvText}
                    >
                      {loading && transfer?.mode === 'inline' ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Eye className="size-3.5" />
                      )}
                      <span>Pratinjau Rekonsiliasi</span>
                    </Button>
                  }
                />

                {/* Panel Progres Inline (Saat Baca Berkas / Pratinjau / Unduh CSV) */}
                {transfer?.mode === 'inline' && (
                  <EnterpriseTransferProgress
                    transfer={transfer}
                    onCancel={handleCancelTransfer}
                    onDismiss={() => setTransfer(null)}
                  />
                )}

                {/* Ringkasan Hasil Rekonsiliasi & Aksi Tindak Lanjut */}
                {preview && (
                  <div
                    className={cn(
                      'flex flex-col justify-between gap-3 rounded-lg border px-3.5 py-3 sm:flex-row sm:items-center',
                      preview.mode === 'DIKONFIRMASI'
                        ? 'border-(--ds-green-400) bg-(--ds-green-100)'
                        : totalSelisihMaster > 0
                          ? 'border-(--ds-amber-400) bg-(--ds-amber-100)'
                          : 'border-(--ds-blue-400) bg-(--ds-blue-100)',
                    )}
                  >
                    <div className="min-w-0 space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {preview.mode === 'DIKONFIRMASI'
                            ? `Master PEL ${preview.periodeTarget} Telah Diterapkan`
                            : `Hasil Pratinjau Rekonsiliasi · Target ${preview.periodeTarget}`}
                        </span>
                        {preview.duplikat > 0 && (
                          <Badge variant="amber-subtle" size="sm" className="font-mono">
                            {formatAngkaId(preview.duplikat)} duplikat digabung
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        {preview.message}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {preview.daftarTargetPel && preview.daftarTargetPel.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="bg-card"
                          onClick={() => setTargetListOpen(true)}
                        >
                          <Users className="size-3.5" />
                          <span>
                            Tinjau {formatAngkaId(preview.totalPel)} Target PEL
                          </span>
                        </Button>
                      )}

                      {preview.daftarTidakAdaDiPel.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="bg-card"
                          onClick={() => void handleDownloadDiffCsv()}
                        >
                          <Download className="size-3.5" />
                          <span>
                            Unduh Nonaktif ({formatAngkaId(preview.kurang)})
                          </span>
                        </Button>
                      )}

                      {preview.mode === 'PRATINJAU' ? (
                        isSourceLocked ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setConfirmPhrase('');
                              setConfirmOpen(true);
                            }}
                            disabled={loading}
                          >
                            <CheckCircle2 className="size-3.5" />
                            <span>Konfirmasi &amp; Terapkan PEL</span>
                          </Button>
                        ) : (
                          <Badge variant="gray-subtle" size="md">
                            <Lock className="size-3" />
                            <span>Terapkan dibuka usai Kunci Buku</span>
                          </Badge>
                        )
                      ) : (
                        <Badge variant="green-subtle" size="md" className="font-mono">
                          <CheckCircle2 className="size-3" />
                          <span>Aktif · {preview.periodeTarget}</span>
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* DIALOG KONFIRMASI PENERAPAN MASTER PEL */}
      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => !loading && setConfirmOpen(open)}
      >
        <DialogContent
          className="sm:max-w-xl"
          onPointerDownOutside={(event) => {
            if (loading) event.preventDefault();
          }}
          onEscapeKeyDown={(event) => {
            if (loading) event.preventDefault();
          }}
        >
          <DialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-(--ds-amber-400) bg-(--ds-amber-100) text-(--ds-amber-900)">
                <AlertTriangle className="size-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-semibold text-foreground">
                  Konfirmasi Penerapan Master PEL ({preview?.periodeTarget ?? effectivePeriode})
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs leading-relaxed">
                  Seluruh{' '}
                  <strong className="font-mono text-foreground">
                    {formatAngkaId(preview?.totalPel)}
                  </strong>{' '}
                  NOLG pada berkas PEL akan ditetapkan sebagai target DPM &amp;
                  tagihan periode{' '}
                  <strong className="font-mono text-foreground">
                    {preview?.periodeTarget ?? effectivePeriode}
                  </strong>{' '}
                  (termasuk {formatAngkaId(preview?.tutupanPs)} Tutupan PS).
                  Tagihan bulan {effectivePeriode} sudah terkunci dan tidak berubah.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {preview && (
            <div className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-3">
              {[
                ['Total PEL', preview.totalPel],
                ['Pelanggan Baru (+)', preview.tambah],
                ['Nonaktif N+1 (-)', preview.kurang],
                ['Tutupan PS', preview.tutupanPs],
                ['Ubah Status (~)', preview.perubahanStatus],
                ['Duplikat CSV', preview.duplikat],
              ].map(([label, value]) => (
                <div key={String(label)} className="px-3 py-2.5">
                  <span className="block text-[11px] text-muted-foreground">
                    {label}
                  </span>
                  <span className="mt-0.5 block font-mono text-sm font-semibold tabular-nums text-foreground">
                    {formatAngkaId(Number(value))}
                  </span>
                </div>
              ))}
            </div>
          )}

          {preview && preview.daftarTidakAdaDiPel.length > 0 && (
            <div className="space-y-2 rounded-lg border border-(--ds-amber-400) bg-(--ds-amber-100)/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-(--ds-amber-900)">
                  Rekening Master Tidak Ada di PEL ({formatAngkaId(preview.daftarTidakAdaDiPel.length)} SL — Dinonaktifkan Mulai N+1)
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="bg-card"
                  onClick={() => void handleDownloadDiffCsv()}
                >
                  <Download className="size-3" />
                  <span>CSV</span>
                </Button>
              </div>
              <div className="max-h-36 space-y-1.5 overflow-y-auto rounded border border-border bg-card p-2.5">
                {preview.daftarTidakAdaDiPel.slice(0, 50).map((row) => (
                  <div
                    key={row.nolg}
                    className="flex flex-col gap-0.5 border-b border-border/60 pb-1.5 text-xs last:border-b-0 last:pb-0"
                  >
                    <span className="font-mono text-[11px] font-medium text-foreground">
                      {row.nolg} · {row.nama} ·{' '}
                      <span className="text-muted-foreground">{row.status}</span>
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {row.alamat}
                    </span>
                  </div>
                ))}
                {preview.daftarTidakAdaDiPel.length > 50 && (
                  <p className="pt-1 text-center font-mono text-[11px] text-muted-foreground">
                    +{formatAngkaId(preview.daftarTidakAdaDiPel.length - 50)} rekening lainnya (unduh CSV untuk daftar lengkap)
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="pel-confirm-phrase"
              className="block text-xs text-muted-foreground"
            >
              Ketik frasa konfirmasi{' '}
              <span className="rounded border border-border bg-(--ds-gray-100) px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                {requiredConfirmPhrase}
              </span>{' '}
              untuk menerapkan perubahan:
            </label>
            <Input
              id="pel-confirm-phrase"
              value={confirmPhrase}
              onChange={(event) =>
                setConfirmPhrase(event.target.value.toUpperCase())
              }
              placeholder={requiredConfirmPhrase}
              className="font-mono text-xs uppercase"
              disabled={loading}
              autoComplete="off"
              autoFocus
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => setConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={loading || !canConfirm || !isSourceLocked}
              onClick={() => {
                setConfirmOpen(false);
                void postUpload(true);
              }}
            >
              {loading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3.5" />
              )}
              <span>Terapkan Master PEL</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG INSPEKSI DAFTAR TARGET PEL */}
      <Dialog open={targetListOpen} onOpenChange={setTargetListOpen}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Daftar Target DPM dari Berkas PEL ({preview?.periodeTarget})
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Menampilkan {formatAngkaId(preview?.totalPel)} NOLG yang akan
              menjadi target pencatatan meter periode{' '}
              <strong className="font-mono text-foreground">
                {preview?.periodeTarget}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                size="sm"
                value={targetSearch}
                onChange={(event) => {
                  setTargetSearch(event.target.value);
                  setTargetVisibleCount(100);
                }}
                placeholder="Cari NOLG, nama pelanggan, alamat, atau rute..."
                className="h-8 pl-8 font-mono text-xs"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleDownloadTargetCsv()}
            >
              <Download className="size-3.5" />
              <span>Unduh CSV ({formatAngkaId(preview?.totalPel)})</span>
            </Button>
          </div>

          <div className="max-h-96 overflow-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-(--ds-gray-100)">
                  <TableHead className="h-8 text-[11px]">NOLG</TableHead>
                  <TableHead className="h-8 text-[11px]">Nama</TableHead>
                  <TableHead className="h-8 text-[11px]">Alamat</TableHead>
                  <TableHead className="h-8 text-[11px]">Rute</TableHead>
                  <TableHead className="h-8 text-[11px]">Status Target</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTargetRows.slice(0, targetVisibleCount).map((row) => (
                  <TableRow key={row.nolg} className="h-8.5">
                    <TableCell className="py-1.5 font-mono text-xs font-medium text-foreground">
                      {row.nolg}
                    </TableCell>
                    <TableCell className="max-w-44 truncate py-1.5 text-xs text-foreground">
                      {row.nama}
                    </TableCell>
                    <TableCell className="max-w-64 truncate py-1.5 text-xs text-muted-foreground">
                      {row.alamat}
                    </TableCell>
                    <TableCell className="py-1.5 font-mono text-xs text-muted-foreground">
                      {row.ruteKode ?? '—'}
                    </TableCell>
                    <TableCell className="py-1.5">
                      <Badge
                        variant={
                          row.statusTarget === 'TUTUPAN PS'
                            ? 'amber-subtle'
                            : 'green-subtle'
                        }
                        size="sm"
                      >
                        {row.statusTarget}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredTargetRows.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      Tidak ada rekening yang cocok dengan pencarian.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <DialogFooter className="flex-row items-center justify-between sm:justify-between">
            <span className="text-xs text-muted-foreground">
              Menampilkan{' '}
              {formatAngkaId(
                Math.min(targetVisibleCount, filteredTargetRows.length),
              )}{' '}
              dari {formatAngkaId(filteredTargetRows.length)} rekening tersaring
            </span>
            {targetVisibleCount < filteredTargetRows.length && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTargetVisibleCount((count) => count + 150)}
              >
                Tampilkan 150 berikutnya
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL PROGRES ENTERPRISE SAAT KONFIRMASI TRANSAKSIONAL */}
      {transfer?.mode === 'modal' && (
        <EnterpriseTransferProgress
          transfer={transfer}
          onDismiss={() => setTransfer(null)}
        />
      )}
    </div>
  );
}

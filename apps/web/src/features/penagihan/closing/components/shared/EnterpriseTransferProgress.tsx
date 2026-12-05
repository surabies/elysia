'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { formatAngkaId } from '../../lib/closing-format';
import {
  formatBytesId,
  formatElapsedDuration,
  type EnterpriseTransferState,
  type TransferKind,
  type TransferPhase,
} from '../../lib/closing-transfer';

export interface EnterpriseTransferProgressProps {
  transfer: EnterpriseTransferState | null;
  onDismiss?: () => void;
  onCancel?: () => void;
  className?: string;
}

const PHASE_STEPS: Array<{ id: TransferPhase; label: string }> = [
  { id: 'validating', label: '1. Validasi' },
  { id: 'uploading', label: '2. Transfer' },
  { id: 'processing', label: '3. Transaksi' },
  { id: 'completed', label: '4. Selesai' },
];

function getPhaseOrder(phase: TransferPhase): number {
  switch (phase) {
    case 'validating':
      return 0;
    case 'uploading':
      return 1;
    case 'processing':
      return 2;
    case 'completed':
      return 3;
    case 'failed':
    case 'cancelled':
      return -1;
  }
}

function getKindLabel(kind: TransferKind): string {
  switch (kind) {
    case 'upload':
      return 'Unggah Berkas';
    case 'import':
      return 'Impor & Rekonsiliasi';
    case 'download':
      return 'Ekspor & Unduh CSV';
    case 'process':
      return 'Pemrosesan Batch';
  }
}

function KindIcon({ kind, className }: { kind: TransferKind; className?: string }) {
  if (kind === 'download') return <Download className={className} />;
  if (kind === 'upload') return <Upload className={className} />;
  if (kind === 'import') return <Database className={className} />;
  return <ShieldCheck className={className} />;
}

function useElapsedTimer(transfer: EnterpriseTransferState | null): number {
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const isRunning = Boolean(
    transfer?.isActive &&
      transfer.startedAtMs &&
      transfer.phase !== 'completed' &&
      transfer.phase !== 'failed' &&
      transfer.phase !== 'cancelled',
  );

  React.useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(id);
  }, [isRunning, transfer?.startedAtMs]);

  if (!transfer?.startedAtMs) return 0;
  const endMs = transfer.completedAtMs ?? nowMs;
  return Math.max(0, endMs - transfer.startedAtMs);
}

function TransferProgressBody({
  transfer,
  elapsedMs,
  compact = false,
  onDismiss,
  onCancel,
}: {
  transfer: EnterpriseTransferState;
  elapsedMs: number;
  compact?: boolean;
  onDismiss?: () => void;
  onCancel?: () => void;
}) {
  const isCompleted = transfer.phase === 'completed';
  const isFailed = transfer.phase === 'failed';
  const isCancelled = transfer.phase === 'cancelled';
  const isTerminal = isCompleted || isFailed || isCancelled;
  const clampedPercent = Math.min(100, Math.max(0, Math.round(transfer.percent)));
  const activeStepIdx = getPhaseOrder(transfer.phase);

  const totalRows = transfer.totalRows ?? 0;
  const processedRows = transfer.processedRows ?? 0;
  const remainingRows = Math.max(0, totalRows - processedRows);

  const throughput =
    elapsedMs >= 300 && processedRows > 0
      ? Math.round((processedRows / elapsedMs) * 1000)
      : null;

  const barToneClass = isFailed
    ? 'bg-(--ds-red-700)'
    : isCancelled
      ? 'bg-(--ds-amber-700)'
      : isCompleted
        ? 'bg-(--ds-green-700)'
        : 'bg-(--ds-blue-700)';

  const badgeVariant = isFailed
    ? 'red-subtle'
    : isCancelled
      ? 'amber-subtle'
      : isCompleted
        ? 'green-subtle'
        : 'blue-subtle';

  const statusBadgeText = isFailed
    ? 'Gagal'
    : isCancelled
      ? 'Dibatalkan'
      : isCompleted
        ? 'Selesai'
        : transfer.phase === 'validating'
          ? 'Memvalidasi'
          : transfer.phase === 'uploading'
            ? 'Mengirim'
            : 'Memproses';

  return (
    <div className={cn('space-y-3', compact && 'space-y-2.5')}>
      {/* Baris Meta: Berkas, Durasi, dan Badge Fase */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant={badgeVariant} size="sm" className="font-mono">
            {!isTerminal && <Loader2 className="size-3 animate-spin" />}
            {isCompleted && <CheckCircle2 className="size-3" />}
            {(isFailed || isCancelled) && <AlertTriangle className="size-3" />}
            <span>{statusBadgeText}</span>
          </Badge>

          {transfer.fileName && (
            <span
              className=" inline-flex max-w-52 items-center gap-1 truncate rounded border border-border bg-(--ds-gray-100) px-2 py-0.5 font-mono text-[11px] text-foreground"
              title={transfer.fileName}
            >
              <FileSpreadsheet className="size-3 shrink-0 text-muted-foreground" />
              <span className="truncate">{transfer.fileName}</span>
              {transfer.fileSizeBytes !== undefined && (
                <span className="shrink-0 text-muted-foreground">
                  · {formatBytesId(transfer.fileSizeBytes)}
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-muted-foreground">
          {throughput !== null && throughput > 0 && (
            <span className="hidden sm:inline">
              {formatAngkaId(throughput)} baris/dtk ·
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" />
            {formatElapsedDuration(elapsedMs)}
          </span>
          <span className="font-semibold text-foreground">{clampedPercent}%</span>
        </div>
      </div>

      {/* Track Progres Presisi dengan Animasi Spring + Indeterminate Pulse saat Server Commit */}
      <div
        role="progressbar"
        aria-valuenow={clampedPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={transfer.title}
        className="relative h-2 w-full overflow-hidden rounded-full bg-(--ds-gray-200)"
      >
        <motion.div
          initial={false}
          animate={{ width: `${Math.max(isTerminal ? clampedPercent : 4, clampedPercent)}%` }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={cn('relative h-full rounded-full transition-colors duration-200', barToneClass)}
        >
          {!isTerminal && (
            <motion.div
              aria-hidden="true"
              animate={{ x: ['-100%', '200%'] }}
              transition={{ duration: 1.35, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-y-0 w-1/2 bg-linear-to-r from-transparent via-white/35 to-transparent"
            />
          )}
        </motion.div>
      </div>

      {/* Stepper 4 Fase (Hanya pada tampilan Modal atau Non-Compact) */}
      {!compact && (
        <div className="grid grid-cols-4 gap-1.5 pt-0.5">
          {PHASE_STEPS.map((step, idx) => {
            const done = isCompleted || (activeStepIdx > idx && activeStepIdx >= 0);
            const current = !isTerminal && activeStepIdx === idx;
            return (
              <div
                key={step.id}
                className={cn(
                  'flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-medium transition-colors',
                  done
                    ? 'border-(--ds-green-400) bg-(--ds-green-100) text-(--ds-green-900)'
                    : current
                      ? 'border-(--ds-blue-400) bg-(--ds-blue-100) text-(--ds-blue-900)'
                      : 'border-border bg-(--ds-gray-100)/60 text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'size-1.5 shrink-0 rounded-full',
                    done
                      ? 'bg-(--ds-green-700)'
                      : current
                        ? 'animate-pulse bg-(--ds-blue-700)'
                        : 'bg-(--ds-gray-500)',
                  )}
                />
                <span className="truncate">{step.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Status Berjalan / Pesan Error */}
      {(transfer.statusDetail || transfer.errorHint) && (
        <div
          className={cn(
            'rounded-md border px-3 py-2 text-xs',
            isFailed
              ? 'border-(--ds-red-400) bg-(--ds-red-100) text-(--ds-red-900)'
              : isCompleted
                ? 'border-(--ds-green-400) bg-(--ds-green-100) text-(--ds-green-900)'
                : 'border-border bg-(--ds-gray-100) text-foreground',
          )}
        >
          {transfer.statusDetail && (
            <p className="font-mono text-[11px] leading-relaxed break-words">
              {transfer.statusDetail}
            </p>
          )}
          {transfer.errorHint && (
            <p className="mt-1 text-[11px] opacity-90">{transfer.errorHint}</p>
          )}
        </div>
      )}

      {/* Grid Telemetri Baris (Tampil bila totalRows diketahui) */}
      {totalRows > 0 && (
        <div className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-md border border-border bg-card sm:grid-cols-4 sm:divide-y-0">
          <div className="px-2.5 py-2">
            <span className="block text-[10px] text-muted-foreground">
              Diproses
            </span>
            <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-foreground">
              {formatAngkaId(processedRows)} / {formatAngkaId(totalRows)}
            </span>
          </div>
          <div className="px-2.5 py-2">
            <span className="block text-[10px] text-muted-foreground">
              Berhasil
            </span>
            <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-(--ds-green-900)">
              {formatAngkaId(transfer.successRows ?? (isCompleted ? totalRows : processedRows))}
            </span>
          </div>
          <div className="px-2.5 py-2">
            <span className="block text-[10px] text-muted-foreground">
              {transfer.warningRows !== undefined ? 'Perhatian / Selisih' : 'Sisa Antrean'}
            </span>
            <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-(--ds-amber-900)">
              {formatAngkaId(
                transfer.warningRows !== undefined ? transfer.warningRows : remainingRows,
              )}
            </span>
          </div>
          <div className="px-2.5 py-2">
            <span className="block text-[10px] text-muted-foreground">
              Gagal
            </span>
            <span
              className={cn(
                'mt-0.5 block font-mono text-xs font-semibold tabular-nums',
                (transfer.failedRows ?? 0) > 0
                  ? 'text-(--ds-red-900)'
                  : 'text-muted-foreground',
              )}
            >
              {formatAngkaId(transfer.failedRows ?? 0)}
            </span>
          </div>
        </div>
      )}

      {/* Aksi Inline */}
      {compact && (
        <div className="flex items-center justify-end gap-2">
          {!isTerminal && transfer.canCancel && onCancel && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={transfer.isCancelling}
              onClick={onCancel}
            >
              {transfer.isCancelling ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <X className="size-3" />
              )}
              <span>Batalkan</span>
            </Button>
          )}
          {isTerminal && onDismiss && (
            <Button type="button" variant="ghost" size="xs" onClick={onDismiss}>
              <X className="size-3" />
              <span>Tutup</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Komponen Progres Enterprise Terpadu (Upload, Download, Import, & Eksekusi Batch)
 * Selaras 100% dengan sistem tema Vercel Geist (`--ds-*` tokens) dan mendukung
 * mode `inline` (ringkas tanpa memblokir layar) maupun `modal` (proteksi transaksi kritis).
 */
export function EnterpriseTransferProgress({
  transfer,
  onDismiss,
  onCancel,
  className,
}: EnterpriseTransferProgressProps) {
  const elapsedMs = useElapsedTimer(transfer);

  if (!transfer || !transfer.isActive) return null;

  const isCompleted = transfer.phase === 'completed';
  const isFailed = transfer.phase === 'failed';
  const isCancelled = transfer.phase === 'cancelled';
  const isTerminal = isCompleted || isFailed || isCancelled;

  if (transfer.mode === 'inline') {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key={`${transfer.kind}-${transfer.startedAtMs ?? 'inline'}`}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          role={isFailed ? 'alert' : 'status'}
          aria-live="polite"
          className={cn(
            'rounded-lg border border-border bg-card p-3.5 shadow-2xs',
            isFailed && 'border-(--ds-red-400)',
            isCompleted && 'border-(--ds-green-400)',
            className,
          )}
        >
          <div className="mb-2.5 flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-md border',
                  isFailed
                    ? 'border-(--ds-red-400) bg-(--ds-red-100) text-(--ds-red-900)'
                    : isCompleted
                      ? 'border-(--ds-green-400) bg-(--ds-green-100) text-(--ds-green-900)'
                      : 'border-(--ds-blue-400) bg-(--ds-blue-100) text-(--ds-blue-900)',
                )}
              >
                {isCompleted ? (
                  <FileCheck2 className="size-3.5" />
                ) : isFailed ? (
                  <AlertTriangle className="size-3.5" />
                ) : (
                  <KindIcon kind={transfer.kind} className="size-3.5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {transfer.title}
                  </span>
                  <span className="hidden text-[11px] text-muted-foreground sm:inline">
                    · {getKindLabel(transfer.kind)}
                  </span>
                </div>
                {transfer.description && (
                  <p className="truncate text-[11px] text-muted-foreground">
                    {transfer.description}
                  </p>
                )}
              </div>
            </div>

            {isTerminal && onDismiss && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Tutup panel progres"
                onClick={onDismiss}
              >
                <X className="size-3.5" />
              </Button>
            )}
          </div>

          <TransferProgressBody
            transfer={transfer}
            elapsedMs={elapsedMs}
            compact
            onDismiss={onDismiss}
            onCancel={onCancel}
          />
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <Dialog
      open={transfer.isActive}
      onOpenChange={(open) => {
        if (!open && isTerminal && onDismiss) {
          onDismiss();
        }
      }}
    >
      <DialogContent
        className="sm:max-w-lg border-border bg-card p-5"
        onPointerDownOutside={(event) => {
          if (!isTerminal) event.preventDefault();
        }}
        onEscapeKeyDown={(event) => {
          if (!isTerminal) event.preventDefault();
        }}
      >
        <DialogHeader className="text-left">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-lg border',
                isFailed
                  ? 'border-(--ds-red-400) bg-(--ds-red-100) text-(--ds-red-900)'
                  : isCompleted
                    ? 'border-(--ds-green-400) bg-(--ds-green-100) text-(--ds-green-900)'
                    : 'border-(--ds-blue-400) bg-(--ds-blue-100) text-(--ds-blue-900)',
              )}
            >
              {isCompleted ? (
                <CheckCircle2 className="size-4" />
              ) : isFailed || isCancelled ? (
                <AlertTriangle className="size-4" />
              ) : (
                <KindIcon kind={transfer.kind} className="size-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-sm font-semibold text-foreground sm:text-base">
                  {transfer.title}
                </DialogTitle>
                <Badge variant="gray-subtle" size="sm">
                  {getKindLabel(transfer.kind)}
                </Badge>
              </div>
              <DialogDescription className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {transfer.description ??
                  (isCompleted
                    ? 'Proses telah selesai diverifikasi tanpa celah kehilangan data.'
                    : isFailed
                      ? 'Transaksi dihentikan dengan aman (rollback otomatis). Data sebelumnya tetap utuh.'
                      : 'Mohon jangan menutup tab selama sinkronisasi transaksional berlangsung.')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <TransferProgressBody
          transfer={transfer}
          elapsedMs={elapsedMs}
          onDismiss={onDismiss}
          onCancel={onCancel}
        />

        <DialogFooter className="flex-row items-center justify-between gap-2 border-t border-border pt-3 sm:justify-between">
          <span className="text-[11px] text-muted-foreground">
            {isCompleted
              ? 'Integritas database terverifikasi'
              : isFailed
                ? 'Aman untuk diperbaiki & dicoba ulang'
                : 'Proteksi atomik aktif'}
          </span>

          <div className="flex items-center gap-2">
            {!isTerminal && transfer.canCancel && onCancel && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={transfer.isCancelling}
                onClick={onCancel}
              >
                {transfer.isCancelling && (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
                <span>{transfer.isCancelling ? 'Membatalkan...' : 'Batalkan'}</span>
              </Button>
            )}

            {isTerminal && onDismiss && (
              <Button
                type="button"
                variant={isFailed ? 'outline' : 'default'}
                size="sm"
                onClick={onDismiss}
              >
                <span>{isFailed ? 'Tutup & Perbaiki' : 'Selesai'}</span>
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

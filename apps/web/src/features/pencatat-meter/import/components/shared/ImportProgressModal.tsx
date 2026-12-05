// features/dashboard/import/components/shared/ImportProgressModal.tsx
"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  FileCheck2,
  FileClock,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@cater/ui";
import { cn } from "@/lib/utils";
import { TONE_STYLE, type ImportTone } from "../../lib/import-ui";
import type { ImportProgressState } from "../../types/import.types";

export interface ImportProgressModalProps {
  progress: ImportProgressState | null;
  defaultTitle?: string;
  defaultDescription?: string;
  onCancel?: () => void;
  onClose?: () => void;
}

interface ProgressCounterProps {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: ImportTone;
}

function ProgressCounter({
  label,
  value,
  icon: Icon,
  tone,
}: ProgressCounterProps) {
  const style = TONE_STYLE[tone];
  return (
    <div
      className={cn(
        "rounded-lg border p-2.5 text-center",
        style.soft,
        style.border,
      )}
    >
      <div
        className={cn(
          "flex items-center justify-center gap-1 text-label-11",
          style.text,
        )}
      >
        <Icon className="size-3" aria-hidden />
        <span>{label}</span>
      </div>
      <div className={cn("mt-1 font-mono text-sm font-semibold tabular-nums", style.text)}>
        {value.toLocaleString("id-ID")}
      </div>
    </div>
  );
}

export function ImportProgressModal({
  progress,
  defaultTitle,
  defaultDescription,
  onCancel,
  onClose,
}: ImportProgressModalProps) {
  const [elapsedSec, setElapsedSec] = React.useState(0);

  const isActive = Boolean(progress?.isActive);
  const isCompleted = progress?.stage === "completed";
  const isFailed = progress?.stage === "failed";
  const isReading = progress?.stage === "reading";
  const isTerminal = isCompleted || isFailed;

  React.useEffect(() => {
    if (!isActive || isTerminal) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec((Date.now() - startedAt) / 1000);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isActive, isTerminal]);

  if (!progress || !progress.isActive) return null;

  const sisa = Math.max(0, progress.total - progress.processed);
  const clampedPercent = Math.min(100, Math.max(0, Math.round(progress.percent)));

  const headerTone: ImportTone = isFailed
    ? "red"
    : isCompleted
      ? "green"
      : isReading
        ? "amber"
        : "blue";

  const HeaderIcon = isFailed
    ? AlertCircle
    : isCompleted
      ? CheckCircle2
      : isReading
        ? Loader2
        : Database;

  const title =
    isFailed
      ? "Proses Gagal"
      : progress.customTitle ||
        (isCompleted
          ? "Proses Selesai"
          : isReading
            ? "Membaca Berkas dari Perangkat"
            : defaultTitle || "Mengimpor & Memetakan Data");

  const description =
    isFailed
      ? "Server tidak menyelesaikan proses. Periksa pesan kegagalan sebelum mencoba kembali."
      : progress.customDescription ||
        (isCompleted
          ? "Seluruh baris data telah berhasil diproses ke database."
          : isReading
            ? "Mempersiapkan dan mem-parsing berkas CSV..."
            : defaultDescription || "Menyimpan data transaksi ke database secara atomik...");

  const barTone = isFailed
    ? "bg-(--ds-red-700)"
    : isCompleted
      ? "bg-(--ds-green-700)"
      : "bg-(--ds-blue-700)";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && isTerminal && onClose) {
          onClose();
        }
      }}
    >
      <DialogContent
        className="max-w-md border-border bg-card p-5"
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
                "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                TONE_STYLE[headerTone].soft,
                TONE_STYLE[headerTone].border,
                TONE_STYLE[headerTone].text,
              )}
            >
              <HeaderIcon
                className={cn(
                  "size-4",
                  isReading && !isCompleted && "animate-spin",
                )}
                aria-hidden
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <DialogTitle className="text-sm font-semibold text-foreground sm:text-base">
                  {title}
                </DialogTitle>
                <Badge variant={TONE_STYLE[headerTone].badge} size="sm" className="font-mono">
                  <Clock className="size-3" />
                  <span>{elapsedSec.toFixed(1)} dtk</span>
                </Badge>
              </div>
              <DialogDescription className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-2 py-2" aria-live="polite">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              {!isCompleted && !isFailed && (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              )}
              {isCompleted
                ? "Selesai 100%"
                : isFailed
                  ? "Proses dihentikan"
                  : `Memproses (${progress.processed.toLocaleString("id-ID")} / ${progress.total.toLocaleString("id-ID")})`}
            </span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {clampedPercent}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={clampedPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="relative h-2 w-full overflow-hidden rounded-full bg-(--ds-gray-200)"
          >
            <motion.div
              initial={false}
              animate={{ width: `${Math.max(isTerminal ? clampedPercent : 4, clampedPercent)}%` }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={cn("relative h-full rounded-full", barTone)}
            >
              {!isTerminal && (
                <motion.div
                  aria-hidden="true"
                  animate={{ x: ["-100%", "200%"] }}
                  transition={{ duration: 1.35, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-y-0 w-1/2 bg-linear-to-r from-transparent via-white/35 to-transparent"
                />
              )}
            </motion.div>
          </div>
        </div>

        {progress.currentLabel && (
          <div className="space-y-0.5 rounded-md border border-border bg-(--ds-gray-100) px-3 py-2">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Status Pemrosesan
            </span>
            <span
              className="block truncate font-mono text-xs text-foreground"
              title={progress.currentLabel}
            >
              {progress.currentLabel}
            </span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-1">
          <ProgressCounter
            label="Sukses"
            value={progress.sukses}
            icon={FileCheck2}
            tone="green"
          />
          <ProgressCounter
            label="Sisa"
            value={sisa}
            icon={FileClock}
            tone="neutral"
          />
          <ProgressCounter
            label="Gagal"
            value={progress.gagal}
            icon={AlertCircle}
            tone="red"
          />
        </div>

        {((!isTerminal && onCancel) || (isTerminal && onClose)) && (
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            {!isTerminal && onCancel && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCancel}
                disabled={progress.isCancelling}
              >
                {progress.isCancelling ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin" />
                    Membatalkan...
                  </span>
                ) : (
                  "Batalkan Impor"
                )}
              </Button>
            )}
            {isTerminal && onClose && (
              <Button
                type="button"
                variant={isFailed ? "outline" : "default"}
                size="sm"
                onClick={onClose}
              >
                {isFailed ? "Tutup" : "Selesai"}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

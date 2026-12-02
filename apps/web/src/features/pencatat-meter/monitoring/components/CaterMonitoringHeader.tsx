"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Calendar, Check, Copy, RotateCw } from "lucide-react";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusDot,
} from "@cater/ui";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { CaterStats, PeriodeOption } from "../types";

export interface CaterMonitoringHeaderProps {
  periodThbl: string;
  periodLabel: string;
  availablePeriods?: PeriodeOption[];
  onPeriodChange: (nextThbl: string) => void;
  onRefresh?: () => void;
  loading?: boolean;
  stats?: CaterStats | null;
  routesCount?: number;
  anomaliTotal?: number;
}

export function CaterMonitoringHeader({
  periodThbl,
  periodLabel,
  availablePeriods = [],
  onPeriodChange,
  onRefresh,
  loading = false,
  anomaliTotal = 0,
}: CaterMonitoringHeaderProps) {
  const router = useRouter();
  const [copied, setCopied] = React.useState(false);

  const todayLabel = React.useMemo(() => {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date());
  }, []);

  const handlePeriodSelect = (nextThbl: string) => {
    if (!nextThbl || nextThbl === periodThbl) return;
    onPeriodChange(nextThbl);
    router.push(`/cater?periode=${encodeURIComponent(nextThbl)}`, {
      scroll: false,
    });
  };

  const handleCopyThbl = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(periodThbl);
      setCopied(true);
      toast.success(`Kode THBL ${periodThbl} disalin`);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-2.5">
      {/* Row 1: Compact Hero Title + Telemetry Pill Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-[15px] font-semibold tracking-tight text-foreground">
            Monitoring Baca Meter &amp; Produktivitas Petugas
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/20 bg-teal-500/10 px-2.5 py-0.5 text-[11px] font-medium text-teal-700 dark:text-teal-300">
            <span>Operasional</span>
            <span>·</span>
            <span>Periode Aktif {periodLabel}</span>
          </span>
        </div>

        <div className="hidden md:inline-flex items-center gap-2 rounded-full border border-(--reui-card-border) bg-(--reui-card-bg)/85 px-3 py-0.5 text-[11px]">
          <StatusDot state="ready" size="sm" showPulse />
          <span className="font-mono font-semibold tracking-wider text-foreground uppercase">
            PDAM Tirtawening
          </span>
          <span className="text-muted-foreground/40">•</span>
          <span className="font-mono font-medium text-teal-600 dark:text-teal-400">
            Live Operasional
          </span>
          <span className="hidden lg:inline text-muted-foreground/40">/</span>
          <span className="hidden lg:inline font-mono text-muted-foreground">
            Monitoring Rute &amp; Catat Meter
          </span>
        </div>
      </div>

      {/* Row 2: Description left + Pill Controls right */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <p className="min-w-0 max-w-2xl text-[12px] text-muted-foreground">
          Pusat kendali operasional pembacaan stand meter, evaluasi progres rute
          harian petugas, dan deteksi anomali di lapangan.
        </p>

        <div className="flex flex-wrap items-center gap-1.5 text-label-12 shrink-0">
          {availablePeriods && availablePeriods.length > 0 ? (
            <Select value={periodThbl} onValueChange={handlePeriodSelect}>
              <SelectTrigger
                size="sm"
                aria-label="Pilih periode monitoring"
                className="h-8 min-w-[168px] rounded-full border-(--reui-card-border) bg-(--reui-card-bg)/90 px-3 font-sans text-xs font-medium text-foreground shadow-2xs cursor-pointer"
              >
                <SelectValue placeholder="Pilih periode" />
              </SelectTrigger>
              <SelectContent align="end" className="rounded-2xl">
                {availablePeriods.map((item) => (
                  <SelectItem key={item.thbl} value={item.thbl}>
                    <span className="flex items-center gap-2">
                      <span>{item.label}</span>
                      {item.isActivePeriod ? (
                        <span className="text-[11px] text-teal-600 dark:text-teal-400">
                          (Berjalan)
                        </span>
                      ) : item.isCurrentMonth && !item.hasData ? (
                        <span className="text-[11px] text-muted-foreground">
                          (Belum di-import)
                        </span>
                      ) : null}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <button
            type="button"
            onClick={handleCopyThbl}
            title="Klik untuk menyalin kode THBL"
            className="group inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-(--reui-card-border) bg-(--reui-card-bg)/90 px-3 font-mono text-xs text-muted-foreground shadow-2xs transition-colors hover:bg-(--reui-card-bg) hover:text-foreground"
          >
            <span className="text-[10.5px] font-medium text-muted-foreground">
              THBL
            </span>
            <span className="font-semibold text-foreground tracking-tight tabular-nums">
              {periodThbl}
            </span>
            {copied ? (
              <Check className="size-3.5 text-teal-600 dark:text-teal-400" />
            ) : (
              <Copy className="size-3 text-muted-foreground/70 transition-colors group-hover:text-foreground" />
            )}
          </button>

          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={loading}
              className="h-8 rounded-full gap-1.5 border-(--reui-card-border) bg-(--reui-card-bg)/90 px-3 font-sans text-xs font-medium text-muted-foreground hover:bg-(--reui-card-bg) hover:text-foreground shadow-2xs cursor-pointer"
            >
              <RotateCw
                className={cn(
                  "size-3.5 text-muted-foreground",
                  loading && "animate-spin",
                )}
              />
              <span>Segarkan</span>
            </Button>
          )}

          <div className="inline-flex h-8 items-center gap-1.5 rounded-full border border-(--reui-card-border) bg-(--reui-card-bg)/90 px-3 font-mono text-xs text-muted-foreground shadow-2xs">
            <Calendar className="size-3.5 text-muted-foreground/80" />
            <span className="tabular-nums font-medium text-foreground">
              {todayLabel}
            </span>
          </div>

          {anomaliTotal > 0 && (
            <span className="inline-flex h-8 items-center rounded-full border border-amber-500/25 bg-amber-500/12 px-3 font-mono text-xs font-medium text-amber-700 dark:text-amber-300">
              Perlu Ditinjau: {anomaliTotal} Anomali
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

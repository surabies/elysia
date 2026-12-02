"use client";

import {
  CheckmarkCircle02Icon,
  HourglassIcon,
  PercentCircleIcon,
  Task01Icon,
} from "@/components/icons/ikon-lucide";
import { HugeiconsIcon } from "@/components/icons/IconRenderer";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { NativeSelect } from "@/components/ui/native-select";
import { formatPeriode } from "@/features/public";
import {
  ReuiStatCard,
  ReuiStatGrid,
} from "@/components/layout/reui-shell";
import type { StatsVerifikasi } from "../types";

export function PilihPeriode({
  periodes,
  nilai,
  onGanti,
}: {
  periodes: number[];
  nilai: number | null;
  onGanti: (p: number | null) => void;
}) {
  return (
    <NativeSelect
      aria-label="Filter periode"
      size="sm"
      value={nilai ?? ""}
      onChange={(e) =>
        onGanti(e.currentTarget.value ? Number(e.currentTarget.value) : null)
      }
      className="w-auto min-w-36 rounded-full"
    >
      <option value="">Semua periode</option>
      {periodes.map((p) => (
        <option key={p} value={p}>
          {formatPeriode(p)}
        </option>
      ))}
    </NativeSelect>
  );
}

function hitung(stats: StatsVerifikasi | null) {
  const total = stats?.total ?? 0;
  const menunggu = stats?.menunggu ?? 0;
  const ditolak = stats?.ditolak ?? 0;
  const diverifikasi = stats?.diverifikasi ?? 0;
  const selesai = diverifikasi + ditolak;
  const progres = total > 0 ? Math.round((selesai / total) * 100) : 0;
  return { total, menunggu, ditolak, diverifikasi, selesai, progres };
}

const id = (n: number) => n.toLocaleString("id-ID");

export function RingkasanVerifikasi({
  stats,
  periode,
  terbuka = true,
  onToggle,
}: {
  stats: StatsVerifikasi | null;
  periode: number | null;
  terbuka?: boolean;
  onToggle?: () => void;
  headerTerbuka?: boolean;
  onToggleHeader?: () => void;
}) {
  const h = hitung(stats);
  const labelPeriode = periode ? formatPeriode(periode) : "Semua periode";

  return (
    <div
      aria-hidden={!terbuka}
      className={cn(
        "@container/kpi relative group/kpi grid min-w-0 w-full grid-cols-[minmax(0,1fr)] shrink-0",
        "transition-[grid-template-rows,margin] duration-200 ease-out motion-reduce:transition-none",
        terbuka
          ? "grid-rows-[1fr]"
          : "-mb-2.5 grid-rows-[0fr] pointer-events-none",
      )}
    >
      <div className={cn("min-h-0 min-w-0", !terbuka && "overflow-hidden")}>
        <ReuiStatGrid className="grid-cols-2 @[620px]/kpi:grid-cols-4 gap-2.5">
          {/* 1. Total Laporan */}
          <ReuiStatCard
            title="Total Laporan"
            icon={
              <HugeiconsIcon
                icon={Task01Icon}
                strokeWidth={2}
                className="size-3.5"
                aria-hidden
              />
            }
            badgeText={labelPeriode}
            tone="slate"
            value={id(h.total)}
            unit="laporan"
            description={labelPeriode}
          />

          {/* 2. Menunggu */}
          <ReuiStatCard
            title="Menunggu"
            icon={
              <HugeiconsIcon
                icon={HourglassIcon}
                strokeWidth={2}
                className="size-3.5"
                aria-hidden
              />
            }
            badgeText={h.menunggu > 0 ? "Menunggu" : "Tuntas"}
            tone={h.menunggu > 0 ? "amber" : "teal"}
            value={id(h.menunggu)}
            unit="antrean"
            description="Belum diverifikasi petugas"
          />

          {/* 3. Terverifikasi */}
          <ReuiStatCard
            title="Terverifikasi"
            icon={
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                strokeWidth={2}
                className="size-3.5"
                aria-hidden
              />
            }
            badgeText={
              h.ditolak > 0 ? `${id(h.ditolak)} cek ulang` : "Terverifikasi"
            }
            tone={h.ditolak > 0 ? "rose" : "teal"}
            value={id(h.diverifikasi)}
            unit="laporan"
            description={
              h.ditolak > 0
                ? `${id(h.ditolak)} perlu cek ulang`
                : "Selesai ditinjau"
            }
          />

          {/* 4. Progres Selesai */}
          <ReuiStatCard
            title="Progres Selesai"
            icon={
              <HugeiconsIcon
                icon={PercentCircleIcon}
                strokeWidth={2}
                className="size-3.5"
                aria-hidden
              />
            }
            badgeText={`${h.progres}%`}
            tone="teal"
            value={`${h.progres}%`}
            unit="selesai"
            visual={
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/70">
                <div
                  className="h-full rounded-full bg-teal-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, h.progres))}%` }}
                />
              </div>
            }
            description={`${id(h.selesai)} dari ${id(h.total)} laporan`}
          />
        </ReuiStatGrid>
      </div>

      {terbuka && onToggle && (
        <button
          type="button"
          aria-label="Sembunyikan kartu ringkasan"
          title="Sembunyikan kartu ringkasan"
          onClick={onToggle}
          className={cn(
            "absolute -bottom-2.5 right-4 z-30",
            "size-6 rounded-full border border-(--reui-card-border) bg-(--reui-card-bg)",
            "grid place-content-center cursor-pointer transition-opacity duration-150",
            "opacity-0 pointer-events-none group-hover/kpi:opacity-100 group-hover/kpi:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto shadow-xs",
            "hover:bg-muted",
          )}
        >
          <ChevronUp className="size-3.5 text-muted-foreground" />
        </button>
      )}
    </div>
  );
}

export function RingkasanSebaris({ stats }: { stats: StatsVerifikasi | null }) {
  const h = hitung(stats);
  return (
    <p className="hidden items-center gap-2 text-label-12 text-muted-foreground tabular-nums xl:flex">
      <span>
        Total{" "}
        <strong className="font-mono font-semibold text-foreground">
          {id(h.total)}
        </strong>
      </span>
      <span className="text-border">·</span>
      <span>
        Menunggu{" "}
        <strong
          className={cn(
            "font-mono font-semibold",
            h.menunggu > 0
              ? "text-amber-600 dark:text-amber-400"
              : "text-foreground",
          )}
        >
          {id(h.menunggu)}
        </strong>
      </span>
      <span className="text-border">·</span>
      <span>
        Terverifikasi{" "}
        <strong className="font-mono font-semibold text-teal-600 dark:text-teal-400">
          {id(h.diverifikasi)}
        </strong>
      </span>
      <span className="text-border">·</span>
      <span>
        <strong className="font-mono font-semibold text-teal-600 dark:text-teal-400">
          {h.progres}%
        </strong>{" "}
        selesai
      </span>
    </p>
  );
}

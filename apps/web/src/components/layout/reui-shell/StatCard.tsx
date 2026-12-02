"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type ReuiStatTone = "teal" | "amber" | "rose" | "slate";

const TONE_BADGE: Record<ReuiStatTone, string> = {
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
  amber:
    "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300",
  slate: "bg-(--shell-pill) text-(--shell-ink-soft)",
};

const TONE_DOT: Record<ReuiStatTone, string> = {
  teal: "bg-teal-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
  slate: "bg-(--shell-dot)",
};

export interface ReuiStatCardProps {
  title: string;
  value: React.ReactNode;
  unit?: React.ReactNode;
  badgeText?: React.ReactNode;
  tone?: ReuiStatTone;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  visual?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function ReuiStatGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label="Ringkasan indikator utama"
      className={cn(
        "grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function ReuiStatCard({
  title,
  value,
  unit,
  badgeText,
  tone = "slate",
  description,
  meta,
  visual,
  icon,
  className,
}: ReuiStatCardProps) {
  return (
    <article
      data-slot="kpi-card"
      className={cn(
        "relative flex min-w-0 flex-col justify-between gap-2.5 rounded-[22px] border border-(--shell-line) bg-(--shell-sheet) p-3.5 text-(--shell-ink) transition-colors",
        className,
      )}
    >
      {/* Top row: icon ring + small title left + semantic pill badge right */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {icon && (
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-(--shell-line) text-(--shell-ink-icon)">
              {icon}
            </span>
          )}
          <h3 className="truncate text-xs font-medium text-(--shell-ink)">
            {title}
          </h3>
        </div>

        {badgeText !== undefined && badgeText !== null && (
          <span
            className={cn(
              "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium whitespace-nowrap transition-colors",
              TONE_BADGE[tone],
            )}
          >
            <i
              aria-hidden="true"
              className={cn("size-1.5 shrink-0 rounded-full", TONE_DOT[tone])}
            />
            <span className="truncate">{badgeText}</span>
          </span>
        )}
      </div>

      {/* Main value + optional mini-visual aligned at baseline/end */}
      <div className="flex items-end justify-between gap-3 min-w-0">
        <p className="flex shrink-0 items-baseline gap-1 min-w-0">
          <span className="truncate font-mono text-2xl leading-none font-medium tracking-tight tabular-nums text-(--shell-ink)">
            {value}
          </span>
          {unit && (
            <span className="shrink-0 text-xs leading-none font-normal text-(--shell-ink-soft)">
              {unit}
            </span>
          )}
        </p>

        {visual && (
          <div className="flex min-w-0 flex-1 justify-end">{visual}</div>
        )}
      </div>

      {/* Description + subtle meta row */}
      {(description || meta) && (
        <div className="flex items-center justify-between gap-2 border-t border-dashed border-(--shell-line) pt-2 text-[11.5px] text-(--shell-ink-soft)">
          {description && <span className="truncate">{description}</span>}
          {meta && <span className="shrink-0">{meta}</span>}
        </div>
      )}
    </article>
  );
}

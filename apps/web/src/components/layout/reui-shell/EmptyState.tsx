"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ReuiEmptyStateProps {
  icon: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function ReuiEmptyState({
  icon,
  title,
  description,
  action,
  className,
}: ReuiEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex h-full min-h-48 w-full flex-col items-center justify-center gap-4 px-4 py-6 text-center text-(--shell-ink)",
        className,
      )}
    >
      {/* Komposisi Ilustrasi Kartu Mikro Melayang ala Beacon REUI */}
      <div aria-hidden="true" className="relative h-22 w-44 shrink-0">
        <div className="absolute top-1 right-2 flex h-8 w-24 flex-col justify-center gap-1.5 rounded-[14px] rounded-br-[4px] bg-(--shell-pill) px-3">
          <span className="h-1.5 w-full rounded-full bg-(--shell-dot)" />
          <span className="h-1.5 w-2/3 rounded-full bg-(--shell-dot)" />
        </div>
        <div className="absolute bottom-1 left-2 flex h-11 w-30 items-center gap-2.5 rounded-[16px] rounded-bl-[4px] bg-(--shell-sheet) px-3 ring-1 ring-(--shell-line)">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-(--shell-ink) text-white dark:bg-white/20 [&_svg]:text-white!">
            {icon}
          </span>
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="h-1.5 w-full rounded-full bg-(--shell-pill-muted)" />
            <span className="h-1.5 w-3/5 rounded-full bg-(--shell-pill-muted)" />
          </span>
        </div>
        <span className="absolute top-0 left-11 size-1 rounded-full bg-(--shell-dot)" />
        <span className="absolute top-11 right-0 size-1.5 rounded-full bg-(--shell-dot)" />
        <span className="absolute bottom-5 left-0 size-1 rounded-full bg-(--shell-dot)" />
      </div>

      <div className="flex flex-col items-center gap-1">
        {title && (
          <p className="max-w-sm text-sm font-medium text-(--shell-ink)">
            {title}
          </p>
        )}
        {description && (
          <div className="max-w-xs text-xs leading-relaxed text-balance text-(--shell-ink-soft)">
            {description}
          </div>
        )}
      </div>

      {action && <div className="mt-0.5">{action}</div>}
    </div>
  );
}

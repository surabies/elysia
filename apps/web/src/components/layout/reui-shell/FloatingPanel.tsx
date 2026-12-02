"use client";

import * as React from "react";
import { ChevronLeft, PanelRightClose } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FloatingPanelProps {
  title?: string;
  headerRight?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  width?: number;
  onResizeMouseDown?: (e: React.MouseEvent) => void;
  isResizing?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FloatingPanel({
  title = "Detail laporan",
  headerRight,
  open,
  onToggle,
  width = 360,
  onResizeMouseDown,
  isResizing = false,
  children,
  className,
}: FloatingPanelProps) {
  return (
    <>
      <aside
        aria-label={title}
        style={
          open
            ? ({
                "--floating-panel-w": `${width}px`,
              } as React.CSSProperties)
            : undefined
        }
        className={cn(
          "relative shrink-0 flex-col xl:pt-11",
          isResizing
            ? "transition-none select-none"
            : "transition-[width,opacity,transform] duration-200 ease-out",
          open
            ? "flex w-full xl:w-[var(--floating-panel-w,360px)] xl:h-full opacity-100"
            : "hidden xl:block xl:w-0 xl:overflow-hidden opacity-0 pointer-events-none",
          className,
        )}
      >
        {/* Left Resize Handle on Desktop XL */}
        {open && onResizeMouseDown && (
          <div
            aria-hidden="true"
            onMouseDown={onResizeMouseDown}
            className="hidden xl:block absolute top-14 bottom-4 -left-3 w-3 cursor-col-resize z-40 select-none"
          />
        )}

        {/* Double-Bezel Beacon Card Frame: p-1 outer + rounded-[18px] tinted header */}
        <div className="flex max-h-[72vh] xl:max-h-none xl:h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-[22px] bg-(--shell-panel) p-1 text-(--shell-ink) shadow-[0_0_12px_0_rgba(0,0,0,0.04)] dark:border dark:border-(--shell-line) dark:shadow-none">
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {/* Beacon-style Tinted Inner Header */}
            <header className="flex h-9 shrink-0 items-center justify-between gap-2 rounded-[18px] bg-(--shell-tint) pl-3.5 pr-1">
              <h2 className="truncate text-sm font-medium text-(--shell-ink)">
                {title}
              </h2>
              <div className="flex shrink-0 items-center gap-1.5">
                {headerRight}
                <button
                  type="button"
                  onClick={onToggle}
                  aria-label="Sembunyikan panel detail"
                  title="Sembunyikan panel detail"
                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-white text-(--shell-ink-icon) shadow-2xs transition-colors hover:bg-(--shell-pill) hover:text-(--shell-ink) dark:bg-white/10 dark:hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-(--shell-ink)/40 focus-visible:outline-none"
                >
                  <PanelRightClose className="size-3.5" />
                </button>
              </div>
            </header>

            {/* Scrollable Body */}
            <div className="reui-thin-scroll flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-2.5 pb-2.5 pt-0.5">
              {children}
            </div>
          </div>
        </div>
      </aside>

      {/* Floating Re-open Trigger Pill on Right Edge when Collapsed (Aligned via xl:pt-11) */}
      {!open && (
        <div className="flex shrink-0 xl:items-start xl:pt-11">
          <button
            type="button"
            onClick={onToggle}
            aria-label="Buka panel detail"
            title="Buka panel detail"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-panel) px-3 text-xs font-medium text-(--shell-ink) shadow-[0_0_12px_0_rgba(0,0,0,0.04)] transition-colors hover:bg-(--shell-sheet) focus-visible:ring-2 focus-visible:ring-(--shell-ink)/40 focus-visible:outline-none"
          >
            <ChevronLeft className="size-3.5 text-(--shell-ink-icon)" />
            <span className="xl:hidden">{title}</span>
            <span className="hidden xl:inline">Detail</span>
          </button>
        </div>
      )}
    </>
  );
}

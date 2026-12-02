"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface FolderTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

export interface TabCardProps<T extends string = string> {
  tabs: FolderTabItem<T>[];
  activeTab: T;
  onTabChange?: (id: T) => void;
  tabBarRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

const TAB_WIDTH = 212;
const SLOPE_W = 50.8;
const CORNER_R = 22;

/**
 * Menghasilkan path SVG kurva S-trapezoid presisi identik dengan robot-fleet.reui.io/robots
 */
function buildFolderTabPath(index: number): string {
  if (index === 0) {
    const xRightTop = TAB_WIDTH;
    const xRightBot = TAB_WIDTH + SLOPE_W;
    return [
      `M ${CORNER_R} 0`,
      `H ${xRightTop}`,
      `C ${xRightTop + 7.862} 0 ${xRightTop + 15.126} 4.195 ${xRightTop + 19.055} 11.0042`,
      `L ${xRightTop + 31.746} 32.9958`,
      `C ${xRightTop + 35.675} 39.805 ${xRightTop + 42.939} 45 ${xRightBot} 45`,
      `H 0`,
      `V ${CORNER_R}`,
      `C 0 9.8497 9.8497 0 ${CORNER_R} 0`,
      `Z`,
    ].join(" ");
  }

  const xLeftTop = index * TAB_WIDTH;
  const xLeftBot = xLeftTop + SLOPE_W;
  const xRightTop = (index + 1) * TAB_WIDTH;
  const xRightBot = xRightTop + SLOPE_W;

  return [
    `M ${xLeftTop} 0`,
    `H ${xRightTop}`,
    `C ${xRightTop + 7.862} 0 ${xRightTop + 15.126} 4.195 ${xRightTop + 19.055} 11.0042`,
    `L ${xRightTop + 31.746} 32.9958`,
    `C ${xRightTop + 35.675} 39.805 ${xRightTop + 42.939} 45 ${xRightBot} 45`,
    `H ${xLeftBot}`,
    `C ${xLeftTop + 42.939} 45 ${xLeftTop + 35.675} 39.805 ${xLeftTop + 31.746} 32.9958`,
    `L ${xLeftTop + 19.055} 11.0042`,
    `C ${xLeftTop + 15.126} 4.195 ${xLeftTop + 7.862} 0 ${xLeftTop} 0`,
    `Z`,
  ].join(" ");
}

/**
 * Ketika tab > 0 sedang aktif, kedua kakinya melebar simetris menyatu ke atap kartu
 */
function buildActiveNonFirstTabPath(index: number): string {
  const xLeftTop = index * TAB_WIDTH + 18;
  const xLeftBot = xLeftTop - SLOPE_W;
  const xRightTop = (index + 1) * TAB_WIDTH;
  const xRightBot = xRightTop + SLOPE_W;

  return [
    `M ${xLeftTop} 0`,
    `H ${xRightTop}`,
    `C ${xRightTop + 7.862} 0 ${xRightTop + 15.126} 4.195 ${xRightTop + 19.055} 11.0042`,
    `L ${xRightTop + 31.746} 32.9958`,
    `C ${xRightTop + 35.675} 39.805 ${xRightTop + 42.939} 45 ${xRightBot} 45`,
    `H ${xLeftBot}`,
    `C ${xLeftBot + 7.862} 45 ${xLeftBot + 15.126} 39.805 ${xLeftBot + 19.055} 32.9958`,
    `L ${xLeftBot + 31.746} 11.0042`,
    `C ${xLeftBot + 35.675} 4.195 ${xLeftBot + 42.939} 0 ${xLeftTop} 0`,
    `Z`,
  ].join(" ");
}

export function TabCard<T extends string = string>({
  tabs,
  activeTab,
  onTabChange,
  tabBarRight,
  children,
  className,
  bodyClassName,
}: TabCardProps<T>) {
  const activeIdx = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeTab),
  );
  const firstTabActive = activeIdx === 0;
  const totalCount = Math.max(tabs.length, 1);
  const svgWidth = totalCount * TAB_WIDTH + SLOPE_W + 8;

  return (
    <div
      data-slot="tabs"
      className={cn(
        "group/tabs relative flex min-h-0 min-w-0 flex-1 flex-col gap-0",
        className,
      )}
    >
      {/* LAYER 1: SVG Tab Tidak Aktif di Belakang (Translucent Kaca di Atas Mesh) */}
      {tabs.length > 1 && (
        <svg
          viewBox={`0 0 ${svgWidth} 45`}
          fill="none"
          aria-hidden="true"
          preserveAspectRatio="none"
          style={{ "--tabs-svg-w": `${svgWidth}px` } as React.CSSProperties}
          className="pointer-events-none absolute top-0 left-0 h-[37px] w-[min(100%,var(--tabs-svg-w))] overflow-visible lg:h-[45px]"
        >
          {tabs.map((t, idx) => {
            if (idx === activeIdx) return null;
            return (
              <path
                key={t.id}
                d={buildFolderTabPath(idx)}
                className={
                  idx % 2 === 1
                    ? "fill-white/45 dark:fill-white/[0.06]"
                    : "fill-white/35 dark:fill-white/[0.04]"
                }
              />
            );
          })}
        </svg>
      )}

      {/* LAYER 2: Permukaan Kartu Putih Menyatu dengan Tab Aktif + Soft Drop Shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 text-(--shell-sheet) drop-shadow-[0_0_12px_rgba(0,0,0,0.04)] dark:drop-shadow-none"
      >
        <svg
          viewBox={`0 0 ${svgWidth} 45`}
          fill="none"
          preserveAspectRatio="none"
          style={{ "--tabs-svg-w": `${svgWidth}px` } as React.CSSProperties}
          className="absolute top-0 left-0 h-[37px] w-[min(100%,var(--tabs-svg-w))] lg:h-[45px]"
        >
          <path
            d={
              firstTabActive
                ? buildFolderTabPath(0)
                : buildActiveNonFirstTabPath(activeIdx)
            }
            fill="currentColor"
          />
        </svg>
        <div
          className={cn(
            "absolute inset-x-0 top-9 bottom-0 rounded-[22px] bg-(--shell-sheet) lg:top-11",
            firstTabActive && "rounded-tl-none",
          )}
        />
      </div>

      {/* LAYER 3: Baris Tombol Tab Interaktif */}
      <div className="relative z-10 flex h-9 shrink-0 items-center justify-between gap-3 lg:h-11">
        <div
          role="tablist"
          aria-label="Tampilan halaman"
          style={{ "--tabs-svg-w": `${svgWidth}px` } as React.CSSProperties}
          className="inline-flex h-full w-[min(100%,var(--tabs-svg-w))] items-center justify-start gap-0"
        >
          {tabs.map((tab, idx) => {
            const isActive = tab.id === activeTab;
            const isInteractive = Boolean(onTabChange) && tabs.length > 1;
            const widthFraction = TAB_WIDTH / svgWidth;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (isInteractive && !isActive) {
                    onTabChange?.(tab.id);
                  }
                }}
                style={
                  {
                    width: `${(widthFraction * 100).toFixed(3)}%`,
                    paddingLeft: idx > 0 ? "18px" : undefined,
                  } as React.CSSProperties
                }
                className={cn(
                  "group/tab relative inline-flex h-full min-w-0 flex-none items-center justify-center gap-1.5 truncate px-3 text-xs font-medium whitespace-nowrap transition-colors select-none outline-none sm:text-[13.5px]",
                  isInteractive ? "cursor-pointer" : "cursor-default",
                  isActive
                    ? "text-(--shell-ink)"
                    : "text-(--shell-ink-soft) hover:text-(--shell-ink)",
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full px-2 py-0.5 group-focus-visible/tab:ring-2 group-focus-visible/tab:ring-(--shell-ink)/60">
                  {tab.icon && (
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center justify-center",
                        isActive
                          ? "text-(--shell-ink)"
                          : "text-(--shell-ink-soft)",
                      )}
                    >
                      {tab.icon}
                    </span>
                  )}
                  <span className="truncate">{tab.label}</span>
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        {tabBarRight && (
          <div className="hidden min-w-0 items-center gap-2 pr-3 md:flex">
            {tabBarRight}
          </div>
        )}
      </div>

      {/* LAYER 4: Badan Konten Kartu Utama */}
      <div
        role="tabpanel"
        className={cn(
          "reui-thin-scroll relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-3.5 sm:p-5 text-(--shell-ink)",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

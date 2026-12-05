"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ChevronRight,
  Layers,
  LayoutDashboard,
  Lock,
  MapPin,
  Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DrdTab } from "@/server/services/dashboard/drd.service";
import { prefetchDrdTab } from "../lib/drd-api";

export type DrdPillarId =
  | "ikhtisar"
  | "buku-besar"
  | "tarif-blok"
  | "kewilayahan"
  | "audit-taa";

export interface DrdPillarItem {
  step: number;
  id: DrdPillarId;
  defaultTab: DrdTab;
  label: string;
  icon: typeof LayoutDashboard;
  matchTabs: readonly DrdTab[];
}

export const DRD_PILLAR_ITEMS: readonly DrdPillarItem[] = [
  {
    step: 1,
    id: "ikhtisar",
    defaultTab: "ringkasan",
    label: "Ikhtisar Eksekutif",
    icon: LayoutDashboard,
    matchTabs: ["ringkasan"],
  },
  {
    step: 2,
    id: "buku-besar",
    defaultTab: "tagihan",
    label: "Buku Besar Rekening",
    icon: Receipt,
    matchTabs: ["tagihan", "pelanggan"],
  },
  {
    step: 3,
    id: "tarif-blok",
    defaultTab: "tarif",
    label: "Rekap Tarif & Blok",
    icon: Layers,
    matchTabs: ["tarif", "domestik"],
  },
  {
    step: 4,
    id: "kewilayahan",
    defaultTab: "kelurahan",
    label: "Kewilayahan & Rute",
    icon: MapPin,
    matchTabs: ["kelurahan", "rute", "cakupan"],
  },
  {
    step: 5,
    id: "audit-taa",
    defaultTab: "taa",
    label: "Audit TAA & Nol Pakai",
    icon: AlertTriangle,
    matchTabs: ["taa", "taa-kelurahan"],
  },
] as const;

export function resolvePillarFromTab(tab: DrdTab): DrdPillarId {
  const found = DRD_PILLAR_ITEMS.find((p) => p.matchTabs.includes(tab));
  return found?.id ?? "ikhtisar";
}

export function DrdSubNavBar({
  periode,
  activeTab,
  onSelectTab,
}: {
  periode: string;
  activeTab: DrdTab;
  onSelectTab: (tab: DrdTab) => void;
}) {
  const activePillar = resolvePillarFromTab(activeTab);

  // Panaskan tab utama di latar belakang saat idle agar klik pilar 0ms instan
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      prefetchDrdTab(periode, "ringkasan");
      prefetchDrdTab(periode, "tagihan");
      prefetchDrdTab(periode, "tarif");
      prefetchDrdTab(periode, "kelurahan");
    }, 160);
    return () => window.clearTimeout(timer);
  }, [periode]);

  return (
    <nav
      aria-label="Pilar Laporan DRD"
      className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-border bg-(--ds-gray-100)/70 p-1"
    >
      <div className="flex flex-wrap items-center gap-1">
        {DRD_PILLAR_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const isActive = item.id === activePillar;

          return (
            <React.Fragment key={item.id}>
              <button
                type="button"
                aria-current={isActive ? "page" : undefined}
                onMouseEnter={() => prefetchDrdTab(periode, item.defaultTab)}
                onFocus={() => prefetchDrdTab(periode, item.defaultTab)}
                onClick={() => onSelectTab(item.defaultTab)}
                className={cn(
                  "relative inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 select-none",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="drd-subnav-active-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md border border-border bg-card shadow-2xs"
                  />
                )}

                <span
                  className={cn(
                    "relative z-10 inline-flex size-4 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold transition-colors",
                    isActive
                      ? "bg-foreground text-background"
                      : "bg-(--ds-gray-200) text-muted-foreground",
                  )}
                >
                  {item.step}
                </span>
                <Icon
                  className={cn(
                    "relative z-10 size-3.5 shrink-0 transition-colors duration-150",
                    isActive ? "text-foreground" : "text-muted-foreground",
                  )}
                />
                <span className="relative z-10">{item.label}</span>
              </button>

              {idx < DRD_PILLAR_ITEMS.length - 1 && (
                <ChevronRight
                  aria-hidden="true"
                  className="hidden size-3 shrink-0 text-muted-foreground/45 sm:block"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      <Link
        href="/tools-tutup/monitoring-tutup-bulan"
        className="hidden h-7.5 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-card/70 hover:text-foreground md:inline-flex"
      >
        <Lock className="size-3.5" />
        <span>Konsol Tutup Bulan</span>
      </Link>
    </nav>
  );
}

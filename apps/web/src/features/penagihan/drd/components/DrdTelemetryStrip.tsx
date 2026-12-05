"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Droplets,
  Gauge,
  Minus,
  Receipt,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  formatAngkaId,
  formatRupiahId,
} from "@/features/penagihan/closing/lib/closing-format";
import { cn } from "@/lib/utils";
import type {
  DrdPeriodComparison,
  DrdSummary,
  DrdUnitMetrics,
} from "@/server/services/dashboard/drd.service";

function DeltaBadge({
  value,
  suffix = "%",
}: {
  value: number;
  suffix?: string;
}) {
  if (value > 0) {
    return (
      <Badge variant="green-subtle" size="sm" className="font-mono tabular-nums">
        <ArrowUpRight className="size-3" />
        <span>
          +{value}
          {suffix}
        </span>
      </Badge>
    );
  }
  if (value < 0) {
    return (
      <Badge variant="amber-subtle" size="sm" className="font-mono tabular-nums">
        <ArrowDownRight className="size-3" />
        <span>
          {value}
          {suffix}
        </span>
      </Badge>
    );
  }
  return (
    <Badge variant="gray-subtle" size="sm" className="font-mono tabular-nums">
      <Minus className="size-3" />
      <span>0{suffix}</span>
    </Badge>
  );
}

export function DrdTelemetryStrip({
  summary,
  komparasi,
  unitMetrik,
  onJumpToTaa,
}: {
  summary: DrdSummary;
  komparasi: DrdPeriodComparison;
  unitMetrik: DrdUnitMetrics;
  onJumpToTaa?: () => void;
}) {
  const hasPrev = komparasi.slLalu > 0 || komparasi.rpLalu > 0;

  return (
    <section
      aria-label="Telemetri Finansial & Operasional DRD"
      className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-5 xl:divide-x"
    >
      {/* 1. Lembar Rekening */}
      <div className="space-y-1 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            Lembar Rekening DRD
          </span>
          <Users className="size-3.5 text-muted-foreground" />
        </div>
        <div className="flex flex-wrap items-baseline gap-1.5 font-mono tabular-nums">
          <span className="text-base font-semibold text-foreground">
            {formatAngkaId(summary.jumlahPelanggan)}
          </span>
          <span className="text-xs text-muted-foreground">SL</span>
          {hasPrev && <DeltaBadge value={komparasi.deltaSl} suffix=" SL" />}
        </div>
        <p className="text-[11px] text-muted-foreground">
          {hasPrev
            ? `Lalu (${komparasi.periodeLalu}): ${formatAngkaId(komparasi.slLalu)} SL · ${formatAngkaId(summary.jumlahKelurahan)} kelurahan`
            : `${formatAngkaId(summary.jumlahDomestik)} domestik · ${formatAngkaId(summary.jumlahKelurahan)} kelurahan`}
        </p>
      </div>

      {/* 2. Volume Air Terjual */}
      <div className="space-y-1 border-border px-4 py-3 sm:border-l xl:border-l-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            Volume Air Terjual
          </span>
          <Droplets className="size-3.5 text-(--ds-blue-700)" />
        </div>
        <div className="flex flex-wrap items-baseline gap-1.5 font-mono tabular-nums">
          <span className="text-base font-semibold text-foreground">
            {formatAngkaId(summary.pemakaianM3)}
          </span>
          <span className="text-xs text-muted-foreground">m³</span>
          {hasPrev && <DeltaBadge value={komparasi.deltaM3Persen} suffix="%" />}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Rata-rata konsumsi:{" "}
          <strong className="font-mono font-medium text-foreground">
            {unitMetrik.rataM3PerSl} m³/SL
          </strong>
        </p>
      </div>

      {/* 3. Total Pendapatan DRD */}
      <div className="space-y-1 border-border px-4 py-3 sm:border-t xl:border-t-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            Total Nilai Tagihan DRD
          </span>
          <Receipt className="size-3.5 text-(--ds-green-700)" />
        </div>
        <div className="flex flex-wrap items-baseline gap-1.5 font-mono tabular-nums">
          <span className="text-base font-semibold text-(--ds-green-900)">
            {formatRupiahId(summary.totalTagihan)}
          </span>
          {hasPrev && <DeltaBadge value={komparasi.deltaRpPersen} suffix="%" />}
        </div>
        <p className="text-[11px] text-muted-foreground">
          {hasPrev
            ? `Lalu (${komparasi.periodeLalu}): ${formatRupiahId(komparasi.rpLalu)}`
            : "Akumulasi Harga Air + Beban + Admin + Limbah"}
        </p>
      </div>

      {/* 4. Tarif Efektif & ARPU */}
      <div className="space-y-1 border-border px-4 py-3 sm:border-t sm:border-l xl:border-t-0 xl:border-l-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            Tarif Efektif &amp; ARPU
          </span>
          <Gauge className="size-3.5 text-(--ds-purple-700)" />
        </div>
        <div className="flex items-baseline gap-1 font-mono tabular-nums">
          <span className="text-base font-semibold text-foreground">
            {formatRupiahId(unitMetrik.tarifEfektifPerM3)}
          </span>
          <span className="text-xs text-muted-foreground">/ m³</span>
        </div>
        <p className="text-[11px] text-muted-foreground">
          ARPU:{" "}
          <strong className="font-mono font-medium text-foreground">
            {formatRupiahId(unitMetrik.arpuPerSl)}
          </strong>{" "}
          / rekening
        </p>
      </div>

      {/* 5. Catatan TAA & Nol Pakai */}
      <div
        onClick={onJumpToTaa}
        role={onJumpToTaa ? "button" : undefined}
        tabIndex={onJumpToTaa ? 0 : undefined}
        onKeyDown={(e) => {
          if (onJumpToTaa && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onJumpToTaa();
          }
        }}
        className={cn(
          "space-y-1 border-border px-4 py-3 sm:col-span-2 sm:border-t xl:col-span-1 xl:border-t-0",
          onJumpToTaa &&
            "cursor-pointer transition-colors hover:bg-(--ds-gray-100)/60",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            Catatan TAA &amp; Nol Pakai
          </span>
          <AlertTriangle
            className={cn(
              "size-3.5",
              summary.jumlahTaa > 0
                ? "text-(--ds-amber-700)"
                : "text-muted-foreground",
            )}
          />
        </div>
        <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
          <span
            className={cn(
              "text-base font-semibold",
              summary.jumlahTaa > 0
                ? "text-(--ds-amber-900)"
                : "text-foreground",
            )}
          >
            {formatAngkaId(summary.jumlahTaa)}
          </span>
          <span className="text-xs text-muted-foreground">TAA</span>
          <Badge
            variant={summary.jumlahTaa > 0 ? "amber-subtle" : "green-subtle"}
            size="sm"
            className="font-mono"
          >
            {summary.dataTaaStatus.persenTaa}%
          </Badge>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {formatAngkaId(unitMetrik.jumlahNolPakai)} rekening pemakaian 0 m³
        </p>
      </div>
    </section>
  );
}

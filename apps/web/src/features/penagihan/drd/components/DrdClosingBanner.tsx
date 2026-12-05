"use client";

import Link from "next/link";
import {
  BarChart3,
  CalendarClock,
  ExternalLink,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatPeriodeLabelId,
  formatTanggalWaktuId,
} from "@/features/penagihan/closing/lib/closing-format";
import { cn } from "@/lib/utils";
import type { DrdClosingAuditMeta } from "@/server/services/dashboard/drd.service";

export function DrdClosingBanner({
  audit,
}: {
  audit: DrdClosingAuditMeta;
}) {
  const isOfficial = audit.sumberData === "DRD_RESMI";
  const dueFormatted = audit.tanggalJatuhTempo
    ? audit.tanggalJatuhTempo.slice(0, 10)
    : null;

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs sm:flex-row sm:items-center",
        isOfficial
          ? "border-(--ds-green-400) bg-(--ds-green-100)/70 text-(--ds-green-900)"
          : "border-(--ds-blue-400) bg-(--ds-blue-100)/75 text-(--ds-blue-900)",
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <div
          className={cn(
            "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border bg-card",
            isOfficial
              ? "border-(--ds-green-400) text-(--ds-green-700)"
              : "border-(--ds-blue-400) text-(--ds-blue-700)",
          )}
        >
          {isOfficial ? (
            <ShieldCheck className="size-3.5" />
          ) : (
            <Sparkles className="size-3.5" />
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">
              {isOfficial
                ? `Sertifikat Buku DRD Resmi · ${formatPeriodeLabelId(audit.periode)}`
                : `Mode Simulasi Pra-Closing · ${formatPeriodeLabelId(audit.periode)}`}
            </span>
            <Badge
              variant={isOfficial ? "green-subtle" : "blue-subtle"}
              size="sm"
              className="font-mono"
            >
              {isOfficial ? "LOCKED_BILLING" : "PROYEKSI RIIL"}
            </Badge>
          </div>

          {isOfficial ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
              {audit.ditutupOleh && (
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="size-3" />
                  <span>Disahkan oleh {audit.ditutupOleh}</span>
                </span>
              )}
              {audit.ditutupAt && (
                <span className="font-mono tabular-nums">
                  · Kunci: {formatTanggalWaktuId(audit.ditutupAt)}
                </span>
              )}
              {dueFormatted && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <CalendarClock className="size-3" />
                  <span>Jatuh Tempo: {dueFormatted}</span>
                </span>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Periode {audit.periode} belum dikunci di tabel DRD resmi. Angka di
              bawah dihitung langsung dengan mesin tarif progresif yang identik
              dengan pratinjau Konsol Tutup Bulan.
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <Button asChild variant="outline" size="xs" className="bg-card">
          <Link href="/tools-tutup/create-perbandingan">
            <BarChart3 className="size-3" />
            <span>Komparasi Tarif</span>
          </Link>
        </Button>

        <Button
          asChild
          variant={isOfficial ? "outline" : "default"}
          size="xs"
          className={cn(isOfficial && "bg-card")}
        >
          <Link href="/tools-tutup/monitoring-tutup-bulan">
            <Lock className="size-3" />
            <span>{isOfficial ? "Bukti Tutup Bulan" : "Lanjut Kunci Buku"}</span>
            <ExternalLink className="size-2.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

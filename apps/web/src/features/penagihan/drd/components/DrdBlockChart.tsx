"use client";

import { Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DrdSummary } from "@/server/services/dashboard/drd.service";
import { formatCompactRupiah, formatNumber } from "./charts/drd-chart-utils";

const BLOCK_COLORS = [
  "var(--ds-blue-700)",
  "var(--ds-teal-700)",
  "var(--ds-amber-700)",
  "var(--ds-purple-700)",
];

export function DrdBlockChart({ data }: { data: DrdSummary["dataBlokProgresif"] }) {
  const totalRp = data.reduce((s, b) => s + b.subtotalRp, 0);
  const totalM3 = data.reduce((s, b) => s + b.volumeM3, 0);
  const isEmpty = totalRp <= 0 && totalM3 <= 0;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-col p-5 pb-4 sm:p-6 sm:pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 truncate text-sm font-semibold tracking-tight text-foreground">
              <Layers className="size-4 text-muted-foreground" />
              Pendapatan per Blok Tarif Progresif
            </h3>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
              Kontribusi volume dan harga air pada setiap tingkat blok konsumsi (Blok 1–4)
            </p>
          </div>
          <div className="shrink-0 text-right">
            <span className="text-xs font-semibold tabular-nums text-foreground">
              {formatCompactRupiah(totalRp)}
            </span>
            <p className="text-[11px] text-muted-foreground">Harga Air</p>
          </div>
        </div>

        {!isEmpty && (
          <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-(--ds-background-200)">
            {data
              .filter((b) => b.subtotalRp > 0)
              .map((b) => (
                <div
                  key={b.blok}
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${b.pangsaRpPersen}%`,
                    backgroundColor: BLOCK_COLORS[(b.blok - 1) % 4],
                  }}
                  title={`${b.label}: ${b.pangsaRpPersen}%`}
                />
              ))}
          </div>
        )}
      </div>

      {isEmpty ? (
        <div className="mx-5 mb-5 flex h-40 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground sm:mx-6">
          Belum ada pemakaian berblok pada periode ini.
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-2 px-5 pb-5 sm:px-6">
          {data.map((b) => (
            <div
              key={b.blok}
              className="flex flex-col gap-1.5 rounded-md px-2 py-1.5 transition-colors hover:bg-(--ds-background-200)"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: BLOCK_COLORS[(b.blok - 1) % 4] }}
                  />
                  <span className="truncate font-medium text-foreground">{b.label}</span>
                  <Badge variant="gray-subtle" size="sm" className="font-mono">
                    {b.rentang}
                  </Badge>
                </div>
                <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                  <span className="text-[11px] text-muted-foreground">
                    {formatNumber(b.volumeM3)} m³
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    {formatCompactRupiah(b.subtotalRp)}
                  </span>
                  <span className="w-11 text-right text-[11px] text-muted-foreground">
                    {b.pangsaRpPersen}%
                  </span>
                </div>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-(--ds-background-200)">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${b.pangsaVolumePersen}%`,
                    backgroundColor: BLOCK_COLORS[(b.blok - 1) % 4],
                  }}
                />
              </div>
            </div>
          ))}
          <p className="pt-1 text-[11px] text-muted-foreground">
            Bar tipis = pangsa volume · Bar atas = pangsa rupiah ·{" "}
            {formatNumber(data[3]?.jumlahSlPuncak ?? 0)} SL mencapai Blok 4
          </p>
        </div>
      )}
    </div>
  );
}

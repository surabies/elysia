"use client"

import * as React from "react"
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts"
import { formatAngka, formatBulanTahun } from "./format"
import type { BarisRiwayatPemakaian } from "./types"

interface ChartPoint {
  thbl: string
  label: string
  pakai: number
}

export function RiwayatPelangganChart({
  riwayat,
}: {
  riwayat: BarisRiwayatPemakaian[]
}) {
  const data = React.useMemo<ChartPoint[]>(() => {
    return [...riwayat]
      .slice(0, 12)
      .reverse()
      .map((item) => ({
        thbl: item.thbl,
        label: formatBulanTahun(item.thbl),
        pakai:
          item.pemakaianM3 !== null && Number.isFinite(item.pemakaianM3)
            ? Math.max(0, item.pemakaianM3)
            : 0,
      }))
  }, [riwayat])

  if (data.length === 0) return null

  return (
    <div
      className="rounded-md border border-border bg-card/50 px-2.5 pt-2 pb-1"
      aria-label="Grafik pemakaian air per bulan"
    >
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          Tren Pemakaian ({data.length} bln)
        </span>
        <span className="text-[11px] text-muted-foreground">m³</span>
      </div>
      <div className="h-[88px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 2, left: 2, bottom: 0 }}
          >
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              tickFormatter={(val: string) => val.split(" ")[0] ?? val}
            />
            <Tooltip
              cursor={{ fill: "var(--accent)", opacity: 0.45 }}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null
                const titik = payload[0]?.payload as ChartPoint | undefined
                if (!titik) return null
                return (
                  <div className="rounded-md border border-border bg-popover px-2 py-1 text-xs shadow-xs">
                    <p className="font-medium text-popover-foreground">
                      {titik.label}
                    </p>
                    <p className="font-mono text-muted-foreground tabular-nums">
                      {formatAngka(titik.pakai)} m³
                    </p>
                  </div>
                )
              }}
            />
            <Bar
              dataKey="pakai"
              fill="var(--highlight, #0070f3)"
              radius={[3, 3, 0, 0]}
              maxBarSize={18}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

"use client"

import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  Rectangle,
} from "recharts"
import { SectionLabel } from "./Atoms"
import {
  formatBulanSingkat,
  formatPeriode,
  formatRupiah,
} from "../../lib/format"
import type { HasilCekTagihan, TagihanPublik } from "../../lib/api"

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{label}</p>
      <p className="text-muted-foreground">
        Pemakaian:{" "}
        <span className="font-mono font-bold text-[#0070f3] dark:text-sky-400">
          {payload[0]!.value} m³
        </span>
      </p>
    </div>
  )
}

function KonsumsiCard({
  terbaru,
  riwayat,
}: {
  terbaru: TagihanPublik
  riwayat: TagihanPublik[]
}) {
  const BAR_SIZE = 22
  const chartData = [...riwayat].reverse().map((t) => ({
    periode: t.periode,
    bulan: formatBulanSingkat(t.periode),
    pemakaian: t.pemakaianM3,
    isTerbaru: t.periode === terbaru.periode,
  }))

  const rataRata =
    riwayat.length > 0
      ? Math.round(
          riwayat.reduce((acc, item) => acc + item.pemakaianM3, 0) /
            riwayat.length
        )
      : 0

  return (
    <div className="rounded-2xl border border-border/80 bg-muted/25 p-3.5 sm:p-4 dark:border-white/8 dark:bg-zinc-900/50">
      <div className="flex items-start justify-between gap-2 pb-2">
        <div>
          <SectionLabel>Tren Konsumsi Air</SectionLabel>
          <p className="-mt-1 text-xs font-medium text-muted-foreground">
            {formatPeriode(terbaru.periode)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-xl font-bold tabular-nums text-foreground sm:text-2xl">
            {terbaru.pemakaianM3}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              m³
            </span>
          </p>
          {riwayat.length >= 2 ? (
            <p className="font-mono text-[10.5px] text-muted-foreground">
              Rata-rata {rataRata} m³/bln
            </p>
          ) : null}
        </div>
      </div>

      {chartData.length >= 2 && (
        <div className="pt-2">
          <ResponsiveContainer width="100%" height={100}>
            <BarChart
              data={chartData}
              barSize={BAR_SIZE}
              margin={{ top: 4, right: 0, left: -5, bottom: 0 }}
            >
              <XAxis
                dataKey="bulan"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{
                  fill: "color-mix(in srgb, var(--muted-foreground) 10%, transparent)",
                }}
              />
              <Bar
                dataKey="pemakaian"
                radius={[6, 6, 2, 2]}
                shape={(
                  props: React.ComponentProps<typeof Rectangle> & {
                    payload?: { isTerbaru?: boolean }
                  }
                ) => {
                  const { payload, ...rect } = props
                  return (
                    <Rectangle
                      {...rect}
                      fill={
                        payload?.isTerbaru
                          ? "#0070f3"
                          : "color-mix(in srgb, var(--muted-foreground) 24%, transparent)"
                      }
                    />
                  )
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

function RiwayatList({ riwayat }: { riwayat: TagihanPublik[] }) {
  return (
    <div>
      <SectionLabel>Riwayat Tagihan Terbit</SectionLabel>
      <div className="rounded-2xl border border-border/80 bg-muted/25 px-3.5 sm:px-4 dark:border-white/8 dark:bg-zinc-900/45">
        {riwayat.map((t, i) => (
          <div
            key={t.periode}
            className={`flex items-center justify-between gap-2 py-3 ${
              i < riwayat.length - 1
                ? "border-b border-dashed border-border/65"
                : ""
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
                {formatPeriode(t.periode)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Pemakaian{" "}
                <span className="font-mono font-semibold text-foreground/85">
                  {t.pemakaianM3} m³
                </span>
              </p>
            </div>
            <p className="shrink-0 font-mono text-xs font-bold tabular-nums text-foreground sm:text-sm">
              {formatRupiah(t.totalTagihan)}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
        Daftar ini menampilkan rekening tagihan yang diterbitkan beserta
        pemakaiannya pada 6 periode terakhir.
      </p>
    </div>
  )
}

export function TabRiwayat({ hasil }: { hasil: HasilCekTagihan }) {
  const riwayat = hasil.tagihan.slice(0, 6)
  const terbaru = riwayat[0]

  if (!terbaru) {
    return (
      <div className="py-6 text-center text-sm text-muted-foreground">
        Tidak ada data riwayat tagihan.
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <KonsumsiCard terbaru={terbaru} riwayat={riwayat} />
      <RiwayatList riwayat={riwayat} />
    </div>
  )
}

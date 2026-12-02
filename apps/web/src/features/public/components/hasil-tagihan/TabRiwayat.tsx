"use client"

// features/publik/components/hasil-tagihan/tab-riwayat.tsx — grafik pemakaian
// & daftar tagihan beberapa periode terakhir.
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
    <div className="rounded-lg border bg-background px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-foreground">{label}</p>
      <p className="text-muted-foreground">
        Pemakaian:{" "}
        <span className="font-mono font-semibold text-foreground">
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
  const BAR_SIZE = 20
  const chartData = [...riwayat].reverse().map((t) => ({
    periode: t.periode,
    bulan: formatBulanSingkat(t.periode),
    pemakaian: t.pemakaianM3,
    isTerbaru: t.periode === terbaru.periode,
  }))

  return (
    <div className="rounded-xl border border-border/75 bg-muted/30 p-3 sm:p-4">
      <SectionLabel>Konsumsi bulan ini</SectionLabel>
      <div className="space-y-2.5">
        <div className="flex items-end justify-between gap-2">
          <p className="text-xs sm:text-sm text-muted-foreground">
            {formatPeriode(terbaru.periode)}
          </p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-foreground">
            {terbaru.pemakaianM3}{" "}
            <span className="text-xs sm:text-sm font-normal text-muted-foreground">
              m³
            </span>
          </p>
        </div>

        {/* Recharts merender kotak kosong untuk 1 titik data — pelanggan
            baru dengan satu periode tagihan hanya melihat angka di atas. */}
        {chartData.length >= 2 && (
          <ResponsiveContainer width="100%" height={92}>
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
                  fill: "color-mix(in srgb, var(--muted-foreground) 12%, transparent)",
                }}
              />
              <Bar
                dataKey="pemakaian"
                radius={[4, 4, 0, 0]}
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
                          ? "var(--foreground)"
                          : "color-mix(in srgb, var(--muted-foreground) 25%, transparent)"
                      }
                    />
                  )
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}

/// Riwayat TAGIHAN, bukan riwayat pembayaran — judul lama menjanjikan hal
/// yang tidak pernah ada isinya. Tiap baris hanya menyatakan apa yang memang
/// kita ketahui: periode, pemakaian, dan jumlah yang ditagihkan. Tidak ada
/// titik warna, label lunas, maupun angka merah, karena ketiganya adalah
/// pernyataan tentang pembayaran (lihat catatan di header.tsx).
function RiwayatList({ riwayat }: { riwayat: TagihanPublik[] }) {
  return (
    <div>
      <SectionLabel>Riwayat tagihan</SectionLabel>
      <div className="rounded-xl border border-border/75 bg-muted/25 px-3 sm:px-4">
        {riwayat.map((t, i) => (
          <div
            key={t.periode}
            className={`flex items-center justify-between gap-2 py-2.5 sm:py-3 ${i < riwayat.length - 1 ? "border-b border-dashed border-border/60" : ""}`}
          >
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
                {formatPeriode(t.periode)}
              </p>
              <p className="text-[10.5px] sm:text-[11px] text-muted-foreground">
                Pemakaian <span className="font-mono font-medium text-foreground/85">{t.pemakaianM3} m³</span>
              </p>
            </div>
            <p className="font-mono text-xs sm:text-sm font-bold text-foreground tabular-nums shrink-0">
              {formatRupiah(t.totalTagihan)}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-[10.5px] sm:text-[11px] leading-relaxed text-muted-foreground">
        Daftar ini menampilkan tagihan yang diterbitkan beserta pemakaiannya.
        Status pembayaran dapat dipastikan melalui kanal pembayaran atau kantor pelayanan.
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
    <div className="space-y-4 sm:space-y-6">
      <KonsumsiCard terbaru={terbaru} riwayat={riwayat} />
      <RiwayatList riwayat={riwayat} />
    </div>
  )
}

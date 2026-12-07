"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import {
  formatAngka,
  formatBulanTahun,
  formatRupiah,
  formatTanggalIndo,
  isTanggalBayarKosong,
  nilaiAtauDash,
  thblBulanBerjalan,
} from "./format"
import type { BarisRiwayatPemakaian } from "./types"

function KodeBadge({ kode }: { kode: string | null }) {
  if (!kode || kode.trim() === "") {
    return <span className="text-muted-foreground">—</span>
  }
  return (
    <Badge
      variant="outline"
      className="rounded-md px-1 py-0 font-mono text-[10px] font-medium text-muted-foreground"
    >
      {kode}
    </Badge>
  )
}

export function RiwayatPelangganTabel({
  riwayat,
}: {
  riwayat: BarisRiwayatPemakaian[]
}) {
  const thblSekarang = thblBulanBerjalan()

  if (riwayat.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
        Belum ada riwayat pemakaian untuk pelanggan ini.
      </div>
    )
  }

  return (
    <div className="w-full overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[600px] border-collapse text-xs">
        <thead className="sticky top-0 z-10 border-b border-border bg-muted/70 text-[11px] font-medium text-muted-foreground backdrop-blur-xs">
          <tr>
            <th scope="col" className="px-2 py-1.5 text-left">
              Bulan
            </th>
            <th scope="col" className="px-2 py-1.5 text-right">
              Awal
            </th>
            <th scope="col" className="px-2 py-1.5 text-right">
              Akhir
            </th>
            <th scope="col" className="px-2 py-1.5 text-right">
              Pakai (m³)
            </th>
            <th scope="col" className="px-2 py-1.5 text-left">
              Keterangan
            </th>
            <th scope="col" className="px-2 py-1.5 text-right">
              Harga
            </th>
            <th scope="col" className="px-2 py-1.5 text-left">
              Tgl. Bayar
            </th>
            <th scope="col" className="px-2 py-1.5 text-center">
              KAS
            </th>
            <th scope="col" className="px-2 py-1.5 text-center">
              LKT
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {riwayat.map((row) => {
            const bulanBerjalan = row.thbl === thblSekarang
            const belumBayar =
              row.statusLunas === false ||
              (row.statusLunas === null && isTanggalBayarKosong(row.tglBayar))

            return (
              <tr
                key={row.thbl}
                className={cn(
                  "transition-colors hover:bg-muted/40",
                  bulanBerjalan && "bg-[var(--highlight,#0070f3)]/[0.06]"
                )}
              >
                <td className="whitespace-nowrap px-2 py-1.5 font-medium text-foreground">
                  <div className="flex items-center gap-1.5">
                    <span>{formatBulanTahun(row.thbl)}</span>
                    {bulanBerjalan && (
                      <span
                        className="size-1.5 rounded-full bg-[var(--highlight,#0070f3)]"
                        title="Bulan berjalan"
                      />
                    )}
                  </div>
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono tabular-nums text-muted-foreground">
                  {formatAngka(row.standAwal)}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono tabular-nums text-foreground">
                  {formatAngka(row.standAkhir)}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono font-medium tabular-nums text-foreground">
                  {formatAngka(row.pemakaianM3)}
                </td>
                <td
                  className="max-w-[140px] truncate px-2 py-1.5 text-muted-foreground"
                  title={row.keteranganCatat ?? undefined}
                >
                  {nilaiAtauDash(row.keteranganCatat)}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-right font-mono tabular-nums text-foreground">
                  {formatRupiah(row.harga)}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5">
                  {row.statusLunas === true &&
                  isTanggalBayarKosong(row.tglBayar) ? (
                    <Badge
                      variant="outline"
                      className="rounded-md border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      Lunas
                    </Badge>
                  ) : belumBayar ? (
                    <Badge
                      variant="outline"
                      className="rounded-md border-amber-500/30 bg-amber-500/10 px-1.5 py-0 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                    >
                      Belum bayar
                    </Badge>
                  ) : (
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {formatTanggalIndo(row.tglBayar)}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-center">
                  <KodeBadge kode={row.kas} />
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-center">
                  <KodeBadge kode={row.lkt} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

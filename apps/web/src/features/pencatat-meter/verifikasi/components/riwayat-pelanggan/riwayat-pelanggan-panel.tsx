"use client"

import * as React from "react"
import { AlertCircle, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatAngka, formatTanggalJam } from "./format"
import { RiwayatPelangganChart } from "./riwayat-pelanggan-chart"
import { RiwayatPelangganHeader } from "./riwayat-pelanggan-header"
import { RiwayatPelangganInfo } from "./riwayat-pelanggan-info"
import { RiwayatPelangganSkeleton } from "./riwayat-pelanggan-skeleton"
import { RiwayatPelangganTabel } from "./riwayat-pelanggan-tabel"
import { useRiwayatPelanggan } from "./use-riwayat-pelanggan"

function KartuRingkas({
  label,
  nilai,
  satuan,
}: {
  label: string
  nilai: string
  satuan?: string
}) {
  return (
    <div className="min-w-0 rounded-md border border-border bg-card/60 px-2.5 py-2">
      <p className="truncate text-[11px] font-medium text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 truncate font-mono text-base font-semibold tracking-tight text-foreground tabular-nums">
        {nilai}
        {satuan && nilai !== "—" && (
          <span className="ml-1 text-[11px] font-normal text-muted-foreground">
            {satuan}
          </span>
        )}
      </p>
    </div>
  )
}

export function RiwayatPelangganPanel({
  nolg,
  onTutup,
  autoFocus = false,
}: {
  nolg: string | null | undefined
  onTutup?: () => void
  autoFocus?: boolean
}) {
  const { data, memuat, galat, cobaLagi } = useRiwayatPelanggan(nolg)
  const panelRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (autoFocus && nolg && panelRef.current) {
      panelRef.current.focus()
    }
  }, [autoFocus, nolg])

  const ringkasan = React.useMemo(() => {
    const rows = data?.riwayat ?? []
    if (rows.length === 0) {
      return {
        pemakaianTerakhir: null as number | null,
        standAkhirTerakhir: null as number | null,
        rataRataPemakaian: null as number | null,
      }
    }

    const terbaru = rows[0]
    const daftarPakai = rows
      .map((r) => r.pemakaianM3)
      .filter((v): v is number => v !== null && Number.isFinite(v))

    const rataRata =
      daftarPakai.length > 0
        ? Math.round(
            (daftarPakai.reduce((acc, cur) => acc + cur, 0) /
              daftarPakai.length) *
              10
          ) / 10
        : null

    return {
      pemakaianTerakhir: terbaru?.pemakaianM3 ?? null,
      standAkhirTerakhir: terbaru?.standAkhir ?? null,
      rataRataPemakaian: rataRata,
    }
  }, [data])

  if (!nolg) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted-foreground">
        Pilih baris pelanggan untuk melihat riwayat Infolang.
      </div>
    )
  }

  if (memuat && !data) {
    return <RiwayatPelangganSkeleton />
  }

  if (galat && !data) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center gap-2.5 p-6 text-center"
      >
        <AlertCircle className="size-5 text-destructive" aria-hidden />
        <p className="text-xs text-destructive">{galat}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={cobaLagi}
          className="h-7 gap-1.5 rounded-md text-xs"
        >
          <RotateCcw className="size-3" />
          Coba lagi
        </Button>
      </div>
    )
  }

  if (!data) return null

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      aria-label={`Riwayat pelanggan ${data.profil.nama}`}
      aria-busy={memuat}
      className="flex w-full min-w-0 flex-col focus:outline-none"
    >
      <RiwayatPelangganHeader profil={data.profil} onTutup={onTutup} />

      <div className="flex flex-col gap-3 p-3">
        {galat && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
          >
            <span className="truncate">{galat}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={cobaLagi}
              className="h-6 px-2 text-xs text-destructive hover:text-destructive"
            >
              Coba lagi
            </Button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <KartuRingkas
            label="Pakai Terakhir"
            nilai={formatAngka(ringkasan.pemakaianTerakhir)}
            satuan="m³"
          />
          <KartuRingkas
            label="Stand Akhir"
            nilai={formatAngka(ringkasan.standAkhirTerakhir)}
          />
          <KartuRingkas
            label="Rata-rata"
            nilai={formatAngka(ringkasan.rataRataPemakaian)}
            satuan="m³"
          />
        </div>

        <RiwayatPelangganChart riwayat={data.riwayat} />

        <Tabs defaultValue="riwayat" className="w-full min-w-0">
          <TabsList className="flex w-full items-center">
            <TabsTrigger value="riwayat" className="flex-1 py-0 text-xs">
              Riwayat
            </TabsTrigger>
            <TabsTrigger value="profil" className="flex-1 py-0 text-xs">
              Profil
            </TabsTrigger>
          </TabsList>

          <TabsContent value="riwayat" className="mt-2.5">
            <RiwayatPelangganTabel riwayat={data.riwayat} />
          </TabsContent>

          <TabsContent value="profil" className="mt-2.5">
            <RiwayatPelangganInfo profil={data.profil} />
          </TabsContent>
        </Tabs>

        <footer className="border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
          Data per {formatTanggalJam(data.generatedAt)}
        </footer>
      </div>
    </div>
  )
}

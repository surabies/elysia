"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock3,
  Copy,
  ImageIcon,
  Share2,
} from "lucide-react"
import { toast } from "sonner"
import { BingkaiFoto } from "@/components/BingkaiFoto"
import { Button } from "@/components/ui/button"
import { TombolUtama } from "./TombolUtama"
import {
  statusLaporanMandiriWarga,
  formatWaktu,
  samarkanNomorLangganan,
} from "../lib/format"
import { cn } from "@/lib/utils"

export interface HasilLaporanTampilan {
  nomorLangganan: string
  nama: string
  periodeLabel: string
  stand: number
  fotoPreviewUrl: string
  status: string
  createdAt: string
  pesan: string
}

export function LaporMeterSukses({
  hasil,
  onReset,
}: {
  hasil: HasilLaporanTampilan
  onReset: () => void
}) {
  const status = statusLaporanMandiriWarga(hasil.status)
  const [disalin, setDisalin] = React.useState(false)

  async function bagikanBukti() {
    const teks = [
      "BUKTI LAPOR METER MANDIRI — PERUMDA TIRTAWENING",
      `Nama Pelapor: ${hasil.nama}`,
      `No. Langganan: ${samarkanNomorLangganan(hasil.nomorLangganan)}`,
      `Periode: ${hasil.periodeLabel}`,
      `Stand Dilaporkan: ${hasil.stand.toLocaleString("id-ID")} m³`,
      `Waktu: ${formatWaktu(hasil.createdAt)} WIB`,
      `Status: ${status.label}`,
    ].join("\n")

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Bukti Lapor Meter ${hasil.periodeLabel}`,
          text: teks,
          url: `${window.location.origin}/lapor-meter?tab=cek&nomor=${hasil.nomorLangganan}`,
        })
        return
      } catch {
        // Lanjut ke salin teks bila dialog share dibatalkan
      }
    }

    try {
      await navigator.clipboard.writeText(teks)
      setDisalin(true)
      toast.success("Rincian bukti lapor berhasil disalin")
      setTimeout(() => setDisalin(false), 2500)
    } catch {
      toast.error("Gagal menyalin bukti laporan")
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Radiant Fintech Confirmation Header */}
      <div className="flex flex-col items-center gap-2.5 pt-1 text-center">
        <div className="relative flex size-14 items-center justify-center sm:size-16">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-pulse rounded-full bg-emerald-500/20 blur-xl"
          />
          <span className="relative flex size-14 items-center justify-center rounded-full border border-emerald-500/35 bg-emerald-500/12 text-emerald-600 shadow-sm sm:size-16 dark:text-emerald-400">
            <BadgeCheck className="size-7 sm:size-8" />
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
            Laporan Meter Berhasil Diterima
          </h2>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            {hasil.pesan}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold shadow-2xs",
            status.badgeClass
          )}
        >
          <span className={cn("size-1.5 rounded-full", status.dotClass)} />
          {status.label}
        </span>
      </div>

      {/* 3-Step Verification Progress Stepper */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border/80 bg-muted/35 p-2.5 text-center dark:border-white/8 dark:bg-zinc-900/60">
        <div className="flex flex-col items-center gap-1 rounded-xl bg-card px-2 py-2 shadow-2xs dark:bg-zinc-800/90">
          <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check className="size-3 stroke-[2.75]" />
          </span>
          <span className="text-[10.5px] font-bold text-foreground">
            1. Terkirim
          </span>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-xl border border-[#0070f3]/25 bg-[#0070f3]/8 px-2 py-2 dark:border-sky-400/25 dark:bg-sky-400/10">
          <span className="relative flex size-5 items-center justify-center rounded-full bg-[#0070f3]/20 text-[#0070f3] dark:text-sky-300">
            <span className="size-2 animate-pulse rounded-full bg-[#0070f3] dark:bg-sky-400" />
          </span>
          <span className="text-[10.5px] font-semibold text-[#0070f3] dark:text-sky-300">
            2. Verifikasi
          </span>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 opacity-60">
          <span className="flex size-5 items-center justify-center rounded-full border border-border bg-background font-mono text-[10px] font-semibold text-muted-foreground">
            3
          </span>
          <span className="text-[10.5px] font-medium text-muted-foreground">
            Rekening
          </span>
        </div>
      </div>

      {/* Digital Receipt Card */}
      <div className="overflow-hidden rounded-2xl border border-border/85 bg-muted/25 dark:border-white/10 dark:bg-zinc-900/50">
        <div className="flex items-center justify-between border-b border-dashed border-border px-4 py-2.5 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          <span>Tanda Terima Digital</span>
          <span>{formatWaktu(hasil.createdAt)} WIB</span>
        </div>

        <div className="space-y-2.5 p-4 text-xs">
          {[
            { label: "Nama Pelapor", value: hasil.nama, mono: false },
            {
              label: "No. Langganan",
              value: samarkanNomorLangganan(hasil.nomorLangganan),
              mono: true,
            },
            {
              label: "Periode Tagihan",
              value: hasil.periodeLabel,
              mono: false,
            },
            {
              label: "Angka Stand",
              value: `${hasil.stand.toLocaleString("id-ID")} m³`,
              mono: true,
              highlight: true,
            },
          ].map(({ label, value, mono, highlight }) => (
            <div
              key={label}
              className="flex items-center justify-between gap-3 border-b border-dashed border-border/70 pb-2 last:border-b-0 last:pb-0"
            >
              <span className="shrink-0 font-medium text-muted-foreground">
                {label}
              </span>
              <span
                className={cn(
                  "truncate text-right font-semibold text-foreground",
                  mono && "font-mono",
                  highlight &&
                    "font-mono text-base font-bold text-[#0070f3] sm:text-lg dark:text-sky-400"
                )}
              >
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bukti Foto Terkirim */}
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <ImageIcon className="size-4 text-[#0070f3] dark:text-sky-400" />
          <span>Bukti Foto Fisik di Server</span>
        </p>
        <div className="overflow-hidden rounded-2xl border border-border bg-neutral-950 shadow-xs">
          <BingkaiFoto
            src={hasil.fotoPreviewUrl}
            alt="Foto stand meter terkirim"
            mode="utuh"
            rasio="16/9"
          />
        </div>
      </div>

      {/* SLA Note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/8 p-3.5 text-xs text-amber-800 dark:text-amber-300">
        <Clock3 className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="leading-relaxed">
          Petugas Cater akan memeriksa kejelasan angka pada foto sebelum
          mengesahkannya untuk rekening bulan berjalan.
        </p>
      </div>

      {/* Actions: Primary Track + Share/Copy & Reset */}
      <div className="space-y-2">
        <TombolUtama
          asChild
          size="lg"
          className="android-pressable h-12 w-full rounded-2xl bg-[#0070f3] text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(0,112,243,0.45)] hover:bg-[#0060df]"
        >
          <Link href={`/lapor-meter?tab=cek&nomor=${hasil.nomorLangganan}`}>
            <span>Pantau Status Verifikasi</span>
            <ArrowRight className="size-4" />
          </Link>
        </TombolUtama>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={bagikanBukti}
            className="android-pressable h-11 rounded-xl text-xs font-semibold"
          >
            {disalin ? (
              <Copy className="size-3.5 text-emerald-500" />
            ) : (
              <Share2 className="size-3.5" />
            )}
            <span>{disalin ? "Tersalin" : "Bagikan Bukti"}</span>
          </Button>

          <Button
            onClick={onReset}
            variant="outline"
            size="lg"
            className="android-pressable h-11 rounded-xl text-xs font-semibold"
          >
            Lapor Nomor Lain
          </Button>
        </div>
      </div>
    </div>
  )
}

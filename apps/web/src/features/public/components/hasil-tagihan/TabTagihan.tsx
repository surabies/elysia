"use client"

import * as React from "react"
import Link from "next/link"
import {
  Calendar,
  Camera,
  Check,
  Copy,
  Droplets,
  WalletCards,
} from "lucide-react"
import { toast } from "sonner"
import { BiayaRow, FieldLabel, FieldValue, SectionLabel } from "./Atoms"
import {
  formatPeriode,
  formatRupiah,
  formatTanggal,
  samarkanNamaPublik,
  samarkanNomorLangganan,
} from "../../lib/format"
import type { HasilCekTagihan, TagihanPublik } from "../../lib/api"

function biayaItems(t: TagihanPublik) {
  return [
    {
      label: `Pemakaian air (${t.pemakaianM3} m³)`,
      value: t.jmlHargaAir,
      accent: false,
    },
    { label: "Beban tetap", value: t.beaBeban, accent: false },
    { label: "Pemeliharaan meter", value: t.beaAdmin, accent: false },
    ...(t.airKotor > 0
      ? [{ label: "Air kotor", value: t.airKotor, accent: false }]
      : []),
    ...(t.lainLain > 0
      ? [{ label: "Lain-lain", value: t.lainLain, accent: false }]
      : []),
    ...(t.denda > 0
      ? [{ label: "Denda keterlambatan", value: t.denda, accent: true }]
      : []),
  ]
}

export function TabTagihan({ hasil }: { hasil: HasilCekTagihan }) {
  const { pelanggan, tagihan } = hasil
  const [disalin, setDisalin] = React.useState(false)

  if (tagihan.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-border/80 bg-muted/25 py-12 text-center">
        <Droplets className="mb-3 size-8 text-muted-foreground/45" />
        <p className="text-sm font-bold text-foreground">
          Belum Ada Tagihan Tercatat
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Tidak ditemukan data tagihan aktif untuk sambungan ini.
        </p>
      </div>
    )
  }

  const t = tagihan[0]!

  async function salinRincian() {
    const teks = `${samarkanNomorLangganan(pelanggan.nomorLangganan)} - ${samarkanNamaPublik(pelanggan.nama)}\nPeriode ${formatPeriode(t.periode)}: ${formatRupiah(t.totalTagihan)} (${t.pemakaianM3} m³)`
    try {
      await navigator.clipboard.writeText(teks)
      setDisalin(true)
      toast.success("Ringkasan tagihan berhasil disalin")
      setTimeout(() => setDisalin(false), 2000)
    } catch {
      toast.error("Gagal menyalin ringkasan")
    }
  }

  return (
    <div className="space-y-4">
      {/* Fintech Statement Hero Card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-linear-to-br from-[#061428] via-[#0b2347] to-[#0f3469] p-4 text-white shadow-[0_12px_28px_-10px_rgba(6,20,40,0.6)] ring-1 ring-white/10 ring-inset sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 size-36 rounded-full bg-sky-400/18 blur-2xl"
        />

        <div className="relative space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold tracking-wider text-sky-200/80 uppercase">
              Total Tagihan Rekening
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-sky-100 backdrop-blur-md">
              <Droplets className="size-3 text-sky-300" />
              <span>{t.pemakaianM3} m³</span>
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <p className="fluid-price font-mono font-extrabold tracking-tight tabular-nums text-white">
              {formatRupiah(t.totalTagihan)}
            </p>
            <button
              type="button"
              onClick={salinRincian}
              aria-label="Salin nominal tagihan"
              className="android-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2 text-[10.5px] font-semibold text-sky-100 transition-colors hover:bg-white/15"
            >
              {disalin ? (
                <Check className="size-3 text-emerald-400" />
              ) : (
                <Copy className="size-3" />
              )}
              <span>{disalin ? "Tersalin" : "Salin"}</span>
            </button>
          </div>

          <p className="text-[11px] text-sky-100/75 sm:text-xs">
            Periode <strong className="text-white">{formatPeriode(t.periode)}</strong>{" "}
            · Batas bayar {formatTanggal(t.tanggalJatuhTempo)}
          </p>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <Link
              href="/cara-pembayaran"
              className="android-pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-slate-950 shadow-xs transition-all hover:bg-sky-50"
            >
              <WalletCards className="size-3.5 shrink-0 text-[#0070f3]" />
              <span className="truncate">Cara Bayar</span>
            </Link>
            <Link
              href={`/lapor-meter?nomor=${encodeURIComponent(pelanggan.nomorLangganan)}`}
              className="android-pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/18 bg-white/10 px-3 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/16"
            >
              <Camera className="size-3.5 shrink-0 text-sky-300" />
              <span className="truncate">Lapor Meter</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Info Periode & Jatuh Tempo Ringkas */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="min-w-0 rounded-2xl border border-border/80 bg-muted/35 p-3 dark:border-white/8 dark:bg-zinc-900/50">
          <FieldLabel>Periode Tagihan</FieldLabel>
          <div className="flex min-w-0 items-center gap-1.5">
            <Calendar className="size-3.5 shrink-0 text-[#0070f3] dark:text-sky-400" />
            <FieldValue className="truncate font-semibold">
              {formatPeriode(t.periode)}
            </FieldValue>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-border/80 bg-muted/35 p-3 dark:border-white/8 dark:bg-zinc-900/50">
          <FieldLabel>Jatuh Tempo</FieldLabel>
          <div className="flex min-w-0 items-center gap-1.5">
            <Calendar className="size-3.5 shrink-0 text-muted-foreground" />
            <FieldValue className="truncate font-semibold">
              {formatTanggal(t.tanggalJatuhTempo)}
            </FieldValue>
          </div>
        </div>
      </div>

      {/* Digital Receipt Breakdown: Rincian Komponen Biaya */}
      <div>
        <SectionLabel>Rincian Komponen Biaya</SectionLabel>
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-muted/25 px-3.5 py-1.5 sm:px-4 dark:border-white/8 dark:bg-zinc-900/45">
          {biayaItems(t).map(({ label, value, accent }, i, arr) => (
            <BiayaRow
              key={label}
              label={label}
              value={value}
              accent={accent}
              last={i === arr.length - 1}
            />
          ))}
          <div className="mt-1 flex items-center justify-between border-t border-border/80 pt-2.5 pb-1.5">
            <span className="text-xs font-bold text-foreground">
              Total Rekening
            </span>
            <span className="font-mono text-sm font-extrabold tabular-nums text-[#0070f3] dark:text-sky-400">
              {formatRupiah(t.totalTagihan)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

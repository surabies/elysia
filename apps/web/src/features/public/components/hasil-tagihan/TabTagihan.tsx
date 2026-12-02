// features/publik/components/hasil-tagihan/tab-tagihan.tsx — rincian tagihan
// TERBARU beserta susunan biayanya.
//
// Dulu yang ditampilkan adalah "tagihan belum lunas pertama", dan tanggal
// jatuh temponya diberi peringatan merah "Telah jatuh tempo". Keduanya
// pernyataan tentang PEMBAYARAN, padahal basis data ini belum pernah
// menerima satu pun data pembayaran (lihat catatan di header.tsx) — sehingga
// peringatan itu muncul untuk semua orang, termasuk yang sudah membayar.
// Yang tersisa kini hanya fakta tagihannya sendiri: periode, tanggal jatuh
// tempo sebagai keterangan, dan rincian biayanya.
import Link from "next/link"
import { Droplets, Calendar } from "@/components/ui/hugeicons-compat"
import { BiayaRow, FieldLabel, FieldValue, SectionLabel } from "./Atoms"
import { formatPeriode, formatRupiah, formatTanggal } from "../../lib/format"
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

  if (tagihan.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Droplets className="mb-3 h-8 w-8 text-muted-foreground/40" />
        <p className="text-sm font-medium text-foreground">
          Belum ada tagihan tercatat
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Tidak ada tagihan untuk sambungan ini.
        </p>
      </div>
    )
  }

  // Tagihan TERBARU, tanpa syarat. Daftarnya sudah urut periode menurun.
  const t = tagihan[0]!

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Kartu Utama Total Tagihan ala FinTech / Android Wallet (Paling Atas agar Instan Terbaca) */}
      <div className="relative overflow-hidden rounded-2xl bg-neutral-950 p-4 sm:p-5 text-white shadow-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-cyan-500/15 blur-2xl"
        />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold tracking-widest text-neutral-400 uppercase">
                Total Tagihan Air
              </span>
              <span className="rounded-full bg-cyan-500/20 border border-cyan-400/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                {t.pemakaianM3} m³
              </span>
            </div>
            <p className="mt-1 font-mono fluid-price font-extrabold tracking-tight text-white">
              {formatRupiah(t.totalTagihan)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-neutral-400">
              Periode {formatPeriode(t.periode)} · Jatuh tempo {formatTanggal(t.tanggalJatuhTempo)}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto pt-1 sm:pt-0">
            <Link
              href="/cara-pembayaran"
              className="android-pressable flex-1 sm:flex-none inline-flex items-center justify-center rounded-xl bg-white px-4 py-2 text-xs font-semibold text-neutral-950 transition-all hover:bg-neutral-100 text-center"
            >
              Panduan Bayar
            </Link>
            <Link
              href={`/lapor-meter?nomor=${encodeURIComponent(pelanggan.nomorLangganan)}`}
              className="android-pressable flex-1 sm:flex-none inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/15 text-center"
            >
              Lapor Meter
            </Link>
          </div>
        </div>
      </div>

      {/* Info Periode & Jatuh Tempo Ringkas */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <div className="rounded-xl border border-border/70 bg-muted/35 p-2.5 sm:p-3 min-w-0">
          <FieldLabel>Periode</FieldLabel>
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <FieldValue className="truncate">{formatPeriode(t.periode)}</FieldValue>
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/35 p-2.5 sm:p-3 min-w-0">
          <FieldLabel>Jatuh tempo</FieldLabel>
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <FieldValue className="truncate">{formatTanggal(t.tanggalJatuhTempo)}</FieldValue>
          </div>
        </div>
      </div>

      {/* Rincian Komponen Biaya */}
      <div>
        <SectionLabel>Rincian komponen biaya</SectionLabel>
        <div className="rounded-xl border border-border/70 bg-muted/35 px-3.5 py-1 sm:px-4">
          {biayaItems(t).map(({ label, value, accent }, i, arr) => (
            <BiayaRow
              key={label}
              label={label}
              value={value}
              accent={accent}
              last={i === arr.length - 1}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

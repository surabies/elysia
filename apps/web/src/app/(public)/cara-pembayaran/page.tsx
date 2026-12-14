import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  Building2,
  CalendarClock,
  QrCode,
  Search,
  Smartphone,
  Store,
} from "lucide-react"
import { Bagian, HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"
import {
  pengaturanService,
  DEFAULT_CARA_PEMBAYARAN,
} from "@/server/services/pengaturan/pengaturan.service"

export const metadata: Metadata = {
  title: "Saluran & Cara Pembayaran",
  description:
    "Panduan langkah pelunasan rekening air minum serta daftar bank, QRIS, dompet digital, dan gerai ritel resmi PERUMDA Tirtawening Kota Bandung.",
}
export const dynamic = "force-dynamic"

export default async function CaraPembayaranPage() {
  const data = await pengaturanService.getPengaturan(
    "cara_pembayaran",
    DEFAULT_CARA_PEMBAYARAN
  )

  const ikonKanal = [Smartphone, QrCode, Store, Building2]

  return (
    <HalamanInfo
      badge="Kanal Pembayaran Resmi"
      judul={data.judul || "Saluran & Cara Pembayaran"}
      deskripsi={
        data.deskripsi ||
        "Panduan langkah pembayaran tagihan air minum dan daftar mitra perbankan serta saluran digital resmi yang terverifikasi."
      }
      actions={
        <Link
          href={RUTE.cekTagihan}
          className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
        >
          <Search className="size-3.5" />
          <span>Cek Tagihan Saya</span>
        </Link>
      }
    >
      {/* 1. LANGKAH PEMBAYARAN: 3 KARTU ARSITEKTURAL */}
      <Bagian
        judul="Tahapan Pembayaran Mudah"
        subjudul="Tiga langkah ringkas melunasi rekening pemakaian air minum bulanan Anda."
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 sm:gap-4">
          {data.langkah.map((l, i) => (
            <div
              key={i}
              className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-foreground/20 sm:p-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex size-7 items-center justify-center rounded-full border border-border/85 bg-muted/60 font-mono text-xs font-semibold text-foreground">
                    0{i + 1}
                  </span>
                  <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                    Tahap {i + 1}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-foreground">
                    {l.judul}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                    {l.isi}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Bagian>

      {/* 2. KANAL PEMBAYARAN RESMI */}
      <Bagian
        judul="Kanal &amp; Mitra Pembayaran Terverifikasi"
        subjudul="Pilih saluran perbankan, QRIS, dompet digital, atau gerai ritel terdekat yang paling nyaman bagi Anda."
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {data.kanal.map((k, i) => {
            const Icon = ikonKanal[i % ikonKanal.length]
            return (
              <div
                key={i}
                className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-foreground/20 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex size-8.5 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                      <Icon className="size-4" />
                    </span>
                    <span className="rounded-md border border-border/75 bg-background/75 px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                      Mitra Resmi
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold tracking-tight text-foreground">
                      {k.nama}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {k.deskripsi}
                    </p>
                  </div>
                </div>

                <div className="mt-4 border-t border-border/70 pt-3 font-mono text-[11px] text-muted-foreground">
                  ID Bayar: <strong className="text-foreground">11 Digit</strong>{" "}
                  No. Langganan
                </div>
              </div>
            )
          })}
        </div>
      </Bagian>

      {/* 3. ATURAN JATUH TEMPO & DENDA */}
      {data.catatanDenda ? (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <CalendarClock className="size-4.5" />
            </span>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                Ketentuan Batas Waktu Pembayaran Rekening
              </h3>
              <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                {data.catatanDenda}
              </p>
            </div>
          </div>

          <Link
            href={RUTE.tarifAir}
            className="android-pressable inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border/85 bg-background/80 px-3.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/25 hover:bg-muted/60 md:rounded-lg"
          >
            <span>Lihat Struktur Tarif</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      ) : null}
    </HalamanInfo>
  )
}

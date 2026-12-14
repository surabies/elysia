import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ImageIcon,
  X,
} from "lucide-react"
import { BingkaiFoto } from "@/components/BingkaiFoto"
import type { DetailLaporanBulanIni } from "../lib/api"
import {
  formatPeriode,
  formatWaktu,
  kodeStatusLaporanMandiri,
  statusLaporanMandiriWarga,
} from "../lib/format"
import { cn } from "@/lib/utils"
import { TombolUtama } from "./TombolUtama"

export function KartuLaporanMeter({
  laporan,
  nomorLangganan,
}: {
  laporan: DetailLaporanBulanIni
  nomorLangganan?: string
}) {
  const kode = kodeStatusLaporanMandiri(laporan.status)
  const status = statusLaporanMandiriWarga(laporan.status)
  const periodeLabel = formatPeriode(laporan.periode)

  const isDitolak = kode === "DITOLAK"
  const isTerverifikasi = kode === "DIVERIFIKASI" || kode === "DIGUNAKAN"
  const isResmi = kode === "DIGUNAKAN"

  return (
    <div
      aria-label={`Laporan meter periode ${periodeLabel}`}
      className="space-y-4"
    >
      {/* Header Status */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/75 pb-3.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 shrink-0 text-[#0070f3] dark:text-sky-400" />
            <h3 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
              Periode {periodeLabel}
            </h3>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Dikirim {formatWaktu(laporan.createdAt)} WIB
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold shadow-2xs",
            status.badgeClass
          )}
        >
          <span className={cn("size-1.5 rounded-full", status.dotClass)} />
          {status.label}
        </span>
      </div>

      {/* 3-Step Verification Progress Stepper */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border/80 bg-muted/35 p-2 text-center dark:border-white/8 dark:bg-zinc-900/60">
        {/* Step 1: Terkirim */}
        <div className="flex flex-col items-center gap-1 rounded-xl bg-card px-2 py-2 shadow-2xs dark:bg-zinc-800/90">
          <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check className="size-3 stroke-[2.75]" />
          </span>
          <span className="text-[10.5px] font-bold text-foreground">
            1. Terkirim
          </span>
        </div>

        {/* Step 2: Verifikasi Petugas */}
        <div
          className={cn(
            "flex flex-col items-center gap-1 rounded-xl px-2 py-2",
            isDitolak
              ? "border border-red-500/30 bg-red-500/10"
              : isTerverifikasi
                ? "bg-card shadow-2xs dark:bg-zinc-800/90"
                : "border border-amber-500/30 bg-amber-500/10"
          )}
        >
          {isDitolak ? (
            <span className="flex size-5 items-center justify-center rounded-full bg-red-500 text-white">
              <X className="size-3 stroke-[2.75]" />
            </span>
          ) : isTerverifikasi ? (
            <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Check className="size-3 stroke-[2.75]" />
            </span>
          ) : (
            <span className="flex size-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
              <Clock className="size-3" />
            </span>
          )}
          <span
            className={cn(
              "text-[10.5px] font-semibold",
              isDitolak
                ? "text-red-700 dark:text-red-300"
                : isTerverifikasi
                  ? "font-bold text-foreground"
                  : "text-amber-800 dark:text-amber-300"
            )}
          >
            {isDitolak ? "2. Ditolak" : "2. Verifikasi"}
          </span>
        </div>

        {/* Step 3: Rekening Resmi */}
        <div
          className={cn(
            "flex flex-col items-center gap-1 rounded-xl px-2 py-2",
            isResmi
              ? "border border-emerald-500/30 bg-emerald-500/10"
              : "opacity-60"
          )}
        >
          {isResmi ? (
            <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Check className="size-3 stroke-[2.75]" />
            </span>
          ) : (
            <span className="flex size-5 items-center justify-center rounded-full border border-border bg-background font-mono text-[10px] font-semibold text-muted-foreground">
              3
            </span>
          )}
          <span
            className={cn(
              "text-[10.5px]",
              isResmi
                ? "font-bold text-emerald-700 dark:text-emerald-300"
                : "font-medium text-muted-foreground"
            )}
          >
            3. Rekening
          </span>
        </div>
      </div>

      {/* Peringatan Penolakan + Tombol Kirim Ulang Langsung */}
      {isDitolak && (
        <div className="space-y-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
            <div className="space-y-1">
              <p className="font-bold text-red-800 dark:text-red-200">
                Laporan Perlu Dikirim Ulang
              </p>
              <p className="leading-relaxed">
                {laporan.alasanDitolak ??
                  "Foto atau angka stand meter belum terbaca jelas oleh petugas verifikator."}
              </p>
            </div>
          </div>

          {nomorLangganan ? (
            <TombolUtama
              asChild
              size="sm"
              className="android-pressable h-10 w-full rounded-xl bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
            >
              <Link
                href={`/lapor-meter?tab=lapor&nomor=${encodeURIComponent(nomorLangganan)}`}
              >
                <span>Foto &amp; Kirim Ulang Sekarang</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </TombolUtama>
          ) : null}
        </div>
      )}

      {/* Metrik Stand Meter */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-border/80 bg-muted/40 p-3.5 dark:border-white/8 dark:bg-zinc-900/50">
          <p className="truncate text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Stand Dilaporkan
          </p>
          <p className="mt-1 truncate font-mono text-lg font-bold tabular-nums text-foreground sm:text-xl">
            {laporan.standDilaporkan.toLocaleString("id-ID")}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              m³
            </span>
          </p>
        </div>

        {laporan.pemakaianM3 !== null && isTerverifikasi ? (
          <div className="min-w-0 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
            <p className="truncate text-[10px] font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
              Pemakaian Resmi
            </p>
            <p className="mt-1 truncate font-mono text-lg font-bold tabular-nums text-emerald-900 sm:text-xl dark:text-emerald-200">
              {laporan.pemakaianM3.toLocaleString("id-ID")}{" "}
              <span className="text-xs font-normal text-emerald-700 dark:text-emerald-300">
                m³
              </span>
            </p>
          </div>
        ) : (
          <div className="min-w-0 rounded-2xl border border-border/80 bg-muted/40 p-3.5 dark:border-white/8 dark:bg-zinc-900/50">
            <p className="truncate text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Pemakaian Resmi
            </p>
            <p className="mt-2 truncate text-xs font-medium text-muted-foreground">
              {isDitolak ? "Menunggu kirim ulang" : "Menunggu verifikasi"}
            </p>
          </div>
        )}

        <div className="col-span-2 rounded-2xl border border-border/80 bg-muted/40 p-3.5 sm:col-span-1 dark:border-white/8 dark:bg-zinc-900/50">
          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Waktu Verifikasi
          </p>
          <p className="mt-1.5 text-xs text-foreground">
            {laporan.verifiedAt ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5 shrink-0" />
                <span>{formatWaktu(laporan.verifiedAt)} WIB</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                <Clock className="size-3.5 shrink-0" />
                <span>
                  {isDitolak ? "Ditolak verifikator" : "Antrean verifikator"}
                </span>
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Foto Meter */}
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <ImageIcon className="size-4 text-[#0070f3] dark:text-sky-400" />
          <span>Bukti Foto Stand Meter</span>
        </p>
        <div className="overflow-hidden rounded-2xl border border-border bg-neutral-950 shadow-xs">
          <BingkaiFoto
            src={laporan.fotoUrl}
            alt={`Foto stand meter periode ${periodeLabel}`}
            mode="utuh"
            rasio="16/9"
          />
        </div>
      </div>
    </div>
  )
}

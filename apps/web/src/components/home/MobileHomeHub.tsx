"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Hash,
  MessageSquareWarning,
  Phone,
  ReceiptText,
  Search,
  Ticket,
  Wrench,
  FilePlus2,
  Scale,
} from "lucide-react"
import { startNavigationProgress } from "@/components/layout/NavigationProgress"
import {
  ambilSambunganTersimpan,
  ambilTiketTersimpan,
  langgananPerubahanPerangkat,
  type SambunganTersimpan,
  type TiketTersimpan,
} from "@/features/public/lib/perangkat-pelanggan"
import type { BroadcastGangguanItem } from "@/types/broadcast"
import { cn } from "@/lib/utils"

const LAYANAN_UTAMA = [
  {
    href: "/cek-tagihan",
    label: "Cek Tagihan",
    desc: "Rekening & riwayat",
    icon: ReceiptText,
  },
  {
    href: "/lapor-meter",
    label: "Lapor Meter",
    desc: "Foto angka meter",
    icon: Camera,
  },
  {
    href: "/pengaduan-air",
    label: "Pengaduan",
    desc: "Lapor & lacak tiket",
    icon: MessageSquareWarning,
  },
  {
    href: "/info-gangguan",
    label: "Info Gangguan",
    desc: "Status pasokan air",
    icon: Wrench,
  },
] as const

const LAYANAN_LAIN = [
  { href: "/cara-pembayaran", label: "Cara Bayar", icon: CircleDollarSign },
  { href: "/tarif-air", label: "Tarif", icon: Scale },
  { href: "/pasang-baru", label: "Pasang Baru", icon: FilePlus2 },
  { href: "/kontak", label: "Kontak", icon: Phone },
] as const

const URUTAN_KATEGORI: Record<string, number> = {
  DARURAT: 1,
  PEMELIHARAAN: 2,
}

function sapaanWaktu(): string {
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000)
  const jam = wib.getUTCHours()
  if (jam < 11) return "Selamat pagi"
  if (jam < 15) return "Selamat siang"
  if (jam < 18) return "Selamat sore"
  return "Selamat malam"
}

export function MobileHomeHub() {
  const router = useRouter()
  const [sapaan, setSapaan] = React.useState("Selamat datang")
  const [sambungan, setSambungan] = React.useState<SambunganTersimpan[]>([])
  const [tiket, setTiket] = React.useState<TiketTersimpan[]>([])
  const [nomor, setNomor] = React.useState("")
  const [gangguan, setGangguan] = React.useState<BroadcastGangguanItem | null>(
    null
  )
  const [gangguanSiap, setGangguanSiap] = React.useState(false)

  React.useEffect(() => {
    const sinkron = () => {
      React.startTransition(() => {
        setSambungan(ambilSambunganTersimpan())
        setTiket(ambilTiketTersimpan())
      })
    }
    React.startTransition(() => setSapaan(sapaanWaktu()))
    sinkron()
    return langgananPerubahanPerangkat(sinkron)
  }, [])

  React.useEffect(() => {
    let batal = false
    fetch("/api/broadcast/public")
      .then((r) => r.json())
      .then((json) => {
        if (batal) return
        const daftar: BroadcastGangguanItem[] =
          json?.success && Array.isArray(json.data) ? json.data : []
        const prioritas = daftar
          .filter(
            (b) =>
              b.aktif &&
              (b.kategori === "DARURAT" || b.kategori === "PEMELIHARAAN")
          )
          .sort(
            (a, b) =>
              (URUTAN_KATEGORI[a.kategori] ?? 9) -
              (URUTAN_KATEGORI[b.kategori] ?? 9)
          )
        React.startTransition(() => {
          setGangguan(prioritas[0] ?? null)
          setGangguanSiap(true)
        })
      })
      .catch(() => {
        if (!batal) React.startTransition(() => setGangguanSiap(true))
      })
    return () => {
      batal = true
    }
  }, [])

  function buka(href: string) {
    startNavigationProgress(href)
    router.push(href)
  }

  function cekNomor(e: React.FormEvent) {
    e.preventDefault()
    if (nomor.length !== 11) return
    buka(`/cek-tagihan?nomor=${nomor}`)
  }

  const utama = sambungan[0]
  const lainnya = sambungan.slice(1)
  const darurat = gangguan?.kategori === "DARURAT"

  return (
    <section
      aria-label="Beranda Aplikasi"
      className="space-y-4 px-3 pt-2.5 pb-5 md:hidden"
    >
      {/* Kartu Sambungan Saya */}
      <div className="relative overflow-hidden rounded-[26px] border border-slate-800/90 bg-linear-to-br from-[#051329] via-[#0a2348] to-[#0e366e] p-4 text-white shadow-[0_16px_36px_-14px_rgba(6,20,45,0.65)] ring-1 ring-white/12 ring-inset">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full bg-sky-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:14px_14px]"
        />

        <div className="relative flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-sky-200/80">{sapaan}</p>
            <h1 className="truncate text-lg font-bold tracking-tight">
              {utama ? utama.nama : "Layanan Air Tirtawening"}
            </h1>
          </div>
          <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-white p-1.5 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.35)]">
            <Image
              src="/logo.png"
              alt="Logo PERUMDA Tirtawening Kota Bandung"
              width={36}
              height={36}
              priority
              className="size-full object-contain"
            />
          </span>
        </div>

        {utama ? (
          <div className="relative mt-3.5 space-y-3">
            <div className="rounded-2xl border border-white/14 bg-white/8 p-3 backdrop-blur-md">
              <p className="text-[10px] font-semibold tracking-wider text-sky-200/75 uppercase">
                Sambungan Saya
              </p>
              <p className="mt-0.5 font-mono text-base font-bold tracking-wider tabular-nums">
                {utama.nomorLangganan}
              </p>
              {utama.alamat ? (
                <p className="mt-0.5 line-clamp-1 text-[11px] text-sky-100/75">
                  {utama.alamat}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/cek-tagihan?nomor=${utama.nomorLangganan}`}
                className="android-pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-slate-950 shadow-xs"
              >
                <ReceiptText className="size-3.5 text-[#0070f3]" />
                <span>Cek Tagihan</span>
              </Link>
              <Link
                href={`/lapor-meter?nomor=${utama.nomorLangganan}`}
                className="android-pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/18 bg-white/10 px-3 text-xs font-semibold text-white backdrop-blur-md"
              >
                <Camera className="size-3.5 text-sky-300" />
                <span>Lapor Meter</span>
              </Link>
            </div>

            {lainnya.length > 0 ? (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                {lainnya.map((s) => (
                  <Link
                    key={s.nomorLangganan}
                    href={`/cek-tagihan?nomor=${s.nomorLangganan}`}
                    className="android-pressable inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/14 bg-white/8 px-2.5 py-1 text-[10.5px] font-medium text-sky-50"
                  >
                    <span className="max-w-[110px] truncate font-semibold">
                      {s.nama}
                    </span>
                    <span className="font-mono text-sky-200/75">
                      · {s.nomorLangganan}
                    </span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <form onSubmit={cekNomor} className="relative mt-3.5 space-y-2.5">
            <p className="text-xs leading-relaxed text-sky-100/80">
              Masukkan 11 digit nomor langganan untuk mengecek tagihan. Nomor
              akan tersimpan otomatis di HP ini.
            </p>
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Hash className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-sky-200/70" />
                <input
                  value={nomor}
                  onChange={(e) =>
                    setNomor(e.target.value.replace(/\D/g, "").slice(0, 11))
                  }
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="00401700010"
                  aria-label="Nomor langganan 11 digit"
                  className="h-11 w-full rounded-xl border border-white/18 bg-white/10 pr-3 pl-9 font-mono text-[15px] font-semibold tracking-[0.1em] text-white tabular-nums backdrop-blur-md outline-none placeholder:text-sky-200/40 focus:border-sky-300/60"
                />
              </div>
              <button
                type="submit"
                disabled={nomor.length !== 11}
                className="android-pressable inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Search className="size-4 text-[#0070f3]" />
                <span>Cek</span>
              </button>
            </div>
            <p className="font-mono text-[10.5px] text-sky-200/60">
              {nomor.length} / 11 digit
            </p>
          </form>
        )}
      </div>

      {/* Status Gangguan */}
      {gangguanSiap ? (
        gangguan ? (
          <Link
            href="/info-gangguan"
            className={cn(
              "android-pressable flex items-start gap-3 rounded-2xl border p-3.5",
              darurat
                ? "border-red-500/30 bg-red-500/8"
                : "border-amber-500/30 bg-amber-500/8"
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl",
                darurat
                  ? "bg-red-500/15 text-red-600 dark:text-red-400"
                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              )}
            >
              <AlertTriangle className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "font-mono text-[10px] font-semibold tracking-wider uppercase",
                  darurat
                    ? "text-red-700 dark:text-red-300"
                    : "text-amber-800 dark:text-amber-300"
                )}
              >
                {darurat ? "Siaga Gangguan" : "Pemeliharaan Terjadwal"}
              </p>
              <p className="mt-0.5 line-clamp-1 text-xs font-bold text-foreground">
                {gangguan.judul}
              </p>
              <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                {gangguan.ringkasan}
              </p>
            </div>
            <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
          </Link>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground">
                Layanan Berjalan Normal
              </p>
              <p className="text-[11px] text-muted-foreground">
                Tidak ada gangguan atau pemeliharaan aktif saat ini.
              </p>
            </div>
          </div>
        )
      ) : (
        <div className="h-14 animate-pulse rounded-2xl bg-muted/50" />
      )}

      {/* Layanan Utama */}
      <div className="space-y-2.5">
        <p className="px-0.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
          Layanan Utama
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {LAYANAN_UTAMA.map(({ href, label, desc, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="android-pressable flex flex-col gap-2.5 rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs dark:border-white/10 dark:bg-[#111215]"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-[#0070f3]/10 text-[#0070f3] dark:bg-sky-400/12 dark:text-sky-400">
                <Icon className="size-[18px]" />
              </span>
              <div>
                <p className="text-[13px] font-bold tracking-tight text-foreground">
                  {label}
                </p>
                <p className="text-[11px] text-muted-foreground">{desc}</p>
              </div>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {LAYANAN_LAIN.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="android-pressable flex flex-col items-center gap-1.5 rounded-2xl border border-border/70 bg-muted/35 px-1 py-2.5 dark:border-white/8 dark:bg-zinc-900/50"
            >
              <Icon className="size-4 text-foreground/80" />
              <span className="text-[10.5px] font-medium text-foreground">
                {label}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Tiket Pengaduan Tersimpan */}
      {tiket.length > 0 ? (
        <div className="space-y-2">
          <p className="px-0.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            Tiket Pengaduan Saya
          </p>
          <div className="space-y-1.5">
            {tiket.map((t) => (
              <Link
                key={t.nomorTiket}
                href={`/pengaduan-air?tab=lacak&nomor=${encodeURIComponent(t.nomorTiket)}`}
                className="android-pressable flex items-center justify-between gap-2 rounded-2xl border border-border/80 bg-card px-3.5 py-2.5 dark:border-white/10 dark:bg-[#111215]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Ticket className="size-4 shrink-0 text-[#0070f3] dark:text-sky-400" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-foreground">
                      {t.nomorTiket}
                    </p>
                    {t.labelJenis ? (
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        {t.labelJenis}
                      </p>
                    ) : null}
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#0070f3] dark:text-sky-400">
                  <span>Lacak</span>
                  <ArrowRight className="size-3" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* Call Center */}
      <a
        href="tel:0222509030"
        className="android-pressable flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-muted/30 p-3.5 dark:border-white/8 dark:bg-zinc-900/50"
      >
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground">
            Call Center 24 Jam
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            (022) 2509030 / 2509032
          </p>
        </div>
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/85 bg-card text-[#0070f3] shadow-2xs dark:bg-zinc-800 dark:text-sky-400">
          <Phone className="size-4" />
        </span>
      </a>
    </section>
  )
}

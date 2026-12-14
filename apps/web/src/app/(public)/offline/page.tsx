'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Check,
  Copy,
  Hash,
  House,
  PhoneCall,
  RefreshCw,
  Ticket,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  ambilSambunganTersimpan,
  ambilTiketTersimpan,
  type SambunganTersimpan,
  type TiketTersimpan,
} from '@/features/public/lib/perangkat-pelanggan'

export default function OfflinePage() {
  const [isRetrying, setIsRetrying] = React.useState(false)
  const [kembaliOnline, setKembaliOnline] = React.useState(false)
  const [sambungan, setSambungan] = React.useState<SambunganTersimpan[]>([])
  const [tiket, setTiket] = React.useState<TiketTersimpan[]>([])
  const [disalinId, setDisalinId] = React.useState<string | null>(null)

  React.useEffect(() => {
    React.startTransition(() => {
      setSambungan(ambilSambunganTersimpan())
      setTiket(ambilTiketTersimpan())
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        setKembaliOnline(true)
      }
    })

    const saatOnline = () => setKembaliOnline(true)
    const saatOffline = () => setKembaliOnline(false)

    window.addEventListener('online', saatOnline)
    window.addEventListener('offline', saatOffline)
    return () => {
      window.removeEventListener('online', saatOnline)
      window.removeEventListener('offline', saatOffline)
    }
  }, [])

  const handleRetry = () => {
    setIsRetrying(true)
    window.location.reload()
  }

  async function salinTeks(nilai: string, label: string) {
    try {
      await navigator.clipboard.writeText(nilai)
      setDisalinId(nilai)
      toast.success(`${label} berhasil disalin`)
      window.setTimeout(() => setDisalinId(null), 2000)
    } catch {
      toast.error('Gagal menyalin ke papan klip')
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg px-3 pt-2.5 pb-8 sm:px-6 sm:pt-6">
      {/* Native Fintech Offline Header */}
      <div className="relative overflow-hidden rounded-[26px] border border-slate-800/90 bg-linear-to-br from-[#051329] via-[#0a2348] to-[#0e366e] px-4 pt-5 pb-11 text-white shadow-[0_16px_36px_-14px_rgba(6,20,45,0.65)] ring-1 ring-white/12 ring-inset sm:px-6 sm:pb-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -right-10 size-44 rounded-full bg-sky-400/18 blur-3xl"
        />

        <div className="relative flex flex-col items-center text-center">
          <div className="flex size-13 items-center justify-center rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md">
            {kembaliOnline ? (
              <Wifi className="size-6 text-emerald-400" />
            ) : (
              <WifiOff className="size-6 text-amber-300" />
            )}
          </div>

          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-white/8 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-sky-100 uppercase">
            <span
              className={`size-1.5 rounded-full ${
                kembaliOnline ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span>
              {kembaliOnline ? 'Jaringan Kembali Aktif' : 'Mode Tanpa Sinyal'}
            </span>
          </span>

          <h1 className="mt-2.5 text-xl font-bold tracking-tight text-white sm:text-2xl">
            {kembaliOnline
              ? 'Koneksi Internet Terhubung'
              : 'Koneksi Internet Terputus'}
          </h1>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-sky-100/80">
            {kembaliOnline
              ? 'Sinyal perangkat Anda telah pulih. Ketuk tombol di bawah untuk memuat ulang layanan.'
              : 'Periksa jaringan seluler atau Wi-Fi di HP Anda. Data nomor pelanggan yang tersimpan tetap dapat Anda akses di bawah.'}
          </p>
        </div>
      </div>

      {/* Layered Main Sheet */}
      <div className="relative z-10 -mt-7 space-y-4 rounded-[24px] border border-border/85 bg-card p-4 text-card-foreground shadow-[0_14px_34px_-12px_rgba(0,0,0,0.09)] sm:p-6 dark:border-white/10 dark:bg-[#111215] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)]">
        {/* Tombol Sambung Ulang & Beranda */}
        <div className="space-y-2">
          <Button
            onClick={handleRetry}
            disabled={isRetrying}
            className="android-pressable h-12 w-full gap-2 rounded-2xl bg-[#0070f3] text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(0,112,243,0.45)] hover:bg-[#0060df]"
          >
            <RefreshCw
              className={`size-4 ${isRetrying ? 'animate-spin' : ''}`}
            />
            <span>
              {isRetrying
                ? 'Menyambungkan…'
                : kembaliOnline
                  ? 'Buka Layanan Sekarang'
                  : 'Coba Muat Ulang'}
            </span>
          </Button>

          <Button
            variant="outline"
            asChild
            className="android-pressable h-11 w-full gap-2 rounded-xl text-xs font-semibold"
          >
            <Link href="/">
              <House className="size-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
          </Button>
        </div>

        {/* Data Tersimpan di Perangkat (Tetap Bisa Diakses Saat Offline!) */}
        {(sambungan.length > 0 || tiket.length > 0) && (
          <div className="space-y-2.5 rounded-2xl border border-border/80 bg-muted/25 p-3.5 dark:border-white/8 dark:bg-zinc-900/45">
            <p className="text-[10.5px] font-bold tracking-wider text-muted-foreground uppercase">
              Data Tersimpan di Perangkat Ini
            </p>

            {sambungan.map((item) => (
              <div
                key={item.nomorLangganan}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-card px-3 py-2 shadow-2xs dark:bg-zinc-900"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Hash className="size-3.5 shrink-0 text-[#0070f3] dark:text-sky-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {item.nama}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {item.nomorLangganan}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void salinTeks(item.nomorLangganan, 'Nomor langganan')
                  }
                  className="android-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-muted/50 px-2 text-[10.5px] font-semibold text-foreground hover:bg-muted"
                >
                  {disalinId === item.nomorLangganan ? (
                    <Check className="size-3 text-emerald-500" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <span>
                    {disalinId === item.nomorLangganan ? 'Tersalin' : 'Salin'}
                  </span>
                </button>
              </div>
            ))}

            {tiket.map((item) => (
              <div
                key={item.nomorTiket}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-card px-3 py-2 shadow-2xs dark:bg-zinc-900"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Ticket className="size-3.5 shrink-0 text-[#0070f3] dark:text-sky-400" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-foreground">
                      {item.nomorTiket}
                    </p>
                    {item.labelJenis ? (
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        {item.labelJenis}
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void salinTeks(item.nomorTiket, 'Nomor tiket')
                  }
                  className="android-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-muted/50 px-2 text-[10.5px] font-semibold text-foreground hover:bg-muted"
                >
                  {disalinId === item.nomorTiket ? (
                    <Check className="size-3 text-emerald-500" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <span>
                    {disalinId === item.nomorTiket ? 'Tersalin' : 'Salin'}
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Panggilan Darurat Call Center Seluler (Tetap Berfungsi Tanpa Paket Data) */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-muted/30 p-3.5 dark:border-white/8 dark:bg-zinc-900/50">
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground">
              Siaga Darurat Call Center 24 Jam
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
              (022) 2509030 / 2509032
            </p>
          </div>
          <a
            href="tel:0222509030"
            className="android-pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border/85 bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted dark:bg-zinc-800"
          >
            <PhoneCall className="size-3.5 text-[#0070f3] dark:text-sky-400" />
            <span>Telepon</span>
          </a>
        </div>
      </div>
    </div>
  )
}

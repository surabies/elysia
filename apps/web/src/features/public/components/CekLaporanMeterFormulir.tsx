"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileClock,
  RefreshCw,
} from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  cariPelanggan,
  ambilJendelaLaporMandiri,
  ambilPeriodeUjiLaporMandiri,
  type PeriodeUjiLaporMeter,
  ApiError,
  type PelangganPratinjau,
} from "../lib/api"
import { formatPeriode } from "../lib/format"
import { simpanSambunganPerangkat } from "../lib/perangkat-pelanggan"
import { InputNomorLangganan } from "./MasukanNomorLangganan"
import { KartuLaporanMeter } from "./KartuLaporanMeter"
import { TombolUtama } from "./TombolUtama"

function getPeriodeDefault(): string {
  const sekarang = new Date()
  const wib = new Date(sekarang.getTime() + 7 * 60 * 60 * 1000)
  return `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, "0")}`
}

export function CekLaporanMeterForm({
  nomorAwal,
}: { nomorAwal?: string } = {}) {
  const [nomor, setNomor] = React.useState(nomorAwal ?? "")
  const [empatDigitKontak, setEmpatDigitKontak] = React.useState("")
  const [pratinjau, setPratinjau] = React.useState<PelangganPratinjau | null>(
    null
  )
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [periodeUji, setPeriodeUji] =
    React.useState<PeriodeUjiLaporMeter | null>(null)
  const [pilihanPeriode, setPilihanPeriode] = React.useState(getPeriodeDefault)
  const pencarianTerbaru = React.useRef(0)

  React.useEffect(() => {
    let batal = false
    ambilJendelaLaporMandiri()
      .then((j) => {
        if (!batal && j?.periode) {
          setPilihanPeriode(String(j.periode))
        }
      })
      .catch(() => {})
    ambilPeriodeUjiLaporMandiri()
      .then((data) => {
        if (!batal) {
          setPeriodeUji(data)
          if (data.aktif && data.periodes.length > 0) {
            setPilihanPeriode(String(data.periodes[0]))
          }
        }
      })
      .catch(() => {})
    return () => {
      batal = true
    }
  }, [])

  async function cari(
    nomorLangganan: string,
    periode?: number,
    kodeKontak = empatDigitKontak,
  ) {
    const id = ++pencarianTerbaru.current
    setError(null)
    setPratinjau(null)
    if (kodeKontak.length !== 4) {
      setError("Masukkan 4 digit terakhir nomor HP yang terdaftar.")
      return
    }
    setPending(true)
    try {
      const targetPeriode =
        periode ?? (Number(pilihanPeriode) || Number(getPeriodeDefault()))
      const hasil = await cariPelanggan(
        nomorLangganan,
        targetPeriode,
        kodeKontak,
      )
      if (id === pencarianTerbaru.current) {
        setPratinjau(hasil)
        simpanSambunganPerangkat({
          nomorLangganan: hasil.nomorLangganan,
          nama: hasil.nama,
          alamat: hasil.alamat,
          kategoriTarif: hasil.tarifGolongan?.kategori,
        })
      }
    } catch (err) {
      if (id === pencarianTerbaru.current)
        setError(
          err instanceof ApiError
            ? err.message
            : "Gagal mencari nomor pelanggan."
        )
    } finally {
      if (id === pencarianTerbaru.current) setPending(false)
    }
  }

  function ubahPeriode(nilai: string) {
    setPilihanPeriode(nilai)
    if (nomor.length === 11 && empatDigitKontak.length === 4) {
      void cari(
        nomor,
        Number(nilai) || Number(getPeriodeDefault()),
        empatDigitKontak,
      )
    }
  }

  const cariNomorAwal = React.useEffectEvent(() => {
    if (!nomorAwal?.trim() || empatDigitKontak.length !== 4) return
    void cari(
      nomorAwal.trim(),
      Number(pilihanPeriode) || Number(getPeriodeDefault())
    )
  })

  React.useEffect(() => {
    React.startTransition(cariNomorAwal)
  }, [])

  function onNomorChange(digitBaru: string) {
    setNomor(digitBaru)
    if (digitBaru.length === 11 && empatDigitKontak.length === 4) {
      void cari(
        digitBaru,
        Number(pilihanPeriode) || Number(getPeriodeDefault()),
        empatDigitKontak,
      )
    } else {
      pencarianTerbaru.current++
      setPratinjau(null)
      setError(null)
      setPending(false)
      setEmpatDigitKontak("")
    }
  }

  function onEmpatDigitKontakChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 4)
    setEmpatDigitKontak(digits)
    if (digits.length === 4 && nomor.length === 11) {
      void cari(
        nomor,
        Number(pilihanPeriode) || Number(getPeriodeDefault()),
        digits,
      )
    } else {
      pencarianTerbaru.current++
      setPratinjau(null)
      setError(null)
      setPending(false)
    }
  }
  function cekNomorLain() {
    setNomor("")
    setEmpatDigitKontak("")
    setPratinjau(null)
    setError(null)
  }

  const pemilihPeriodeUji = periodeUji?.aktif ? (
    <div className="space-y-1.5 rounded-2xl border border-dashed border-amber-500/60 bg-amber-500/10 p-3 text-xs sm:p-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="periode-uji-cek"
            className="truncate text-[11px] font-semibold text-amber-900 sm:text-xs dark:text-amber-200"
          >
            Mode Uji · Periode Status Laporan
          </Label>
          <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[9.5px] font-bold text-amber-800 sm:text-[10px] dark:text-amber-200">
            Testing
          </span>
        </div>
        <Select value={pilihanPeriode} onValueChange={ubahPeriode}>
          <SelectTrigger
            id="periode-uji-cek"
            className="h-10 rounded-xl border-amber-500/30 bg-white text-xs dark:bg-background"
          >
            <SelectValue placeholder="Pilih periode..." />
          </SelectTrigger>
          <SelectContent>
            {periodeUji.periodes.map((periode) => (
              <SelectItem
                key={periode}
                value={String(periode)}
                className="text-xs"
              >
                Periode Database: {formatPeriode(periode)} ({periode})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  ) : null

  if (pratinjau) {
    return (
      <div className="flex flex-col gap-4">
        {pemilihPeriodeUji}

        {/* Customer Identity Pill Card */}
        <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-border/80 bg-muted/35 p-3 dark:border-white/10 dark:bg-zinc-900/60">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground sm:text-sm">
                {pratinjau.nama}
              </p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">
                {pratinjau.nomorLangganan}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={cekNomorLain}
            className="android-pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border/85 bg-card px-2.5 text-[11px] font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted dark:bg-zinc-800"
          >
            <RefreshCw className="size-3 text-muted-foreground" />
            <span>Ganti</span>
          </button>
        </div>

        {pratinjau.laporanBulanIni ? (
          <KartuLaporanMeter
            laporan={pratinjau.laporanBulanIni}
            nomorLangganan={pratinjau.nomorLangganan}
          />
        ) : (
          <div className="space-y-3 rounded-2xl border border-border/85 bg-muted/25 p-4 text-center dark:border-white/10 dark:bg-zinc-900/40">
            <div className="mx-auto flex size-11 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <FileClock className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground">
                Belum Ada Laporan Periode{" "}
                {formatPeriode(pratinjau.periodeBerjalan)}
              </p>
              <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted-foreground">
                Sambungan ini belum mengirimkan foto &amp; angka stand meter
                mandiri pada bulan berjalan.
              </p>
            </div>
            <TombolUtama
              asChild
              size="lg"
              className="android-pressable h-11 w-full rounded-xl bg-[#0070f3] text-xs font-semibold text-white hover:bg-[#0060df] sm:w-auto sm:px-5"
            >
              <Link
                href={`/lapor-meter?tab=lapor&nomor=${encodeURIComponent(pratinjau.nomorLangganan)}`}
              >
                <span>Kirim Laporan Sekarang</span>
                <ArrowRight className="size-4" />
              </Link>
            </TombolUtama>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {pemilihPeriodeUji}
      <InputNomorLangganan
        id="nomorLanggananCek"
        nomor={nomor}
        onNomorChange={onNomorChange}
        onCari={cari}
        pending={pending}
        tampilkanTersimpan
      />
      <div className="space-y-1.5">
        <Label htmlFor="verifikasi-kontak-laporan">
          4 digit terakhir nomor HP terdaftar
        </Label>
        <Input
          id="verifikasi-kontak-laporan"
          value={empatDigitKontak}
          onChange={(event) => onEmpatDigitKontakChange(event.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          disabled={pending}
          placeholder="••••"
          className="h-11 max-w-40 rounded-xl font-mono tracking-[0.3em]"
        />
      </div>

      {error && (
        <Alert variant="destructive" className="rounded-2xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-xs font-medium">
            {error}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

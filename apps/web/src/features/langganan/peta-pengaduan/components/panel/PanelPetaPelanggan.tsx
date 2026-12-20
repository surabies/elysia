"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  Info,
  MapPin,
  Navigation,
  Phone,
  PhoneCall,
  Search,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react"
import { AppLogo } from "@/components/LogoAplikasi"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  getWilayahPreference,
  setWilayahPreference,
} from "@/lib/wilayah-preference"
import { cn } from "@/lib/utils"
import type {
  KecamatanCakupan,
  WilayahCakupanResponse,
} from "@/app/api/public/wilayah-cakupan/route"

interface Props {
  onBuat: () => void
  onFokusLokasi?: (lng: number, lat: number, zoom?: number) => void
  isOperator?: boolean
  onBeralihMode?: () => void
}

interface HasilLacakTiket {
  nomorTiket: string
  judul?: string
  jenis?: string
  status: string
  prioritas?: string
  targetSelesaiAt?: string | null
  catatanPenyelesaian?: string | null
  linimasa?: Array<{
    waktu: string
    status: string
    keterangan: string
  }>
}

export function PanelPetaPelanggan({
  onBuat,
  onFokusLokasi,
  isOperator = false,
  onBeralihMode,
}: Props) {
  const [tabAktif, setTabAktif] = useState<"wilayah" | "lacak" | "bantuan">("wilayah")
  const [inputTiket, setInputTiket] = useState("")
  const [sedangMencari, setSedangMencari] = useState(false)
  const [hasilTiket, setHasilTiket] = useState<HasilLacakTiket | null>(null)
  const [errorTiket, setErrorTiket] = useState<string | null>(null)

  const [cakupan, setCakupan] = useState<WilayahCakupanResponse | null>(null)
  const [cakupanLoading, setCakupanLoading] = useState(true)
  const [cakupanError, setCakupanError] = useState<string | null>(null)
  const [wilayahAktif, setWilayahAktif] = useState<string | null>(null)
  const [kecamatanTerbuka, setKecamatanTerbuka] = useState<Record<string, boolean>>({})
  const [kecamatanDipilih, setKecamatanDipilih] = useState<string | null>(null)

  useEffect(() => {
    const initialWilayah = getWilayahPreference() ?? "ALL"
    React.startTransition(() => setWilayahAktif(initialWilayah))
  }, [])

  useEffect(() => {
    if (!wilayahAktif) return
    let aktif = true
    React.startTransition(() => {
      setCakupanLoading(true)
      setCakupanError(null)
    })

    void (async () => {
      try {
        const res = await fetch(
          `/api/public/wilayah-cakupan?pw=${encodeURIComponent(wilayahAktif)}`,
          { cache: "no-store" },
        )
        const json: {
          success?: boolean
          data?: WilayahCakupanResponse
          error?: string
        } = await res.json()
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error || `Gagal memuat cakupan (HTTP ${res.status}).`)
        }

        if (aktif) {
          React.startTransition(() => {
            setCakupan(json.data ?? null)
            setCakupanLoading(false)
          })
        }
      } catch (error) {
        if (aktif) {
          React.startTransition(() => {
            setCakupan(null)
            setCakupanError(
              error instanceof Error
                ? error.message
                : "Gagal memuat cakupan wilayah.",
            )
            setCakupanLoading(false)
          })
        }
      }
    })()

    return () => {
      aktif = false
    }
  }, [wilayahAktif])

  const handleLacakTiket = async (e: React.FormEvent) => {
    e.preventDefault()
    const query = inputTiket.trim()
    if (!query) return

    setSedangMencari(true)
    setErrorTiket(null)
    setHasilTiket(null)

    try {
      const res = await fetch(`/api/public/pengaduan/${encodeURIComponent(query)}`)
      const json = await res.json()

      if (json.success && json.data) {
        setHasilTiket(json.data)
      } else {
        setErrorTiket(json.error || "Nomor tiket tidak ditemukan. Periksa kembali nomor bukti lapor Anda.")
      }
    } catch {
      setErrorTiket("Gagal menghubungi server. Periksa koneksi internet Anda.")
    } finally {
      setSedangMencari(false)
    }
  }

  const handleKlikKecamatan = (kec: KecamatanCakupan) => {
    setKecamatanDipilih(kec.id)
    if (kec.lng !== null && kec.lat !== null) {
      onFokusLokasi?.(kec.lng, kec.lat, 14)
    }
  }

  const toggleAccordionKecamatan = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setKecamatanTerbuka((prev) => ({
      ...prev,
      [id]: !prev[id],
    }))
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      {/* 1. Header Publik dengan Logo Resmi Perusahaan & Direct Link ke Beranda Home */}
      <header className="shrink-0 border-b bg-card/70 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Logo Resmi Perusahaan - Saat diklik direct ke Beranda Home */}
            <Link
              href="/"
              className="focus-visible:ring-ring flex size-9 shrink-0 items-center justify-center rounded-xl border bg-background shadow-xs outline-none focus-visible:ring-2 hover:border-primary/50 transition-colors cursor-pointer"
              title="Kembali ke Beranda Utama"
            >
              <AppLogo className="size-7" />
            </Link>

            <div className="min-w-0 flex-1">
              <Link
                href="/"
                className="group block outline-none min-w-0"
                title="Kembali ke Beranda Utama"
              >
                <h1 className="truncate text-sm font-bold tracking-tight text-foreground leading-tight group-hover:text-primary transition-colors cursor-pointer">
                  Peta Kendali Pelanggan
                </h1>
              </Link>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="inline-block size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="truncate font-mono">
                  {cakupan?.wilayah ?? "Cakupan Wilayah Pelayanan"}
                </span>
              </div>
            </div>
          </div>

          {/* Opsi bagi staf/operator yang sedang meninjau mode publik */}
          {isOperator && onBeralihMode && (
            <button
              onClick={onBeralihMode}
              className="shrink-0 text-[10px] font-mono px-2 py-1 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
              title="Kembali ke Panel Pengendali Operator Internal"
            >
              Mode Operator →
            </button>
          )}
        </div>

        {/* Tombol Utama Laporkan Gangguan Air */}
        <div className="mt-3">
          <Button
            onClick={onBuat}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs flex items-center justify-center gap-2 h-9 text-xs cursor-pointer"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>Laporkan Gangguan Air Saya</span>
          </Button>
          <p className="mt-1.5 text-[11px] text-muted-foreground text-center">
            Pipa bocor, aliran mengecil, atau air keruh? Laporkan di titik peta Anda.
          </p>
        </div>
      </header>

      {/* 2. Navigasi Tab Publik */}
      <div className="shrink-0 border-b bg-muted/40 px-3 py-2">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted/80 p-1 text-xs">
          <button
            onClick={() => setTabAktif("wilayah")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
              tabAktif === "wilayah"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Compass className="size-3.5" />
            <span>Wilayah Riil</span>
          </button>
          <button
            onClick={() => setTabAktif("lacak")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
              tabAktif === "lacak"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Search className="size-3.5" />
            <span>Lacak Tiket</span>
          </button>
          <button
            onClick={() => setTabAktif("bantuan")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
              tabAktif === "bantuan"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <PhoneCall className="size-3.5" />
            <span>Bantuan</span>
          </button>
        </div>
      </div>

      {/* 3. Isi Konten Tab Scrollable */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 space-y-4 [scrollbar-width:thin]">
        {/* TAB 1: CAKUPAN WILAYAH PELAYANAN */}
        {tabAktif === "wilayah" && (
          cakupanLoading ? (
            <p role="status" className="py-8 text-center text-xs text-muted-foreground">
              Memuat cakupan wilayah pelayanan...
            </p>
          ) : cakupanError ? (
            <p role="alert" className="py-8 text-center text-xs text-destructive">
              {cakupanError}
            </p>
          ) : !cakupan ? (
            <p role="status" className="py-8 text-center text-xs text-muted-foreground">
              Data cakupan wilayah belum tersedia.
            </p>
          ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 dark:border-blue-900/40 dark:bg-blue-950/20">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs text-blue-900 dark:text-blue-300">
                      {cakupan.wilayah}
                    </span>
                    <span className="rounded-sm bg-blue-600/10 px-1.5 py-0.2 text-[9px] font-mono font-semibold text-blue-700 dark:text-blue-300">
                      Database Riil
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                    {cakupan.unitKerja ?? cakupan.label}
                  </p>
                </div>
                <label className="sr-only" htmlFor="cakupan-wilayah-select">
                  Filter cakupan wilayah
                </label>
                <select
                  id="cakupan-wilayah-select"
                  aria-label="Filter cakupan wilayah"
                  value={wilayahAktif ?? "ALL"}
                  onChange={(event) => {
                    const value = event.target.value
                    if (value !== "ALL" && !/^[A-Z][A-Z0-9_-]{1,19}$/.test(value)) return;
                    setWilayahPreference(value)
                    setKecamatanDipilih(null)
                    setKecamatanTerbuka({})
                    setWilayahAktif(value)
                  }}
                  className="h-8 max-w-36 rounded-md border border-blue-200 bg-background px-2 text-[11px] text-foreground"
                >
                  <option value="ALL">Semua PW</option>
                  {cakupan.daftarWilayah.map((wilayah) => (
                    <option key={wilayah.kode} value={wilayah.kode}>
                      {wilayah.kode}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5 pt-2 border-t border-blue-200/60 dark:border-blue-900/40 text-center">
                <div className="rounded-lg bg-background/80 p-1.5">
                  <span className="block text-[10px] text-muted-foreground">Pelanggan</span>
                  <span className="font-bold text-xs text-foreground font-mono">
                    {cakupan.totalPelanggan.toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="rounded-lg bg-background/80 p-1.5">
                  <span className="block text-[10px] text-muted-foreground">Kecamatan</span>
                  <span className="font-bold text-xs text-foreground font-mono">
                    {cakupan.totalKecamatan}
                  </span>
                </div>
                <div className="rounded-lg bg-background/80 p-1.5">
                  <span className="block text-[10px] text-muted-foreground">Kelurahan</span>
                  <span className="font-bold text-xs text-foreground font-mono">
                    {cakupan.totalKelurahan}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-card p-3 space-y-1.5">
              {cakupan.poskoInduk ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="size-3.5 text-blue-600 shrink-0" />
                      <span className="text-xs font-semibold text-foreground">
                        {cakupan.poskoInduk.nama}
                      </span>
                    </div>
                    {cakupan.poskoInduk.lat !== null &&
                      cakupan.poskoInduk.lng !== null && (
                        <button
                          onClick={() =>
                            onFokusLokasi?.(
                              cakupan.poskoInduk!.lng!,
                              cakupan.poskoInduk!.lat!,
                              15,
                            )
                          }
                          className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          Lihat Posko <Navigation className="size-2.5" />
                        </button>
                      )}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {cakupan.poskoInduk.alamat ?? "Alamat posko belum tersedia."}
                  </p>
                  {(cakupan.poskoInduk.telepon || cakupan.poskoInduk.whatsapp) && (
                    <div className="flex items-center justify-between pt-1 text-[11px] font-mono text-muted-foreground">
                      {cakupan.poskoInduk.telepon && (
                        <span>Telp: {cakupan.poskoInduk.telepon}</span>
                      )}
                      {cakupan.poskoInduk.whatsapp && (
                        <span>WA: {cakupan.poskoInduk.whatsapp}</span>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Metadata posko untuk wilayah ini belum tersedia.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Cakupan Kecamatan &amp; Kelurahan
                </h3>
                <span className="text-[10px] text-muted-foreground">
                  Pilih kecamatan yang memiliki koordinat
                </span>
              </div>

              <div className="space-y-2">
                {cakupan.kecamatan.length === 0 && (
                  <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                    Belum ada data pelanggan terpetakan di wilayah ini.
                  </p>
                )}
                {cakupan.kecamatan.map((kec) => {
                  const isDipilih = kecamatanDipilih === kec.id
                  const isTerbuka = !!kecamatanTerbuka[kec.id]
                  const hasCoordinates = kec.lat !== null && kec.lng !== null

                  return (
                    <div
                      key={kec.id}
                      className={cn(
                        "rounded-xl border transition-all duration-200 select-none",
                        isDipilih
                          ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20 shadow-xs"
                          : "border-border bg-card hover:border-neutral-300 dark:hover:border-neutral-700"
                      )}
                    >
                      <div
                        onClick={
                          hasCoordinates
                            ? () => handleKlikKecamatan(kec)
                            : undefined
                        }
                        className={cn("p-3", hasCoordinates && "cursor-pointer")}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-foreground hover:text-blue-600 transition-colors">
                                {kec.nama}
                              </span>
                              <span className="text-[10px] font-mono rounded bg-muted px-1.5 py-0.2 text-muted-foreground font-semibold">
                                {kec.totalPelanggan.toLocaleString("id-ID")} Sambungan
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {kec.kantor ?? "Informasi kantor belum tersedia."}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold shrink-0 border",
                                kec.status === "Aktif"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/30 dark:text-emerald-400"
                                  : "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/30 dark:text-blue-400"
                              )}
                            >
                              <span className="size-1 rounded-full bg-current" />
                              <span>{kec.status}</span>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => toggleAccordionKecamatan(e, kec.id)}
                              className="size-6 flex items-center justify-center rounded-md hover:bg-muted text-muted-foreground transition-colors cursor-pointer"
                              title="Rincian Kelurahan"
                            >
                              {isTerbuka ? (
                                <ChevronDown className="size-3.5" />
                              ) : (
                                <ChevronRight className="size-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="text-[10px] font-mono">
                            {kec.kelurahanList.length} Kelurahan Terlayani
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-0.5 font-medium text-[11px]",
                              hasCoordinates
                                ? "text-blue-600 dark:text-blue-400"
                                : "text-muted-foreground",
                            )}
                          >
                            {hasCoordinates ? "Arahkan Peta" : "Lokasi belum tersedia"}
                            {hasCoordinates && <Navigation className="size-3" />}
                          </span>
                        </div>
                      </div>

                      {/* Accordion Rincian Kelurahan Nyata dari Database */}
                      {isTerbuka && (
                        <div className="border-t border-border/50 bg-muted/30 px-3 py-2 rounded-b-xl">
                          <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1.5">
                            Rincian Sambungan per Kelurahan:
                          </p>
                          <div className="grid grid-cols-1 gap-1">
                            {kec.kelurahanList.map((kel) => (
                              <div
                                key={kel.kode}
                                className="flex items-center justify-between text-[11px] py-0.5 px-1 rounded hover:bg-background/80"
                              >
                                <span className="text-foreground flex items-center gap-1.5">
                                  <span className="size-1.5 rounded-full bg-blue-500" />
                                  <span>{kel.nama}</span>
                                </span>
                                <span className="font-mono text-muted-foreground font-medium">
                                  {kel.jumlahPelanggan.toLocaleString("id-ID")} sambungan
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
          )
        )}

        {/* TAB 2: LACAK TIKET PENGADUAN MANDIRI */}
        {tabAktif === "lacak" && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-card p-3.5 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  Lacak Status Aduan &amp; Tindakan Petugas
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Masukkan nomor bukti tiket aduan (contoh: ADU-2026-0001) untuk memantau progres penanganan.
                </p>
              </div>

              <form onSubmit={handleLacakTiket} className="space-y-2">
                <div className="flex gap-1.5">
                  <Input
                    placeholder="Contoh: ADU-2026-0001"
                    value={inputTiket}
                    onChange={(e) => setInputTiket(e.target.value)}
                    className="h-8.5 text-xs font-mono uppercase"
                  />
                  <Button
                    type="submit"
                    disabled={sedangMencari || !inputTiket.trim()}
                    className="h-8.5 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white shrink-0 cursor-pointer"
                  >
                    {sedangMencari ? "Mencari..." : "Lacak"}
                  </Button>
                </div>
              </form>

              {errorTiket && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 flex items-start gap-1.5">
                  <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
                  <span>{errorTiket}</span>
                </div>
              )}
            </div>

            {/* Hasil Lacak Tiket */}
            {hasilTiket && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 dark:border-blue-900/50 dark:bg-blue-950/20 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">
                    #{hasilTiket.nomorTiket}
                  </span>
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                    {hasilTiket.status}
                  </span>
                </div>

                {hasilTiket.judul && (
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      {hasilTiket.judul}
                    </h4>
                    {hasilTiket.jenis && (
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Kategori: {hasilTiket.jenis}
                      </p>
                    )}
                  </div>
                )}

                {/* Linimasa Penanganan */}
                {hasilTiket.linimasa && hasilTiket.linimasa.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-border/60">
                    <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                      Riwayat Tindakan Lapangan:
                    </span>
                    <ol className="relative border-l border-border/80 ml-2 space-y-3 pl-3">
                      {hasilTiket.linimasa.map((item, idx) => (
                        <li key={idx} className="relative">
                          <span className="absolute -left-[17px] top-1 size-2 rounded-full bg-blue-600 ring-2 ring-background" />
                          <div className="flex items-baseline justify-between text-[11px]">
                            <span className="font-medium text-foreground">{item.status}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {item.waktu}
                            </span>
                          </div>
                          {item.keterangan && (
                            <p className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                              {item.keterangan}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BANTUAN & KONTAK DARURAT */}
        {tabAktif === "bantuan" && (
          <div className="space-y-3">
            {/* Siaga Call Center */}
            <div className="rounded-xl border bg-card p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                  <Phone className="size-3.5" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-foreground">Call Center 24 Jam</h4>
                  <span className="text-[10px] font-mono text-muted-foreground">Bebas Pulsa &amp; Cepat Tanggap</span>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Layanan komunikasi darurat pelanggan 24 jam nonstop untuk informasi distribusi dan kebocoran pipa utama.
              </p>
              <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs font-mono">
                <span className="font-bold text-foreground">(022) 2509030 / (022) 2509032</span>
                <a
                  href="tel:0222509030"
                  className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Panggil
                </a>
              </div>
            </div>

            {/* WhatsApp Pengaduan Cepat */}
            <div className="rounded-xl border bg-card p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                  <PhoneCall className="size-3.5" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-foreground">WhatsApp Pelayanan</h4>
                  <span className="text-[10px] font-mono text-muted-foreground">Kirim Foto &amp; Titik Lokasi</span>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs font-mono">
                <span className="font-bold text-foreground">0811-200-0020</span>
                <a
                  href="https://wa.me/628112000020"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  Kirim Pesan <ExternalLink className="size-3" />
                </a>
              </div>
            </div>

            {/* Bantuan Tangki Air Bersih Darurat */}
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 space-y-2 dark:border-blue-900/40 dark:bg-blue-950/20">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-300">
                <Truck className="size-4 shrink-0" />
                <h4 className="text-xs font-bold">Bantuan Truk Tangki Air Bersih</h4>
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Warga yang terdampak perbaikan pipa transmisi darurat berhak mengajukan pasokan air bersih bergerak (truk tangki) secara gratis melalui koordinasi posko pelayanan atau ketua RT/RW setempat.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 4. Footer Panel Pelanggan */}
      <footer className="shrink-0 border-t bg-card/60 px-4 py-2.5 text-[11px] text-muted-foreground flex items-center justify-between">
        <span className="flex items-center gap-1">
          <ShieldCheck className="size-3.5 text-blue-600 shrink-0" />
          <span>Layanan Resmi PERUMDA Tirtawening</span>
        </span>
        <button
          onClick={onBuat}
          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
        >
          <span>Laporkan Aduan</span>
          <span>→</span>
        </button>
      </footer>
    </div>
  )
}

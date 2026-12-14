import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Layers,
  ReceiptText,
  Scale,
} from "lucide-react"
import { Bagian, HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"
import {
  pengaturanService,
  DEFAULT_STRUKTUR_TARIF,
  DEFAULT_PROFIL_PERUSAHAAN,
} from "@/server/services/pengaturan/pengaturan.service"

export const metadata: Metadata = {
  title: "Struktur Tarif Air Minum",
  description:
    "Daftar resmi golongan pelanggan, sistem 4 blok konsumsi progresif, dan komponen perhitungan rekening air PERUMDA Tirtawening Kota Bandung.",
}
export const dynamic = "force-dynamic"

export default async function TarifAirPage() {
  const [data, profil] = await Promise.all([
    pengaturanService.getPengaturan("struktur_tarif", DEFAULT_STRUKTUR_TARIF),
    pengaturanService.getPengaturan(
      "profil_perusahaan",
      DEFAULT_PROFIL_PERUSAHAAN
    ),
  ])

  const blokProgresif = [
    {
      blok: "Blok I",
      rentang: "0 – 10 m³",
      desc: "Kebutuhan pokok dasar rumah tangga bersubsidi",
    },
    {
      blok: "Blok II",
      rentang: "11 – 20 m³",
      desc: "Pemakaian standar rumah tangga wajar",
    },
    {
      blok: "Blok III",
      rentang: "21 – 30 m³",
      desc: "Konsumsi di atas rata-rata kebutuhan primer",
    },
    {
      blok: "Blok IV",
      rentang: "> 30 m³",
      desc: "Pemakaian tinggi / komersial & non-subsidi",
    },
  ]

  return (
    <HalamanInfo
      badge="Regulasi & Golongan Tarif"
      judul={data.judul || "Struktur Tarif Air Minum"}
      deskripsi={
        data.deskripsi ||
        `Struktur tarif pemakaian air minum perpipaan berdasarkan golongan pelanggan dan blok konsumsi progresif ${profil.nama}.`
      }
      actions={
        <>
          <Link
            href="/#simulasi-tarif-title"
            className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/85 bg-card px-3.5 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-foreground/25 hover:bg-muted/60 md:rounded-lg"
          >
            <Calculator className="size-3.5 text-muted-foreground" />
            <span>Simulasi Tarif</span>
          </Link>
          <Link
            href={RUTE.cekTagihan}
            className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
          >
            <ReceiptText className="size-3.5" />
            <span>Cek Tagihan</span>
          </Link>
        </>
      }
    >
      {/* 1. TABEL & KARTU RESPONSIF STRUKTUR TARIF PER GOLONGAN */}
      <Bagian
        judul="Daftar Tarif Berdasarkan Golongan Pelanggan"
        subjudul="Tarif resmi yang berlaku sesuai Keputusan Wali Kota Bandung tentang Penyesuaian Tarif Air Minum."
      >
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs">
          {/* Tampilan Mobile (< sm): Daftar Kartu Bersih Tanpa Scroll Horizontal */}
          <div className="divide-y divide-border/75 sm:hidden">
            {data.tarif.map((t, idx) => (
              <div key={idx} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full border border-border/85 bg-muted/60 font-mono text-[10px] font-semibold text-foreground">
                      {idx + 1}
                    </span>
                    <h3 className="text-xs font-semibold text-foreground">
                      {t.golongan}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-md border border-border/75 bg-background/80 px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                    {t.tarif}
                  </span>
                </div>
                <p className="pl-7.5 text-xs leading-relaxed text-muted-foreground">
                  {t.keterangan}
                </p>
              </div>
            ))}
          </div>

          {/* Tampilan Tablet & Desktop (sm+): Tabel Arsitektural Geist */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-border/80 bg-muted/35 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">
                    Golongan Pelanggan
                  </th>
                  <th className="px-5 py-3.5 font-semibold">
                    Kriteria &amp; Jenis Sambungan
                  </th>
                  <th className="px-5 py-3.5 text-right font-semibold">
                    Rentang Tarif Progresif
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/75">
                {data.tarif.map((t, idx) => (
                  <tr
                    key={idx}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-5 py-3.5 font-semibold whitespace-nowrap text-foreground">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full border border-border/80 bg-muted/55 font-mono text-[10px] font-semibold text-foreground">
                          {idx + 1}
                        </span>
                        <span>{t.golongan}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 leading-relaxed text-muted-foreground">
                      {t.keterangan}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold whitespace-nowrap text-foreground tabular-nums">
                      {t.tarif}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Bagian>

      {/* 2. BLOK KONSUMSI PROGRESIF & KETENTUAN KOMPONEN TAGIHAN */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: 4 Blok Progresif */}
        <div className="lg:col-span-6">
          <div className="flex h-full flex-col justify-between space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                  <Layers className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-foreground">
                    Sistem 4 Blok Konsumsi Progresif
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Semakin hemat pemakaian air, semakin ringan tarif per m³
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                {blokProgresif.map((b, idx) => (
                  <div
                    key={idx}
                    className="space-y-1.5 rounded-xl border border-border/75 bg-background/75 p-3.5 transition-colors hover:border-border dark:bg-muted/15"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-foreground">
                        {b.blok}
                      </span>
                      <span className="rounded-md border border-border/80 bg-card px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#0070f3] dark:text-sky-400">
                        {b.rentang}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {b.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Ketentuan & Komponen Tagihan */}
        <div className="lg:col-span-6">
          <div className="flex h-full flex-col justify-between space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                  <Scale className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-foreground">
                    Ketentuan &amp; Komponen Tagihan
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Dasar perhitungan biaya tetap dan retribusi resmi bulanan
                  </p>
                </div>
              </div>

              <ul className="space-y-2.5">
                {data.ketentuan.map((k, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-background/70 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground dark:bg-muted/15"
                  >
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-foreground/80" />
                    <span>{k}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5 text-xs">
              <span className="text-muted-foreground">
                Ingin melihat rincian tagihan sambungan Anda?
              </span>
              <Link
                href={RUTE.cekTagihan}
                className="inline-flex items-center gap-1 font-semibold text-foreground transition-colors hover:text-[#0070f3] dark:hover:text-sky-400"
              >
                <span>Buka Cek Tagihan</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </HalamanInfo>
  )
}

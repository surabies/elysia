import type { Metadata } from "next"
import { CalendarClock, Upload, Camera, CheckCircle2 } from "lucide-react"
import {
  LaporMeterForm,
  CekLaporanMeterForm,
  HalamanPublik,
  AsideBlok,
  LangkahList,
  PillTabs,
  PillTabsList,
  PillTabsTrigger,
  PillTabsContent,
} from "@/features/public"

export const metadata: Metadata = {
  title: "Lapor Stand Meter Mandiri",
  description:
    "Laporkan sendiri angka meter air Anda ke PERUMDA Tirtawening Kota Bandung secara akurat, transparan, dan terverifikasi.",
}

const LANGKAH = [
  {
    judul: "Input Nomor Langganan",
    detail:
      "Ketik 11 digit nomor — data sambungan pelanggan akan terverifikasi otomatis.",
  },
  {
    judul: "Foto Meter & Catat Angka",
    detail:
      "Ambil foto meteran air dengan jelas, lalu catat angka meter (hanya angka hitam).",
  },
  {
    judul: "Verifikasi Petugas Cater",
    detail:
      "Laporan diperiksa verifikator sebelum menjadi dasar penerbitan rekening bulan berjalan.",
  },
] as const

export default async function LaporMeterPage({
  searchParams,
}: {
  searchParams: Promise<{ nomor?: string; tab?: string; nosamb?: string }>
}) {
  const { nomor: rawNomor, tab, nosamb } = await searchParams
  const raw = (rawNomor ?? nosamb ?? "").replace(/\D/g, "")
  const nomor = raw.length === 11 ? raw : raw || undefined
  const tabAwal = tab === "cek" ? "cek" : "lapor"

  return (
    <HalamanPublik
      judul="Laporkan angka meter Anda agar tagihan presisi sesuai pemakaian."
      lede="Kirimkan foto dan angka stand meter mandiri apabila petugas belum sempat mengakses meteran rumah Anda. Setiap kiriman diverifikasi petugas sebelum penerbitan rekening."
      mobileAppHero={{
        badge: "Layanan Mandiri · Tirtawening",
        title: "Lapor Stand Meter",
        subtitle:
          "Kirim foto fisik & angka hitam meteran air agar tagihan bulan berjalan terhitung presisi.",
        panduanEyebrow: "Petunjuk Baca Dial Meter & Mutu Foto",
      }}
      aside={
        <>
          <AsideBlok label="Panduan Membaca Angka Meter">
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Meter analog memiliki dua kelompok warna angka:
              </p>

              {/* Visual Meter Roll Demo */}
              <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-white shadow-inner sm:p-3">
                <div className="flex items-center justify-between gap-2 pb-1.5 font-mono text-[9.5px] text-neutral-400 uppercase sm:text-[10px]">
                  <span className="truncate">Hitam (m³) · Lapor</span>
                  <span className="shrink-0 text-red-400">Merah · Abaikan</span>
                </div>
                <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold sm:text-lg">
                  <span className="flex size-6 items-center justify-center rounded bg-neutral-800 text-white shadow-xs sm:size-7">
                    0
                  </span>
                  <span className="flex size-6 items-center justify-center rounded bg-neutral-800 text-white shadow-xs sm:size-7">
                    1
                  </span>
                  <span className="flex size-6 items-center justify-center rounded bg-neutral-800 text-white shadow-xs sm:size-7">
                    4
                  </span>
                  <span className="flex size-6 items-center justify-center rounded bg-neutral-800 text-white shadow-xs sm:size-7">
                    2
                  </span>
                  <span className="font-normal text-neutral-500">,</span>
                  <span className="flex size-6 items-center justify-center rounded border border-red-800/50 bg-red-950 text-red-400 sm:size-7">
                    8
                  </span>
                  <span className="flex size-6 items-center justify-center rounded border border-red-800/50 bg-red-950 text-red-400 sm:size-7">
                    5
                  </span>
                </div>
                <p className="mt-1.5 text-center font-mono text-[10px] text-neutral-400 sm:mt-2">
                  Contoh stand terbaca:{" "}
                  <strong className="text-white">0142</strong> m³
                </p>
              </div>

              <ul className="space-y-1.5 pt-0.5 text-xs text-muted-foreground">
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-foreground/80" />
                  <span>
                    <strong className="text-foreground">
                      Laporkan angka hitam
                    </strong>{" "}
                    saja (satuan meter kubik).
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="mt-1.5 ml-1 size-1.5 shrink-0 rounded-full bg-border" />
                  <span>Abaikan angka merah (satuan liter / desimal).</span>
                </li>
              </ul>
            </div>
          </AsideBlok>

          <AsideBlok label="Alur Pelaporan">
            <LangkahList langkah={LANGKAH} />
          </AsideBlok>

          <AsideBlok label="Standar Mutu Foto">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                <Camera className="size-3.5" />
              </div>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li>• Seluruh angka pada dial meter terbaca jelas tanpa blur.</li>
                <li>• Kaca meteran bersih dari embun, air tergenang, atau debu.</li>
                <li>• Format JPG, PNG, atau WEBP (dikompresi otomatis).</li>
              </ul>
            </div>
          </AsideBlok>
        </>
      }
    >
      <div className="rounded-[24px] border border-border/85 bg-card p-4 text-card-foreground shadow-[0_14px_34px_-12px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.02] sm:rounded-3xl sm:p-6 dark:border-white/10 dark:bg-[#111215] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)] dark:ring-white/[0.04]">
        <PillTabs defaultValue={tabAwal} key={`${tabAwal}-${nomor ?? ""}`}>
          <PillTabsList>
            <PillTabsTrigger value="lapor">
              <Upload className="size-3.5 shrink-0 sm:size-4" />
              <span className="truncate">Lapor Meter</span>
            </PillTabsTrigger>
            <PillTabsTrigger value="cek">
              <CalendarClock className="size-3.5 shrink-0 sm:size-4" />
              <span className="truncate">Cek Status</span>
            </PillTabsTrigger>
          </PillTabsList>

          <PillTabsContent value="lapor">
            <LaporMeterForm nomorAwal={nomor} />
          </PillTabsContent>

          <PillTabsContent value="cek">
            <CekLaporanMeterForm nomorAwal={nomor} />
          </PillTabsContent>
        </PillTabs>
      </div>
    </HalamanPublik>
  )
}

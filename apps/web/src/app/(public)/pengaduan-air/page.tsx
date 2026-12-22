import type { Metadata } from "next"
import Link from "next/link"
import {
  MessageSquare,
  Ticket,
  AlertTriangle,
  ShieldCheck,
  MapPin,
  ArrowUpRight,
  Clock,
} from "lucide-react"
import { auth } from "@/lib/auth/index"
import {
  PengaduanForm,
  LacakTiketForm,
  HalamanPublik,
  AsideBlok,
  PillTabs,
  PillTabsList,
  PillTabsTrigger,
  PillTabsContent,
} from "@/features/public"
import { getPetaCakupan } from "@/server/services/geo/boundary.service"

export const metadata: Metadata = {
  title: "Pengaduan Gangguan Air & Lacak Tiket",
  description:
    "Sampaikan laporan kebocoran pipa, air keruh, atau gangguan meteran air PERUMDA Tirtawening Kota Bandung secara cepat dan pantau progres penanganan secara transparan.",
}

const SLA_LIST = [
  { tipe: "Pipa Distribusi Bocor (TRC)", target: "< 6 Jam" },
  { tipe: "Air Keruh / Aliran Terhenti", target: "< 12 Jam" },
  { tipe: "Meter Rusak / Akurasi", target: "1 - 2 Hari" },
]

export default async function PengaduanPage({
  searchParams,
}: {
  searchParams: Promise<{
    nomor?: string
    tab?: string
    tiket?: string
    nosamb?: string
  }>
}) {
  const { nomor, tab, tiket, nosamb } = await searchParams
  const [session, peta] = await Promise.all([auth(), getPetaCakupan()])
  const rawNomor = (nomor ?? tiket ?? nosamb ?? "").trim()
  const nomorAwal = rawNomor || undefined
  const tabAwal = nomorAwal || tab === "lacak" ? "lacak" : "lapor"

  return (
    <HalamanPublik
      judul="Gangguan air bukan urusan Anda sendirian."
      lede="Laporkan kebocoran pipa, air keruh, aliran terhenti, atau kendala meter dan pantau progres penanganannya melalui nomor tiket. Terbuka bagi seluruh warga Bandung."
      mobileAppHero={{
        badge: "Siaga Reaksi Cepat · Tirtawening",
        title: "Pengaduan & Lacak",
        subtitle:
          "Laporkan pipa bocor, air keruh, atau gangguan aliran dan pantau progres teknisi secara transparan.",
        panduanEyebrow: "Standar Respons (SLA) & Hak Konfirmasi Warga",
      }}
      aside={
        <>
          <AsideBlok label="Prioritas Reaksi Cepat (TRC)">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                <AlertTriangle className="size-3.5" />
              </div>
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <p>Melihat kebocoran pipa air di jalan raya atau pemukiman?</p>
                <p>
                  <strong className="text-foreground">
                    Kolom nomor langganan boleh dikosongkan.
                  </strong>{" "}
                  Cukup tandai titik lokasi peta dan unggah foto agar regu
                  lapangan dapat langsung menuju sasaran.
                </p>
              </div>
            </div>
          </AsideBlok>

          <AsideBlok label="Target Kecepatan Respons (SLA)">
            <div className="space-y-2">
              {SLA_LIST.map((item) => (
                <div
                  key={item.tipe}
                  className="flex items-center justify-between rounded-lg border border-border/75 bg-card px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-1.5">
                    <Clock className="size-3 text-muted-foreground" />
                    <span className="font-medium text-foreground">
                      {item.tipe}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-foreground">
                    {item.target}
                  </span>
                </div>
              ))}
            </div>
          </AsideBlok>

          <AsideBlok label="Peta Kendali Spasial">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                <MapPin className="size-3.5" />
              </div>
              <div className="space-y-2 text-xs text-muted-foreground">
                <p>
                  Pantau persebaran titik perbaikan pipa dan informasi gangguan
                  aktif di seluruh Kota Bandung.
                </p>
                <Link
                  href="/peta-pengaduan"
                  className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-3 hover:text-[#0070f3] dark:hover:text-sky-400"
                >
                  Buka Peta Pengaduan GIS <ArrowUpRight className="size-3" />
                </Link>
              </div>
            </div>
          </AsideBlok>

          <AsideBlok label="Hak Konfirmasi Pelapor">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                <ShieldCheck className="size-3.5" />
              </div>
              <p className="text-xs text-muted-foreground">
                Petugas hanya dapat menandai status{" "}
                <em className="text-foreground">Perbaikan Selesai</em>. Tiket
                baru ditutup sepenuhnya setelah Anda mengonfirmasi aliran air
                telah normal kembali.
              </p>
            </div>
          </AsideBlok>
        </>
      }
    >
      <div className="rounded-[24px] border border-border/85 bg-card p-4 text-card-foreground shadow-[0_14px_34px_-12px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.02] sm:rounded-3xl sm:p-6 dark:border-white/10 dark:bg-[#111215] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)] dark:ring-white/[0.04]">
        <PillTabs defaultValue={tabAwal} key={`${tabAwal}-${nomorAwal ?? ""}`}>
          <PillTabsList>
            <PillTabsTrigger value="lapor">
              <MessageSquare className="size-3.5 shrink-0 sm:size-4" />
              <span className="truncate sm:hidden">Buat Aduan</span>
              <span className="hidden sm:inline">Buat Pengaduan Baru</span>
            </PillTabsTrigger>
            <PillTabsTrigger value="lacak">
              <Ticket className="size-3.5 shrink-0 sm:size-4" />
              <span className="truncate sm:hidden">Lacak Tiket</span>
              <span className="hidden sm:inline">Lacak Tiket Aduan</span>
            </PillTabsTrigger>
          </PillTabsList>

          <PillTabsContent value="lapor">
            <PengaduanForm
              sudahLogin={!!session?.user}
              kontakAwal={session?.user.noTelp ?? ""}
              peta={peta}
            />
          </PillTabsContent>

          <PillTabsContent value="lacak">
            <LacakTiketForm nomorAwal={nomorAwal} />
          </PillTabsContent>
        </PillTabs>
      </div>
    </HalamanPublik>
  )
}

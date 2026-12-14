import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, ShieldCheck, HelpCircle, WalletCards } from "lucide-react"
import { CekTagihanForm, HalamanPublik, AsideBlok } from "@/features/public"

export const metadata: Metadata = {
  title: "Cek Tagihan Air",
  description:
    "Cek tagihan rekening air PERUMDA Tirtawening Kota Bandung secara online, transparan, dan terverifikasi 24 jam.",
}

const METODE_BAYAR = [
  "QRIS Dinamis",
  "Bank BJB",
  "Mandiri",
  "BCA",
  "BRI",
  "BNI",
  "Indomaret",
  "Alfamart",
  "Tokopedia",
]

export default async function CekTagihanPage({
  searchParams,
}: {
  searchParams: Promise<{ nomor?: string; nosamb?: string }>
}) {
  const { nomor, nosamb } = await searchParams
  const rawNomor = (nomor ?? nosamb ?? "").replace(/\D/g, "")
  const nomorAwal = rawNomor.length === 11 ? rawNomor : undefined

  return (
    <HalamanPublik
      judul="Tagihan air Anda, transparan sampai ke rinciannya."
      lede="Masukkan 11 digit nomor langganan untuk memeriksa tagihan aktif, rincian komponen biaya air, serta riwayat pemakaian 12 bulan terakhir."
      mobileAppHero={{
        badge: "Rekening Resmi · Tirtawening",
        title: "Cek Tagihan Air",
        subtitle:
          "Periksa rincian tagihan aktif, komponen biaya air, dan tren pemakaian bulanan secara transparan.",
        panduanEyebrow: "Format Nomor Langganan & Kanal Pembayaran",
      }}
      aside={
        <>
          <AsideBlok label="Di mana nomor langganan saya?">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                <HelpCircle className="size-3.5" />
              </div>
              <div className="w-full space-y-2.5">
                <p>
                  Tertera di rekening atau struk pembayaran air Anda — selalu{" "}
                  <strong className="text-foreground">11 digit angka</strong>, termasuk nol di depan.
                </p>
                <div className="rounded-lg border border-border/75 bg-card p-2.5 font-mono text-xs">
                  <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>FORMAT NOMOR PELANGGAN</span>
                    <span className="font-semibold text-foreground">11 DIGIT</span>
                  </div>
                  <div className="flex items-center justify-between rounded-md border border-border/65 bg-muted/35 px-2.5 py-1.5">
                    <span className="text-[11px] text-muted-foreground">Contoh:</span>
                    <span className="font-bold tracking-wider text-foreground select-all">
                      00401700010
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </AsideBlok>

          <AsideBlok label="Kanal Pembayaran Resmi">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                <WalletCards className="size-3.5" />
              </div>
              <div className="space-y-2.5">
                <p>
                  Pelunasan tersedia melalui mitra perbankan dan gerai resmi:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {METODE_BAYAR.map((m) => (
                    <span
                      key={m}
                      className="rounded-md border border-border/75 bg-card px-2 py-0.5 text-[11px] font-medium text-foreground/85"
                    >
                      {m}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  <Link
                    href="/cara-pembayaran"
                    className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-3 hover:text-[#0070f3] dark:hover:text-sky-400"
                  >
                    Lihat petunjuk pembayaran lengkap <ArrowUpRight className="size-3" />
                  </Link>
                </p>
              </div>
            </div>
          </AsideBlok>

          <AsideBlok label="Privasi & Keamanan Data">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                <ShieldCheck className="size-3.5" />
              </div>
              <p>
                Identitas pelanggan disamarkan secara proporsional dan setiap permintaan dilindungi pembatasan laju akses (*rate-limiting*).
              </p>
            </div>
          </AsideBlok>

          <AsideBlok label="Layanan Terkait">
            <ul className="space-y-2">
              {[
                { href: "/lapor-meter", label: "Lapor angka meter mandiri" },
                {
                  href: "/pengaduan-air",
                  label: "Tagihan tidak sesuai? Ajukan pengaduan",
                },
                {
                  href: "/tarif-air",
                  label: "Tabel struktur tarif & golongan resmi",
                },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="group inline-flex items-center gap-1.5 text-xs font-medium text-foreground transition-colors hover:text-[#0070f3] sm:text-sm dark:hover:text-sky-400"
                  >
                    <span>{l.label}</span>
                    <ArrowUpRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-current" />
                  </Link>
                </li>
              ))}
            </ul>
          </AsideBlok>
        </>
      }
    >
      <CekTagihanForm nomorAwal={nomorAwal} />
    </HalamanPublik>
  )
}

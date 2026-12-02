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
      eyebrow="Layanan Mandiri · 24 Jam"
      judul="Tagihan air Anda, transparan sampai ke rinciannya."
      lede="Masukkan 11 digit nomor langganan untuk memeriksa tagihan aktif, rincian komponen biaya air, riwayat pemakaian hingga 12 bulan terakhir, serta grafik fluktuasi konsumsi."
      aside={
        <>
          <AsideBlok label="Di mana nomor langganan saya?">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-sky-400">
                <HelpCircle className="size-4" />
              </div>
              <div className="space-y-2.5 w-full">
                <p>
                  Tertera di rekening atau struk pembayaran air Anda — selalu{" "}
                  <strong className="text-foreground">11 digit angka</strong>, termasuk nol di depan.
                </p>
                <div className="rounded-lg border border-dashed border-border/80 bg-muted/40 p-2.5 font-mono text-xs">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                    <span>FORMAT NOMOR PELANGGAN</span>
                    <span className="font-semibold text-primary">11 DIGIT</span>
                  </div>
                  <div className="flex items-center justify-between bg-card rounded-md border border-border/70 px-2.5 py-1.5">
                    <span className="text-muted-foreground text-[11px]">Contoh:</span>
                    <span className="font-bold tracking-wider text-foreground select-all">00401700010</span>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Ketik nomor ini pada kolom formulir di samping/atas.
                </p>
              </div>
            </div>
          </AsideBlok>

          <AsideBlok label="Kanal Pembayaran Resmi">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <WalletCards className="size-4" />
              </div>
              <div className="space-y-2.5">
                <p>
                  Setelah memeriksa tagihan, Anda dapat melunasi melalui mitra perbankan dan gerai resmi:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {METODE_BAYAR.map((m) => (
                    <span
                      key={m}
                      className="rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground/90"
                    >
                      {m}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  <Link
                    href="/cara-pembayaran"
                    className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-sky-400 hover:underline"
                  >
                    Petunjuk bayar lengkap <ArrowUpRight className="size-3" />
                  </Link>
                </p>
              </div>
            </div>
          </AsideBlok>

          <AsideBlok label="Privasi & Keamanan Data">
            <div className="flex items-start gap-3">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <ShieldCheck className="size-4" />
              </div>
              <p>
                Halaman ini hanya menampilkan informasi yang diperlukan — identitas
                disamarkan secara proporsional dan setiap permintaan dibatasi kecepatannya
                (rate-limited) untuk melindungi data pelanggan.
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
                  label: "Lihat tabel struktur tarif & golongan",
                },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="group inline-flex items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-blue-600 dark:hover:text-sky-400"
                  >
                    <span>{l.label}</span>
                    <ArrowUpRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-600 dark:group-hover:text-sky-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </AsideBlok>
        </>
      }
    >
      {/* Strip Cepat Mitra Pembayaran Khusus Mobile (< lg) */}
      <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-border/80 bg-card/85 px-3 py-2 text-xs shadow-2xs lg:hidden">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground min-w-0 truncate">
          <WalletCards className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="truncate text-[11.5px]">
            Bayar via <strong>QRIS, BJB, Bank &amp; Minimarket</strong>
          </span>
        </span>
        <Link
          href="/cara-pembayaran"
          className="android-pressable inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
        >
          <span>Cara Bayar</span>
          <ArrowUpRight className="size-3" />
        </Link>
      </div>

      <CekTagihanForm nomorAwal={nomorAwal} />
    </HalamanPublik>
  )
}

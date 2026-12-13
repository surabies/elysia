import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowUpRight,
  Camera,
  ChevronDown,
  HelpCircle,
  MessageSquareWarning,
  Phone,
  ReceiptText,
} from "lucide-react"
import { HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"

export const metadata: Metadata = {
  title: "Tanya Jawab (FAQ)",
  description:
    "Jawaban lengkap atas pertanyaan umum pelanggan seputar tagihan rekening air, pelaporan angka meter mandiri, pengaduan pipa bocor, dan pasang baru PERUMDA Tirtawening.",
}

const FAQ_ITEMS = [
  {
    kategori: "Tagihan & Nomor Pelanggan",
    tanya: "Di mana saya menemukan 11 digit nomor langganan?",
    jawab:
      "Nomor langganan 11 digit tertera pada lembar rekening fisik air, struk pembayaran bank/minimarket bulan sebelumnya, atau kartu pelanggan Anda (contoh: 00401700010). Pastikan seluruh digit termasuk angka nol di bagian depan dimasukkan lengkap.",
  },
  {
    kategori: "Tagihan & Pembayaran",
    tanya: "Kapan batas akhir pembayaran tagihan rekening air setiap bulannya?",
    jawab:
      "Batas waktu pembayaran rekening air adalah tanggal 20 setiap bulannya melalui QRIS, Bank BJB, bank mitra nasional, minimarket, maupun e-commerce. Pembayaran setelah tanggal 20 dikenakan denda keterlambatan sesuai ketentuan golongan tarif.",
  },
  {
    kategori: "Lapor Meter Mandiri",
    tanya: "Kapan jadwal pelaporan angka stand meter mandiri dibuka?",
    jawab:
      "Pelaporan angka meter mandiri oleh pelanggan dibuka setiap bulan mulai tanggal 1 hingga tanggal 20. Cukup unggah foto fisik angka meter yang jelas dan catat angka hitam (satuan m³), sedangkan angka merah (desimal liter) diabaikan.",
  },
  {
    kategori: "Lapor Meter Mandiri",
    tanya: "Bagaimana proses verifikasi laporan stand meter mandiri?",
    jawab:
      "Setiap foto dan angka stand meter yang Anda kirimkan diperiksa oleh tim verifikator kami dengan membandingkan bukti foto fisik serta histori pemakaian 3–12 bulan terakhir sebelum disahkan menjadi dasar penerbitan rekening.",
  },
  {
    kategori: "Pengaduan & Gangguan Air",
    tanya: "Berapa lama laporan kebocoran pipa atau gangguan air ditindaklanjuti?",
    jawab:
      "Kebocoran pipa distribusi utama ditangani oleh Tim Reaksi Cepat (TRC) dengan target respons < 6 jam, gangguan aliran terhenti/air keruh < 12 jam, dan kendala akurasi meter 1–2 hari kerja. Progres penanganan dapat dipantau langsung menggunakan Nomor Tiket.",
  },
  {
    kategori: "Pengaduan & Gangguan Air",
    tanya: "Apakah warga non-pelanggan bisa melaporkan pipa bocor di jalan umum?",
    jawab:
      "Bisa. Saat mengisi formulir Pengaduan Air, kolom Nomor Langganan dapat dikosongkan untuk laporan kebocoran pipa di fasilitas umum. Cukup tandai titik koordinat lokasi pada peta dan sertakan foto kondisi lapangan.",
  },
  {
    kategori: "Sambungan Baru",
    tanya: "Bagaimana prosedur pengajuan pemasangan sambungan air minum baru?",
    jawab:
      "Siapkan fotokopi KTP, bukti kepemilikan/penguasaan bangunan (PBB/sertifikat), serta denah lokasi, lalu ajukan di kantor pelayanan wilayah terdekat. Petugas teknis akan melakukan survei jaringan pipa retikulasi dan menyusun Rencana Anggaran Biaya (RAB) resmi.",
  },
] as const

const PINTASAN_LAYANAN = [
  {
    label: "Cek Tagihan & Riwayat 12 Bulan",
    desc: "Periksa rincian biaya air bulanan",
    href: RUTE.cekTagihan,
    icon: ReceiptText,
  },
  {
    label: "Lapor Stand Meter Mandiri",
    desc: "Kirim foto & angka meter air",
    href: RUTE.laporMeter,
    icon: Camera,
  },
  {
    label: "Pengaduan & Lacak Tiket",
    desc: "Laporkan pipa bocor atau aliran mati",
    href: RUTE.pengaduan,
    icon: MessageSquareWarning,
  },
  {
    label: "Kontak & Kantor Cabang",
    desc: "Call center 24 jam & alamat wilayah",
    href: RUTE.kontak,
    icon: Phone,
  },
] as const

export default function PertanyaanUmumPage() {
  return (
    <HalamanInfo
      judul="Tanya Jawab (FAQ)"
      deskripsi="Jawaban ringkas dan jelas untuk pertanyaan yang paling sering diajukan pelanggan seputar layanan digital dan operasional PERUMDA Tirtawening Kota Bandung."
    >
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:gap-10">
        {/* Kolom Utama: Daftar Akordeon FAQ (8 kolom) */}
        <div className="lg:col-span-8">
          <div className="divide-y divide-border/75 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs">
            {FAQ_ITEMS.map((item, idx) => (
              <details
                key={item.tanya}
                open={idx === 0}
                className="group transition-colors open:bg-background/45 dark:open:bg-muted/10"
              >
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3.5 px-4 py-4 outline-none sm:px-6 sm:py-4.5 [&::-webkit-details-marker]:hidden">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-border/85 bg-muted/55 font-mono text-[10.5px] font-semibold text-foreground">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <span className="block font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                        {item.kategori}
                      </span>
                      <h2 className="text-xs font-semibold leading-snug tracking-tight text-foreground sm:text-sm">
                        {item.tanya}
                      </h2>
                    </div>
                  </div>
                  <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 pl-13 text-xs leading-relaxed text-muted-foreground sm:px-6 sm:pb-5 sm:pl-15 sm:text-[13px]">
                  {item.jawab}
                </div>
              </details>
            ))}
          </div>
        </div>

        {/* Kolom Pendamping: Pintasan Layanan Mandiri (4 kolom) */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="space-y-3.5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5 lg:sticky lg:top-24">
            <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                <HelpCircle className="size-3.5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-foreground">
                  Pintasan Layanan Mandiri
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Akses langsung layanan utama pelanggan
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {PINTASAN_LAYANAN.map((p) => {
                const Icon = p.icon
                return (
                  <Link
                    key={p.href}
                    href={p.href}
                    className="android-pressable group flex items-center justify-between gap-3 rounded-xl border border-border/75 bg-background/75 p-3 transition-colors hover:border-foreground/25 hover:bg-muted/40 dark:bg-muted/15"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-7.5 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-card text-foreground/85">
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {p.label}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {p.desc}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
                  </Link>
                )
              })}
            </div>
          </div>
        </aside>
      </div>
    </HalamanInfo>
  )
}

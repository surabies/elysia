import type { Metadata } from "next"
import { Lock, ShieldCheck, UserCheck } from "lucide-react"
import { HalamanInfo } from "@/components/shared/HalamanInfo"

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Komitmen PERUMDA Tirtawening Kota Bandung dalam melindungi data pribadi dan privasi pelanggan pada portal layanan digital.",
}

const PASAL_PRIVASI = [
  {
    judul: "Pengumpulan Data Pelanggan",
    icon: UserCheck,
    isi: "Kami mengumpulkan informasi yang Anda sampaikan secara sukarela saat menggunakan layanan digital ini, meliputi nama lengkap, 11 digit nomor langganan, nomor telepon/WhatsApp, alamat email, titik koordinat lokasi pengaduan, serta foto angka stand meter mandiri.",
  },
  {
    judul: "Penggunaan Informasi Operasional",
    icon: ShieldCheck,
    isi: "Informasi yang dikumpulkan hanya digunakan untuk verifikasi pencatatan meter, perhitungan rekening air bulanan, tindak lanjut pengaduan teknis oleh petugas reaksi cepat, serta pengiriman pemberitahuan status layanan. Data pelanggan tidak diperjualbelikan atau dibagikan kepada pihak ketiga di luar penyelenggaraan layanan resmi.",
  },
  {
    judul: "Perlindungan & Keamanan Data",
    icon: Lock,
    isi: "Seluruh transmisi data dilindungi enkripsi HTTPS/TLS modern, penyamaran identitas proporsional pada pengecekan publik, serta pembatasan hak akses kepegawaian berbasis peran (Role-Based Access Control) yang tercatat dalam log audit.",
  },
] as const

export default function KebijakanPrivasiPage() {
  return (
    <HalamanInfo
      judul="Kebijakan Privasi"
      deskripsi="Komitmen PERUMDA Tirtawening Kota Bandung dalam melindungi keamanan data pribadi dan kerahasiaan informasi sambungan pelanggan."
    >
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
        {PASAL_PRIVASI.map((pasal, idx) => {
          const Icon = pasal.icon
          return (
            <section
              key={pasal.judul}
              className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6"
            >
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                    <Icon className="size-4" />
                  </span>
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    {pasal.judul}
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  0{idx + 1}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                {pasal.isi}
              </p>
            </section>
          )
        })}
      </div>
    </HalamanInfo>
  )
}

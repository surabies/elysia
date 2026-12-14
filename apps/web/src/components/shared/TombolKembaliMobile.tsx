"use client"

import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"

/**
 * Tombol navigasi kembali bergaya Native Mobile App:
 * - Bila pengguna berpindah dari halaman internal aplikasi (mis. dari Cek Tagihan ke Cara Bayar),
 *   menjalankan `router.back()` agar posisi scroll & state halaman sebelumnya terjaga.
 * - Bila pengguna membuka tautan langsung dari luar (WhatsApp / Shortcut PWA),
 *   mengarahkan dengan aman ke Beranda ("/") agar tidak keluar dari aplikasi.
 */
export function TombolKembaliMobile() {
  const router = useRouter()

  function kembali() {
    if (
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      document.referrer &&
      document.referrer.includes(window.location.host)
    ) {
      router.back()
      return
    }
    router.push("/")
  }

  return (
    <button
      type="button"
      onClick={kembali}
      className="android-pressable inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/18 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-md transition-colors hover:bg-white/16 active:bg-white/20"
    >
      <ArrowLeft className="size-3.5" />
      <span>Kembali</span>
    </button>
  )
}

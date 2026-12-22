import "server-only"

/**
 * URL publik aplikasi — satu sumber kebenaran untuk semua tautan di email
 * (verifikasi, reset password, logo). Mengikuti env, jadi saat ganti domain
 * cukup ubah env tanpa menyentuh kode.
 *
 * Prioritas:
 *   1. BETTER_AUTH_URL          (diset manual)
 *   2. NEXT_PUBLIC_APP_URL      (diset manual)
 *   3. VERCEL_PROJECT_PRODUCTION_URL (otomatis dari Vercel = domain produksi utama, termasuk custom domain)
 *   4. VERCEL_URL               (otomatis, URL deployment preview)
 *   5. http://localhost:3000
 * Nilai yang mengandung "localhost" dilewati saat produksi.
 */
export function urlAplikasi(): string {
  const produksi = process.env.NODE_ENV === "production"
  const kandidat = [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL &&
      `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
    process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
  ]

  for (const k of kandidat) {
    const v = k?.trim()
    if (!v) continue
    if (produksi && v.includes("localhost")) continue
    return v.replace(/\/+$/, "")
  }
  return "http://localhost:3000"
}

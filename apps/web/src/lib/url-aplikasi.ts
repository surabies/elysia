import "server-only"

/**
 * URL publik aplikasi — satu sumber kebenaran untuk semua tautan di email
 * (verifikasi, reset password, logo). Mengikuti env, jadi saat ganti domain
 * cukup ubah env tanpa menyentuh kode.
 *
 * URL manual didahulukan agar tautan selalu mengikuti domain produksi yang dikonfigurasi.
 * URL deployment Vercel hanya menjadi fallback.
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

  if (produksi && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error(
      "[ENV_ERROR] Set BETTER_AUTH_URL or NEXT_PUBLIC_APP_URL to the public production domain."
    )
  }

  return "http://localhost:3000"
}

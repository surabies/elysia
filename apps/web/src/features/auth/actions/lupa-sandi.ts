"use server"

import { headers } from "next/headers"
import { randomBytes } from "node:crypto"
import { db, user, verification } from "@cater/db"
import { eq } from "drizzle-orm"
import { forgotPasswordSchema } from "../lib/auth-schema"
import { buatTokenReset } from "../server/sandi-atur-ulang"
import { kirimEmail } from "../server/pengirim-email"
import { emailResetPassword } from "../server/templat-email"
import { urlAplikasi } from "@/lib/url-aplikasi"

export interface ForgotPasswordState {
  status: "idle" | "sukses" | "error"
  pesan?: string
  errors?: Record<string, string>
}

const MAKS = 3
const JENDELA_MS = 15 * 60 * 1000

/**
 * Rate limit berbasis database (tabel `verification`) agar konsisten di
 * semua instance serverless Vercel — Map di memori tidak dibagi antar instance.
 */
async function lewatBatas(kunci: string, maks = MAKS): Promise<boolean> {
  const identifier = `rl:lupa-sandi:${kunci}`
  const now = Date.now()
  const [catatan] = await db
    .select()
    .from(verification)
    .where(eq(verification.identifier, identifier))
    .limit(1)

  if (!catatan || catatan.expiresAt.getTime() < now) {
    await db.delete(verification).where(eq(verification.identifier, identifier))
    await db.insert(verification).values({
      id: `rl-${randomBytes(16).toString("hex")}`,
      identifier,
      value: "1",
      expiresAt: new Date(now + JENDELA_MS),
    })
    return false
  }

  const jumlah = (Number.parseInt(catatan.value, 10) || 0) + 1
  await db
    .update(verification)
    .set({ value: String(jumlah) })
    .where(eq(verification.id, catatan.id))
  return jumlah > maks
}

export async function forgotPasswordAction(
  _prev: ForgotPasswordState,
  formData: FormData
): Promise<ForgotPasswordState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  })
  if (!parsed.success) {
    return {
      status: "error",
      errors: { email: parsed.error.issues[0]?.message ?? "Email tidak valid" },
    }
  }
  const email = parsed.data.email.trim().toLowerCase()

  const jawabanNetral: ForgotPasswordState = {
    status: "sukses",
    pesan:
      "Jika email tersebut terdaftar, kami telah mengirim tautan untuk mengatur ulang password. Periksa kotak masuk Anda.",
  }

  const headerList = await headers()
  const ip =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "lokal"
  if ((await lewatBatas(email)) || (await lewatBatas(`ip:${ip}`, 15))) {
    return {
      status: "error",
      pesan: "Terlalu banyak permintaan. Coba lagi dalam beberapa menit.",
    }
  }

  const userRows = await db
    .select()
    .from(user)
    .where(eq(user.email, email))
    .limit(1)

  const targetUser = userRows[0]
  if (!targetUser) return jawabanNetral

  try {
    const { token } = await buatTokenReset(email)
    const baseUrl = urlAplikasi()
    const url = new URL(
      `/reset-password?token=${token}&email=${encodeURIComponent(email)}`,
      baseUrl
    ).toString()

    await kirimEmail({
      to: email,
      subject: "Atur ulang password — PERUMDA Tirtawening",
      ...emailResetPassword({ nama: targetUser.name ?? email, url }),
    })
  } catch (err) {
    console.error("[forgot-password] gagal mengirim email:", err)
  }

  return jawabanNetral
}

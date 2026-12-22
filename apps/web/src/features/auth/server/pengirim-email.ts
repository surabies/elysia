import "server-only"

import nodemailer, { type Transporter } from "nodemailer"

interface EmailInput {
  to: string
  subject: string
  html: string
  text: string
}

/**
 * Pengirim email via SMTP Gmail (gratis, ±500 email/hari).
 *
 * Env yang dibutuhkan:
 *   GMAIL_USER          = alamat gmail pengirim, mis. tirtawening.app@gmail.com
 *   GMAIL_APP_PASSWORD  = App Password 16 karakter (BUKAN password Gmail biasa)
 *   EMAIL_FROM          = (opsional) nama tampilan, mis. "PERUMDA Tirtawening <tirtawening.app@gmail.com>"
 */
let transporter: Transporter | null = null

function ambilTransporter(): Transporter | null {
  const user = process.env.GMAIL_USER
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "")
  if (!user || !pass) return null

  transporter ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  })
  return transporter
}

export async function kirimEmail({
  to,
  subject,
  html,
  text,
}: EmailInput): Promise<void> {
  const smtp = ambilTransporter()

  if (!smtp) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "GMAIL_USER / GMAIL_APP_PASSWORD belum diisi — email tidak bisa dikirim di produksi."
      )
    }
    console.warn(
      [
        "",
        "─".repeat(72),
        "  EMAIL TIDAK DIKIRIM (GMAIL_USER/GMAIL_APP_PASSWORD kosong) — mode pengembangan.",
        `  Kepada : ${to}`,
        `  Subjek : ${subject}`,
        "",
        text,
        "─".repeat(72),
        "",
      ].join("\n")
    )
    return
  }

  const from =
    process.env.EMAIL_FROM ?? `PERUMDA Tirtawening <${process.env.GMAIL_USER}>`

  try {
    await smtp.sendMail({ from, to, subject, html, text })
  } catch (err) {
    console.error("[mailer] SMTP Gmail gagal:", err)
    throw new Error("Gagal mengirim email")
  }
}

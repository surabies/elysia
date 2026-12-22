import "server-only"
import { urlAplikasi } from "@/lib/url-aplikasi"

interface Isi {
  html: string
  text: string
}

const MEREK = {
  nama: "PERUMDA Tirtawening",
  sub: "Kota Bandung",
  biru: "#0b5cab",
  biruGelap: "#083b73",
  biruMuda: "#e8f1fb",
}

/** URL absolut logo (Gmail tidak menampilkan SVG / data-URI, jadi pakai PNG publik). */
function urlLogo(): string {
  return `${urlAplikasi()}/logo.png`
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

interface OpsiLayout {
  preheader: string
  label: string
  judul: string
  nama: string
  paragraf: string[]
  tombol: { teks: string; url: string }
  info: { label: string; nilai: string }[]
  peringatan: string
}

const FONT = "Arial,Helvetica,sans-serif"

/**
 * Kerangka email korporat. Sengaja memakai HTML "kuno" (tabel, atribut bgcolor/width,
 * tanpa gradient/flex) karena Gmail & Outlook membuang banyak CSS modern.
 */
function layout(o: OpsiLayout): string {
  const url = escapeHtml(o.tombol.url)
  const tahun = new Date().getFullYear()
  const paragraf = o.paragraf
    .map(
      (p) =>
        `<p style="margin:0 0 16px 0;font-family:${FONT};font-size:15px;line-height:24px;color:#334155;">${p}</p>`
    )
    .join("")
  const info = o.info
    .map(
      (i) => `<tr>
  <td width="150" style="padding:6px 0;font-family:${FONT};font-size:13px;line-height:20px;color:#64748b;">${escapeHtml(i.label)}</td>
  <td style="padding:6px 0;font-family:${FONT};font-size:13px;line-height:20px;color:#0f172a;font-weight:bold;">${escapeHtml(i.nilai)}</td>
</tr>`
    )
    .join("")

  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html lang="id" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light only" />
<title>${escapeHtml(o.judul)}</title>
<style>
  @media only screen and (max-width:620px){
    .wrap{width:100% !important;}
    .px{padding-left:24px !important;padding-right:24px !important;}
    .btn a{display:block !important;text-align:center !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;" bgcolor="#eef2f7">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(o.preheader)}</div>

<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="#eef2f7" style="background-color:#eef2f7;">
<tr><td align="center" style="padding:32px 12px;">

  <table role="presentation" class="wrap" width="600" border="0" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;">

    <!-- HEADER BIRU + LOGO -->
    <tr><td bgcolor="${MEREK.biruGelap}" align="center" style="background-color:${MEREK.biruGelap};border-radius:12px 12px 0 0;padding:28px 24px;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr>
        <td bgcolor="#ffffff" width="64" height="64" align="center" valign="middle" style="background-color:#ffffff;border-radius:32px;width:64px;height:64px;">
          <img src="${urlLogo()}" width="52" height="52" alt="Logo ${MEREK.nama}" style="display:block;width:52px;height:52px;border:0;outline:none;" />
        </td>
        <td style="padding-left:14px;text-align:left;">
          <div style="font-family:${FONT};font-size:18px;line-height:24px;font-weight:bold;color:#ffffff;">${MEREK.nama}</div>
          <div style="font-family:${FONT};font-size:13px;line-height:18px;color:#bcd4f0;">${MEREK.sub}</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td bgcolor="${MEREK.biru}" height="4" style="background-color:${MEREK.biru};height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>

    <!-- ISI -->
    <tr><td bgcolor="#ffffff" class="px" style="background-color:#ffffff;padding:36px 40px 8px 40px;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr>
        <td bgcolor="${MEREK.biruMuda}" style="background-color:${MEREK.biruMuda};border-radius:4px;padding:5px 10px;font-family:${FONT};font-size:11px;line-height:14px;font-weight:bold;letter-spacing:1px;color:${MEREK.biru};text-transform:uppercase;">${escapeHtml(o.label)}</td>
      </tr></table>
      <h1 style="margin:18px 0 22px 0;font-family:${FONT};font-size:24px;line-height:32px;font-weight:bold;color:#0f172a;">${escapeHtml(o.judul)}</h1>
      <p style="margin:0 0 16px 0;font-family:${FONT};font-size:15px;line-height:24px;color:#334155;">Yth. <strong>${escapeHtml(o.nama)}</strong>,</p>
      ${paragraf}
    </td></tr>

    <!-- TOMBOL -->
    <tr><td bgcolor="#ffffff" class="px" style="background-color:#ffffff;padding:8px 40px 28px 40px;">
      <table role="presentation" class="btn" border="0" cellpadding="0" cellspacing="0"><tr>
        <td bgcolor="${MEREK.biru}" style="background-color:${MEREK.biru};border-radius:6px;">
          <a href="${url}" target="_blank" style="display:inline-block;padding:14px 32px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:6px;">${escapeHtml(o.tombol.teks)}</a>
        </td>
      </tr></table>
    </td></tr>

    <!-- RINCIAN -->
    <tr><td bgcolor="#ffffff" class="px" style="background-color:#ffffff;padding:0 40px 28px 40px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="#f8fafc" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
        <tr><td style="padding:14px 18px;">
          <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${info}</table>
        </td></tr>
      </table>
    </td></tr>

    <!-- TAUTAN CADANGAN -->
    <tr><td bgcolor="#ffffff" class="px" style="background-color:#ffffff;padding:0 40px 24px 40px;">
      <p style="margin:0 0 6px 0;font-family:${FONT};font-size:12px;line-height:18px;color:#64748b;">Tombol tidak berfungsi? Salin dan tempel tautan berikut ke browser Anda:</p>
      <p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;word-break:break-all;"><a href="${url}" target="_blank" style="color:${MEREK.biru};text-decoration:underline;">${url}</a></p>
    </td></tr>

    <!-- PERINGATAN -->
    <tr><td bgcolor="#ffffff" class="px" style="background-color:#ffffff;padding:0 40px 36px 40px;border-radius:0 0 12px 12px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="#fff8e6" style="background-color:#fff8e6;border-left:4px solid #f5a623;">
        <tr><td style="padding:14px 16px;font-family:${FONT};font-size:13px;line-height:20px;color:#6b4a00;">
          <strong>Catatan keamanan:</strong> ${escapeHtml(o.peringatan)} Petugas kami <strong>tidak pernah</strong> meminta password atau tautan ini melalui telepon, SMS, maupun WhatsApp.
        </td></tr>
      </table>
    </td></tr>

    <!-- FOOTER -->
    <tr><td align="center" style="padding:24px 16px 0 16px;">
      <p style="margin:0 0 6px 0;font-family:${FONT};font-size:12px;line-height:18px;color:#64748b;">Email ini dikirim otomatis oleh sistem ${MEREK.nama}. Mohon tidak membalas email ini.</p>
      <p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:#94a3b8;">&copy; ${tahun} ${MEREK.nama} ${MEREK.sub}. Seluruh hak dilindungi.</p>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`
}

function waktuSekarang(): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date()) + " WIB"
}

export function emailResetPassword({
  nama,
  url,
}: {
  nama: string
  url: string
}): Isi {
  const html = layout({
    preheader: "Tautan untuk mengatur ulang password akun Anda (berlaku 1 jam).",
    label: "Keamanan Akun",
    judul: "Permintaan atur ulang password",
    nama,
    paragraf: [
      "Kami menerima permintaan untuk mengatur ulang password akun Anda di layanan pelanggan <strong>PERUMDA Tirtawening</strong>.",
      "Klik tombol di bawah untuk membuat password baru. Demi keamanan, setelah password diganti seluruh sesi login di perangkat lain akan diakhiri.",
    ],
    tombol: { teks: "Atur ulang password", url },
    info: [
      { label: "Waktu permintaan", nilai: waktuSekarang() },
      { label: "Masa berlaku", nilai: "60 menit, sekali pakai" },
    ],
    peringatan:
      "Jika Anda tidak merasa meminta ini, abaikan email ini â€” password Anda tidak akan berubah.",
  })

  const text = [
    `Yth. ${nama},`,
    "",
    "Kami menerima permintaan untuk mengatur ulang password akun Anda di PERUMDA Tirtawening.",
    "Buka tautan berikut untuk membuat password baru (berlaku 60 menit, sekali pakai):",
    url,
    "",
    "Jika Anda tidak meminta ini, abaikan email ini â€” password Anda tidak berubah.",
    "",
    "PERUMDA Tirtawening Kota Bandung",
  ].join("\n")

  return { html, text }
}

export function emailVerifikasi({
  nama,
  url,
}: {
  nama: string
  url: string
}): Isi {
  const html = layout({
    preheader: "Satu langkah lagi â€” konfirmasi alamat email akun Anda.",
    label: "Verifikasi Email",
    judul: "Konfirmasi alamat email Anda",
    nama,
    paragraf: [
      "Terima kasih telah mendaftar di layanan pelanggan <strong>PERUMDA Tirtawening</strong>.",
      "Mohon konfirmasi bahwa alamat email ini milik Anda. Email yang terverifikasi memastikan Anda dapat menerima pemberitahuan penting dan memulihkan akun bila lupa password.",
    ],
    tombol: { teks: "Verifikasi email", url },
    info: [
      { label: "Waktu pendaftaran", nilai: waktuSekarang() },
      { label: "Masa berlaku", nilai: "60 menit" },
    ],
    peringatan:
      "Jika Anda tidak merasa mendaftar, abaikan email ini dan akun tidak akan diverifikasi.",
  })

  const text = [
    `Yth. ${nama},`,
    "",
    "Terima kasih telah mendaftar di PERUMDA Tirtawening.",
    "Konfirmasi alamat email Anda melalui tautan berikut (berlaku 60 menit):",
    url,
    "",
    "Jika Anda tidak merasa mendaftar, abaikan email ini.",
    "",
    "PERUMDA Tirtawening Kota Bandung",
  ].join("\n")

  return { html, text }
}

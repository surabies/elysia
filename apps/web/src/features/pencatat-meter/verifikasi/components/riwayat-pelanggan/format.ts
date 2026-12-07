const NAMA_BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const

const FORMATTER_RUPIAH = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
})

const FORMATTER_TANGGAL = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
})

const FORMATTER_TANGGAL_JAM = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

export function nilaiAtauDash(
  nilai: string | number | null | undefined
): string {
  if (nilai === null || nilai === undefined) return "—"
  const teks = String(nilai).trim()
  return teks.length > 0 ? teks : "—"
}

export function formatAngka(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || !Number.isFinite(nilai)) {
    return "—"
  }
  return nilai.toLocaleString("id-ID")
}

export function formatRupiah(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || !Number.isFinite(nilai)) {
    return "—"
  }
  return FORMATTER_RUPIAH.format(nilai)
}

export function isTanggalBayarKosong(
  tglBayar: string | null | undefined
): boolean {
  if (!tglBayar) return true
  const trimmed = tglBayar.trim()
  return trimmed.length === 0 || trimmed.startsWith("0000-00-00")
}

export function formatTanggalIndo(
  nilai: string | null | undefined
): string {
  if (!nilai) return "—"
  const trimmed = nilai.trim()
  if (!trimmed || trimmed.startsWith("0000-00-00")) return "—"
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return "—"
  return FORMATTER_TANGGAL.format(parsed)
}

export function formatTanggalJam(
  nilai: string | null | undefined
): string {
  if (!nilai) return "—"
  const parsed = new Date(nilai)
  if (Number.isNaN(parsed.getTime())) return "—"
  return FORMATTER_TANGGAL_JAM.format(parsed)
}

export function formatBulanTahun(thbl: string): string {
  if (!/^\d{6}$/.test(thbl)) return thbl || "—"
  const tahun = thbl.slice(0, 4)
  const bulanIdx = Number(thbl.slice(4, 6)) - 1
  const namaBulan = NAMA_BULAN_SINGKAT[bulanIdx]
  if (!namaBulan) return thbl
  return `${namaBulan} ${tahun}`
}

export function thblBulanBerjalan(): string {
  const now = new Date()
  const tahun = now.getFullYear()
  const bulan = String(now.getMonth() + 1).padStart(2, "0")
  return `${tahun}${bulan}`
}

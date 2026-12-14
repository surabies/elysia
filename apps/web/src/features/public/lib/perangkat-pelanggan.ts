// features/public/lib/perangkat-pelanggan.ts
// Penyimpanan lokal perangkat (localStorage) yang aman terhadap SSR untuk
// menghadirkan pengalaman Native App:
// 1. Mengingat hingga 3 Nomor Langganan terakhir yang pernah dicek/dilaporkan
// 2. Mengingat Nama & Nomor WhatsApp Pelapor agar bulan depan cukup 1 ketuk
// 3. Mengingat hingga 3 Nomor Tiket Pengaduan terakhir agar warga mudah melacak

export interface SambunganTersimpan {
  nomorLangganan: string
  nama: string
  alamat?: string
  kategoriTarif?: string
  disimpanPada: number
}

export interface KontakPelaporTersimpan {
  namaPelapor: string
  nomorPelapor: string
}

export interface TiketTersimpan {
  nomorTiket: string
  labelJenis?: string
  disimpanPada: number
}

const KEY_SAMBUNGAN = "tirtawening:sambungan-tersimpan:v1"
const KEY_KONTAK = "tirtawening:kontak-pelapor:v1"
const KEY_TIKET = "tirtawening:tiket-pengaduan:v1"
const EVENT_SYNC = "tirtawening:perangkat-sync"
const MAKS_ITEM = 3

function amanBacaJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function amanSimpanJson(key: string, nilai: unknown): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(key, JSON.stringify(nilai))
    window.dispatchEvent(new CustomEvent(EVENT_SYNC))
  } catch {
    // Abaikan bila mode privat penuh / storage dikunci browser
  }
}

export function ambilSambunganTersimpan(): SambunganTersimpan[] {
  const daftar = amanBacaJson<SambunganTersimpan[]>(KEY_SAMBUNGAN)
  if (!Array.isArray(daftar)) return []
  return daftar
    .filter(
      (item) =>
        item &&
        typeof item.nomorLangganan === "string" &&
        /^\d{11}$/.test(item.nomorLangganan) &&
        typeof item.nama === "string"
    )
    .slice(0, MAKS_ITEM)
}

export function simpanSambunganPerangkat(input: {
  nomorLangganan: string
  nama: string
  alamat?: string
  kategoriTarif?: string
}): void {
  const bersih = input.nomorLangganan.replace(/\D/g, "")
  if (bersih.length !== 11 || !input.nama.trim()) return

  const lama = ambilSambunganTersimpan().filter(
    (s) => s.nomorLangganan !== bersih
  )
  const baru: SambunganTersimpan[] = [
    {
      nomorLangganan: bersih,
      nama: input.nama.trim(),
      alamat: input.alamat?.trim(),
      kategoriTarif: input.kategoriTarif?.trim(),
      disimpanPada: Date.now(),
    },
    ...lama,
  ].slice(0, MAKS_ITEM)

  amanSimpanJson(KEY_SAMBUNGAN, baru)
}

export function hapusSambunganPerangkat(nomorLangganan: string): void {
  const baru = ambilSambunganTersimpan().filter(
    (s) => s.nomorLangganan !== nomorLangganan
  )
  amanSimpanJson(KEY_SAMBUNGAN, baru)
}

export function ambilKontakPelaporTersimpan(): KontakPelaporTersimpan | null {
  const data = amanBacaJson<KontakPelaporTersimpan>(KEY_KONTAK)
  if (
    !data ||
    typeof data.namaPelapor !== "string" ||
    typeof data.nomorPelapor !== "string"
  ) {
    return null
  }
  return data
}

export function simpanKontakPelaporPerangkat(
  kontak: KontakPelaporTersimpan
): void {
  if (!kontak.namaPelapor.trim() && !kontak.nomorPelapor.trim()) return
  amanSimpanJson(KEY_KONTAK, {
    namaPelapor: kontak.namaPelapor.trim(),
    nomorPelapor: kontak.nomorPelapor.replace(/[^\d+]/g, "").slice(0, 15),
  })
}

export function ambilTiketTersimpan(): TiketTersimpan[] {
  const daftar = amanBacaJson<TiketTersimpan[]>(KEY_TIKET)
  if (!Array.isArray(daftar)) return []
  return daftar
    .filter(
      (item) =>
        item &&
        typeof item.nomorTiket === "string" &&
        item.nomorTiket.trim().length >= 6
    )
    .slice(0, MAKS_ITEM)
}

export function simpanTiketPerangkat(input: {
  nomorTiket: string
  labelJenis?: string
}): void {
  const bersih = input.nomorTiket.trim().toUpperCase()
  if (bersih.length < 6) return

  const lama = ambilTiketTersimpan().filter((t) => t.nomorTiket !== bersih)
  const baru: TiketTersimpan[] = [
    {
      nomorTiket: bersih,
      labelJenis: input.labelJenis?.trim(),
      disimpanPada: Date.now(),
    },
    ...lama,
  ].slice(0, MAKS_ITEM)

  amanSimpanJson(KEY_TIKET, baru)
}

export function hapusTiketPerangkat(nomorTiket: string): void {
  const baru = ambilTiketTersimpan().filter((t) => t.nomorTiket !== nomorTiket)
  amanSimpanJson(KEY_TIKET, baru)
}

export function langgananPerubahanPerangkat(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  window.addEventListener(EVENT_SYNC, callback)
  window.addEventListener("storage", callback)
  return () => {
    window.removeEventListener(EVENT_SYNC, callback)
    window.removeEventListener("storage", callback)
  }
}

export interface ProfilPelangganInfolang {
  nolg: string
  nprs?: string | null
  nama: string
  status: string
  isMbr?: boolean
  noTelp?: string | null
  tarifKode: string | null
  tarifNama: string | null
  alamat: string
  rt: string | null
  rw: string | null
  kelurahan: string | null
  kecamatan: string | null
  wilayahPelayanan: string | null
  wilayahSeksi?: string | null
  zona?: string | null
  dma: string | null
  kodeWilayah: string | null
  kodeRute: string | null
  durasiJamGilir: number | string | null
  merkMeter: string | null
  ukuranMeter?: string | null
  umurMeter?: string | null
  noMeter: string | null
  noSegel: string | null
  lockCable: string | null
  tglLangganan: string | null
  tglGantiMeter: string | null
  tglTutup: string | null
  tglCabut: string | null
  tglTera: string | null
  qn: number | string | null
  qt: number | string | null
  qmin: number | string | null
  standAngkat: number | null
}

export interface BarisRiwayatPemakaian {
  thbl: string
  standAwal: number | null
  standAkhir: number | null
  pemakaianM3: number | null
  keteranganCatat: string | null
  harga: number | null
  statusLunas: boolean | null
  tglBayar: string | null
  kas: string | null
  lkt: string | null
}

export interface DataRiwayatPelanggan {
  profil: ProfilPelangganInfolang
  riwayat: BarisRiwayatPemakaian[]
  generatedAt: string
}

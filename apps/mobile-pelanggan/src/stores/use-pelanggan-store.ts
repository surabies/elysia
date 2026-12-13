import { create } from "zustand";

export interface SambunganPelanggan {
  nolg: string;
  label: string;
  nama: string;
  alamat: string;
  golonganKode: string;
  golonganNama: string;
  ruteKode: string;
  status: "AKTIF" | "SEGEL";
  tagihanBulanIni: number;
  statusBayar: "BELUM_BAYAR" | "LUNAS";
  periodeLabel: string;
  jatuhTempo: string;
  standAwal: number;
  standAkhir: number;
  pemakaianM3: number;
  laporMandiriTerkirim: boolean;
}

export interface NotifikasiPelanggan {
  id: string;
  kategori: "GANGGUAN" | "TAGIHAN" | "VERIFIKASI";
  judul: string;
  pesan: string;
  waktu: string;
  dibaca: boolean;
}

interface PelangganState {
  daftarSambungan: SambunganPelanggan[];
  activeNolg: string;
  notifikasi: NotifikasiPelanggan[];
  setActiveNolg: (nolg: string) => void;
  tandaiSemuaNotifikasiDibaca: () => void;
}

const INITIAL_SAMBUNGAN: SambunganPelanggan[] = [
  {
    nolg: "00401700010",
    label: "Rumah Utama",
    nama: "Siti Rahmawati",
    alamat: "Jl. Badaksinga Indah No. 14, RT 03/RW 05, Coblong",
    golonganKode: "2A2",
    golonganNama: "Rumah Tangga A2",
    ruteKode: "CD104",
    status: "AKTIF",
    tagihanBulanIni: 128500,
    statusBayar: "BELUM_BAYAR",
    periodeLabel: "Desember 2026",
    jatuhTempo: "20 Des 2026",
    standAwal: 1420,
    standAkhir: 1438,
    pemakaianM3: 18,
    laporMandiriTerkirim: false,
  },
  {
    nolg: "00703600750",
    label: "Ruko Usaha",
    nama: "CV Tirtawening Jaya",
    alamat: "Jl. Buah Batu No. 88, Kec. Lengkong, Kota Bandung",
    golonganKode: "3A",
    golonganNama: "Niaga Kecil (3A)",
    ruteKode: "SL202",
    status: "AKTIF",
    tagihanBulanIni: 312000,
    statusBayar: "LUNAS",
    periodeLabel: "Desember 2026",
    jatuhTempo: "20 Des 2026",
    standAwal: 2890,
    standAkhir: 2919,
    pemakaianM3: 29,
    laporMandiriTerkirim: true,
  },
];

const INITIAL_NOTIFIKASI: NotifikasiPelanggan[] = [
  {
    id: "ntf-1",
    kategori: "TAGIHAN",
    judul: "Rekening Air Desember 2026 Terbit",
    pesan:
      "Tagihan sambungan 00401700010 sebesar Rp 128.500 telah tersedia. Batas pembayaran 20 Des 2026.",
    waktu: "2 jam lalu",
    dibaca: false,
  },
  {
    id: "ntf-2",
    kategori: "GANGGUAN",
    judul: "Pemeliharaan Pipa Zona Utara",
    pesan:
      "Optimalisasi tekanan jaringan IPA Badaksinga pukul 22.00–03.00 WIB. Aliran tetap terjaga bertahap.",
    waktu: "Hari ini",
    dibaca: false,
  },
  {
    id: "ntf-3",
    kategori: "VERIFIKASI",
    judul: "Jadwal Lapor Meter Mandiri Dibuka",
    pesan:
      "Kirim foto angka stand meter mandiri tanggal 1–20 setiap bulan agar tagihan presisi sesuai pemakaian.",
    waktu: "Kemarin",
    dibaca: true,
  },
];

export const usePelangganStore = create<PelangganState>((set) => ({
  daftarSambungan: INITIAL_SAMBUNGAN,
  activeNolg: INITIAL_SAMBUNGAN[0]!.nolg,
  notifikasi: INITIAL_NOTIFIKASI,
  setActiveNolg: (nolg) => set({ activeNolg: nolg }),
  tandaiSemuaNotifikasiDibaca: () =>
    set((state) => ({
      notifikasi: state.notifikasi.map((item) => ({ ...item, dibaca: true })),
    })),
}));

export function formatRupiah(nominal: number): string {
  return `Rp ${nominal.toLocaleString("id-ID")}`;
}

export interface OpsiItem {
  value: string;
  label: string;
  wilayahPelayananKode?: string | null;
}

export interface RuteKatalogItem {
  kode: string;
  wilayahPelayananKode: string | null;
  seksiKode: string | null;
  seksiNama: string | null;
  pencatatDefault: string | null;
  namaPetugas: string | null;
  statusSementara: boolean;
  noUrut: number;
  aktif: boolean;
  totalAlamat: number;
  jumlahDpmAktif: number;
  periodeAktif: string;
}

export interface DpmRuteItem {
  noPel: string;
  nama: string;
  alamat: string;
  status: string;
  urutan: number;
}

export interface DpmRuteDetail {
  periode: string;
  items: DpmRuteItem[];
}

export interface BuatRutePayload {
  kode: string;
  wilayahPelayananKode: string;
  seksiKode?: string;
  seksiNama?: string;
  pencatatDefault?: string;
  statusSementara?: boolean;
  noUrut?: number;
}

export interface PelangganItem {
  urut: number;
  noPel: string;
  nama: string;
  alamat: string;
  golTarif: string;
  wilayah: string;
  wilayahPelayananKode?: string | null;
  rute: string;
  tglPasang: string;
}

export interface PosisiRute {
  wil: string;
  rute: string;
  urut: number;
}

export interface RiwayatMutasiItem {
  id: string;
  tglInput: string;
  noPel: string;
  nama: string;
  kodeWilayah: string;
  tglPasang: string;
  baru: PosisiRute;
  lama: PosisiRute;
  inputBy: string;
}

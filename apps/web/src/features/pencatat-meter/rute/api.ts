/**
 * API Client Layer untuk Modul Rute (Mutasi & Penggabungan Rute)
 * Menangani seluruh pemanggilan endpoint backend /api/rute/* secara terpusat,
 * konsisten, dan strongly-typed.
 */

import type {
  BuatRutePayload,
  DpmRuteDetail,
  OpsiItem,
  PelangganItem,
  RiwayatMutasiItem,
  RuteKatalogItem,
} from "./types";
import { getApiErrorMessage } from "@/lib/api-error";

export interface MutasiPelangganPayload {
  noPel: string;
  wilayahId: string;
  ruteKode: string;
  noUrut: number;
}

async function bacaData<T>(res: Response, pesanDefault: string): Promise<T> {
  const json: { success?: boolean; data?: T; error?: unknown } = await res.json();
  if (!res.ok || !json.success || json.data === undefined) {
    throw new Error(getApiErrorMessage(json.error, pesanDefault));
  }
  return json.data;
}

export const ruteApi = {
  /** Mengambil seluruh rute terdaftar beserta petugas default */
  async getDaftarRute(): Promise<RuteKatalogItem[]> {
    const res = await fetch("/api/rute/katalog");
    return bacaData(res, "Gagal memuat daftar rute");
  },

  /** Mengambil pelanggan DPM aktif yang masih terkait dengan rute */
  async getAlamatDpm(kode: string): Promise<DpmRuteDetail> {
    const res = await fetch(
      `/api/rute/katalog/${encodeURIComponent(kode)}/dpm`,
    );
    return bacaData(res, "Gagal memuat pelanggan DPM pada rute");
  },

  /** Membuat rute baru */
  async buatRute(payload: BuatRutePayload): Promise<RuteKatalogItem> {
    const res = await fetch("/api/rute/katalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return bacaData(res, "Gagal membuat rute");
  },

  /** Mengarsipkan rute tanpa menghapus riwayatnya */
  async arsipkanRute(kode: string): Promise<RuteKatalogItem> {
    const res = await fetch(`/api/rute/katalog/${encodeURIComponent(kode)}`, {
      method: "DELETE",
    });
    return bacaData(res, "Gagal mengarsipkan rute");
  },

  /** Memulihkan rute yang sudah diarsipkan */
  async pulihkanRute(kode: string): Promise<RuteKatalogItem> {
    const res = await fetch(
      `/api/rute/katalog/${encodeURIComponent(kode)}/restore`,
      { method: "POST" }
    );
    return bacaData(res, "Gagal memulihkan rute");
  },

  /** Mengambil daftar opsi wilayah pelayanan */
  async getWilayah(): Promise<OpsiItem[]> {
    const res = await fetch("/api/rute/wilayah");
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal memuat wilayah pelayanan"));
    }
    return json.data ?? [];
  },

  /** Mengambil daftar petugas pencatat aktif per wilayah */
  async getPetugas(wilayahId?: string): Promise<OpsiItem[]> {
    const params = new URLSearchParams();
    if (wilayahId) params.append("wilayahId", wilayahId);
    const res = await fetch(`/api/rute/petugas?${params.toString()}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal memuat petugas pencatat"));
    }
    return json.data ?? [];
  },

  /** Mengambil rute-rute yang ditugaskan ke petugas tertentu */
  async getRuteByPetugas(petugasId: string, pw?: string): Promise<OpsiItem[]> {
    const params = new URLSearchParams({ petugasId });
    if (pw) params.set("pw", pw);
    const res = await fetch(`/api/rute/daftar?${params.toString()}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal memuat rute petugas"));
    }
    return json.data ?? [];
  },

  /** Mengambil daftar rute tujuan transfer (mengecualikan rute asal) */
  async getRuteTujuan(kecuali?: string, pw?: string): Promise<OpsiItem[]> {
    const params = new URLSearchParams();
    if (kecuali) params.append("kecuali", kecuali);
    if (pw) params.append("pw", pw);
    const res = await fetch(`/api/rute/tujuan?${params.toString()}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal memuat rute tujuan"));
    }
    return json.data ?? [];
  },

  /** Mengambil daftar pelanggan pada suatu rute */
  async getPelangganByRute(ruteKode: string): Promise<PelangganItem[]> {
    const res = await fetch(`/api/rute/pelanggan?ruteId=${encodeURIComponent(ruteKode)}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal memuat daftar pelanggan"));
    }
    return json.data ?? [];
  },

  /** Mencari data pelanggan berdasarkan nomor pelanggan */
  async cariPelanggan(noPel: string): Promise<PelangganItem | null> {
    const res = await fetch(`/api/rute/pelanggan/${encodeURIComponent(noPel)}`);
    if (res.status === 404) return null;
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal mencari pelanggan"));
    }
    return json.data ?? null;
  },

  /** Memindahkan pelanggan secara individu ke posisi rute baru */
  async simpanMutasi(payload: MutasiPelangganPayload): Promise<RiwayatMutasiItem> {
    const res = await fetch("/api/rute/mutasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal menyimpan mutasi rute"));
    }
    return json.data;
  },

  /** Memindahkan sekumpulan pelanggan secara massal ke rute baru */
  async pindahRuteMassal(noPelList: string[], ruteTujuan: string): Promise<boolean> {
    const res = await fetch("/api/rute/penggabungan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noPelList, ruteTujuan }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal memindahkan rute pelanggan"));
    }
    return true;
  },

  /** Mengambil riwayat mutasi audit log */
  async getRiwayat(): Promise<RiwayatMutasiItem[]> {
    const res = await fetch("/api/rute/riwayat");
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(getApiErrorMessage(json.error, "Gagal memuat riwayat mutasi"));
    }
    return json.data ?? [];
  },
};

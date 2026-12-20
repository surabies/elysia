// features/dashboard/pengaturan/types.ts
// Kontrak tipe untuk modul Pengaturan Sistem & Preferensi Enterprise

export type WilayahPelayananId =
  | 'WILAYAH_1'
  | 'WILAYAH_2'
  | 'WILAYAH_3'
  | 'WILAYAH_4'
  | 'WILAYAH_5'
  | 'WILAYAH_6'
  | 'KANTOR_PUSAT'
  | 'MULTI_WILAYAH'
  | 'TANPA_PENUGASAN'
  | (string & {});

export interface ProfilPenggunaConfig {
  fotoProfil: string | null;
  namaPetugas: string;
  nppPetugas: string;
  emailPetugas: string;
  rolePengguna: string;
  jabatanDinas: string;
  wilayahDinas: WilayahPelayananId;
}

export interface CaterConfig {
  radiusGeofence: string;
  minDurasiPerSL: string;
  wajibFotoMeter: boolean;
  blokirMockGps: boolean;
  autoFlashKamera: boolean;
}

export interface VerifikasiConfig {
  metodeTaksasiDefault: string;
  cutOffClosingDate: string;
  cutOffClosingHour: string;
  wajibCatatanKoreksi: boolean;
  ambangDeviasiRing1: string;
  ambangDeviasiRing2: string;
  ambangDeviasiRing3: string;
}

export interface BillingDrdConfig {
  beaAdminDefault: string;
  beaPemeliharaanRT: string;
  beaPemeliharaanNiaga: string;
  beaPemeliharaanIndustri: string;
  tanggalJatuhTempo: string;
  skemaDenda: string;
  nominalDendaFlat: string;
}

export interface PengaduanGwmConfig {
  slaBocorPipaJam: string;
  slaMeterMacetJam: string;
  slaSengketaStandJam: string;
  autoSpkGwmMacet: boolean;
  waGatewayAktif: boolean;
}

export interface SistemAuditConfig {
  kepadatanTabel: 'compact' | 'comfortable';
  suaraAlertAnomali: boolean;
  levelAuditTrail: string;
}

export type WorkflowStageCategory =
  | 'PRA_CLOSING'
  | 'EKSEKUSI'
  | 'PASCA_CLOSING'
  | 'MONITORING';

export type WorkflowStageStatus =
  | 'SELESAI'
  | 'SIAP'
  | 'PERLU_TINDAKAN'
  | 'TERKUNCI'
  | 'MENUNGGU';

export interface WorkflowStageItem {
  stageNumber: number;
  id: string;
  nama: string;
  kategori: WorkflowStageCategory;
  status: WorkflowStageStatus;
  deskripsi: string;
  metrikUtama: string;
  canExecute?: boolean;
  routeUrl: string;
  detail?: Record<string, unknown>;
}

export interface PratinjauHambatan {
  kode: string;
  pesan: string;
  jumlah: number;
  contoh: string[];
}

export interface PratinjauPeringatan extends PratinjauHambatan {
  umurHariTertua: number;
}

export interface ClosingAuditInfo {
  ditutupAt: string | null;
  ditutupById: string | null;
  ditutupOlehNama?: string | null;
  tanggalJatuhTempo: string | null;
}

export interface PeriodeDaftarItem {
  periode: string;
  status: 'BERJALAN' | 'TERKUNCI';
  jumlahSl?: number | null;
}

export interface PeriodeKerjaInfo {
  periodeAktif: string;
  saranPeriode: string;
  saranBulanBaru?: string;
  daftarPeriode: PeriodeDaftarItem[];
}

export interface PratinjauData {
  periode: string;
  status: 'BERJALAN' | 'TERKUNCI' | 'BELUM_ADA';
  daftarCatat: {
    total: number;
    selesai: number;
    belumSelesai: number;
    readRatePersen: number;
  };
  verifikasi: {
    total: number;
    selesaiV3: number;
    belumSelesai: number;
    siapDisahkan?: number;
    butuhKoreksi?: number;
  };
  pembacaan: {
    total: number;
    sudahDitagih: number;
    akanDitagih: number;
  };
  perkiraan: {
    jumlahSl: number;
    totalM3: number;
    totalTagihan: number;
  };
  hambatan: PratinjauHambatan[];
  peringatan?: PratinjauPeringatan[];
  bisaDitutup: boolean;
  audit?: ClosingAuditInfo;
}

export type ClosingWizardStep = 1 | 2 | 3 | 4;

export interface ClosingStepEvaluation {
  step: ClosingWizardStep;
  title: string;
  subtitle: string;
  operatorTask: string;
  isCompleted: boolean;
  canProceed: boolean;
  blockerReasons: string[];
}

export interface OperatorFeedback {
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  message: string;
  dataImpact?: string;
  nextAction?: string;
}

export type StandAngkatVerificationStatus =
  | 'DATA_METER_BELUM_LENGKAP'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED';

export type StandAngkatDecisionStatus = 'APPROVED' | 'REJECTED';

export interface StandAngkatMutasiItem {
  id: string;
  nolg: string;
  namaPelanggan: string | null;
  periode: number;
  tglGanti: string;
  alasan: string;
  keterangan: string | null;
  noMeterLama: string;
  standAngkat: number | null;
  noMeterBaru: string | null;
  standPasang: number;
  petugasPasang: string | null;
  statusVerifikasi: StandAngkatVerificationStatus;
}

export interface MonitoringTutupBulanProps {
  highlightStage?: string;
  initialTab?: string;
  initialStep?: ClosingWizardStep;
}

export type ClosingConsoleTab =
  | 'pipeline'
  | 'stand-angkat'
  | 'perbandingan'
  | 'panduan';

// ============================================================================
// Tahap 6: Perbandingan Periode (N vs N-1) Types
// ============================================================================

export interface PerbandinganTarifItem {
  tarifKode: string;
  tarifNama: string;
  slPeriodeLalu: number;
  slPeriodeKini: number;
  deltaSl: number;
  m3PeriodeLalu: number;
  m3PeriodeKini: number;
  deltaM3Persen: number;
  rpPeriodeLalu: number;
  rpPeriodeKini: number;
  deltaRpPersen: number;
}

export interface PerbandinganPeriodeData {
  periodeKini: string;
  periodeLalu: string;
  sumberDataKini?: 'DRD_RESMI' | 'PROYEKSI_PRA_CLOSING';
  ringkasan: {
    totalSlKini: number;
    totalSlLalu: number;
    deltaSl: number;
    totalM3Kini: number;
    totalM3Lalu: number;
    deltaM3Persen: number;
    totalRpKini: number;
    totalRpLalu: number;
    deltaRpPersen: number;
  };
  breakdownTarif: PerbandinganTarifItem[];
}

// ============================================================================
// PBPK (Pasang Baru & Perubahan Kategori) Types
// ============================================================================

export interface PasangBaruItem {
  nolg: string;
  nama: string;
  alamat: string;
  tarifKode: string | null;
  ruteKode: string | null;
  noMeter: string | null;
  noTelp: string | null;
  noUrutRute: number | null;
  masterRuteKode: string | null;
  masterNoUrutRute: number | null;
  wilayahPelayananKode?: string | null;
  mutasian?: 'PB' | 'PK';
  statusDpm?: string;
  dpmStandAwal?: number;
  stml?: number | null;
  stma?: number | null;
  pakaiM3?: number | null;
  sumberCatat?: string | null;
  createdAt: string;
}

export interface MasterOptionItem {
  kode: string;
  nama: string;
  wilayahPelayananKode?: string | null;
}

export interface PbpkData {
  periode: string;
  periodeDepan?: string;
  ringkasan: {
    totalMasterPelanggan: number;
    totalPasangBaru: number;
    totalPerubahanKategori: number;
    totalDpmAktif?: number;
    sudahDilaporkanPetugas?: number;
    belumDilaporkanPetugas?: number;
    antreanPbDepan?: number;
    antreanPkDepan?: number;
    statusIntegrasiDpm: string;
  };
  daftarPasangBaru: PasangBaruItem[];
  masterTarif: MasterOptionItem[];
  masterRute: MasterOptionItem[];
}

export interface CreatePasangBaruPayload {
  nolg: string;
  nama: string;
  alamat: string;
  tarifKode: string;
  ruteKode: string;
  noMeter: string;
  noTelp?: string;
  periode?: string;
}

export interface CreatePerubahanKategoriPayload {
  nolg: string;
  tarifKodeBaru: string;
  noMeterBaru?: string;
  periode?: string;
  nomorSk?: string;
  alasan?: string;
}

export interface SimpanBacaanPbpkItem {
  nolg: string;
  standAwal?: number;
  standAkhir?: number;
  ruteKode?: string;
  noUrutRute?: number;
}

export interface SimpanBacaanPbpkPayload {
  periode: string;
  items: SimpanBacaanPbpkItem[];
}

// ============================================================================
// Cek Selisih Pelanggan (4-Pilar Reconciliation) Types
// ============================================================================

export type RekonsiliasiRuteStatus = 'SEIMBANG' | 'SELISIH';

export interface CekSelisihRuteItem {
  ruteKode: string;
  namaRute: string;
  totalMasterPelanggan: number;
  totalDpmTarget: number;
  terbaca: number;
  belumTerbaca?: number;
  terbitDrd: number;
  selisihMasterDpm: number;
  selisih: number;
  status: RekonsiliasiRuteStatus;
}

export interface UnbilledPelangganItem {
  nolg: string;
  nama: string;
  ruteKode: string;
  stml: number;
  stma: number;
  pakaiM3: number;
  statusVerifikasi: string;
}

export interface CekSelisihData {
  periode: string;
  modeAudit?: 'PRA_CLOSING' | 'PASCA_CLOSING';
  ringkasan: {
    totalMasterPelanggan: number;
    totalDpmTarget: number;
    totalTerbaca: number;
    totalBelumTerbaca?: number;
    totalTerbitDrd: number;
    totalSelisihUnbilled: number;
    statusRekonsiliasi: 'MATCH' | 'DISCREPANCY';
  };
  ruteBreakdown: CekSelisihRuteItem[];
  daftarUnbilled: UnbilledPelangganItem[];
}

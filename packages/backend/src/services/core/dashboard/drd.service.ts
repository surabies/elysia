import { sql } from "drizzle-orm";
import {
  biayaTetap,
  db,
  drdCakupanPenduduk,
  golonganTarif,
  tarifBlok,
  type RincianBlokSnapshotItem,
} from "@cater/db";
import {
  hitungRincianHargaAir,
  hitungTotalTagihan,
  tentukanBlok,
  type HargaBlok,
} from "@cater/backend/domain/tagihan/tagihan.engine";
import {
  assertRecordWithinWilayahFilter,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from "@cater/types";
import {
  assertScopedRecordAccess,
  buildRawSqlWilayahCondition,
  resolveScopedWilayahList,
} from "@cater/backend/lib/auth/wilayah-scope";

export interface DrdScopeOptions {
  scope?: WilayahScopeContext;
  pw?: string | null;
}

export const DRD_TABS = [
  "ringkasan",
  "tagihan",
  "tarif",
  "domestik",
  "kelurahan",
  "rute",
  "cakupan",
  "taa",
  "taa-kelurahan",
  "pelanggan",
] as const;

export type DrdTab = (typeof DRD_TABS)[number];

export type DrdDataSourceMode = "DRD_RESMI" | "SIMULASI_PRA_CLOSING";

export interface DrdPeriodMeta {
  periode: string;
  statusBuku: "TERKUNCI" | "BERJALAN";
  sumberData: DrdDataSourceMode;
  jumlahSl: number;
}

export interface DrdClosingAuditMeta {
  periode: string;
  periodeLalu: string;
  statusBuku: "TERKUNCI" | "BERJALAN";
  sumberData: DrdDataSourceMode;
  ditutupAt: string | null;
  ditutupOleh: string | null;
  tanggalJatuhTempo: string | null;
}

export interface DrdPeriodComparison {
  periodeLalu: string;
  slLalu: number;
  m3Lalu: number;
  rpLalu: number;
  deltaSl: number;
  deltaM3Persen: number;
  deltaRpPersen: number;
}

export interface DrdUnitMetrics {
  rataM3PerSl: number;
  tarifEfektifPerM3: number;
  arpuPerSl: number;
  jumlahNolPakai: number;
  jumlahLunas: number;
  persenLunas: number;
}

export interface DrdProgressiveBlockSummary {
  blok: number;
  label: string;
  rentang: string;
  jumlahSlPuncak: number;
  volumeM3: number;
  subtotalRp: number;
  pangsaVolumePersen: number;
  pangsaRpPersen: number;
}

export interface DrdRouteSummaryItem {
  ruteKode: string;
  seksiNama: string;
  petugasNama: string;
  jumlahPelanggan: number;
  pemakaianM3: number;
  totalTagihan: number;
  jumlahTaa: number;
}

export interface DrdColumn {
  key: string;
  label: string;
  format?: "number" | "currency" | "percent" | "text";
  group?: string;
}

export type DrdRow = Record<string, string | number | null>;

export interface DrdChartGroup {
  kode: string;
  nama: string;
  jumlahPelanggan: number;
  pemakaianM3: number;
  totalTagihan: number;
}

export interface DrdSummary {
  periode: string;
  jumlahPelanggan: number;
  pemakaianM3: number;
  totalTagihan: number;
  jumlahTaa: number;
  jumlahDomestik: number;
  jumlahKelurahan: number;
  dataKelurahan: DrdChartGroup[];
  dataDomestik: DrdChartGroup[];
  dataTarif: DrdChartGroup[];
  dataTaaKelurahan: Array<{
    kelurahan: string;
    jumlahTaa: number;
    persentaseTaa: number;
  }>;
  dataCakupan: Array<{
    kelurahan: string;
    sl: number;
    pemakaianM3: number;
    totalTagihan: number;
  }>;
  dataTaaStatus: {
    normal: number;
    taa: number;
    persenTaa: number;
    sebaranTarif: Array<{ kode: string; jumlahTaa: number }>;
  };
  dataTagihanKomposisi: {
    hargaAir: number;
    beaBeban: number;
    beaAdmin: number;
    airKotor: number;
    lainLain: number;
    totalTagihan: number;
  };
  dataBlokProgresif: DrdProgressiveBlockSummary[];
  dataRute: DrdRouteSummaryItem[];
  komparasiLalu: DrdPeriodComparison;
  unitMetrik: DrdUnitMetrics;
}

export interface DrdFilterOptions {
  tarifList: Array<{ kode: string; nama: string }>;
  ruteList: string[];
  kelurahanList: string[];
}

export interface DrdPageData {
  periodeAktif: string;
  periodes: string[];
  daftarPeriodeMeta: DrdPeriodMeta[];
  auditClosing: DrdClosingAuditMeta;
  komparasiLalu: DrdPeriodComparison;
  unitMetrik: DrdUnitMetrics;
  opsiFilter: DrdFilterOptions;
  tab: DrdTab;
  ringkasan: DrdSummary | null;
  kolom: DrdColumn[];
  baris: DrdRow[];
  barisFooter?: DrdRow;
  halaman: number;
  ukuranHalaman: number;
  total: number;
  totalHalaman: number;
  pencarian: string;
}

export interface DrdRekeningDetail {
  periode: string;
  sumberData: DrdDataSourceMode;
  statusBuku: "TERKUNCI" | "BERJALAN";
  tanggalJatuhTempo: string | null;
  nolg: string;
  nama: string;
  alamat: string;
  rt: string | null;
  rw: string | null;
  kelurahan: string;
  kecamatan: string;
  ruteKode: string;
  noUrutRute: number;
  tarifKode: string;
  tarifNama: string;
  noMeter: string | null;
  ukuranMeter: string;
  merkMeter: string | null;
  statusPelanggan: string;
  standLalu: number | null;
  standAkhir: number | null;
  pakaiM3: number;
  blokM3: number;
  kondisi: string;
  alasanTaksir: string | null;
  sumberCatat: string | null;
  petugasId: string | null;
  tglCatat: string | null;
  statusVerifikasi: string | null;
  fotoMeterUrl: string | null;
  fotoSegelUrl: string | null;
  fotoRumahUrl: string | null;
  rincianBlok: RincianBlokSnapshotItem[];
  hargaAir: number;
  beaBeban: number;
  beaAdmin: number;
  airKotor: number;
  lainLain: number;
  totalTagihan: number;
  statusLunas: boolean;
  jmlRekNunggak: number;
  tagNunggak: number;
  riwayatSingkat: Array<{
    thbl: string;
    pakaiM3: number;
    totalTagihan: number;
  }>;
}

export interface DrdWorkbookExportData {
  periode: string;
  auditClosing: DrdClosingAuditMeta;
  ringkasan: DrdSummary;
  rekapTarif: DrdRow[];
  rekapKelurahan: DrdRow[];
  rekapRute: DrdRow[];
  rekapTaa: DrdRow[];
  rincianTagihan: {
    kolom: DrdColumn[];
    baris: DrdRow[];
  };
}

interface SimulatedBillRecord {
  nolg: string;
  nama: string;
  alamat: string;
  rt: string | null;
  rw: string | null;
  tarifKode: string;
  tarifNama: string;
  kelurahanKode: string;
  kelurahanNama: string;
  kecamatanNama: string;
  ruteKode: string;
  seksiNama: string;
  petugasNama: string;
  noUrutRute: number;
  noMeter: string | null;
  ukuranMeter: string;
  merkMeter: string | null;
  statusPelanggan: string;
  jmlPenghuni: number;
  standLalu: number | null;
  standAkhir: number | null;
  pakaiM3: number;
  blokM3: number;
  rincianBlok: RincianBlokSnapshotItem[];
  hargaAir: number;
  beaBeban: number;
  beaAdmin: number;
  airKotor: number;
  lainLain: number;
  totalTagihan: number;
  kondisi: string;
  isTaa: boolean;
  alasanTaksir: string | null;
  sumberCatat: string | null;
  petugasId: string | null;
  tglCatat: string | null;
  statusVerifikasi: string | null;
  fotoMeterUrl: string | null;
  fotoSegelUrl: string | null;
  fotoRumahUrl: string | null;
}

const TAA_CONDITION = sql`(
  upper(trim(coalesce(c.ket_catat, ''))) IN ('TIDAK ADA AIR', 'TIDAK_ADA_AIR', 'TAA')
  OR upper(trim(coalesce(c.tmss, ''))) = 'TIDAK_ADA_AIR'
  OR coalesce(c.alasan_taksir, '') = 'NOL_TIDAK_ADA_AIR'
  OR EXISTS (
    SELECT 1
    FROM master_kondisi_catat mk
    WHERE mk.kode_tmss = c.tmss
      AND upper(trim(mk.nama)) IN ('TIDAK ADA AIR', 'TIDAK_ADA_AIR', 'TAA')
  )
)`;

const DOMESTIC_TARIFFS = [
  "1A",
  "2A1",
  "2A2",
  "2A3",
  "2A4",
  "2A5",
  "3A",
  "3B",
  "3C",
] as const;

const COVERAGE_TARIFFS = [
  "1A",
  "1B",
  "2A1",
  "2A2",
  "2A3",
  "2A4",
  "2A5",
  "2B",
  "3A",
  "3B",
  "3C",
  "4A",
  "4B",
] as const;

const COVERAGE_TECHNICAL_TARIFFS = [
  "1A",
  "2A1",
  "2A2",
  "2A3",
  "2A4",
  "3A",
  "3B",
] as const;

const BLOCK_META: ReadonlyArray<{ blok: number; label: string; rentang: string }> = [
  { blok: 1, label: "Blok I (Dasar)", rentang: "0 – 10 m³" },
  { blok: 2, label: "Blok II (Menengah)", rentang: "11 – 20 m³" },
  { blok: 3, label: "Blok III (Tinggi)", rentang: "21 – 30 m³" },
  { blok: 4, label: "Blok IV (Progresif Puncak)", rentang: "> 30 m³" },
];

const TABLE_COLUMNS: Record<Exclude<DrdTab, "ringkasan">, DrdColumn[]> = {
  kelurahan: [
    { key: "kelurahan", label: "Kelurahan", format: "text" },
    { key: "jumlahPelanggan", label: "Pelanggan (SL)", format: "number" },
    { key: "pemakaianM3", label: "Pemakaian (m³)", format: "number" },
    { key: "rataM3", label: "Rata-rata (m³/SL)", format: "number" },
    { key: "totalTagihan", label: "Total DRD (Rp)", format: "currency" },
    { key: "pangsaPersen", label: "Pangsa (%)", format: "percent" },
  ],
  rute: [
    { key: "ruteKode", label: "Kode Rute", format: "text" },
    { key: "seksiNama", label: "Wilayah / Seksi", format: "text" },
    { key: "petugasNama", label: "Petugas Cater", format: "text" },
    { key: "jumlahPelanggan", label: "Pelanggan (SL)", format: "number" },
    { key: "pemakaianM3", label: "Pemakaian (m³)", format: "number" },
    { key: "rataM3", label: "Rata-rata (m³/SL)", format: "number" },
    { key: "jumlahTaa", label: "TAA (SL)", format: "number" },
    { key: "totalTagihan", label: "Total DRD (Rp)", format: "currency" },
    { key: "pangsaPersen", label: "Pangsa (%)", format: "percent" },
  ],
  domestik: [
    { key: "tarif", label: "Kode", format: "text" },
    { key: "namaTarif", label: "Golongan Tarif Domestik", format: "text" },
    { key: "jumlahPelanggan", label: "Pelanggan (SL)", format: "number" },
    { key: "pemakaianM3", label: "Pemakaian (m³)", format: "number" },
    { key: "rataM3", label: "Rata m³/SL", format: "number" },
    { key: "hargaAir", label: "Harga Air", format: "currency" },
    { key: "biayaTetap", label: "Biaya Tetap", format: "currency" },
    { key: "totalTagihan", label: "Total DRD", format: "currency" },
    { key: "tarifEfektif", label: "Rp / m³", format: "currency" },
    { key: "pangsaPersen", label: "Pangsa (%)", format: "percent" },
    { key: "deltaRpPersen", label: "Δ Bulan Lalu", format: "percent" },
  ],
  tarif: [
    { key: "tarif", label: "Kode", format: "text" },
    { key: "namaTarif", label: "Golongan Tarif", format: "text" },
    { key: "jumlahPelanggan", label: "Pelanggan (SL)", format: "number" },
    { key: "pemakaianM3", label: "Pemakaian (m³)", format: "number" },
    { key: "rataM3", label: "Rata m³/SL", format: "number" },
    { key: "hargaAir", label: "Harga Air", format: "currency" },
    { key: "biayaTetap", label: "Biaya Tetap", format: "currency" },
    { key: "totalTagihan", label: "Total DRD", format: "currency" },
    { key: "tarifEfektif", label: "Rp / m³", format: "currency" },
    { key: "pangsaPersen", label: "Pangsa (%)", format: "percent" },
    { key: "deltaRpPersen", label: "Δ Bulan Lalu", format: "percent" },
  ],
  "taa-kelurahan": [
    { key: "kelurahan", label: "Kelurahan", format: "text" },
    { key: "jumlahPelanggan", label: "Pelanggan TAA (SL)", format: "number" },
    { key: "pemakaianM3", label: "Pemakaian (m³)", format: "number" },
    { key: "totalTagihan", label: "Tagihan Minimum/Tetap", format: "currency" },
  ],
  cakupan: [{ key: "kelurahan", label: "Kelurahan", format: "text" }],
  taa: [
    { key: "nomorLangganan", label: "No. Langganan", format: "text" },
    { key: "nama", label: "Nama Pelanggan", format: "text" },
    { key: "ruteKode", label: "Rute", format: "text" },
    { key: "kelurahan", label: "Kelurahan", format: "text" },
    { key: "tarif", label: "Tarif", format: "text" },
    { key: "standLalu", label: "Stand Lalu", format: "number" },
    { key: "standAkhir", label: "Stand Akhir", format: "number" },
    { key: "pemakaianM3", label: "Pakai (m³)", format: "number" },
    { key: "kondisi", label: "Keterangan Catat", format: "text" },
    { key: "totalTagihan", label: "Total Tagihan", format: "currency" },
  ],
  tagihan: [
    { key: "nomorLangganan", label: "No. Langganan", format: "text" },
    { key: "nama", label: "Nama Pelanggan", format: "text" },
    { key: "ruteKode", label: "Rute", format: "text" },
    { key: "kelurahan", label: "Kelurahan", format: "text" },
    { key: "tarif", label: "Tarif", format: "text" },
    { key: "standLalu", label: "Stand Lalu", format: "number" },
    { key: "standAkhir", label: "Stand Akhir", format: "number" },
    { key: "pemakaianM3", label: "Pakai (m³)", format: "number" },
    { key: "blokM3", label: "Blok", format: "number" },
    { key: "hargaAir", label: "Harga Air", format: "currency" },
    { key: "beaBeban", label: "Bea Beban", format: "currency" },
    { key: "beaAdmin", label: "Bea Admin", format: "currency" },
    { key: "airKotor", label: "Air Kotor", format: "currency" },
    { key: "lainLain", label: "Lain-lain", format: "currency" },
    { key: "totalTagihan", label: "Total Tagihan", format: "currency" },
    { key: "kondisi", label: "Kondisi", format: "text" },
  ],
  pelanggan: [
    { key: "nomorLangganan", label: "No. Langganan", format: "text" },
    { key: "nama", label: "Nama Pelanggan", format: "text" },
    { key: "alamat", label: "Alamat", format: "text" },
    { key: "ruteKode", label: "Rute", format: "text" },
    { key: "kelurahan", label: "Kelurahan", format: "text" },
    { key: "tarif", label: "Tarif", format: "text" },
    { key: "standLalu", label: "Stand Lalu", format: "number" },
    { key: "standAkhir", label: "Stand Akhir", format: "number" },
    { key: "pemakaianM3", label: "Pakai (m³)", format: "number" },
    { key: "totalTagihan", label: "Total Tagihan", format: "currency" },
  ],
};

const toNumber = (value: unknown) => Number(value ?? 0);
const toString = (value: unknown, fallback = "") =>
  value == null ? fallback : String(value);
const round1 = (val: number) => Math.round(val * 10) / 10;
const round2 = (val: number) => Math.round(val * 100) / 100;

function isDrdTab(value: string | undefined): value is DrdTab {
  return DRD_TABS.includes(value as DrdTab);
}

function computePrevPeriode(thbl: string): string {
  if (!/^\d{6}$/.test(thbl)) return thbl;
  const year = Number(thbl.slice(0, 4));
  const month = Number(thbl.slice(4, 6));
  if (month <= 1) return `${year - 1}12`;
  return `${year}${String(month - 1).padStart(2, "0")}`;
}

function calcDeltaPersen(kini: number, lalu: number): number {
  if (lalu <= 0) return kini > 0 ? 100 : 0;
  return round1(((kini - lalu) / lalu) * 100);
}

function isTaaReading(ketCatat: string, tmss: string, alasanTaksir: string | null): boolean {
  const k = ketCatat.trim().toUpperCase();
  const t = tmss.trim().toUpperCase();
  return (
    k === "TIDAK ADA AIR" ||
    k === "TIDAK_ADA_AIR" ||
    k === "TAA" ||
    t === "TIDAK_ADA_AIR" ||
    alasanTaksir === "NOL_TIDAK_ADA_AIR"
  );
}

export interface DrdQueryFilters {
  q?: string;
  tarif?: string;
  rute?: string;
  kelurahan?: string;
  kondisi?: string;
}

export class DrdService {
  private async loadTariffContext(periodeStr: string) {
    const [semuaBlok, semuaBiaya, semuaGolongan] = await Promise.all([
      db.select().from(tarifBlok),
      db.select().from(biayaTetap),
      db.select().from(golonganTarif),
    ]);

    let awalPeriode: Date | null = null;
    let akhirPeriode: Date | null = null;
    if (/^\d{6}$/.test(periodeStr)) {
      const yr = Number(periodeStr.slice(0, 4));
      const mo = Number(periodeStr.slice(4, 6));
      awalPeriode = new Date(Date.UTC(yr, mo - 1, 1, 0, 0, 0));
      akhirPeriode = new Date(Date.UTC(yr, mo, 0, 23, 59, 59));
    }

    const isBerlaku = (mulai: Date | null, sampai: Date | null) => {
      if (!awalPeriode || !akhirPeriode) return true;
      if (mulai && mulai > akhirPeriode) return false;
      if (sampai && sampai < awalPeriode) return false;
      return true;
    };

    const blokPerTarif = new Map<string, HargaBlok[]>();
    for (const b of semuaBlok) {
      if (!isBerlaku(b.berlakuMulai, b.berlakuSampai)) continue;
      const list = blokPerTarif.get(b.tarifKode) ?? [];
      list.push({
        blok: b.blok,
        batasAwalM3: b.batasAwalM3,
        batasAkhirM3: b.batasAkhirM3,
        hargaPerM3: Number(b.hargaPerM3),
      });
      blokPerTarif.set(b.tarifKode, list);
    }

    const golonganMap = new Map<
      string,
      { nama: string; beaBeban: number; beaAdmin: number; airKotor: number; lainLain: number }
    >();
    for (const g of semuaGolongan) {
      golonganMap.set(g.kode, {
        nama: g.nama,
        beaBeban: Number(g.beaBeban ?? 0),
        beaAdmin: Number(g.beaAdmin ?? 0),
        airKotor: Number(g.airKotor ?? 0),
        lainLain: Number(g.lainLain ?? 0),
      });
    }

    const beaBebanPerUkuran = new Map<string, number>();
    for (const b of semuaBiaya) {
      if (!isBerlaku(b.berlakuMulai, b.berlakuSampai)) continue;
      if (b.jenis === "BEA_BEBAN" && b.ukuranMeter) {
        beaBebanPerUkuran.set(b.ukuranMeter, Number(b.nominal));
      }
    }

    return { blokPerTarif, golonganMap, beaBebanPerUkuran };
  }

  /**
   * Menghitung buku besar simulasi pra-closing saat periode berjalan belum dikunci ke `rekening_drd`.
   * Memakai domain engine resmi (`hitungRincianHargaAir` + `hitungTotalTagihan`) sehingga 100% identik
   * dengan angka Pratinjau Konsol Tutup Bulan.
   */
  private async buildSimulatedLedger(
    thbl: string,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<SimulatedBillRecord[]> {
    const pwCond = buildRawSqlWilayahCondition(
      sql`coalesce(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const [tariffCtx, rawReadings] = await Promise.all([
      this.loadTariffContext(thbl),
      db.execute(sql`
        SELECT
          c.nolg,
          coalesce(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode) AS wilayah_pelayanan_kode,
          coalesce(p.nama, 'Pelanggan') AS nama,
          coalesce(p.alamat, '—') AS alamat,
          p.rt,
          p.rw,
          coalesce(p.tarif_kode, 'TANPA_TARIF') AS tarif_kode,
          coalesce(t.nama, 'Tanpa tarif') AS tarif_nama,
          coalesce(k.kode, '') AS kelurahan_kode,
          coalesce(k.nama, 'Tidak diketahui') AS kelurahan_nama,
          coalesce(kec.nama, 'Tidak diketahui') AS kecamatan_nama,
          coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE') AS rute_kode,
          coalesce(rc.seksi_nama, '—') AS seksi_nama,
          coalesce(pt.nama, c.petugas_id, '—') AS petugas_nama,
          coalesce(p.no_urut_rute, 0)::int AS no_urut_rute,
          p.no_meter,
          coalesce(p.ukuran_meter, '1/2') AS ukuran_meter,
          p.merk_meter,
          coalesce(p.status, 'PELANGGAN AKTIF') AS status_pelanggan,
          coalesce(p.jml_penghuni, 0)::int AS jml_penghuni,
          c.stml::float AS stml,
          c.stma::float AS stma,
          coalesce(c.pakai_tagih, c.pakai_m3, 0)::float AS pakai_m3,
          coalesce(c.ket_catat, mk.nama, 'Normal') AS kondisi,
          coalesce(c.tmss, '-') AS tmss,
          c.alasan_taksir,
          c.sumber_catat,
          c.petugas_id,
          c.tgl_catat,
          c.status_verifikasi,
          c.foto_meter_url,
          c.foto_segel_url,
          c.foto_rumah_url
        FROM cater_baca_meter c
        INNER JOIN pelanggan p ON p.nolg = c.nolg
        LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
        LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
        LEFT JOIN kecamatan kec ON kec.kode = k.kecamatan_kode
        LEFT JOIN rute_cater rc ON rc.kode = coalesce(c.rute_kode, p.rute_kode)
        LEFT JOIN petugas_cater pt ON pt.id = coalesce(c.petugas_id, rc.pencatat_default)
        LEFT JOIN master_kondisi_catat mk ON mk.kode_tmss = c.tmss
        WHERE c.thbl = ${thbl}
          AND ${pwCond}
          AND (
            p.status NOT IN ('DICABUT', 'NON AKTIF', 'NON AKTIF (R)', 'MENUNGGU KONFIRMASI PEMUTUSAN')
            OR EXISTS (
              SELECT 1 FROM daftar_catat dc
              WHERE dc.nolg = p.nolg AND dc.periode = ${thbl}
            )
          )
        ORDER BY c.nolg ASC
      `),
    ]);

    const records: SimulatedBillRecord[] = [];
    for (const row of rawReadings as Array<Record<string, unknown>>) {
      const tarifKode = toString(row.tarif_kode, "TANPA_TARIF");
      const ukuranMeter = toString(row.ukuran_meter, "1/2");
      const pakaiM3 = Math.max(0, toNumber(row.pakai_m3));
      const blokList = tariffCtx.blokPerTarif.get(tarifKode) ?? [];
      const gol = tariffCtx.golonganMap.get(tarifKode);

      const hasilAir = hitungRincianHargaAir(pakaiM3, blokList);
      const beaBeban =
        tariffCtx.beaBebanPerUkuran.get(ukuranMeter) ?? gol?.beaBeban ?? 0;
      const beaAdmin = gol?.beaAdmin ?? 0;
      const airKotor = gol?.airKotor ?? 0;
      const lainLain = gol?.lainLain ?? 0;
      const totalTagihan = hitungTotalTagihan({
        jmlHargaAir: hasilAir.total,
        beaBeban,
        beaAdmin,
        airKotor,
        lainLain,
      });

      const kondisiRaw = toString(row.kondisi, "Normal");
      const tmssRaw = toString(row.tmss, "-");
      const alasanTaksir = row.alasan_taksir == null ? null : toString(row.alasan_taksir);

      records.push({
        nolg: toString(row.nolg),
        nama: toString(row.nama),
        alamat: toString(row.alamat),
        rt: row.rt == null ? null : toString(row.rt),
        rw: row.rw == null ? null : toString(row.rw),
        tarifKode,
        tarifNama: toString(row.tarif_nama, gol?.nama ?? tarifKode),
        kelurahanKode: toString(row.kelurahan_kode),
        kelurahanNama: toString(row.kelurahan_nama, "Tidak diketahui"),
        kecamatanNama: toString(row.kecamatan_nama, "Tidak diketahui"),
        ruteKode: toString(row.rute_kode, "TANPA_RUTE"),
        seksiNama: toString(row.seksi_nama, "—"),
        petugasNama: toString(row.petugas_nama, "—"),
        noUrutRute: toNumber(row.no_urut_rute),
        noMeter: row.no_meter == null ? null : toString(row.no_meter),
        ukuranMeter,
        merkMeter: row.merk_meter == null ? null : toString(row.merk_meter),
        statusPelanggan: toString(row.status_pelanggan),
        jmlPenghuni: toNumber(row.jml_penghuni),
        standLalu: row.stml == null ? null : toNumber(row.stml),
        standAkhir: row.stma == null ? null : toNumber(row.stma),
        pakaiM3,
        blokM3: tentukanBlok(pakaiM3),
        rincianBlok: hasilAir.rincian,
        hargaAir: hasilAir.total,
        beaBeban,
        beaAdmin,
        airKotor,
        lainLain,
        totalTagihan,
        kondisi: isTaaReading(kondisiRaw, tmssRaw, alasanTaksir)
          ? "Tidak ada air"
          : kondisiRaw,
        isTaa: isTaaReading(kondisiRaw, tmssRaw, alasanTaksir),
        alasanTaksir,
        sumberCatat: row.sumber_catat == null ? null : toString(row.sumber_catat),
        petugasId: row.petugas_id == null ? null : toString(row.petugas_id),
        tglCatat:
          row.tgl_catat instanceof Date
            ? row.tgl_catat.toISOString()
            : row.tgl_catat == null
              ? null
              : toString(row.tgl_catat),
        statusVerifikasi:
          row.status_verifikasi == null ? null : toString(row.status_verifikasi),
        fotoMeterUrl:
          row.foto_meter_url == null ? null : toString(row.foto_meter_url),
        fotoSegelUrl:
          row.foto_segel_url == null ? null : toString(row.foto_segel_url),
        fotoRumahUrl:
          row.foto_rumah_url == null ? null : toString(row.foto_rumah_url),
      });
    }

    return records;
  }

  async setCoveragePopulation(input: {
    kelurahanKode: string;
    jumlahPenduduk: number;
    updatedBy: string;
  }) {
    await db
      .insert(drdCakupanPenduduk)
      .values({
        kelurahanKode: input.kelurahanKode,
        jumlahPenduduk: input.jumlahPenduduk,
        updatedBy: input.updatedBy,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: drdCakupanPenduduk.kelurahanKode,
        set: {
          jumlahPenduduk: input.jumlahPenduduk,
          updatedBy: input.updatedBy,
          updatedAt: new Date(),
        },
      });
  }

  async getPeriodListMeta(options?: DrdScopeOptions): Promise<DrdPeriodMeta[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "drd.getPeriodListMeta",
    );
    const pwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws,
    );
    const [drdCounts, bacaCounts, periodeRows] = await Promise.all([
      db.execute(sql`
        SELECT thbl, count(*)::int AS sl
        FROM rekening_drd
        WHERE thbl ~ '^[0-9]{6}$' AND ${pwCond}
        GROUP BY thbl
      `),
      db.execute(sql`
        SELECT thbl, count(*)::int AS sl
        FROM cater_baca_meter
        WHERE thbl ~ '^[0-9]{6}$' AND ${pwCond}
        GROUP BY thbl
      `),
      effectivePws !== null && effectivePws.length === 1
        ? db.execute(sql`
            SELECT periode, status, jumlah_sl
            FROM periode_penagihan_wilayah
            WHERE periode ~ '^[0-9]{6}$' AND wilayah_pelayanan_kode = ${effectivePws[0]}
          `)
        : db.execute(sql`
            SELECT periode, status, jumlah_sl
            FROM periode_penagihan
            WHERE periode ~ '^[0-9]{6}$'
          `),
    ]);

    const drdMap = new Map<string, number>();
    for (const r of drdCounts as Array<Record<string, unknown>>) {
      drdMap.set(toString(r.thbl), toNumber(r.sl));
    }
    const bacaMap = new Map<string, number>();
    for (const r of bacaCounts as Array<Record<string, unknown>>) {
      bacaMap.set(toString(r.thbl), toNumber(r.sl));
    }
    const statusMap = new Map<string, { status: string; jumlahSl: number }>();
    for (const r of periodeRows as Array<Record<string, unknown>>) {
      statusMap.set(toString(r.periode), {
        status: toString(r.status, "BERJALAN"),
        jumlahSl: toNumber(r.jumlah_sl),
      });
    }

    const allCodes = new Set<string>([
      ...drdMap.keys(),
      ...Array.from(bacaMap.entries())
        .filter(([, count]) => count > 0)
        .map(([k]) => k),
      ...Array.from(statusMap.entries())
        .filter(([k]) => (drdMap.get(k) ?? 0) > 0 || (bacaMap.get(k) ?? 0) > 0)
        .map(([k]) => k),
    ]);

    return Array.from(allCodes)
      .sort((a, b) => b.localeCompare(a))
      .map((periode) => {
        const drdSl = drdMap.get(periode) ?? 0;
        const bacaSl = bacaMap.get(periode) ?? 0;
        const pInfo = statusMap.get(periode);
        const hasDrd = drdSl > 0;
        const statusBuku: "TERKUNCI" | "BERJALAN" =
          pInfo?.status === "TERKUNCI" || (hasDrd && !pInfo)
            ? "TERKUNCI"
            : "BERJALAN";
        return {
          periode,
          statusBuku,
          sumberData: hasDrd ? "DRD_RESMI" : "SIMULASI_PRA_CLOSING",
          jumlahSl: hasDrd ? drdSl : bacaSl || pInfo?.jumlahSl || 0,
        };
      });
  }

  async getPeriods(options?: DrdScopeOptions): Promise<string[]> {
    const list = await this.getPeriodListMeta(options);
    return list.map((item) => item.periode);
  }

  async getClosingAuditMeta(
    thbl: string,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<DrdClosingAuditMeta> {
    const pwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws,
    );
    const [drdCountRaw, periodeRaw] = await Promise.all([
      db.execute(sql`
        SELECT count(*)::int AS cnt FROM rekening_drd WHERE thbl = ${thbl} AND ${pwCond}
      `),
      effectivePws !== null && effectivePws.length === 1
        ? db.execute(sql`
            SELECT
              pp.status,
              pp.ditutup_at,
              pp.tanggal_jatuh_tempo,
              coalesce(u.name, pp.ditutup_by_id) AS ditutup_oleh
            FROM periode_penagihan_wilayah pp
            LEFT JOIN "user" u ON u.id = pp.ditutup_by_id
            WHERE pp.periode = ${thbl} AND pp.wilayah_pelayanan_kode = ${effectivePws[0]}
            LIMIT 1
          `)
        : db.execute(sql`
            SELECT
              pp.status,
              pp.ditutup_at,
              pp.tanggal_jatuh_tempo,
              coalesce(u.name, pp.ditutup_by_id) AS ditutup_oleh
            FROM periode_penagihan pp
            LEFT JOIN "user" u ON u.id = pp.ditutup_by_id
            WHERE pp.periode = ${thbl}
            LIMIT 1
          `),
    ]);

    const drdCount = toNumber((drdCountRaw[0] as Record<string, unknown> | undefined)?.cnt);
    const pRow = periodeRaw[0] as Record<string, unknown> | undefined;
    const hasDrd = drdCount > 0;
    const statusBuku: "TERKUNCI" | "BERJALAN" =
      toString(pRow?.status) === "TERKUNCI" || (hasDrd && !pRow)
        ? "TERKUNCI"
        : "BERJALAN";

    const formatTs = (val: unknown): string | null => {
      if (!val) return null;
      if (val instanceof Date) return val.toISOString();
      return String(val);
    };

    return {
      periode: thbl,
      periodeLalu: computePrevPeriode(thbl),
      statusBuku,
      sumberData: hasDrd ? "DRD_RESMI" : "SIMULASI_PRA_CLOSING",
      ditutupAt: formatTs(pRow?.ditutup_at),
      ditutupOleh: pRow?.ditutup_oleh == null ? null : toString(pRow.ditutup_oleh),
      tanggalJatuhTempo: formatTs(pRow?.tanggal_jatuh_tempo),
    };
  }

  private async getPeriodTotalsQuick(
    thbl: string,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<{
    sl: number;
    m3: number;
    rp: number;
    byTarifRp: Map<string, number>;
  }> {
    const dPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const raw = await db.execute(sql`
      SELECT
        coalesce(p.tarif_kode, 'TANPA_TARIF') AS tarif_kode,
        count(*)::int AS sl,
        coalesce(sum(d.pakai_m3), 0)::float AS m3,
        coalesce(sum(d.total_tagihan), 0)::float AS rp
      FROM rekening_drd d
      LEFT JOIN pelanggan p ON p.nolg = d.nolg
      WHERE d.thbl = ${thbl} AND ${dPwCond}
      GROUP BY coalesce(p.tarif_kode, 'TANPA_TARIF')
    `);

    const rows = raw as Array<Record<string, unknown>>;
    if (rows.length > 0) {
      let sl = 0;
      let m3 = 0;
      let rp = 0;
      const byTarifRp = new Map<string, number>();
      for (const r of rows) {
        const kode = toString(r.tarif_kode, "TANPA_TARIF");
        const rRp = toNumber(r.rp);
        sl += toNumber(r.sl);
        m3 += toNumber(r.m3);
        rp += rRp;
        byTarifRp.set(kode, rRp);
      }
      return { sl, m3, rp, byTarifRp };
    }

    return { sl: 0, m3: 0, rp: 0, byTarifRp: new Map() };
  }

  private computeBlocksFromSimulated(
    records: SimulatedBillRecord[],
  ): DrdProgressiveBlockSummary[] {
    const acc = new Map<
      number,
      { slPuncak: number; volumeM3: number; subtotalRp: number }
    >();
    for (const meta of BLOCK_META) {
      acc.set(meta.blok, { slPuncak: 0, volumeM3: 0, subtotalRp: 0 });
    }

    for (const rec of records) {
      const puncak = acc.get(rec.blokM3);
      if (puncak) puncak.slPuncak += 1;

      for (const b of rec.rincianBlok) {
        const slot = acc.get(b.blok);
        if (slot) {
          slot.volumeM3 += b.volumeM3;
          slot.subtotalRp += b.subtotal;
        }
      }
    }

    const totalVol = Array.from(acc.values()).reduce((s, x) => s + x.volumeM3, 0);
    const totalRp = Array.from(acc.values()).reduce((s, x) => s + x.subtotalRp, 0);

    return BLOCK_META.map((meta) => {
      const slot = acc.get(meta.blok)!;
      return {
        blok: meta.blok,
        label: meta.label,
        rentang: meta.rentang,
        jumlahSlPuncak: slot.slPuncak,
        volumeM3: round2(slot.volumeM3),
        subtotalRp: Math.round(slot.subtotalRp),
        pangsaVolumePersen:
          totalVol > 0 ? round1((slot.volumeM3 / totalVol) * 100) : 0,
        pangsaRpPersen:
          totalRp > 0 ? round1((slot.subtotalRp / totalRp) * 100) : 0,
      };
    });
  }

  private async computeOfficialProgressiveBlocks(
    thbl: string,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<DrdProgressiveBlockSummary[]> {
    const dPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const [tariffCtx, rowsRaw] = await Promise.all([
      this.loadTariffContext(thbl),
      db.execute(sql`
        SELECT
          d.pakai_m3::float AS pakai_m3,
          coalesce(d.blok_m3, 1)::int AS blok_m3,
          d.jml_harga_air::float AS harga_air,
          d.rincian_blok,
          coalesce(p.tarif_kode, 'TANPA_TARIF') AS tarif_kode
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        WHERE d.thbl = ${thbl} AND ${dPwCond}
      `),
    ]);

    const acc = new Map<
      number,
      { slPuncak: number; volumeM3: number; subtotalRp: number }
    >();
    for (const meta of BLOCK_META) {
      acc.set(meta.blok, { slPuncak: 0, volumeM3: 0, subtotalRp: 0 });
    }

    for (const raw of rowsRaw as Array<Record<string, unknown>>) {
      const pakaiM3 = Math.max(0, toNumber(raw.pakai_m3));
      const puncakKey = Math.min(4, Math.max(1, tentukanBlok(pakaiM3)));
      const puncakSlot = acc.get(puncakKey);
      if (puncakSlot) puncakSlot.slPuncak += 1;

      const snapshot = Array.isArray(raw.rincian_blok)
        ? (raw.rincian_blok as RincianBlokSnapshotItem[])
        : null;

      if (snapshot && snapshot.length > 0) {
        for (const item of snapshot) {
          const slot = acc.get(Number(item.blok));
          if (slot) {
            slot.volumeM3 += toNumber(item.volumeM3);
            slot.subtotalRp += toNumber(item.subtotal);
          }
        }
      } else if (pakaiM3 > 0) {
        const tarifKode = toString(raw.tarif_kode, "TANPA_TARIF");
        const blokList = tariffCtx.blokPerTarif.get(tarifKode) ?? [];
        if (blokList.length > 0) {
          const calc = hitungRincianHargaAir(pakaiM3, blokList);
          for (const item of calc.rincian) {
            const slot = acc.get(item.blok);
            if (slot) {
              slot.volumeM3 += item.volumeM3;
              slot.subtotalRp += item.subtotal;
            }
          }
        } else {
          // Fallback proporsional murni berdasarkan rentang standar 10m3 jika tarif historis tidak ditemukan
          const hargaAirRow = toNumber(raw.harga_air);
          const tiers = [
            Math.min(10, pakaiM3),
            Math.max(0, Math.min(10, pakaiM3 - 10)),
            Math.max(0, Math.min(10, pakaiM3 - 20)),
            Math.max(0, pakaiM3 - 30),
          ];
          tiers.forEach((vol, idx) => {
            if (vol <= 0) return;
            const slot = acc.get(idx + 1)!;
            slot.volumeM3 += vol;
            slot.subtotalRp += pakaiM3 > 0 ? (vol / pakaiM3) * hargaAirRow : 0;
          });
        }
      }
    }

    const totalVol = Array.from(acc.values()).reduce((s, x) => s + x.volumeM3, 0);
    const totalRp = Array.from(acc.values()).reduce((s, x) => s + x.subtotalRp, 0);

    return BLOCK_META.map((meta) => {
      const slot = acc.get(meta.blok)!;
      return {
        blok: meta.blok,
        label: meta.label,
        rentang: meta.rentang,
        jumlahSlPuncak: slot.slPuncak,
        volumeM3: round2(slot.volumeM3),
        subtotalRp: Math.round(slot.subtotalRp),
        pangsaVolumePersen:
          totalVol > 0 ? round1((slot.volumeM3 / totalVol) * 100) : 0,
        pangsaRpPersen:
          totalRp > 0 ? round1((slot.subtotalRp / totalRp) * 100) : 0,
      };
    });
  }

  async getSummary(
    thbl: string,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<DrdSummary> {
    const dPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const directDrdPwCond = buildRawSqlWilayahCondition(
      sql`wilayah_pelayanan_kode`,
      effectivePws,
    );
    const periodeLalu = computePrevPeriode(thbl);
    const [officialCheck, prevTotals] = await Promise.all([
      db.execute(sql`SELECT count(*)::int AS cnt FROM rekening_drd WHERE thbl = ${thbl} AND ${directDrdPwCond}`),
      this.getPeriodTotalsQuick(periodeLalu, effectivePws),
    ]);
    const hasOfficial =
      toNumber((officialCheck[0] as Record<string, unknown> | undefined)?.cnt) > 0;

    if (!hasOfficial) {
      const sim = await this.buildSimulatedLedger(thbl, effectivePws);
      const jumlahPelanggan = sim.length;
      const pemakaianM3 = round2(sim.reduce((s, r) => s + r.pakaiM3, 0));
      const totalTagihan = Math.round(sim.reduce((s, r) => s + r.totalTagihan, 0));
      const jumlahTaa = sim.filter((r) => r.isTaa).length;
      const jumlahNolPakai = sim.filter((r) => r.pakaiM3 <= 0).length;

      const byKelurahan = new Map<string, DrdChartGroup>();
      const byTarif = new Map<string, DrdChartGroup>();
      const byRute = new Map<string, DrdRouteSummaryItem>();
      const taaByKel = new Map<string, number>();
      const taaByTarif = new Map<string, number>();

      let hargaAir = 0;
      let beaBeban = 0;
      let beaAdmin = 0;
      let airKotor = 0;
      let lainLain = 0;

      for (const r of sim) {
        hargaAir += r.hargaAir;
        beaBeban += r.beaBeban;
        beaAdmin += r.beaAdmin;
        airKotor += r.airKotor;
        lainLain += r.lainLain;

        const kelEntry = byKelurahan.get(r.kelurahanNama) ?? {
          kode: r.kelurahanNama,
          nama: r.kelurahanNama,
          jumlahPelanggan: 0,
          pemakaianM3: 0,
          totalTagihan: 0,
        };
        kelEntry.jumlahPelanggan += 1;
        kelEntry.pemakaianM3 += r.pakaiM3;
        kelEntry.totalTagihan += r.totalTagihan;
        byKelurahan.set(r.kelurahanNama, kelEntry);

        const trfEntry = byTarif.get(r.tarifKode) ?? {
          kode: r.tarifKode,
          nama: r.tarifNama,
          jumlahPelanggan: 0,
          pemakaianM3: 0,
          totalTagihan: 0,
        };
        trfEntry.jumlahPelanggan += 1;
        trfEntry.pemakaianM3 += r.pakaiM3;
        trfEntry.totalTagihan += r.totalTagihan;
        byTarif.set(r.tarifKode, trfEntry);

        const ruteEntry = byRute.get(r.ruteKode) ?? {
          ruteKode: r.ruteKode,
          seksiNama: r.seksiNama,
          petugasNama: r.petugasNama,
          jumlahPelanggan: 0,
          pemakaianM3: 0,
          totalTagihan: 0,
          jumlahTaa: 0,
        };
        ruteEntry.jumlahPelanggan += 1;
        ruteEntry.pemakaianM3 += r.pakaiM3;
        ruteEntry.totalTagihan += r.totalTagihan;
        if (r.isTaa) ruteEntry.jumlahTaa += 1;
        byRute.set(r.ruteKode, ruteEntry);

        if (r.isTaa) {
          taaByKel.set(r.kelurahanNama, (taaByKel.get(r.kelurahanNama) ?? 0) + 1);
          taaByTarif.set(r.tarifKode, (taaByTarif.get(r.tarifKode) ?? 0) + 1);
        }
      }

      const sortedKelByRp = Array.from(byKelurahan.values()).sort(
        (a, b) => b.totalTagihan - a.totalTagihan,
      );
      const sortedKelBySl = Array.from(byKelurahan.values()).sort(
        (a, b) => b.jumlahPelanggan - a.jumlahPelanggan,
      );
      const sortedTarif = Array.from(byTarif.values()).sort(
        (a, b) => b.totalTagihan - a.totalTagihan,
      );
      const domesticList = Array.from(byTarif.values())
        .filter((t) =>
          (DOMESTIC_TARIFFS as readonly string[]).includes(
            t.kode.replace(/^GOL_/, ""),
          ),
        )
        .sort((a, b) => a.kode.localeCompare(b.kode));

      return {
        periode: thbl,
        jumlahPelanggan,
        pemakaianM3,
        totalTagihan,
        jumlahTaa,
        jumlahDomestik: domesticList.reduce((s, d) => s + d.jumlahPelanggan, 0),
        jumlahKelurahan: byKelurahan.size,
        dataKelurahan: sortedKelByRp.slice(0, 8),
        dataDomestik: domesticList,
        dataTarif: sortedTarif,
        dataTaaKelurahan: Array.from(taaByKel.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([kelurahan, count]) => ({
            kelurahan,
            jumlahTaa: count,
            persentaseTaa:
              jumlahPelanggan > 0 ? round1((count / jumlahPelanggan) * 100) : 0,
          })),
        dataCakupan: sortedKelBySl.slice(0, 8).map((k) => ({
          kelurahan: k.nama,
          sl: k.jumlahPelanggan,
          pemakaianM3: round2(k.pemakaianM3),
          totalTagihan: Math.round(k.totalTagihan),
        })),
        dataTaaStatus: {
          normal: Math.max(0, jumlahPelanggan - jumlahTaa),
          taa: jumlahTaa,
          persenTaa:
            jumlahPelanggan > 0 ? round1((jumlahTaa / jumlahPelanggan) * 100) : 0,
          sebaranTarif: Array.from(taaByTarif.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([kode, count]) => ({ kode, jumlahTaa: count })),
        },
        dataTagihanKomposisi: {
          hargaAir: Math.round(hargaAir),
          beaBeban: Math.round(beaBeban),
          beaAdmin: Math.round(beaAdmin),
          airKotor: Math.round(airKotor),
          lainLain: Math.round(lainLain),
          totalTagihan,
        },
        dataBlokProgresif: this.computeBlocksFromSimulated(sim),
        dataRute: Array.from(byRute.values()).sort(
          (a, b) => b.totalTagihan - a.totalTagihan,
        ),
        komparasiLalu: {
          periodeLalu,
          slLalu: prevTotals.sl,
          m3Lalu: round2(prevTotals.m3),
          rpLalu: Math.round(prevTotals.rp),
          deltaSl: jumlahPelanggan - prevTotals.sl,
          deltaM3Persen: calcDeltaPersen(pemakaianM3, prevTotals.m3),
          deltaRpPersen: calcDeltaPersen(totalTagihan, prevTotals.rp),
        },
        unitMetrik: {
          rataM3PerSl:
            jumlahPelanggan > 0 ? round2(pemakaianM3 / jumlahPelanggan) : 0,
          tarifEfektifPerM3:
            pemakaianM3 > 0 ? Math.round(totalTagihan / pemakaianM3) : 0,
          arpuPerSl:
            jumlahPelanggan > 0 ? Math.round(totalTagihan / jumlahPelanggan) : 0,
          jumlahNolPakai,
          jumlahLunas: 0,
          persenLunas: 0,
        },
      };
    }

    const [
      totalsRaw,
      kelurahanRaw,
      tariffRaw,
      domesticRaw,
      coverageRaw,
      taaAreaRaw,
      taaTariffRaw,
      taaTotalRaw,
      compositionRaw,
      ruteRaw,
      progressiveBlocks,
    ] = await Promise.all([
      db.execute(sql`
        SELECT
          count(*)::int AS jumlah_pelanggan,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan,
          count(*) FILTER (WHERE coalesce(d.pakai_m3, 0) <= 0)::int AS jumlah_nol_pakai,
          count(*) FILTER (WHERE d.status_lunas = true)::int AS jumlah_lunas,
          count(*) FILTER (WHERE EXISTS (
            SELECT 1 FROM cater_baca_meter c
            WHERE c.thbl = d.thbl AND c.nolg = d.nolg AND ${TAA_CONDITION}
          ))::int AS jumlah_taa,
          count(DISTINCT coalesce(k.nama, 'Tidak diketahui'))::int AS jumlah_kelurahan
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond}
      `),
      db.execute(sql`
        SELECT coalesce(k.nama, 'Tidak diketahui') AS kelurahan,
          count(*)::int AS jumlah_pelanggan,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond}
        GROUP BY coalesce(k.nama, 'Tidak diketahui')
        ORDER BY total_tagihan DESC
      `),
      db.execute(sql`
        SELECT coalesce(p.tarif_kode, 'TANPA_TARIF') AS kode,
          coalesce(t.nama, 'Tanpa tarif') AS nama,
          count(*)::int AS jumlah_pelanggan,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond}
        GROUP BY coalesce(p.tarif_kode, 'TANPA_TARIF'), coalesce(t.nama, 'Tanpa tarif')
        ORDER BY total_tagihan DESC
      `),
      db.execute(sql`
        SELECT p.tarif_kode AS kode, coalesce(t.nama, p.tarif_kode) AS nama,
          count(*)::int AS jumlah_pelanggan,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan
        FROM rekening_drd d
        INNER JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond} AND regexp_replace(p.tarif_kode, '^GOL_', '') IN (${sql.join(DOMESTIC_TARIFFS.map((code) => sql`${code}`), sql`, `)})
        GROUP BY p.tarif_kode, t.nama
        ORDER BY p.tarif_kode
      `),
      db.execute(sql`
        SELECT coalesce(k.nama, 'Tidak diketahui') AS kelurahan,
          count(*)::int AS sl,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond}
        GROUP BY coalesce(k.nama, 'Tidak diketahui')
        ORDER BY sl DESC
      `),
      db.execute(sql`
        SELECT coalesce(k.nama, 'Tidak diketahui') AS kelurahan,
          count(*)::int AS jumlah_taa
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond} AND EXISTS (
          SELECT 1 FROM cater_baca_meter c
          WHERE c.thbl = d.thbl AND c.nolg = d.nolg AND ${TAA_CONDITION}
        )
        GROUP BY coalesce(k.nama, 'Tidak diketahui')
        ORDER BY jumlah_taa DESC
      `),
      db.execute(sql`
        SELECT coalesce(p.tarif_kode, 'TANPA_TARIF') AS kode,
          count(*)::int AS jumlah_taa
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        WHERE d.thbl = ${thbl} AND ${dPwCond} AND EXISTS (
          SELECT 1 FROM cater_baca_meter c
          WHERE c.thbl = d.thbl AND c.nolg = d.nolg AND ${TAA_CONDITION}
        )
        GROUP BY coalesce(p.tarif_kode, 'TANPA_TARIF')
        ORDER BY jumlah_taa DESC
        LIMIT 6
      `),
      db.execute(sql`
        SELECT count(*)::int AS total,
          count(*) FILTER (WHERE EXISTS (
            SELECT 1 FROM cater_baca_meter c
            WHERE c.thbl = d.thbl AND c.nolg = d.nolg AND ${TAA_CONDITION}
          ))::int AS taa
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        WHERE d.thbl = ${thbl} AND ${dPwCond}
      `),
      db.execute(sql`
        SELECT
          coalesce(sum(d.jml_harga_air), 0)::float AS harga_air,
          coalesce(sum(d.bea_beban), 0)::float AS bea_beban,
          coalesce(sum(d.bea_admin), 0)::float AS bea_admin,
          coalesce(sum(d.air_kotor), 0)::float AS air_kotor,
          coalesce(sum(d.lain_lain), 0)::float AS lain_lain,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        WHERE d.thbl = ${thbl} AND ${dPwCond}
      `),
      db.execute(sql`
        SELECT
          coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE') AS rute_kode,
          coalesce(max(rc.seksi_nama), '—') AS seksi_nama,
          coalesce(max(pt.nama), max(c.petugas_id), '—') AS petugas_nama,
          count(*)::int AS jumlah_pelanggan,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan,
          count(*) FILTER (WHERE ${TAA_CONDITION})::int AS jumlah_taa
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN LATERAL (
          SELECT c_in.rute_kode, c_in.petugas_id, c_in.ket_catat, c_in.tmss, c_in.alasan_taksir
          FROM cater_baca_meter c_in
          WHERE c_in.thbl = d.thbl AND c_in.nolg = d.nolg
          ORDER BY c_in.updated_at DESC, c_in.created_at DESC
          LIMIT 1
        ) c ON true
        LEFT JOIN rute_cater rc ON rc.kode = coalesce(c.rute_kode, p.rute_kode)
        LEFT JOIN petugas_cater pt ON pt.id = coalesce(c.petugas_id, rc.pencatat_default)
        WHERE d.thbl = ${thbl} AND ${dPwCond}
        GROUP BY coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE')
        ORDER BY total_tagihan DESC
      `),
      this.computeOfficialProgressiveBlocks(thbl, effectivePws),
    ]);

    const total = (totalsRaw[0] ?? {}) as Record<string, unknown>;
    const taaTotals = (taaTotalRaw[0] ?? {}) as Record<string, unknown>;
    const jumlahPelanggan = toNumber(total.jumlah_pelanggan);
    const pemakaianM3 = toNumber(total.pemakaian_m3);
    const totalTagihan = toNumber(total.total_tagihan);
    const jumlahTaa = toNumber(total.jumlah_taa);
    const jumlahNolPakai = toNumber(total.jumlah_nol_pakai);
    const jumlahLunas = toNumber(total.jumlah_lunas);
    const taaTotal = toNumber(taaTotals.total);
    const taaCount = toNumber(taaTotals.taa);

    const mapGroup = (rows: unknown[]) =>
      (rows as Array<Record<string, unknown>>).map((row) => ({
        kode: toString(row.kode, toString(row.kelurahan)),
        nama: toString(row.nama, toString(row.kelurahan)),
        jumlahPelanggan: toNumber(row.jumlah_pelanggan ?? row.sl),
        pemakaianM3: toNumber(row.pemakaian_m3),
        totalTagihan: toNumber(row.total_tagihan),
      }));
    const taaRows = taaAreaRaw as Array<Record<string, unknown>>;
    const composition = (compositionRaw[0] ?? {}) as Record<string, unknown>;

    return {
      periode: thbl,
      jumlahPelanggan,
      pemakaianM3,
      totalTagihan,
      jumlahTaa,
      jumlahDomestik: (domesticRaw as Array<Record<string, unknown>>).reduce(
        (sum, row) => sum + toNumber(row.jumlah_pelanggan),
        0,
      ),
      jumlahKelurahan: toNumber(total.jumlah_kelurahan),
      dataKelurahan: mapGroup(
        (kelurahanRaw as Array<Record<string, unknown>>).slice(0, 8),
      ),
      dataDomestik: mapGroup(domesticRaw as unknown[]),
      dataTarif: mapGroup(tariffRaw as unknown[]),
      dataTaaKelurahan: taaRows.slice(0, 8).map((row) => ({
        kelurahan: toString(row.kelurahan),
        jumlahTaa: toNumber(row.jumlah_taa),
        persentaseTaa:
          jumlahPelanggan > 0
            ? Math.round((toNumber(row.jumlah_taa) / jumlahPelanggan) * 1000) / 10
            : 0,
      })),
      dataCakupan: (coverageRaw as Array<Record<string, unknown>>)
        .slice(0, 8)
        .map((row) => ({
          kelurahan: toString(row.kelurahan),
          sl: toNumber(row.sl),
          pemakaianM3: toNumber(row.pemakaian_m3),
          totalTagihan: toNumber(row.total_tagihan),
        })),
      dataTaaStatus: {
        normal: Math.max(0, taaTotal - taaCount),
        taa: taaCount,
        persenTaa:
          taaTotal > 0 ? Math.round((taaCount / taaTotal) * 1000) / 10 : 0,
        sebaranTarif: (taaTariffRaw as Array<Record<string, unknown>>).map(
          (row) => ({
            kode: toString(row.kode),
            jumlahTaa: toNumber(row.jumlah_taa),
          }),
        ),
      },
      dataTagihanKomposisi: {
        hargaAir: toNumber(composition.harga_air),
        beaBeban: toNumber(composition.bea_beban),
        beaAdmin: toNumber(composition.bea_admin),
        airKotor: toNumber(composition.air_kotor),
        lainLain: toNumber(composition.lain_lain),
        totalTagihan: toNumber(composition.total_tagihan),
      },
      dataBlokProgresif: progressiveBlocks,
      dataRute: (ruteRaw as Array<Record<string, unknown>>).map((r) => ({
        ruteKode: toString(r.rute_kode),
        seksiNama: toString(r.seksi_nama),
        petugasNama: toString(r.petugas_nama),
        jumlahPelanggan: toNumber(r.jumlah_pelanggan),
        pemakaianM3: toNumber(r.pemakaian_m3),
        totalTagihan: toNumber(r.total_tagihan),
        jumlahTaa: toNumber(r.jumlah_taa),
      })),
      komparasiLalu: {
        periodeLalu,
        slLalu: prevTotals.sl,
        m3Lalu: round2(prevTotals.m3),
        rpLalu: Math.round(prevTotals.rp),
        deltaSl: jumlahPelanggan - prevTotals.sl,
        deltaM3Persen: calcDeltaPersen(pemakaianM3, prevTotals.m3),
        deltaRpPersen: calcDeltaPersen(totalTagihan, prevTotals.rp),
      },
      unitMetrik: {
        rataM3PerSl:
          jumlahPelanggan > 0 ? round2(pemakaianM3 / jumlahPelanggan) : 0,
        tarifEfektifPerM3:
          pemakaianM3 > 0 ? Math.round(totalTagihan / pemakaianM3) : 0,
        arpuPerSl:
          jumlahPelanggan > 0 ? Math.round(totalTagihan / jumlahPelanggan) : 0,
        jumlahNolPakai,
        jumlahLunas,
        persenLunas:
          jumlahPelanggan > 0 ? round1((jumlahLunas / jumlahPelanggan) * 100) : 0,
      },
    };
  }

  private async getFilterOptions(
    thbl: string,
    hasOfficial: boolean,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<DrdFilterOptions> {
    const cPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const dPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    if (!hasOfficial) {
      const [tarifRows, ruteRows, kelRows] = await Promise.all([
        db.execute(sql`
          SELECT DISTINCT coalesce(p.tarif_kode, 'TANPA_TARIF') AS kode, coalesce(t.nama, 'Tanpa tarif') AS nama
          FROM cater_baca_meter c
          INNER JOIN pelanggan p ON p.nolg = c.nolg
          LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
          WHERE c.thbl = ${thbl} AND ${cPwCond}
          ORDER BY kode ASC
        `),
        db.execute(sql`
          SELECT DISTINCT coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE') AS rute
          FROM cater_baca_meter c
          INNER JOIN pelanggan p ON p.nolg = c.nolg
          WHERE c.thbl = ${thbl} AND ${cPwCond}
          ORDER BY rute ASC
        `),
        db.execute(sql`
          SELECT DISTINCT coalesce(k.nama, 'Tidak diketahui') AS kelurahan
          FROM cater_baca_meter c
          INNER JOIN pelanggan p ON p.nolg = c.nolg
          LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
          WHERE c.thbl = ${thbl} AND ${cPwCond}
          ORDER BY kelurahan ASC
        `),
      ]);
      return {
        tarifList: (tarifRows as Array<Record<string, unknown>>).map((r) => ({
          kode: toString(r.kode),
          nama: toString(r.nama),
        })),
        ruteList: (ruteRows as Array<Record<string, unknown>>).map((r) =>
          toString(r.rute),
        ),
        kelurahanList: (kelRows as Array<Record<string, unknown>>).map((r) =>
          toString(r.kelurahan),
        ),
      };
    }

    const [tarifRows, ruteRows, kelRows] = await Promise.all([
      db.execute(sql`
        SELECT DISTINCT coalesce(p.tarif_kode, 'TANPA_TARIF') AS kode, coalesce(t.nama, 'Tanpa tarif') AS nama
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond}
        ORDER BY kode ASC
      `),
      db.execute(sql`
        SELECT DISTINCT coalesce(p.rute_kode, 'TANPA_RUTE') AS rute
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        WHERE d.thbl = ${thbl} AND ${dPwCond}
        ORDER BY rute ASC
      `),
      db.execute(sql`
        SELECT DISTINCT coalesce(k.nama, 'Tidak diketahui') AS kelurahan
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
        WHERE d.thbl = ${thbl} AND ${dPwCond}
        ORDER BY kelurahan ASC
      `),
    ]);

    return {
      tarifList: (tarifRows as Array<Record<string, unknown>>).map((r) => ({
        kode: toString(r.kode),
        nama: toString(r.nama),
      })),
      ruteList: (ruteRows as Array<Record<string, unknown>>).map((r) =>
        toString(r.rute),
      ),
      kelurahanList: (kelRows as Array<Record<string, unknown>>).map((r) =>
        toString(r.kelurahan),
      ),
    };
  }

  async getPageData(input: {
    pw?: string;
    scope?: WilayahScopeContext;
    thbl?: string;
    tab?: string;
    page?: string;
    pageSize?: string;
    q?: string;
    tarif?: string;
    rute?: string;
    kelurahan?: string;
    kondisi?: string;
  }): Promise<DrdPageData> {
    const effectivePws = resolveScopedWilayahList(
      input.scope,
      input.pw,
      "drd.getPageData",
    );
    const daftarPeriodeMeta = await this.getPeriodListMeta({
      scope: input.scope,
      pw: input.pw,
    });
    const periodes = daftarPeriodeMeta.map((item) => item.periode);
    const officialFirst = daftarPeriodeMeta.find(
      (item) => item.sumberData === "DRD_RESMI",
    )?.periode;

    const requestedPeriod = input.thbl?.trim();
    const periodeAktif =
      requestedPeriod && periodes.includes(requestedPeriod)
        ? requestedPeriod
        : (officialFirst ??
          periodes[0] ??
          new Date().toISOString().slice(0, 7).replace("-", ""));

    const tab = isDrdTab(input.tab) ? input.tab : "ringkasan";
    const requestedPageSize = Number.parseInt(input.pageSize ?? "100", 10);
    const ukuranHalaman = [50, 100, 200, 500, 1000].includes(requestedPageSize)
      ? requestedPageSize
      : 100;
    const pencarian = (input.q ?? "").trim().slice(0, 120);

    const [auditClosing, summaryData] = await Promise.all([
      this.getClosingAuditMeta(periodeAktif, effectivePws),
      this.getSummary(periodeAktif, effectivePws),
    ]);
    const opsiFilter = await this.getFilterOptions(
      periodeAktif,
      auditClosing.sumberData === "DRD_RESMI",
      effectivePws,
    );

    if (tab === "ringkasan") {
      return {
        periodeAktif,
        periodes,
        daftarPeriodeMeta,
        auditClosing,
        komparasiLalu: summaryData.komparasiLalu,
        unitMetrik: summaryData.unitMetrik,
        opsiFilter,
        tab,
        ringkasan: summaryData,
        kolom: [],
        baris: [],
        halaman: 1,
        ukuranHalaman,
        total: 0,
        totalHalaman: 0,
        pencarian,
      };
    }

    const filters: DrdQueryFilters = {
      q: pencarian,
      tarif: input.tarif?.trim() || undefined,
      rute: input.rute?.trim() || undefined,
      kelurahan: input.kelurahan?.trim() || undefined,
      kondisi: input.kondisi?.trim() || undefined,
    };

    const requestedPage = Math.max(
      1,
      Number.parseInt(input.page ?? "1", 10) || 1,
    );
    let rowsResult = await this.getRows({
      thbl: periodeAktif,
      sumberData: auditClosing.sumberData,
      tab,
      filters,
      page: requestedPage,
      pageSize: ukuranHalaman,
      effectivePws,
    });
    const totalHalaman = Math.ceil(rowsResult.total / ukuranHalaman);
    const halaman = Math.min(requestedPage, Math.max(1, totalHalaman));
    if (halaman !== requestedPage) {
      rowsResult = await this.getRows({
        thbl: periodeAktif,
        sumberData: auditClosing.sumberData,
        tab,
        filters,
        page: halaman,
        pageSize: ukuranHalaman,
        effectivePws,
      });
    }

    return {
      periodeAktif,
      periodes,
      daftarPeriodeMeta,
      auditClosing,
      komparasiLalu: summaryData.komparasiLalu,
      unitMetrik: summaryData.unitMetrik,
      opsiFilter,
      tab,
      ringkasan: summaryData,
      kolom: rowsResult.kolom ?? TABLE_COLUMNS[tab],
      baris: rowsResult.baris,
      barisFooter: rowsResult.barisFooter,
      halaman,
      ukuranHalaman,
      total: rowsResult.total,
      totalHalaman,
      pencarian,
    };
  }

  private async getRows(input: {
    thbl: string;
    sumberData: DrdDataSourceMode;
    tab: Exclude<DrdTab, "ringkasan">;
    filters: DrdQueryFilters;
    page: number;
    pageSize: number;
    effectivePws?: WilayahPelayananKode[] | null;
  }): Promise<{
    baris: DrdRow[];
    barisFooter?: DrdRow;
    total: number;
    kolom?: DrdColumn[];
  }> {
    const effectivePws = input.effectivePws ?? null;
    const dPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const pPwCond = buildRawSqlWilayahCondition(
      sql`p.wilayah_pelayanan_kode`,
      effectivePws,
    );
    const offset = (input.page - 1) * input.pageSize;
    const q = input.filters.q ?? "";
    const search = `%${q}%`;

    // Mode Simulasi Pra-Closing untuk tabel
    if (input.sumberData === "SIMULASI_PRA_CLOSING" && input.tab !== "cakupan") {
      return this.getSimulatedRows(
        input.thbl,
        input.tab,
        input.filters,
        offset,
        input.pageSize,
        effectivePws,
      );
    }

    if (
      input.tab === "kelurahan" ||
      input.tab === "rute" ||
      input.tab === "domestik" ||
      input.tab === "tarif" ||
      input.tab === "taa-kelurahan"
    ) {
      const data = await this.getGroupedRows(
        input.thbl,
        input.tab,
        q,
        effectivePws,
      );
      const barisFooter: DrdRow = {};
      const labelKey = TABLE_COLUMNS[input.tab][0]?.key;
      if (labelKey) barisFooter[labelKey] = "TOTAL";
      const totalSl = data.reduce((sum, row) => sum + toNumber(row.jumlahPelanggan), 0);
      const totalM3 = round2(data.reduce((sum, row) => sum + toNumber(row.pemakaianM3), 0));
      const totalRp = Math.round(data.reduce((sum, row) => sum + toNumber(row.totalTagihan), 0));
      barisFooter.jumlahPelanggan = totalSl;
      barisFooter.pemakaianM3 = totalM3;
      barisFooter.rataM3 = totalSl > 0 ? round2(totalM3 / totalSl) : 0;
      barisFooter.hargaAir = Math.round(data.reduce((sum, row) => sum + toNumber(row.hargaAir), 0));
      barisFooter.biayaTetap = Math.round(data.reduce((sum, row) => sum + toNumber(row.biayaTetap), 0));
      barisFooter.jumlahTaa = data.reduce((sum, row) => sum + toNumber(row.jumlahTaa), 0);
      barisFooter.totalTagihan = totalRp;
      barisFooter.tarifEfektif = totalM3 > 0 ? Math.round(totalRp / totalM3) : 0;
      barisFooter.pangsaPersen = data.length > 0 ? 100 : 0;

      return {
        baris: data.slice(offset, offset + input.pageSize),
        barisFooter,
        total: data.length,
      };
    }

    if (input.tab === "cakupan") {
      const coverageSearch = q
        ? sql`AND coalesce(k.nama, 'Tidak diketahui') ILIKE ${search}`
        : sql``;
      const kelScopeFilter =
        effectivePws === null
          ? sql`TRUE`
          : sql`EXISTS (
              SELECT 1
              FROM wilayah_pelayanan_kelurahan wpk
              WHERE wpk.kelurahan_kode = k.kode
                AND ${buildRawSqlWilayahCondition(sql`wpk.wilayah_pelayanan_kode`, effectivePws)}
            )`;
      const rows = await db.execute(sql`
        SELECT coalesce(k.kode, '') AS kelurahan_kode,
          coalesce(k.nama, 'Tidak diketahui') AS kelurahan,
          regexp_replace(coalesce(p.tarif_kode, 'TANPA_TARIF'), '^GOL_', '') AS tarif,
          count(d.nolg)::int AS sl,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan,
          coalesce(
            sum(CASE WHEN d.nolg IS NOT NULL THEN p.jml_penghuni ELSE 0 END),
            0
          )::int AS jiwa_terlayani,
          max(cp.jumlah_penduduk)::int AS jumlah_penduduk
        FROM kelurahan k
        LEFT JOIN pelanggan p ON p.kelurahan_kode = k.kode AND ${pPwCond}
        LEFT JOIN rekening_drd d
          ON d.nolg = p.nolg AND d.thbl = ${input.thbl} AND ${dPwCond}
        LEFT JOIN drd_cakupan_penduduk cp ON cp.kelurahan_kode = k.kode
        WHERE ${kelScopeFilter} ${coverageSearch}
        GROUP BY
          coalesce(k.kode, ''),
          coalesce(k.nama, 'Tidak diketahui'),
          regexp_replace(coalesce(p.tarif_kode, 'TANPA_TARIF'), '^GOL_', '')
        ORDER BY kelurahan, tarif
      `);
      const grouped = new Map<string, DrdRow>();
      for (const rawRow of rows as Array<Record<string, unknown>>) {
        const kelurahanKode = toString(rawRow.kelurahan_kode);
        const kelurahan = toString(rawRow.kelurahan);
        const tarif = toString(rawRow.tarif).trim().toUpperCase();
        const row = grouped.get(kelurahanKode) ?? {
          kelurahanKode,
          kelurahan,
          total_sl: 0,
          total_m3: 0,
          total_drd: 0,
          jumlahPenduduk:
            rawRow.jumlah_penduduk == null
              ? null
              : toNumber(rawRow.jumlah_penduduk),
          jiwaTerlayani: 0,
        };
        const sl = toNumber(rawRow.sl);
        const pemakaianM3 = toNumber(rawRow.pemakaian_m3);
        const totalTagihan = toNumber(rawRow.total_tagihan);
        const jiwaTerlayani = toNumber(rawRow.jiwa_terlayani);

        row.total_sl = toNumber(row.total_sl) + sl;
        row.total_m3 = toNumber(row.total_m3) + pemakaianM3;
        row.total_drd = toNumber(row.total_drd) + totalTagihan;
        if ((COVERAGE_TARIFFS as readonly string[]).includes(tarif)) {
          row[`tarif_${tarif}_sl`] = toNumber(row[`tarif_${tarif}_sl`]) + sl;
          row[`tarif_${tarif}_m3`] =
            toNumber(row[`tarif_${tarif}_m3`]) + pemakaianM3;
          row[`tarif_${tarif}_drd`] =
            toNumber(row[`tarif_${tarif}_drd`]) + totalTagihan;
        }
        if (
          (COVERAGE_TECHNICAL_TARIFFS as readonly string[]).includes(tarif)
        ) {
          row[`teknis_${tarif}`] = jiwaTerlayani;
          row.jiwaTerlayani = toNumber(row.jiwaTerlayani) + jiwaTerlayani;
        }
        grouped.set(kelurahanKode, row);
      }

      const columns: DrdColumn[] = [
        { key: "kelurahan", label: "Kelurahan", format: "text" },
        ...COVERAGE_TARIFFS.map((tarif) => ({
          key: `tarif_${tarif}`,
          label: tarif,
        })).flatMap((group) => [
          {
            key: `${group.key}_sl`,
            label: "SL",
            format: "number" as const,
            group: group.label,
          },
          {
            key: `${group.key}_m3`,
            label: "M3",
            format: "number" as const,
            group: group.label,
          },
          {
            key: `${group.key}_drd`,
            label: "DRD",
            format: "currency" as const,
            group: group.label,
          },
        ]),
        ...[
          {
            key: "total",
            label: "TOTAL",
          },
        ].flatMap((group) => [
          {
            key: `${group.key}_sl`,
            label: "SL",
            format: "number" as const,
            group: group.label,
          },
          {
            key: `${group.key}_m3`,
            label: "M3",
            format: "number" as const,
            group: group.label,
          },
          {
            key: `${group.key}_drd`,
            label: "DRD",
            format: "currency" as const,
            group: group.label,
          },
        ]),
        ...COVERAGE_TECHNICAL_TARIFFS.map((tarif) => ({
          key: `teknis_${tarif}`,
          label: tarif,
          format: "number" as const,
          group: "CAKUPAN PELAYANAN TEKNIS",
        })),
        {
          key: "jiwaTerlayani",
          label: "Total Jiwa Terlayani",
          format: "number",
          group: "CAKUPAN PELAYANAN TEKNIS",
        },
        {
          key: "jumlahPenduduk",
          label: "Jumlah Penduduk",
          format: "number",
          group: "CAKUPAN PELAYANAN TEKNIS",
        },
        {
          key: "persentaseCakupan",
          label: "% Cakupan Pelayanan",
          format: "percent",
          group: "CAKUPAN PELAYANAN TEKNIS",
        },
      ];

      const filtered = Array.from(grouped.values()).map((row) => {
        for (const tarif of COVERAGE_TARIFFS) {
          row[`tarif_${tarif}_sl`] ??= 0;
          row[`tarif_${tarif}_m3`] ??= 0;
          row[`tarif_${tarif}_drd`] ??= 0;
        }
        for (const tarif of COVERAGE_TECHNICAL_TARIFFS) {
          row[`teknis_${tarif}`] ??= 0;
        }
        row.persentaseCakupan =
          typeof row.jumlahPenduduk === "number" && row.jumlahPenduduk > 0
            ? Math.round(
                (toNumber(row.jiwaTerlayani) / row.jumlahPenduduk) * 10000,
              ) / 100
            : null;
        return row;
      });
      const barisFooter: DrdRow = { kelurahan: "TOTAL" };
      for (const column of columns) {
        if (column.key === "kelurahan" || column.key === "jumlahPenduduk") {
          continue;
        }
        barisFooter[column.key] = filtered.reduce(
          (sum, row) => sum + toNumber(row[column.key]),
          0,
        );
      }
      const populationValues = filtered
        .map((row) => row.jumlahPenduduk)
        .filter((value): value is number => typeof value === "number");
      barisFooter.jumlahPenduduk =
        populationValues.length > 0
          ? populationValues.reduce((sum, value) => sum + value, 0)
          : null;
      barisFooter.persentaseCakupan =
        toNumber(barisFooter.jumlahPenduduk) > 0
          ? Math.round(
              (toNumber(barisFooter.jiwaTerlayani) /
                toNumber(barisFooter.jumlahPenduduk)) *
                10000,
            ) / 100
          : null;
      return {
        baris: filtered.slice(offset, offset + input.pageSize),
        total: filtered.length,
        barisFooter,
        kolom: columns,
      };
    }

    const taaOnly = input.tab === "taa";
    const whereTaa = taaOnly ? sql`AND ${TAA_CONDITION}` : sql``;
    const whereSearch = q
      ? sql`AND concat_ws(' ', d.nolg, p.nama, p.alamat, p.rute_kode, t.nama, k.nama, c.ket_catat) ILIKE ${search}`
      : sql``;
    const whereTarif =
      input.filters.tarif && input.filters.tarif !== "SEMUA"
        ? sql`AND coalesce(p.tarif_kode, 'TANPA_TARIF') = ${input.filters.tarif}`
        : sql``;
    const whereRute =
      input.filters.rute && input.filters.rute !== "SEMUA"
        ? sql`AND coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE') = ${input.filters.rute}`
        : sql``;
    const whereKel =
      input.filters.kelurahan && input.filters.kelurahan !== "SEMUA"
        ? sql`AND coalesce(k.nama, 'Tidak diketahui') = ${input.filters.kelurahan}`
        : sql``;
    const whereKondisi =
      input.filters.kondisi === "TAA"
        ? sql`AND ${TAA_CONDITION}`
        : input.filters.kondisi === "NOL_PAKAI"
          ? sql`AND coalesce(d.pakai_m3, 0) <= 0`
          : input.filters.kondisi === "NORMAL"
            ? sql`AND coalesce(d.pakai_m3, 0) > 0 AND NOT (${TAA_CONDITION})`
            : sql``;

    const lateral = sql`
      LEFT JOIN LATERAL (
        SELECT c.*
        FROM cater_baca_meter c
        WHERE c.thbl = d.thbl AND c.nolg = d.nolg
        ORDER BY c.updated_at DESC, c.created_at DESC
        LIMIT 1
      ) c ON true
    `;
    const from = sql`
      FROM rekening_drd d
      LEFT JOIN pelanggan p ON p.nolg = d.nolg
      LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
      LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
      ${lateral}
      LEFT JOIN master_kondisi_catat t_kondisi ON t_kondisi.kode_tmss = c.tmss
      WHERE d.thbl = ${input.thbl}
        AND ${dPwCond}
        ${whereTaa}
        ${whereSearch}
        ${whereTarif}
        ${whereRute}
        ${whereKel}
        ${whereKondisi}
    `;
    const [countRaw, rowsRaw] = await Promise.all([
      db.execute(sql`
        SELECT count(*)::int AS total,
          coalesce(sum(d.pakai_m3), 0)::float AS total_pemakaian_m3,
          coalesce(sum(d.jml_harga_air), 0)::float AS total_harga_air,
          coalesce(sum(d.bea_beban), 0)::float AS total_bea_beban,
          coalesce(sum(d.bea_admin), 0)::float AS total_bea_admin,
          coalesce(sum(d.air_kotor), 0)::float AS total_air_kotor,
          coalesce(sum(d.lain_lain), 0)::float AS total_lain_lain,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan
        ${from}
      `),
      db.execute(sql`
        SELECT d.nolg AS nomor_langganan, p.nama, p.alamat,
          coalesce(c.rute_kode, p.rute_kode, '—') AS rute_kode,
          coalesce(p.tarif_kode, 'Tanpa tarif') AS tarif,
          coalesce(t.nama, 'Tanpa tarif') AS nama_tarif,
          coalesce(k.nama, 'Tidak diketahui') AS kelurahan,
          coalesce(c.ket_catat, t_kondisi.nama, 'Normal') AS kondisi,
          c.stml::float AS stand_lalu,
          c.stma::float AS stand_akhir,
          coalesce(d.pakai_m3, 0)::float AS pemakaian_m3,
          coalesce(d.blok_m3, 1)::int AS blok_m3,
          coalesce(d.jml_harga_air, 0)::float AS harga_air,
          coalesce(d.bea_beban, 0)::float AS bea_beban,
          coalesce(d.bea_admin, 0)::float AS bea_admin,
          coalesce(d.air_kotor, 0)::float AS air_kotor,
          coalesce(d.lain_lain, 0)::float AS lain_lain,
          coalesce(d.total_tagihan, 0)::float AS total_tagihan
        ${from}
        ORDER BY d.nolg ASC
        LIMIT ${input.pageSize} OFFSET ${offset}
      `),
    ]);

    const aggregate = (countRaw[0] ?? {}) as Record<string, unknown>;
    const barisFooter: DrdRow = {};
    const labelKey = TABLE_COLUMNS[input.tab][0]?.key;
    if (labelKey) barisFooter[labelKey] = "TOTAL";
    barisFooter.jumlahPelanggan = toNumber(aggregate.total);
    barisFooter.pemakaianM3 = toNumber(aggregate.total_pemakaian_m3);
    barisFooter.hargaAir = toNumber(aggregate.total_harga_air);
    barisFooter.beaBeban = toNumber(aggregate.total_bea_beban);
    barisFooter.beaAdmin = toNumber(aggregate.total_bea_admin);
    barisFooter.airKotor = toNumber(aggregate.total_air_kotor);
    barisFooter.lainLain = toNumber(aggregate.total_lain_lain);
    barisFooter.totalTagihan = toNumber(aggregate.total_tagihan);
    return {
      total: toNumber(aggregate.total),
      barisFooter,
      baris: (rowsRaw as Array<Record<string, unknown>>).map((row) => {
        const kondisi = toString(row.kondisi);
        const kondisiKey = kondisi.trim().toUpperCase().replace(/[\s-]+/g, "_");
        return {
          nomorLangganan: toString(row.nomor_langganan),
          nama: toString(row.nama),
          alamat: toString(row.alamat),
          ruteKode: toString(row.rute_kode, "—"),
          tarif: toString(row.tarif),
          namaTarif: toString(row.nama_tarif),
          kelurahan: toString(row.kelurahan),
          kondisi: kondisiKey === "TIDAK_ADA_AIR" ? "Tidak ada air" : kondisi,
          standLalu: row.stand_lalu == null ? null : toNumber(row.stand_lalu),
          standAkhir: row.stand_akhir == null ? null : toNumber(row.stand_akhir),
          pemakaianM3: toNumber(row.pemakaian_m3),
          blokM3: toNumber(row.blok_m3) || tentukanBlok(toNumber(row.pemakaian_m3)),
          hargaAir: toNumber(row.harga_air),
          beaBeban: toNumber(row.bea_beban),
          beaAdmin: toNumber(row.bea_admin),
          airKotor: toNumber(row.air_kotor),
          lainLain: toNumber(row.lain_lain),
          totalTagihan: toNumber(row.total_tagihan),
        };
      }),
    };
  }

  private async getSimulatedRows(
    thbl: string,
    tab: Exclude<DrdTab, "ringkasan" | "cakupan">,
    filters: DrdQueryFilters,
    offset: number,
    pageSize: number,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<{ baris: DrdRow[]; barisFooter?: DrdRow; total: number }> {
    const sim = await this.buildSimulatedLedger(thbl, effectivePws);
    const prevTotals = await this.getPeriodTotalsQuick(
      computePrevPeriode(thbl),
      effectivePws,
    );
    const q = (filters.q ?? "").trim().toLowerCase();

    if (
      tab === "kelurahan" ||
      tab === "rute" ||
      tab === "tarif" ||
      tab === "domestik" ||
      tab === "taa-kelurahan"
    ) {
      const source =
        tab === "domestik"
          ? sim.filter((r) =>
              (DOMESTIC_TARIFFS as readonly string[]).includes(
                r.tarifKode.replace(/^GOL_/, ""),
              ),
            )
          : tab === "taa-kelurahan"
            ? sim.filter((r) => r.isTaa)
            : sim;

      const grandRp = source.reduce((s, r) => s + r.totalTagihan, 0);
      const map = new Map<string, DrdRow>();

      for (const r of source) {
        const key =
          tab === "tarif" || tab === "domestik"
            ? r.tarifKode
            : tab === "rute"
              ? r.ruteKode
              : r.kelurahanNama;
        if (q && !`${key} ${r.tarifNama} ${r.seksiNama} ${r.petugasNama}`.toLowerCase().includes(q)) {
          continue;
        }
        const curr: DrdRow = map.get(key) ?? {
          ...(tab === "tarif" || tab === "domestik"
            ? { tarif: r.tarifKode, namaTarif: r.tarifNama }
            : tab === "rute"
              ? {
                  ruteKode: r.ruteKode,
                  seksiNama: r.seksiNama,
                  petugasNama: r.petugasNama,
                  jumlahTaa: 0,
                }
              : { kelurahan: r.kelurahanNama }),
          jumlahPelanggan: 0,
          pemakaianM3: 0,
          hargaAir: 0,
          biayaTetap: 0,
          totalTagihan: 0,
        };
        curr.jumlahPelanggan = toNumber(curr.jumlahPelanggan) + 1;
        curr.pemakaianM3 = round2(toNumber(curr.pemakaianM3) + r.pakaiM3);
        curr.hargaAir = Math.round(toNumber(curr.hargaAir) + r.hargaAir);
        curr.biayaTetap = Math.round(
          toNumber(curr.biayaTetap) + r.beaBeban + r.beaAdmin + r.airKotor + r.lainLain,
        );
        curr.totalTagihan = Math.round(toNumber(curr.totalTagihan) + r.totalTagihan);
        if (tab === "rute" && r.isTaa) {
          curr.jumlahTaa = toNumber(curr.jumlahTaa) + 1;
        }
        map.set(key, curr);
      }

      const list: DrdRow[] = Array.from(map.values())
        .map((row): DrdRow => {
          const sl = toNumber(row.jumlahPelanggan);
          const m3 = toNumber(row.pemakaianM3);
          const rp = toNumber(row.totalTagihan);
          const kode = toString(row.tarif);
          const rpLalu = kode ? (prevTotals.byTarifRp.get(kode) ?? 0) : 0;
          return {
            ...row,
            rataM3: sl > 0 ? round2(m3 / sl) : 0,
            tarifEfektif: m3 > 0 ? Math.round(rp / m3) : 0,
            pangsaPersen: grandRp > 0 ? round1((rp / grandRp) * 100) : 0,
            deltaRpPersen: kode ? calcDeltaPersen(rp, rpLalu) : null,
          };
        })
        .sort((a, b) => toNumber(b.totalTagihan) - toNumber(a.totalTagihan));

      const barisFooter: DrdRow = {};
      const labelKey = TABLE_COLUMNS[tab][0]?.key;
      if (labelKey) barisFooter[labelKey] = "TOTAL";
      barisFooter.jumlahPelanggan = list.reduce((s, r) => s + toNumber(r.jumlahPelanggan), 0);
      barisFooter.pemakaianM3 = round2(list.reduce((s, r) => s + toNumber(r.pemakaianM3), 0));
      barisFooter.hargaAir = list.reduce((s, r) => s + toNumber(r.hargaAir), 0);
      barisFooter.biayaTetap = list.reduce((s, r) => s + toNumber(r.biayaTetap), 0);
      barisFooter.totalTagihan = list.reduce((s, r) => s + toNumber(r.totalTagihan), 0);
      barisFooter.pangsaPersen = list.length > 0 ? 100 : 0;

      return {
        baris: list.slice(offset, offset + pageSize),
        barisFooter,
        total: list.length,
      };
    }

    const filtered = sim.filter((r) => {
      if (tab === "taa" && !r.isTaa) return false;
      if (filters.tarif && filters.tarif !== "SEMUA" && r.tarifKode !== filters.tarif) {
        return false;
      }
      if (filters.rute && filters.rute !== "SEMUA" && r.ruteKode !== filters.rute) {
        return false;
      }
      if (
        filters.kelurahan &&
        filters.kelurahan !== "SEMUA" &&
        r.kelurahanNama !== filters.kelurahan
      ) {
        return false;
      }
      if (filters.kondisi === "TAA" && !r.isTaa) return false;
      if (filters.kondisi === "NOL_PAKAI" && r.pakaiM3 > 0) return false;
      if (filters.kondisi === "NORMAL" && (r.pakaiM3 <= 0 || r.isTaa)) return false;
      if (
        q &&
        !`${r.nolg} ${r.nama} ${r.alamat} ${r.ruteKode} ${r.kelurahanNama} ${r.tarifKode} ${r.kondisi}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    const barisFooter: DrdRow = {
      nomorLangganan: "TOTAL",
      jumlahPelanggan: filtered.length,
      pemakaianM3: round2(filtered.reduce((s, r) => s + r.pakaiM3, 0)),
      hargaAir: Math.round(filtered.reduce((s, r) => s + r.hargaAir, 0)),
      beaBeban: Math.round(filtered.reduce((s, r) => s + r.beaBeban, 0)),
      beaAdmin: Math.round(filtered.reduce((s, r) => s + r.beaAdmin, 0)),
      airKotor: Math.round(filtered.reduce((s, r) => s + r.airKotor, 0)),
      lainLain: Math.round(filtered.reduce((s, r) => s + r.lainLain, 0)),
      totalTagihan: Math.round(filtered.reduce((s, r) => s + r.totalTagihan, 0)),
    };

    return {
      total: filtered.length,
      barisFooter,
      baris: filtered.slice(offset, offset + pageSize).map((r) => ({
        nomorLangganan: r.nolg,
        nama: r.nama,
        alamat: r.alamat,
        ruteKode: r.ruteKode,
        tarif: r.tarifKode,
        namaTarif: r.tarifNama,
        kelurahan: r.kelurahanNama,
        kondisi: r.kondisi,
        standLalu: r.standLalu,
        standAkhir: r.standAkhir,
        pemakaianM3: r.pakaiM3,
        blokM3: r.blokM3,
        hargaAir: r.hargaAir,
        beaBeban: r.beaBeban,
        beaAdmin: r.beaAdmin,
        airKotor: r.airKotor,
        lainLain: r.lainLain,
        totalTagihan: r.totalTagihan,
      })),
    };
  }

  private async getGroupedRows(
    thbl: string,
    tab: "kelurahan" | "rute" | "domestik" | "tarif" | "taa-kelurahan",
    q: string,
    effectivePws: WilayahPelayananKode[] | null = null,
  ): Promise<DrdRow[]> {
    const dPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const search = `%${q}%`;

    if (tab === "rute") {
      const filterRute = q
        ? sql`AND concat_ws(' ', coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE'), rc.seksi_nama, pt.nama) ILIKE ${search}`
        : sql``;
      const rows = await db.execute(sql`
        SELECT
          coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE') AS rute_kode,
          coalesce(max(rc.seksi_nama), '—') AS seksi_nama,
          coalesce(max(pt.nama), max(c.petugas_id), '—') AS petugas_nama,
          count(*)::int AS jumlah_pelanggan,
          coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
          coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan,
          count(*) FILTER (WHERE ${TAA_CONDITION})::int AS jumlah_taa
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN LATERAL (
          SELECT c_in.rute_kode, c_in.petugas_id, c_in.ket_catat, c_in.tmss, c_in.alasan_taksir
          FROM cater_baca_meter c_in
          WHERE c_in.thbl = d.thbl AND c_in.nolg = d.nolg
          ORDER BY c_in.updated_at DESC, c_in.created_at DESC
          LIMIT 1
        ) c ON true
        LEFT JOIN rute_cater rc ON rc.kode = coalesce(c.rute_kode, p.rute_kode)
        LEFT JOIN petugas_cater pt ON pt.id = coalesce(c.petugas_id, rc.pencatat_default)
        WHERE d.thbl = ${thbl} AND ${dPwCond} ${filterRute}
        GROUP BY coalesce(c.rute_kode, p.rute_kode, 'TANPA_RUTE')
        ORDER BY total_tagihan DESC
      `);
      const parsed = rows as Array<Record<string, unknown>>;
      const grandRp = parsed.reduce((s, r) => s + toNumber(r.total_tagihan), 0);
      return parsed.map((r) => {
        const sl = toNumber(r.jumlah_pelanggan);
        const m3 = toNumber(r.pemakaian_m3);
        const rp = toNumber(r.total_tagihan);
        return {
          ruteKode: toString(r.rute_kode),
          seksiNama: toString(r.seksi_nama),
          petugasNama: toString(r.petugas_nama),
          jumlahPelanggan: sl,
          pemakaianM3: m3,
          rataM3: sl > 0 ? round2(m3 / sl) : 0,
          jumlahTaa: toNumber(r.jumlah_taa),
          totalTagihan: rp,
          pangsaPersen: grandRp > 0 ? round1((rp / grandRp) * 100) : 0,
        };
      });
    }

    const prevTotals =
      tab === "tarif" || tab === "domestik"
        ? await this.getPeriodTotalsQuick(computePrevPeriode(thbl), effectivePws)
        : null;

    const filterSearch = q
      ? tab === "kelurahan" || tab === "taa-kelurahan"
        ? sql`AND coalesce(k.nama, 'Tidak diketahui') ILIKE ${search}`
        : sql`AND concat_ws(' ', p.tarif_kode, t.nama) ILIKE ${search}`
      : sql``;
    const domesticFilter =
      tab === "domestik"
        ? sql`AND regexp_replace(p.tarif_kode, '^GOL_', '') IN (${sql.join(DOMESTIC_TARIFFS.map((code) => sql`${code}`), sql`, `)})`
        : sql``;
    const taaFilter = tab === "taa-kelurahan" ? sql`AND ${TAA_CONDITION}` : sql``;
    const groupByTariff = tab === "tarif" || tab === "domestik";
    const rows = await db.execute(sql`
      SELECT
        ${
          groupByTariff
            ? sql`coalesce(p.tarif_kode, 'TANPA_TARIF') AS tarif,
                coalesce(t.nama, 'Tanpa tarif') AS nama_tarif`
            : sql`coalesce(k.nama, 'Tidak diketahui') AS kelurahan`
        }
        , count(*)::int AS jumlah_pelanggan,
        coalesce(sum(d.pakai_m3), 0)::float AS pemakaian_m3,
        coalesce(sum(d.jml_harga_air), 0)::float AS harga_air,
        coalesce(sum(d.bea_beban + d.bea_admin + d.air_kotor + d.lain_lain), 0)::float AS biaya_tetap,
        coalesce(sum(d.total_tagihan), 0)::float AS total_tagihan
      FROM rekening_drd d
      LEFT JOIN pelanggan p ON p.nolg = d.nolg
      LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
      LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
      LEFT JOIN LATERAL (
        SELECT c.ket_catat, c.tmss, c.alasan_taksir
        FROM cater_baca_meter c
        WHERE c.thbl = d.thbl AND c.nolg = d.nolg
        ORDER BY c.updated_at DESC, c.created_at DESC
        LIMIT 1
      ) c ON true
      WHERE d.thbl = ${thbl} AND ${dPwCond} ${domesticFilter} ${taaFilter} ${filterSearch}
      GROUP BY ${
        groupByTariff
          ? sql`coalesce(p.tarif_kode, 'TANPA_TARIF'), coalesce(t.nama, 'Tanpa tarif')`
          : sql`coalesce(k.nama, 'Tidak diketahui')`
      }
      ORDER BY ${
        tab === "kelurahan"
          ? sql`total_tagihan DESC`
          : tab === "taa-kelurahan"
            ? sql`jumlah_pelanggan DESC`
            : tab === "tarif"
              ? sql`total_tagihan DESC`
              : sql`tarif ASC`
      }
    `);
    const parsed = rows as Array<Record<string, unknown>>;
    const grandRp = parsed.reduce((s, r) => s + toNumber(r.total_tagihan), 0);

    return parsed.map((row) => {
      const sl = toNumber(row.jumlah_pelanggan);
      const m3 = toNumber(row.pemakaian_m3);
      const rp = toNumber(row.total_tagihan);
      const tarifKode = toString(row.tarif);
      const rpLalu =
        prevTotals && tarifKode ? (prevTotals.byTarifRp.get(tarifKode) ?? 0) : 0;

      return {
        ...(groupByTariff
          ? {
              tarif: tarifKode,
              namaTarif: toString(row.nama_tarif),
            }
          : { kelurahan: toString(row.kelurahan) }),
        jumlahPelanggan: sl,
        pemakaianM3: m3,
        rataM3: sl > 0 ? round2(m3 / sl) : 0,
        hargaAir: toNumber(row.harga_air),
        biayaTetap: toNumber(row.biaya_tetap),
        totalTagihan: rp,
        tarifEfektif: m3 > 0 ? Math.round(rp / m3) : 0,
        pangsaPersen: grandRp > 0 ? round1((rp / grandRp) * 100) : 0,
        deltaRpPersen: groupByTariff ? calcDeltaPersen(rp, rpLalu) : null,
      };
    });
  }

  /**
   * Mengambil rincian struk resmi lembar rekening pelanggan (termasuk kalkulasi Blok 1–4,
   * foto meter, status pembayaran/tunggakan, dan histori singkat 6 bulan).
   */
  async getRekeningDetail(
    thbl: string,
    nolgInput: string,
    options?: DrdScopeOptions,
  ): Promise<DrdRekeningDetail> {
    const cleanNolg = nolgInput.trim();
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      "drd.getRekeningDetail",
    );

    const [custPwRow] = (await db.execute(sql`
      SELECT
        coalesce(
          (SELECT d.wilayah_pelayanan_kode FROM rekening_drd d WHERE d.thbl = ${thbl} AND d.nolg = ${cleanNolg} LIMIT 1),
          (SELECT c.wilayah_pelayanan_kode FROM cater_baca_meter c WHERE c.thbl = ${thbl} AND c.nolg = ${cleanNolg} LIMIT 1),
          (SELECT p.wilayah_pelayanan_kode FROM pelanggan p WHERE p.nolg = ${cleanNolg} LIMIT 1)
        ) AS pw
    `)) as unknown as Array<{ pw: string | null }>;

    assertScopedRecordAccess(
      options?.scope,
      custPwRow?.pw,
      "Lembar rekening DRD",
      "drd.getRekeningDetail",
    );
    assertRecordWithinWilayahFilter(
      effectivePws,
      custPwRow?.pw,
      "Lembar rekening DRD",
    );

    const audit = await this.getClosingAuditMeta(thbl, effectivePws);

    const historyPwCond = buildRawSqlWilayahCondition(
      sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
      effectivePws,
    );
    const historyRaw = await db.execute(sql`
      SELECT d.thbl, coalesce(d.pakai_m3, 0)::float AS pakai_m3, coalesce(d.total_tagihan, 0)::float AS total_tagihan
      FROM rekening_drd d
      LEFT JOIN pelanggan p ON p.nolg = d.nolg
      WHERE d.nolg = ${cleanNolg} AND d.thbl <= ${thbl} AND ${historyPwCond}
      ORDER BY d.thbl DESC
      LIMIT 6
    `);
    const riwayatSingkat = (historyRaw as Array<Record<string, unknown>>)
      .map((r) => ({
        thbl: toString(r.thbl),
        pakaiM3: toNumber(r.pakai_m3),
        totalTagihan: toNumber(r.total_tagihan),
      }))
      .reverse();

    if (audit.sumberData === "SIMULASI_PRA_CLOSING") {
      const sim = await this.buildSimulatedLedger(thbl, effectivePws);
      const found = sim.find((r) => r.nolg === cleanNolg);
      if (!found) {
        throw new Error(`Rekening ${cleanNolg} pada periode ${thbl} tidak ditemukan.`);
      }
      return {
        periode: thbl,
        sumberData: "SIMULASI_PRA_CLOSING",
        statusBuku: audit.statusBuku,
        tanggalJatuhTempo: audit.tanggalJatuhTempo,
        nolg: found.nolg,
        nama: found.nama,
        alamat: found.alamat,
        rt: found.rt,
        rw: found.rw,
        kelurahan: found.kelurahanNama,
        kecamatan: found.kecamatanNama,
        ruteKode: found.ruteKode,
        noUrutRute: found.noUrutRute,
        tarifKode: found.tarifKode,
        tarifNama: found.tarifNama,
        noMeter: found.noMeter,
        ukuranMeter: found.ukuranMeter,
        merkMeter: found.merkMeter,
        statusPelanggan: found.statusPelanggan,
        standLalu: found.standLalu,
        standAkhir: found.standAkhir,
        pakaiM3: found.pakaiM3,
        blokM3: found.blokM3,
        kondisi: found.kondisi,
        alasanTaksir: found.alasanTaksir,
        sumberCatat: found.sumberCatat,
        petugasId: found.petugasId,
        tglCatat: found.tglCatat,
        statusVerifikasi: found.statusVerifikasi,
        fotoMeterUrl: found.fotoMeterUrl,
        fotoSegelUrl: found.fotoSegelUrl,
        fotoRumahUrl: found.fotoRumahUrl,
        rincianBlok: found.rincianBlok,
        hargaAir: found.hargaAir,
        beaBeban: found.beaBeban,
        beaAdmin: found.beaAdmin,
        airKotor: found.airKotor,
        lainLain: found.lainLain,
        totalTagihan: found.totalTagihan,
        statusLunas: false,
        jmlRekNunggak: 0,
        tagNunggak: 0,
        riwayatSingkat,
      };
    }

    const [detailRows, tariffCtx] = await Promise.all([
      db.execute(sql`
        SELECT
          d.nolg,
          coalesce(d.pakai_m3, 0)::float AS pakai_m3,
          coalesce(d.blok_m3, 1)::int AS blok_m3,
          d.rincian_blok,
          coalesce(d.jml_harga_air, 0)::float AS harga_air,
          coalesce(d.bea_beban, 0)::float AS bea_beban,
          coalesce(d.bea_admin, 0)::float AS bea_admin,
          coalesce(d.air_kotor, 0)::float AS air_kotor,
          coalesce(d.lain_lain, 0)::float AS lain_lain,
          coalesce(d.total_tagihan, 0)::float AS total_tagihan,
          coalesce(d.status_lunas, false) AS status_lunas,
          coalesce(d.jml_rek_nunggak, 0)::int AS jml_rek_nunggak,
          coalesce(d.tag_nunggak, 0)::float AS tag_nunggak,
          coalesce(p.nama, 'Pelanggan') AS nama,
          coalesce(p.alamat, '—') AS alamat,
          p.rt,
          p.rw,
          coalesce(k.nama, 'Tidak diketahui') AS kelurahan_nama,
          coalesce(kec.nama, 'Tidak diketahui') AS kecamatan_nama,
          coalesce(c.rute_kode, p.rute_kode, '—') AS rute_kode,
          coalesce(p.no_urut_rute, 0)::int AS no_urut_rute,
          coalesce(p.tarif_kode, 'TANPA_TARIF') AS tarif_kode,
          coalesce(t.nama, 'Tanpa tarif') AS tarif_nama,
          p.no_meter,
          coalesce(p.ukuran_meter, '1/2') AS ukuran_meter,
          p.merk_meter,
          coalesce(p.status, 'PELANGGAN AKTIF') AS status_pelanggan,
          c.stml::float AS stand_lalu,
          c.stma::float AS stand_akhir,
          coalesce(c.ket_catat, mk.nama, 'Normal') AS kondisi,
          c.alasan_taksir,
          c.sumber_catat,
          c.petugas_id,
          c.tgl_catat,
          c.status_verifikasi,
          c.foto_meter_url,
          c.foto_segel_url,
          c.foto_rumah_url
        FROM rekening_drd d
        LEFT JOIN pelanggan p ON p.nolg = d.nolg
        LEFT JOIN golongan_tarif t ON t.kode = p.tarif_kode
        LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
        LEFT JOIN kecamatan kec ON kec.kode = k.kecamatan_kode
        LEFT JOIN LATERAL (
          SELECT c_in.*
          FROM cater_baca_meter c_in
          WHERE c_in.thbl = d.thbl AND c_in.nolg = d.nolg
          ORDER BY c_in.updated_at DESC, c_in.created_at DESC
          LIMIT 1
        ) c ON true
        LEFT JOIN master_kondisi_catat mk ON mk.kode_tmss = c.tmss
        WHERE d.thbl = ${thbl}
          AND d.nolg = ${cleanNolg}
          AND ${buildRawSqlWilayahCondition(
            sql`coalesce(d.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
            effectivePws,
          )}
        LIMIT 1
      `),
      this.loadTariffContext(thbl),
    ]);

    const row = detailRows[0] as Record<string, unknown> | undefined;
    if (!row) {
      throw new Error(`Rekening ${cleanNolg} pada periode ${thbl} tidak ditemukan.`);
    }

    const pakaiM3 = Math.max(0, toNumber(row.pakai_m3));
    const tarifKode = toString(row.tarif_kode, "TANPA_TARIF");
    let rincianBlok: RincianBlokSnapshotItem[] = [];
    if (Array.isArray(row.rincian_blok) && row.rincian_blok.length > 0) {
      rincianBlok = row.rincian_blok as RincianBlokSnapshotItem[];
    } else if (pakaiM3 > 0) {
      const blokList = tariffCtx.blokPerTarif.get(tarifKode) ?? [];
      if (blokList.length > 0) {
        rincianBlok = hitungRincianHargaAir(pakaiM3, blokList).rincian;
      }
    }

    return {
      periode: thbl,
      sumberData: "DRD_RESMI",
      statusBuku: audit.statusBuku,
      tanggalJatuhTempo: audit.tanggalJatuhTempo,
      nolg: toString(row.nolg),
      nama: toString(row.nama),
      alamat: toString(row.alamat),
      rt: row.rt == null ? null : toString(row.rt),
      rw: row.rw == null ? null : toString(row.rw),
      kelurahan: toString(row.kelurahan_nama),
      kecamatan: toString(row.kecamatan_nama),
      ruteKode: toString(row.rute_kode),
      noUrutRute: toNumber(row.no_urut_rute),
      tarifKode,
      tarifNama: toString(row.tarif_nama),
      noMeter: row.no_meter == null ? null : toString(row.no_meter),
      ukuranMeter: toString(row.ukuran_meter, "1/2"),
      merkMeter: row.merk_meter == null ? null : toString(row.merk_meter),
      statusPelanggan: toString(row.status_pelanggan),
      standLalu: row.stand_lalu == null ? null : toNumber(row.stand_lalu),
      standAkhir: row.stand_akhir == null ? null : toNumber(row.stand_akhir),
      pakaiM3,
      blokM3: toNumber(row.blok_m3) || tentukanBlok(pakaiM3),
      kondisi: toString(row.kondisi, "Normal"),
      alasanTaksir: row.alasan_taksir == null ? null : toString(row.alasan_taksir),
      sumberCatat: row.sumber_catat == null ? null : toString(row.sumber_catat),
      petugasId: row.petugas_id == null ? null : toString(row.petugas_id),
      tglCatat:
        row.tgl_catat instanceof Date
          ? row.tgl_catat.toISOString()
          : row.tgl_catat == null
            ? null
            : toString(row.tgl_catat),
      statusVerifikasi:
        row.status_verifikasi == null ? null : toString(row.status_verifikasi),
      fotoMeterUrl:
        row.foto_meter_url == null ? null : toString(row.foto_meter_url),
      fotoSegelUrl:
        row.foto_segel_url == null ? null : toString(row.foto_segel_url),
      fotoRumahUrl:
        row.foto_rumah_url == null ? null : toString(row.foto_rumah_url),
      rincianBlok,
      hargaAir: toNumber(row.harga_air),
      beaBeban: toNumber(row.bea_beban),
      beaAdmin: toNumber(row.bea_admin),
      airKotor: toNumber(row.air_kotor),
      lainLain: toNumber(row.lain_lain),
      totalTagihan: toNumber(row.total_tagihan),
      statusLunas: Boolean(row.status_lunas),
      jmlRekNunggak: toNumber(row.jml_rek_nunggak),
      tagNunggak: toNumber(row.tag_nunggak),
      riwayatSingkat,
    };
  }

  /**
   * Mengekspor SELURUH baris tanpa terpotong paginasi (hingga 100.000 SL per periode)
   * baik untuk satu tab terfilter maupun Buku Kerja Multi-Sheet Excel (.xlsx).
   */
  async getExportData(input: {
    pw?: string;
    scope?: WilayahScopeContext;
    thbl?: string;
    mode?: "tab" | "workbook";
    tab?: string;
    q?: string;
    tarif?: string;
    rute?: string;
    kelurahan?: string;
    kondisi?: string;
  }): Promise<
    | {
        mode: "tab";
        periode: string;
        tab: Exclude<DrdTab, "ringkasan">;
        kolom: DrdColumn[];
        baris: DrdRow[];
      }
    | ({ mode: "workbook" } & DrdWorkbookExportData)
  > {
    const effectivePws = resolveScopedWilayahList(
      input.scope,
      input.pw,
      "drd.getExportData",
    );
    const daftarPeriodeMeta = await this.getPeriodListMeta({
      scope: input.scope,
      pw: input.pw,
    });
    const periodes = daftarPeriodeMeta.map((p) => p.periode);
    const officialFirst = daftarPeriodeMeta.find(
      (p) => p.sumberData === "DRD_RESMI",
    )?.periode;
    const requested = input.thbl?.trim();
    const periode =
      requested && periodes.includes(requested)
        ? requested
        : (officialFirst ?? periodes[0] ?? "202611");

    const auditClosing = await this.getClosingAuditMeta(periode, effectivePws);

    if (input.mode === "workbook") {
      const [ringkasan, tarifRes, kelRes, ruteRes, taaRes, tagihanRes] =
        await Promise.all([
          this.getSummary(periode, effectivePws),
          this.getRows({
            thbl: periode,
            sumberData: auditClosing.sumberData,
            tab: "tarif",
            filters: {},
            page: 1,
            pageSize: 1000,
            effectivePws,
          }),
          this.getRows({
            thbl: periode,
            sumberData: auditClosing.sumberData,
            tab: "kelurahan",
            filters: {},
            page: 1,
            pageSize: 1000,
            effectivePws,
          }),
          this.getRows({
            thbl: periode,
            sumberData: auditClosing.sumberData,
            tab: "rute",
            filters: {},
            page: 1,
            pageSize: 2000,
            effectivePws,
          }),
          this.getRows({
            thbl: periode,
            sumberData: auditClosing.sumberData,
            tab: "taa",
            filters: {},
            page: 1,
            pageSize: 50_000,
            effectivePws,
          }),
          this.getRows({
            thbl: periode,
            sumberData: auditClosing.sumberData,
            tab: "tagihan",
            filters: {},
            page: 1,
            pageSize: 100_000,
            effectivePws,
          }),
        ]);

      return {
        mode: "workbook",
        periode,
        auditClosing,
        ringkasan,
        rekapTarif: tarifRes.baris,
        rekapKelurahan: kelRes.baris,
        rekapRute: ruteRes.baris,
        rekapTaa: taaRes.baris,
        rincianTagihan: {
          kolom: TABLE_COLUMNS.tagihan,
          baris: tagihanRes.baris,
        },
      };
    }

    const rawTab = isDrdTab(input.tab) && input.tab !== "ringkasan" ? input.tab : "tagihan";
    const res = await this.getRows({
      thbl: periode,
      sumberData: auditClosing.sumberData,
      tab: rawTab,
      filters: {
        q: input.q?.trim(),
        tarif: input.tarif?.trim() || undefined,
        rute: input.rute?.trim() || undefined,
        kelurahan: input.kelurahan?.trim() || undefined,
        kondisi: input.kondisi?.trim() || undefined,
      },
      page: 1,
      pageSize: 100_000,
      effectivePws,
    });

    return {
      mode: "tab",
      periode,
      tab: rawTab,
      kolom: res.kolom ?? TABLE_COLUMNS[rawTab],
      baris: res.baris,
    };
  }
}

export const drdService = new DrdService();

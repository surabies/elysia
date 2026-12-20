import { pgTable, varchar, text, boolean, integer, timestamp, index, geometry } from 'drizzle-orm/pg-core';
import { golonganTarif } from './tarif';
import { wilayahPelayanan, kelurahan, ruteCater, zonaDistribusi } from './wilayah';
import { waterMeter } from './meter';

// Master Data Pelanggan PDAM
export const pelanggan = pgTable(
  'pelanggan',
  {
    nolg: varchar('nolg', { length: 20 }).primaryKey(), // Nomor Langganan
    wilayahPelayananKode: varchar('wilayah_pelayanan_kode', { length: 10 }).references(
      () => wilayahPelayanan.kode,
      { onDelete: 'set null' }
    ),
    nprs: varchar('nprs', { length: 30 }),               // Nomor Pelanggan Rute Sambungan
    nama: varchar('nama', { length: 150 }).notNull(),
    alamat: text('alamat').notNull(),
    rt: varchar('rt', { length: 10 }),
    rw: varchar('rw', { length: 10 }),
    noTelp: varchar('no_telp', { length: 30 }),
    jmlPenghuni: integer('jml_penghuni').default(0),
    isMbr: boolean('is_mbr').notNull().default(false),  // Masyarakat Berpenghasilan Rendah
    status: varchar('status', { length: 30 }).notNull().default('PELANGGAN AKTIF'),
    tarifKode: varchar('tarif_kode', { length: 10 }).references(() => golonganTarif.kode),
    kelurahanKode: varchar('kelurahan_kode', { length: 10 }).references(() => kelurahan.kode),
    ruteKode: varchar('rute_kode', { length: 20 }).references(() => ruteCater.kode),
    zonaKode: varchar('zona_kode', { length: 20 }).references(() => zonaDistribusi.kode),
    dmaKode: varchar('dma_kode', { length: 20 }),
    wilseksiKode: varchar('wilseksi_kode', { length: 20 }),
    wilseksiNama: varchar('wilseksi_nama', { length: 100 }),
    durasiGilir: integer('durasi_gilir'),
    jamGilirStart: varchar('jam_gilir_start', { length: 10 }),
    jamGilirEnd: varchar('jam_gilir_end', { length: 10 }),
    waktuGilir: varchar('waktu_gilir', { length: 50 }),
    noUrutRute: integer('no_urut_rute').default(0),
    noMeter: varchar('no_meter', { length: 50 }).references(() => waterMeter.noMeter),
    noMeterAsli: varchar('no_meter_asli', { length: 50 }),
    ukuranMeter: varchar('ukuran_meter', { length: 20 }).notNull().default('1/2'),
    merkMeter: varchar('merk_meter', { length: 50 }),
    tglPasangMeter: timestamp('tgl_pasang_meter'),
    perluVerifikasi: boolean('perlu_verifikasi').notNull().default(false),
    catatanVerifikasi: text('catatan_verifikasi'),
    titikLokasi: geometry('titik_lokasi', { type: 'point', mode: 'xy', srid: 4326 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('pelanggan_titik_lokasi_idx').using('gist', table.titikLokasi),
    index('pelanggan_wilayah_pelayanan_idx').on(table.wilayahPelayananKode),
    index('pelanggan_wilayah_rute_idx').on(table.wilayahPelayananKode, table.ruteKode),
    index('pelanggan_rute_kode_idx').on(table.ruteKode),
    index('pelanggan_tarif_kode_idx').on(table.tarifKode),
    index('pelanggan_kelurahan_kode_idx').on(table.kelurahanKode),
  ]
);

export type Pelanggan = typeof pelanggan.$inferSelect;
export type NewPelanggan = typeof pelanggan.$inferInsert;

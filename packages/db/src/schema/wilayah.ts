import {
  pgTable,
  text,
  varchar,
  boolean,
  timestamp,
  integer,
  doublePrecision,
  primaryKey,
  index,
} from 'drizzle-orm/pg-core';

// 0. Master wilayah pelayanan dinamis (PW, KA, TB, CA, atau kode lain)
export const wilayahPelayanan = pgTable('wilayah_pelayanan', {
  kode: varchar('kode', { length: 10 }).primaryKey(), // 'PW1' .. 'PW6'
  wpNomor: varchar('wp_nomor', { length: 5 }).notNull().unique(), // '1' .. '6' (korespondensi kolom wpkode CSV STI)
  nama: varchar('nama', { length: 100 }).notNull(), // 'Pelayanan Wilayah 1' .. '6'
  namaKantor: varchar('nama_kantor', { length: 150 }),
  alamatKantor: text('alamat_kantor'),
  teleponKantor: varchar('telepon_kantor', { length: 50 }),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  aktif: boolean('aktif').notNull().default(true),
  urutan: integer('urutan').notNull().default(1),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// 1. Wilayah Administrasi (e.g. C = CIBEUNYING, K = KAREES)
export const wilayahAdministrasi = pgTable('wilayah_administrasi', {
  kode: varchar('kode', { length: 10 }).primaryKey(),
  nama: varchar('nama', { length: 100 }).notNull(),
});

// 2. Kecamatan (e.g. CD = SUMUR BANDUNG, KC = LENGKONG)
export const kecamatan = pgTable('kecamatan', {
  kode: varchar('kode', { length: 10 }).primaryKey(),
  nama: varchar('nama', { length: 100 }).notNull(),
  wiladmKode: varchar('wiladm_kode', { length: 10 }).references(() => wilayahAdministrasi.kode),
});

// 3. Kelurahan (e.g. CD1 = BRAGA, KC2 = CIKAWAO)
export const kelurahan = pgTable('kelurahan', {
  kode: varchar('kode', { length: 10 }).primaryKey(),
  nama: varchar('nama', { length: 100 }).notNull(),
  kecamatanKode: varchar('kecamatan_kode', { length: 10 }).references(() => kecamatan.kode),
});

// 4. Zona Distribusi & DMA (District Metered Area Teknis)
export const zonaDistribusi = pgTable('zona_distribusi', {
  kode: varchar('kode', { length: 20 }).primaryKey(),
  nama: varchar('nama', { length: 100 }).notNull(),
  wildistKode: varchar('wildist_kode', { length: 20 }),
  wildistNama: varchar('wildist_nama', { length: 100 }),
  dmaKode: varchar('dma_kode', { length: 20 }),
});

// 5. Petugas Catat Meter (Pencatat / Cater Officer)
export const petugasCater = pgTable(
  'petugas_cater',
  {
    id: varchar('id', { length: 50 }).primaryKey(), // Nama / NIP e.g. 'DADANG', 'PERIYADI'
    wilayahPelayananKode: varchar('wilayah_pelayanan_kode', { length: 10 }).references(
      () => wilayahPelayanan.kode,
      { onDelete: 'set null' }
    ),
    nama: varchar('nama', { length: 100 }).notNull(),
    noHp: varchar('no_hp', { length: 30 }),
    aktif: boolean('aktif').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('petugas_cater_wilayah_pelayanan_idx').on(table.wilayahPelayananKode)]
);

// 6. Rute Catat Meter (e.g. CD104, KC207)
export const ruteCater = pgTable(
  'rute_cater',
  {
    kode: varchar('kode', { length: 20 }).primaryKey(),
    wilayahPelayananKode: varchar('wilayah_pelayanan_kode', { length: 10 }).references(
      () => wilayahPelayanan.kode,
      { onDelete: 'set null' }
    ),
    seksiKode: varchar('seksi_kode', { length: 20 }), // e.g. 'C4'
    seksiNama: varchar('seksi_nama', { length: 100 }), // e.g. 'WIL CATER 4'
    pencatatDefault: varchar('pencatat_default', { length: 50 }).references(() => petugasCater.id),
    statusSementara: boolean('status_sementara').notNull().default(false),
    noUrut: integer('no_urut').notNull().default(1),
    aktif: boolean('aktif').notNull().default(true),
  },
  (table) => [index('rute_cater_wilayah_pelayanan_idx').on(table.wilayahPelayananKode)]
);

// 7. Pemetaan Geografis Wilayah Pelayanan <-> Kelurahan (Many-to-Many)
// Diperlukan karena 20 kelurahan di data STI terbagi lintas 2-3 PW.
export const wilayahPelayananKelurahan = pgTable(
  'wilayah_pelayanan_kelurahan',
  {
    wilayahPelayananKode: varchar('wilayah_pelayanan_kode', { length: 10 })
      .notNull()
      .references(() => wilayahPelayanan.kode, { onDelete: 'cascade' }),
    kelurahanKode: varchar('kelurahan_kode', { length: 10 })
      .notNull()
      .references(() => kelurahan.kode, { onDelete: 'cascade' }),
    sumberMapping: varchar('sumber_mapping', { length: 50 }).notNull().default('STI_PROGRES_CATER'),
    jumlahPelangganAktif: integer('jumlah_pelanggan_aktif').notNull().default(0),
    berlakuMulai: timestamp('berlaku_mulai').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.wilayahPelayananKode, table.kelurahanKode] }),
    index('wp_kelurahan_wp_idx').on(table.wilayahPelayananKode),
    index('wp_kelurahan_kel_idx').on(table.kelurahanKode),
  ]
);

export type WilayahPelayanan = typeof wilayahPelayanan.$inferSelect;
export type NewWilayahPelayanan = typeof wilayahPelayanan.$inferInsert;
export type WilayahPelayananKelurahan = typeof wilayahPelayananKelurahan.$inferSelect;
export type WilayahAdministrasi = typeof wilayahAdministrasi.$inferSelect;
export type Kecamatan = typeof kecamatan.$inferSelect;
export type Kelurahan = typeof kelurahan.$inferSelect;
export type ZonaDistribusi = typeof zonaDistribusi.$inferSelect;
export type PetugasCater = typeof petugasCater.$inferSelect;
export type RuteCater = typeof ruteCater.$inferSelect;

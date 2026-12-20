import { pgTable, text, varchar, integer, numeric, timestamp, index, primaryKey } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { wilayahPelayanan } from './wilayah';

// Status Siklus Periode Penagihan Bulanan (THBL Closing Lock)
export const periodePenagihan = pgTable(
  'periode_penagihan',
  {
    periode: varchar('periode', { length: 6 }).primaryKey(), // e.g. '202601'
    status: varchar('status', { length: 20 }).notNull().default('BERJALAN'), // 'BERJALAN' | 'TERKUNCI'
    tanggalJatuhTempo: timestamp('tanggal_jatuh_tempo'),
    ditutupAt: timestamp('ditutup_at'),
    ditutupById: text('ditutup_by_id').references(() => user.id, { onDelete: 'set null' }),
    dibukaAt: timestamp('dibuka_at'),
    dibukaById: text('dibuka_by_id').references(() => user.id, { onDelete: 'set null' }),
    alasanBuka: text('alasan_buka'),
    masterPelUploadedAt: timestamp('master_pel_uploaded_at'),
    masterPelConfirmedAt: timestamp('master_pel_confirmed_at'),
    masterPelTarget: varchar('master_pel_target', { length: 6 }),
    
    // Snapshot Hasil Closing Bulanan (DRD)
    jumlahSl: integer('jumlah_sl'),
    totalM3: numeric('total_m3', { precision: 12, scale: 2 }),
    totalTagihan: numeric('total_tagihan', { precision: 15, scale: 2 }),
    
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('periode_penagihan_status_idx').on(table.status),
  ]
);

export type PeriodePenagihan = typeof periodePenagihan.$inferSelect;
export type NewPeriodePenagihan = typeof periodePenagihan.$inferInsert;

// Status Siklus Periode Penagihan Bulanan Mandiri per Wilayah Pelayanan dari master
export const periodePenagihanWilayah = pgTable(
  'periode_penagihan_wilayah',
  {
    periode: varchar('periode', { length: 6 }).notNull(), // e.g. '202611'
    wilayahPelayananKode: varchar('wilayah_pelayanan_kode', { length: 10 })
      .notNull()
      .references(() => wilayahPelayanan.kode, { onDelete: 'cascade' }),
    status: varchar('status', { length: 20 }).notNull().default('BERJALAN'), // 'BERJALAN' | 'TERKUNCI'
    tanggalJatuhTempo: timestamp('tanggal_jatuh_tempo'),
    ditutupAt: timestamp('ditutup_at'),
    ditutupById: text('ditutup_by_id').references(() => user.id, { onDelete: 'set null' }),
    dibukaAt: timestamp('dibuka_at'),
    dibukaById: text('dibuka_by_id').references(() => user.id, { onDelete: 'set null' }),
    alasanBuka: text('alasan_buka'),
    masterPelUploadedAt: timestamp('master_pel_uploaded_at'),
    masterPelConfirmedAt: timestamp('master_pel_confirmed_at'),
    masterPelTarget: varchar('master_pel_target', { length: 6 }),
    jumlahSl: integer('jumlah_sl'),
    totalM3: numeric('total_m3', { precision: 12, scale: 2 }),
    totalTagihan: numeric('total_tagihan', { precision: 15, scale: 2 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.periode, table.wilayahPelayananKode] }),
    index('periode_penagihan_wilayah_wp_status_idx').on(table.wilayahPelayananKode, table.status),
    index('periode_penagihan_wilayah_periode_idx').on(table.periode),
  ]
);

export type PeriodePenagihanWilayah = typeof periodePenagihanWilayah.$inferSelect;
export type NewPeriodePenagihanWilayah = typeof periodePenagihanWilayah.$inferInsert;

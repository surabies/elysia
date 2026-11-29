import { pgTable, text, varchar, numeric, timestamp, index, unique } from 'drizzle-orm/pg-core';
import { pelanggan } from './pelanggan';

export const riwayatRNomor = pgTable(
  'riwayat_r_nomor',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    nolg: varchar('nolg', { length: 20 })
      .notNull()
      .references(() => pelanggan.nolg, { onDelete: 'cascade' }),
    tanggalPutus: varchar('tanggal_putus', { length: 10 }).notNull(),
    periodeBacaanAkhir: varchar('periode_bacaan_akhir', { length: 6 }).notNull(),
    nomorBa: varchar('nomor_ba', { length: 100 }),
    standCabut: numeric('stand_cabut', { precision: 10, scale: 2 }),
    alasan: text('alasan'),
    status: varchar('status', { length: 30 }).notNull().default('PENDING_FINAL_READ'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    unique('riwayat_r_nomor_nolg_tanggal_putus_unique').on(table.nolg, table.tanggalPutus),
    index('riwayat_r_nomor_periode_bacaan_idx').on(table.periodeBacaanAkhir, table.status),
  ],
);

export type RiwayatRNomor = typeof riwayatRNomor.$inferSelect;
export type NewRiwayatRNomor = typeof riwayatRNomor.$inferInsert;

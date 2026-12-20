import { pgTable, text, timestamp, index, geometry, varchar, jsonb, integer, doublePrecision } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { kelurahan, wilayahPelayanan } from './wilayah';

export interface MultiPolygonGeometry {
  type: 'MultiPolygon';
  coordinates: number[][][][];
}

export const areaLayanan = pgTable(
  'area_layanan',
  {
    kodeDesa: varchar('kode_desa', { length: 20 }).primaryKey(),
    kelurahanKode: varchar('kelurahan_kode', { length: 10 }).references(() => kelurahan.kode, {
      onDelete: 'set null',
    }),
    wilayahPelayananKode: varchar('wilayah_pelayanan_kode', { length: 10 }).references(
      () => wilayahPelayanan.kode,
      { onDelete: 'set null' }
    ),
    kelurahan: varchar('kelurahan', { length: 100 }).notNull(),
    kecamatan: varchar('kecamatan', { length: 100 }).notNull(),
    geometry: jsonb('geometry').$type<MultiPolygonGeometry>(),
    wilayah: varchar('wilayah', { length: 100 }),
    zona: varchar('zona', { length: 100 }),
    jumlahKk: integer('jumlah_kk'),
    pelanggan: varchar('pelanggan', { length: 100 }),
    topografi: varchar('topografi', { length: 100 }),
    potensi: text('potensi'),
    bangunan: text('bangunan'),
    sumberAir: varchar('sumber_air', { length: 100 }),
    durasi: varchar('durasi', { length: 100 }),
    luasArea: varchar('luas_area', { length: 100 }),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('area_layanan_kelurahan_kode_idx').on(table.kelurahanKode),
    index('area_layanan_wilayah_pelayanan_idx').on(table.wilayahPelayananKode),
  ]
);

export const places = pgTable(
  'places',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text('name').notNull(),
    description: text('description'),
    location: geometry('location', { type: 'point', mode: 'xy', srid: 4326 }).notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('places_location_idx').using('gist', table.location),
    index('places_user_id_idx').on(table.userId),
  ]
);

export type Place = typeof places.$inferSelect;
export type NewPlace = typeof places.$inferInsert;

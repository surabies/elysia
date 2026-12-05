import { t } from 'elysia';

/** Periode THBL YYYYMM dengan bulan 01-12, contoh 202601. */
export const periodeSchema = t.String({
  pattern: '^20[0-9]{2}(0[1-9]|1[0-2])$',
  description: 'Periode THBL e.g. 202601',
});

export const pratinjauParamsSchema = t.Object({
  periode: periodeSchema,
});

export const eksekusiClosingBodySchema = t.Object({
  periode: periodeSchema,
  tanggalJatuhTempo: t.String({ minLength: 8, maxLength: 40, description: 'Format ISO string e.g. 2026-02-20T00:00:00.000Z' }),
});

export const bukaBulanBaruBodySchema = t.Object({
  periodeLalu: periodeSchema,
  periodeBaru: periodeSchema,
});

export const postingDatameterBodySchema = t.Object({
  periode: periodeSchema,
});

export const uploadMasterPelangganBodySchema = t.Object({
  periode: periodeSchema,
  csvText: t.String({ minLength: 1 }),
  konfirmasi: t.Optional(t.Boolean()),
});

export const verifikasiStandAngkatBodySchema = t.Object({
  id: t.String(),
  status: t.Union([t.Literal('APPROVED'), t.Literal('REJECTED')]),
  catatan: t.Optional(t.String()),
});

export const inputPasangBaruBodySchema = t.Object({
  nolg: t.String({ minLength: 5 }),
  nama: t.String({ minLength: 2 }),
  alamat: t.String({ minLength: 3 }),
  tarifKode: t.String(),
  ruteKode: t.String(),
  noMeter: t.String(),
  noTelp: t.Optional(t.String()),
  jmlPenghuni: t.Optional(t.Number()),
  standAwal: t.Optional(t.Number()),
  periode: t.Optional(periodeSchema),
});

export const inputPerubahanKategoriBodySchema = t.Object({
  nolg: t.String({ minLength: 5 }),
  tarifKodeBaru: t.String(),
  noMeterBaru: t.Optional(t.String()),
  periode: t.Optional(periodeSchema),
  nomorSk: t.Optional(t.String()),
  alasan: t.Optional(t.String()),
});

export const simpanBacaanPbpkBodySchema = t.Object({
  periode: periodeSchema,
  items: t.Array(
    t.Object({
      nolg: t.String({ minLength: 5 }),
      standAwal: t.Optional(t.Number({ minimum: 0 })),
      standAkhir: t.Optional(t.Number({ minimum: 0 })),
      ruteKode: t.Optional(t.String({ minLength: 1 })),
      noUrutRute: t.Optional(t.Integer({ minimum: 1 })),
    }),
    { minItems: 1 }
  ),
});

export const pbpkPelangganParamsSchema = t.Object({
  nolg: t.String({ minLength: 3 }),
});

/** Body generik untuk operasi yang hanya membutuhkan satu periode. */
export const periodeBodySchema = postingDatameterBodySchema;

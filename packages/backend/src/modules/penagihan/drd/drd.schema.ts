import { t } from "elysia";

export const coveragePopulationBodySchema = t.Object({
  kelurahanKode: t.String({ minLength: 1, maxLength: 10 }),
  jumlahPenduduk: t.Integer({ minimum: 0, maximum: 2_147_483_647 }),
});

export const drdConsoleQuerySchema = t.Object({
  pw: t.Optional(t.String()),
  periode: t.Optional(t.String()),
  tab: t.Optional(t.String()),
  page: t.Optional(t.String()),
  pageSize: t.Optional(t.String()),
  q: t.Optional(t.String()),
  tarif: t.Optional(t.String()),
  rute: t.Optional(t.String()),
  kelurahan: t.Optional(t.String()),
  kondisi: t.Optional(t.String()),
});

export const drdRekeningParamsSchema = t.Object({
  thbl: t.String({ pattern: "^[0-9]{6}$" }),
  nolg: t.String({ minLength: 1, maxLength: 30 }),
});

export const drdExportQuerySchema = t.Object({
  pw: t.Optional(t.String()),
  periode: t.Optional(t.String()),
  mode: t.Optional(t.Union([t.Literal("tab"), t.Literal("workbook")])),
  tab: t.Optional(t.String()),
  q: t.Optional(t.String()),
  tarif: t.Optional(t.String()),
  rute: t.Optional(t.String()),
  kelurahan: t.Optional(t.String()),
  kondisi: t.Optional(t.String()),
});

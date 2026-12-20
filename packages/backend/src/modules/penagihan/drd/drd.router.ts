import { Elysia } from "elysia";
import type { AppRole } from "@cater/db";
import { authPlugin } from "@cater/backend/plugins/auth";
import { drdService } from "@/server/services/dashboard/drd.service";
import {
  coveragePopulationBodySchema,
  drdConsoleQuerySchema,
  drdExportQuerySchema,
  drdRekeningParamsSchema,
} from "./drd.schema";

const DRD_READ_ROLES: AppRole[] = [
  "SUPERADMIN",
  "EXECUTIVE",
  "STAFF_ADMIN_BILLING",
  "SENIOR_MANAGER",
  "MANAGER",
  "STAFF",
  "VERIFIKATOR_3",
  "VERIFIKATOR_2",
  "VERIFIKATOR_1",
];

export const drdRouter = new Elysia({ prefix: "/v1/drd" })
  .use(authPlugin)
  .get(
    "/console",
    async ({ query, wilayahScope, set }) => {
      try {
        const data = await drdService.getPageData({
          pw: query.pw,
          scope: wilayahScope,
          thbl: query.periode,
          tab: query.tab,
          page: query.page,
          pageSize: query.pageSize,
          q: query.q,
          tarif: query.tarif,
          rute: query.rute,
          kelurahan: query.kelurahan,
          kondisi: query.kondisi,
        });
        return { success: true, data };
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "WilayahValidationError") {
          throw err;
        }
        set.status = 500;
        return {
          success: false,
          error: {
            code: "DRD_CONSOLE_ERROR",
            message:
              err instanceof Error
                ? err.message
                : "Gagal memuat data konsol Laporan DRD.",
          },
        };
      }
    },
    {
      requireRole: DRD_READ_ROLES,
      query: drdConsoleQuerySchema,
    },
  )
  .get(
    "/rekening/:thbl/:nolg",
    async ({ params, wilayahScope, set }) => {
      try {
        const detail = await drdService.getRekeningDetail(
          params.thbl,
          params.nolg,
          { scope: wilayahScope },
        );
        return { success: true, data: detail };
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "WilayahValidationError") {
          throw err;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Gagal memuat rincian lembar rekening.";
        set.status = message.includes("tidak ditemukan") ? 404 : 400;
        return {
          success: false,
          error: {
            code: "DRD_DETAIL_ERROR",
            message,
          },
        };
      }
    },
    {
      requireRole: DRD_READ_ROLES,
      params: drdRekeningParamsSchema,
    },
  )
  .get(
    "/export",
    async ({ query, wilayahScope, set }) => {
      try {
        const result = await drdService.getExportData({
          pw: query.pw,
          scope: wilayahScope,
          thbl: query.periode,
          mode: query.mode,
          tab: query.tab,
          q: query.q,
          tarif: query.tarif,
          rute: query.rute,
          kelurahan: query.kelurahan,
          kondisi: query.kondisi,
        });
        return { success: true, data: result };
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "WilayahValidationError") {
          throw err;
        }
        set.status = 500;
        return {
          success: false,
          error: {
            code: "DRD_EXPORT_ERROR",
            message:
              err instanceof Error
                ? err.message
                : "Gagal menyiapkan dataset ekspor DRD.",
          },
        };
      }
    },
    {
      requireRole: DRD_READ_ROLES,
      query: drdExportQuerySchema,
    },
  )
  .patch(
    "/coverage-population",
    async ({ body, user, set }) => {
      if (!user) {
        set.status = 401;
        return {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Autentikasi diperlukan untuk memperbarui jumlah penduduk.",
          },
        };
      }

      await drdService.setCoveragePopulation({
        ...body,
        updatedBy: user.id,
      });

      return {
        success: true,
        data: {
          kelurahanKode: body.kelurahanKode,
          jumlahPenduduk: body.jumlahPenduduk,
        },
      };
    },
    {
      requireRole: ["SUPERADMIN"],
      body: coveragePopulationBodySchema,
    },
  );

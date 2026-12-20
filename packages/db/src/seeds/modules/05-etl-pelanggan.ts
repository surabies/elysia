import { db } from "../../client";
import { pelanggan } from "../../schema";
import { count } from "drizzle-orm";
import { orchestrateMultiPwImport } from "../../etl/import-progres-cater";
import { resolveSeedPws } from "../../seed-pw-config";
import type { SeedModule, SeedOptions } from "../types";

export async function seedEtlPelanggan(options: SeedOptions) {
  const pws = resolveSeedPws();
  const existingRows = await db
    .select({
      pw: pelanggan.wilayahPelayananKode,
      total: count(),
    })
    .from(pelanggan)
    .groupBy(pelanggan.wilayahPelayananKode);
  const customerCounts = new Map(
    existingRows.map((row) => [row.pw, Number(row.total)]),
  );
  const currentCount = pws.reduce(
    (total, pw) => total + (customerCounts.get(pw) ?? 0),
    0,
  );
  const pwsToImport = options.forceEtl
    ? pws
    : pws.filter((pw) => (customerCounts.get(pw) ?? 0) === 0);

  if (pwsToImport.length === 0) {
    return {
      count: currentCount,
      message: `Semua target (${pws.join(", ")}) sudah berisi ${currentCount.toLocaleString()} pelanggan. Lewati ETL (Gunakan --force-etl untuk mengimpor ulang).`,
    };
  }

  const preview = await orchestrateMultiPwImport({
    pws: pwsToImport,
    limit: options.limit,
    dryRun: true,
    checkDatabaseConflictsInDryRun: true,
  });
  const missingSources = preview.perPw
    .filter((item) => item.status === "SKIPPED_FILE_MISSING")
    .map((item) => item.pw);
  if (missingSources.length > 0) {
    throw new Error(
      `ETL pelanggan dibatalkan sebelum menulis data. Berkas CSV tidak tersedia untuk: ${missingSources.join(", ")}.`,
    );
  }
  const result = await db.transaction((transaction) =>
    orchestrateMultiPwImport(
      { pws: pwsToImport, limit: options.limit, dryRun: false },
      transaction,
    ),
  );

  return {
    count: currentCount + result.totalCustomers,
    message: `Berhasil ETL wilayah ${pwsToImport.join(", ")}: ${result.totalCustomers.toLocaleString()} pelanggan; total pada target ${pws.join(", ")} sekarang ${(
      currentCount + result.totalCustomers
    ).toLocaleString()}.`,
  };
}

export const etlPelangganModule: SeedModule = {
  id: "etl-pelanggan",
  name: "ETL Pelanggan, Meter & Billing (CSV)",
  description:
    "Normalisasi arsip ProgresCater & PBPK (22.549 pelanggan, rute, tarif, water meter, catat meter & DRD)",
  run: async (options: SeedOptions) => {
    return await seedEtlPelanggan(options);
  },
};

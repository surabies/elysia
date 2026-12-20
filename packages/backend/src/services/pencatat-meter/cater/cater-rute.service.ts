/**
 * Service: Manajemen Rute Cater (Pindah Rute, Penggabungan, & Pengurutan Sekuensial)
 * Lapisan: 2. Service Layer (Orkestrasi Drizzle ORM)
 */

import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, pelanggan, ruteCater } from "@cater/db";
import {
  normalizeWilayahPelayananKode,
  type WilayahPelayananKode,
  type WilayahScopeContext,
} from "@cater/types";
import {
  assertCrossWilayahMutationAllowed,
  assertScopedRecordAccess,
  recordMutasiWilayahAudit,
} from "@cater/backend/lib/auth/wilayah-scope";
import { sinkronkanRuteDpmSemuaPeriode } from "../rute/rute-dpm-sync.service";

export interface PindahRuteInput {
  nolgList: string[];
  ruteTujuan: string;
}

export interface UrutkanRuteInput {
  ruteKode: string;
  urutanList: { nolg: string; noUrutRute: number }[];
}

export interface GabungRuteInput {
  ruteSumber: string;
  ruteTujuan: string;
}

export interface CaterRuteScopeOptions {
  scope?: WilayahScopeContext;
  actorUserId?: string | null;
}

export class CaterRuteService {
  /**
   * Memindahkan satu atau beberapa pelanggan ke rute baru (Menu 2.8 Pindah Rute)
   */
  async pindahRute(input: PindahRuteInput, options?: CaterRuteScopeOptions) {
    const { nolgList, ruteTujuan } = input;
    const cleanRuteTujuan = ruteTujuan.trim().toUpperCase();

    if (nolgList.length === 0) {
      throw new Error(
        "Daftar nomor langganan yang akan dipindahkan tidak boleh kosong.",
      );
    }

    const totalDipindahkan = await db.transaction(async (tx) => {
      const [tujuan] = await tx
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(and(eq(ruteCater.kode, cleanRuteTujuan), eq(ruteCater.aktif, true)))
        .for("share");

      if (!tujuan) {
        throw new Error(`Rute tujuan ${cleanRuteTujuan} tidak ditemukan atau sudah diarsipkan.`);
      }

      const pwTujuan = normalizeWilayahPelayananKode(tujuan.wilayahPelayananKode);

      const selectedCustomers = await tx
        .select()
        .from(pelanggan)
        .where(inArray(pelanggan.nolg, nolgList))
        .orderBy(asc(pelanggan.ruteKode), asc(pelanggan.noUrutRute), asc(pelanggan.nolg))
        .for("update");

      for (const customer of selectedCustomers) {
        assertCrossWilayahMutationAllowed(
          options?.scope,
          customer.wilayahPelayananKode,
          pwTujuan ?? customer.wilayahPelayananKode,
          "cater.rute.pindah"
        );
      }

      const [maxOrder] = await tx
        .select({ value: sql<number>`coalesce(max(${pelanggan.noUrutRute}), 0)::int` })
        .from(pelanggan)
        .where(eq(pelanggan.ruteKode, cleanRuteTujuan));
      let nextOrder = maxOrder?.value ?? 0;
      const removedFromSource = new Map<string, number>();
      let moved = 0;

      for (const customer of selectedCustomers) {
        if (customer.ruteKode === cleanRuteTujuan) continue;

        if (customer.ruteKode) {
          const removedCount = removedFromSource.get(customer.ruteKode) ?? 0;
          const currentSourceOrder = Math.max(1, (customer.noUrutRute ?? 1) - removedCount);
          await tx
            .update(pelanggan)
            .set({ noUrutRute: sql`${pelanggan.noUrutRute} - 1`, updatedAt: new Date() })
            .where(and(
              eq(pelanggan.ruteKode, customer.ruteKode),
              ne(pelanggan.nolg, customer.nolg),
              sql`${pelanggan.noUrutRute} > ${currentSourceOrder}`
            ));
          removedFromSource.set(customer.ruteKode, removedCount + 1);
        }

        const pwLama = normalizeWilayahPelayananKode(customer.wilayahPelayananKode);
        const effectivePwBaru: WilayahPelayananKode | null = pwTujuan ?? pwLama;

        nextOrder += 1;
        await tx
          .update(pelanggan)
          .set({
            ruteKode: cleanRuteTujuan,
            noUrutRute: nextOrder,
            ...(effectivePwBaru ? { wilayahPelayananKode: effectivePwBaru } : {}),
            updatedAt: new Date(),
          })
          .where(eq(pelanggan.nolg, customer.nolg));
        await sinkronkanRuteDpmSemuaPeriode(
          tx,
          customer.nolg,
          cleanRuteTujuan,
          nextOrder,
          effectivePwBaru ?? undefined
        );

        if (effectivePwBaru && pwLama !== effectivePwBaru) {
          await recordMutasiWilayahAudit(
            {
              entityType: "PELANGGAN",
              entityId: customer.nolg,
              wilayahLama: pwLama,
              wilayahBaru: effectivePwBaru,
              ruteLama: customer.ruteKode ?? null,
              ruteBaru: cleanRuteTujuan,
              alasan: `Pindah rute pelanggan (${customer.ruteKode ?? "-"} -> ${cleanRuteTujuan})`,
              actorUserId: options?.actorUserId ?? options?.scope?.userId ?? null,
            },
            tx
          );
        }

        moved += 1;
      }

      return moved;
    });

    return {
      totalDipindahkan,
      ruteTujuan: cleanRuteTujuan,
      message: `${totalDipindahkan} pelanggan berhasil dipindahkan ke rute ${cleanRuteTujuan}.`,
    };
  }

  /**
   * Mengatur nomor urut sekuensial pembacaan pelanggan di suatu rute (Menu 2.6 Pengurutan Rute)
   */
  async urutkanRute(input: UrutkanRuteInput, options?: CaterRuteScopeOptions) {
    const ruteKode = input.ruteKode.trim().toUpperCase();
    const { urutanList } = input;
    const assignedOrders = new Set<number>();
    for (const item of urutanList) {
      if (!Number.isInteger(item.noUrutRute) || item.noUrutRute < 1) {
        throw new Error('Nomor urut harus berupa bilangan bulat positif.');
      }
      if (assignedOrders.has(item.noUrutRute)) {
        throw new Error(`Nomor urut ${item.noUrutRute} digunakan lebih dari satu pelanggan.`);
      }
      assignedOrders.add(item.noUrutRute);
    }

    await db.transaction(async (tx) => {
      const [ruteAktif] = await tx
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(and(eq(ruteCater.kode, ruteKode), eq(ruteCater.aktif, true)))
        .for("share");

      if (!ruteAktif) {
        throw new Error(`Rute ${ruteKode} tidak ditemukan atau sudah diarsipkan.`);
      }

      assertScopedRecordAccess(
        options?.scope,
        ruteAktif.wilayahPelayananKode,
        `Rute ${ruteKode}`,
        "cater.rute.urutkan"
      );

      for (const item of urutanList) {
        const [customer] = await tx
          .select({ ruteKode: pelanggan.ruteKode })
          .from(pelanggan)
          .where(eq(pelanggan.nolg, item.nolg))
          .for("update");
        if (!customer || customer.ruteKode !== ruteKode) {
          throw new Error(`Pelanggan ${item.nolg} tidak terdaftar pada rute ${ruteKode}.`);
        }

        await tx
          .update(pelanggan)
          .set({ noUrutRute: item.noUrutRute, updatedAt: new Date() })
          .where(eq(pelanggan.nolg, item.nolg));
        await sinkronkanRuteDpmSemuaPeriode(tx, item.nolg, ruteKode, item.noUrutRute);
      }
    });

    return {
      ruteKode,
      totalDiurutkan: urutanList.length,
      message: `Urutan rute ${ruteKode} berhasil disimpan.`,
    };
  }

  /**
   * Menggabungkan seluruh pelanggan dari rute sumber ke rute tujuan (Menu 2.7 Penggabungan Rute)
   */
  async gabungRute(input: GabungRuteInput, options?: CaterRuteScopeOptions) {
    const ruteSumber = input.ruteSumber.trim().toUpperCase();
    const ruteTujuan = input.ruteTujuan.trim().toUpperCase();

    await db.transaction(async (tx) => {
      const [tujuan] = await tx
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(and(eq(ruteCater.kode, ruteTujuan), eq(ruteCater.aktif, true)))
        .for("share");

      if (!tujuan) {
        throw new Error(`Rute tujuan ${ruteTujuan} tidak ditemukan atau sudah diarsipkan.`);
      }

      if (ruteSumber === ruteTujuan) {
        throw new Error('Rute sumber dan tujuan tidak boleh sama.');
      }

      const [sumber] = await tx
        .select({
          kode: ruteCater.kode,
          wilayahPelayananKode: ruteCater.wilayahPelayananKode,
        })
        .from(ruteCater)
        .where(eq(ruteCater.kode, ruteSumber))
        .for("share");

      const pwTujuan = normalizeWilayahPelayananKode(tujuan.wilayahPelayananKode);
      assertCrossWilayahMutationAllowed(
        options?.scope,
        sumber?.wilayahPelayananKode ?? null,
        pwTujuan ?? sumber?.wilayahPelayananKode ?? null,
        "cater.rute.gabung"
      );

      const sourceCustomers = await tx
        .select()
        .from(pelanggan)
        .where(eq(pelanggan.ruteKode, ruteSumber))
        .orderBy(asc(pelanggan.noUrutRute), asc(pelanggan.nolg))
        .for("update");

      for (const customer of sourceCustomers) {
        assertCrossWilayahMutationAllowed(
          options?.scope,
          customer.wilayahPelayananKode ?? sumber?.wilayahPelayananKode ?? null,
          pwTujuan ?? customer.wilayahPelayananKode ?? null,
          "cater.rute.gabung"
        );
      }

      const [maxOrder] = await tx
        .select({ value: sql<number>`coalesce(max(${pelanggan.noUrutRute}), 0)::int` })
        .from(pelanggan)
        .where(eq(pelanggan.ruteKode, ruteTujuan));
      let nextOrder = maxOrder?.value ?? 0;

      for (const customer of sourceCustomers) {
        const pwLama = normalizeWilayahPelayananKode(
          customer.wilayahPelayananKode ?? sumber?.wilayahPelayananKode
        );
        const effectivePwBaru: WilayahPelayananKode | null = pwTujuan ?? pwLama;

        nextOrder += 1;
        await tx
          .update(pelanggan)
          .set({
            ruteKode: ruteTujuan,
            noUrutRute: nextOrder,
            ...(effectivePwBaru ? { wilayahPelayananKode: effectivePwBaru } : {}),
            updatedAt: new Date(),
          })
          .where(eq(pelanggan.nolg, customer.nolg));
        await sinkronkanRuteDpmSemuaPeriode(
          tx,
          customer.nolg,
          ruteTujuan,
          nextOrder,
          effectivePwBaru ?? undefined
        );

        if (effectivePwBaru && pwLama !== effectivePwBaru) {
          await recordMutasiWilayahAudit(
            {
              entityType: "PELANGGAN",
              entityId: customer.nolg,
              wilayahLama: pwLama,
              wilayahBaru: effectivePwBaru,
              ruteLama: ruteSumber,
              ruteBaru: ruteTujuan,
              alasan: `Penggabungan penuh rute (${ruteSumber} -> ${ruteTujuan})`,
              actorUserId: options?.actorUserId ?? options?.scope?.userId ?? null,
            },
            tx
          );
        }
      }
    });

    return {
      ruteSumber,
      ruteTujuan,
      message: `Seluruh pelanggan dari rute ${ruteSumber} berhasil digabungkan ke rute ${ruteTujuan}.`,
    };
  }
}

export const caterRuteService = new CaterRuteService();

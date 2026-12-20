import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db, daftarCatat, periodePenagihan, periodePenagihanWilayah } from '@cater/db';
import type { WilayahPelayananKode } from '@cater/types';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function sinkronkanRuteDpmSemuaPeriode(
  tx: Tx,
  nolg: string,
  ruteTujuan: string,
  urutTujuan: number,
  wilayahTujuan?: WilayahPelayananKode | null
): Promise<void> {
  const rows = await tx
    .select()
    .from(daftarCatat)
    .where(eq(daftarCatat.nolg, nolg))
    .orderBy(asc(daftarCatat.periode))
    .for('update');

  if (rows.length === 0) return;

  const uniquePeriodes = [...new Set(rows.map((r) => r.periode))];
  const [lockedRows, lockedPwRows] = await Promise.all([
    tx
      .select({ periode: periodePenagihan.periode })
      .from(periodePenagihan)
      .where(
        and(
          inArray(periodePenagihan.periode, uniquePeriodes),
          eq(periodePenagihan.status, 'TERKUNCI')
        )
      ),
    tx
      .select({
        periode: periodePenagihanWilayah.periode,
        pw: periodePenagihanWilayah.wilayahPelayananKode,
      })
      .from(periodePenagihanWilayah)
      .where(
        and(
          inArray(periodePenagihanWilayah.periode, uniquePeriodes),
          eq(periodePenagihanWilayah.status, 'TERKUNCI')
        )
      ),
  ]);
  const lockedPeriodes = new Set(lockedRows.map((r) => r.periode));
  const lockedPeriodePwSet = new Set(lockedPwRows.map((r) => `${r.periode}:${r.pw}`));

  for (const row of rows) {
    const isSourcePwLocked =
      Boolean(row.wilayahPelayananKode) &&
      lockedPeriodePwSet.has(`${row.periode}:${row.wilayahPelayananKode}`);
    const isTargetPwLocked =
      Boolean(wilayahTujuan) && lockedPeriodePwSet.has(`${row.periode}:${wilayahTujuan}`);

    // Jangan pernah mengubah snapshot DPM pada periode historis yang sudah TERKUNCI (global maupun per-PW)
    if (
      row.status === 'DICABUT' ||
      lockedPeriodes.has(row.periode) ||
      isSourcePwLocked ||
      isTargetPwLocked
    ) {
      continue;
    }

    const ruteAsal = row.ruteKode;
    const urutAsal = row.urutan;
    const [maxOrder] = await tx
      .select({ value: sql<number>`coalesce(max(${daftarCatat.urutan}), 0)::int` })
      .from(daftarCatat)
      .where(and(
        eq(daftarCatat.periode, row.periode),
        eq(daftarCatat.ruteKode, ruteTujuan),
        ne(daftarCatat.status, 'DICABUT')
      ));

    const sameRoute = ruteAsal === ruteTujuan;
    const newOrder = Math.min(
      urutTujuan,
      Math.max(1, (maxOrder?.value ?? 0) + (sameRoute ? 0 : 1))
    );

    if (sameRoute) {
      if (urutAsal < newOrder) {
        await tx
          .update(daftarCatat)
          .set({ urutan: sql`${daftarCatat.urutan} - 1`, updatedAt: new Date() })
          .where(and(
            eq(daftarCatat.periode, row.periode),
            eq(daftarCatat.ruteKode, ruteTujuan),
            ne(daftarCatat.nolg, nolg),
            ne(daftarCatat.status, 'DICABUT'),
            sql`${daftarCatat.urutan} > ${urutAsal}`,
            sql`${daftarCatat.urutan} <= ${newOrder}`
          ));
      } else if (urutAsal > newOrder) {
        await tx
          .update(daftarCatat)
          .set({ urutan: sql`${daftarCatat.urutan} + 1`, updatedAt: new Date() })
          .where(and(
            eq(daftarCatat.periode, row.periode),
            eq(daftarCatat.ruteKode, ruteTujuan),
            ne(daftarCatat.nolg, nolg),
            ne(daftarCatat.status, 'DICABUT'),
            sql`${daftarCatat.urutan} >= ${newOrder}`,
            sql`${daftarCatat.urutan} < ${urutAsal}`
          ));
      }
    } else {
      if (ruteAsal) {
        await tx
          .update(daftarCatat)
          .set({ urutan: sql`${daftarCatat.urutan} - 1`, updatedAt: new Date() })
          .where(and(
            eq(daftarCatat.periode, row.periode),
            eq(daftarCatat.ruteKode, ruteAsal),
            ne(daftarCatat.status, 'DICABUT'),
            sql`${daftarCatat.urutan} > ${urutAsal}`
          ));
      }

      await tx
        .update(daftarCatat)
        .set({ urutan: sql`${daftarCatat.urutan} + 1`, updatedAt: new Date() })
        .where(and(
          eq(daftarCatat.periode, row.periode),
          eq(daftarCatat.ruteKode, ruteTujuan),
          ne(daftarCatat.status, 'DICABUT'),
          sql`${daftarCatat.urutan} >= ${newOrder}`
        ));
    }

    await tx
      .update(daftarCatat)
      .set({
        ruteKode: ruteTujuan,
        urutan: newOrder,
        ...(wilayahTujuan !== undefined ? { wilayahPelayananKode: wilayahTujuan } : {}),
        updatedAt: new Date(),
      })
      .where(eq(daftarCatat.id, row.id));
  }
}

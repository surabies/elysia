import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { db, daftarCatat } from '@cater/db';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function sinkronkanRuteDpmSemuaPeriode(
  tx: Tx,
  nolg: string,
  ruteTujuan: string,
  urutTujuan: number
): Promise<void> {
  const rows = await tx
    .select()
    .from(daftarCatat)
    .where(eq(daftarCatat.nolg, nolg))
    .orderBy(asc(daftarCatat.periode))
    .for('update');

  for (const row of rows) {
    if (row.status === 'DICABUT') continue;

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
      .set({ ruteKode: ruteTujuan, urutan: newOrder, updatedAt: new Date() })
      .where(eq(daftarCatat.id, row.id));
  }
}

import { sql, type SQL } from 'drizzle-orm';
import type { WilayahPelayananKode } from '@cater/types';
import { buildRawSqlWilayahCondition } from '@cater/backend/lib/auth/wilayah-scope';

export function getLockedPwReconciliationError(
  periode: string,
  lockedPws: readonly string[],
): string | null {
  if (lockedPws.length === 0) return null;
  const sortedPws = [...new Set(lockedPws)].sort();
  return `Rekonsiliasi periode ${periode} ditolak karena PW terkunci: ${sortedPws.join(', ')}. Kebijakan all-or-nothing: tidak ada perubahan DPM; pilih scope yang hanya mencakup PW terbuka.`;
}

export function buildLockedPwReconciliationQuery(
  periode: string,
  effectivePws: WilayahPelayananKode[] | null,
): SQL {
  const rawPwClause = buildRawSqlWilayahCondition(
    sql`wilayah_pelayanan_kode`,
    effectivePws,
  );
  return sql`
    SELECT wilayah_pelayanan_kode
    FROM periode_penagihan_wilayah
    WHERE periode = ${periode}
      AND status = 'TERKUNCI'
      AND ${rawPwClause}
  `;
}

export function buildPbpkReadingDpmInsert(
  periode: string,
  effectivePws: WilayahPelayananKode[] | null,
): SQL {
  const rawPelPwClause = buildRawSqlWilayahCondition(
    sql`p.wilayah_pelayanan_kode`,
    effectivePws,
  );

  return sql`
    INSERT INTO daftar_catat (
      id, periode, nolg, rute_kode, wilayah_pelayanan_kode, petugas_id, urutan,
      stand_awal, pakai_lalu, sumber, status, selesai_at, catatan, created_at, updated_at
    )
    SELECT
      'dpm-' || ${periode} || '-' || p.nolg,
      ${periode},
      p.nolg,
      COALESCE(c.rute_kode, p.rute_kode),
      COALESCE(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode),
      c.petugas_id,
      COALESCE(NULLIF(p.no_urut_rute, 0), 999),
      COALESCE(c.stml, 0),
      COALESCE(c.pakai_lalu, 0),
      'PBPK',
      'DICATAT',
      c.tgl_catat,
      'Terdeteksi dari laporan baca meter ' || c.sumber_catat,
      NOW(),
      NOW()
    FROM pelanggan p
    INNER JOIN cater_baca_meter c ON c.nolg = p.nolg AND c.thbl = ${periode}
    LEFT JOIN daftar_catat dc ON dc.nolg = p.nolg AND dc.periode = ${periode}
    WHERE dc.id IS NULL
      AND p.status != 'DICABUT'
      AND c.wilayah_pelayanan_kode IS NOT DISTINCT FROM p.wilayah_pelayanan_kode
      AND ${rawPelPwClause}
      AND NOT EXISTS (
        SELECT 1 FROM periode_penagihan_wilayah ppw
        WHERE ppw.periode = ${periode}
          AND ppw.wilayah_pelayanan_kode = COALESCE(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)
          AND ppw.status = 'TERKUNCI'
      )
    ON CONFLICT (periode, nolg) DO NOTHING
  `;
}

export function buildPbpkReadingPwMismatchCount(
  periode: string,
  effectivePws: WilayahPelayananKode[] | null,
): SQL {
  const rawPelPwClause = buildRawSqlWilayahCondition(
    sql`p.wilayah_pelayanan_kode`,
    effectivePws,
  );

  return sql`
    SELECT count(*)::int AS count
    FROM pelanggan p
    INNER JOIN cater_baca_meter c ON c.nolg = p.nolg AND c.thbl = ${periode}
    LEFT JOIN daftar_catat dc ON dc.nolg = p.nolg AND dc.periode = ${periode}
    WHERE dc.id IS NULL
      AND p.status != 'DICABUT'
      AND ${rawPelPwClause}
      AND c.wilayah_pelayanan_kode IS DISTINCT FROM p.wilayah_pelayanan_kode
      AND NOT EXISTS (
        SELECT 1 FROM periode_penagihan_wilayah ppw
        WHERE ppw.periode = ${periode}
          AND ppw.wilayah_pelayanan_kode = COALESCE(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)
          AND ppw.status = 'TERKUNCI'
      )
  `;
}

export function buildClosingPreviewReadingDpmInsert(
  periode: string,
  effectivePws: WilayahPelayananKode[] | null,
): SQL {
  const rawPelPwClause = buildRawSqlWilayahCondition(
    sql`p.wilayah_pelayanan_kode`,
    effectivePws,
  );

  return sql`
    INSERT INTO daftar_catat (
      id, periode, nolg, rute_kode, wilayah_pelayanan_kode, petugas_id, urutan,
      stand_awal, pakai_lalu, sumber, status, selesai_at, catatan, created_at, updated_at
    )
    SELECT
      'dpm-' || ${periode} || '-' || p.nolg,
      ${periode},
      p.nolg,
      COALESCE(c.rute_kode, p.rute_kode),
      COALESCE(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode),
      c.petugas_id,
      COALESCE(NULLIF(p.no_urut_rute, 0), 999),
      COALESCE(c.stml, 0),
      COALESCE(c.pakai_lalu, 0),
      'PBPK',
      'DICATAT',
      c.tgl_catat,
      'Terdeteksi dari laporan baca meter ' || c.sumber_catat,
      NOW(),
      NOW()
    FROM pelanggan p
    INNER JOIN cater_baca_meter c ON c.nolg = p.nolg AND c.thbl = ${periode}
    LEFT JOIN daftar_catat dc ON dc.nolg = p.nolg AND dc.periode = ${periode}
    WHERE dc.id IS NULL
      AND ${rawPelPwClause}
      AND c.wilayah_pelayanan_kode IS NOT DISTINCT FROM p.wilayah_pelayanan_kode
      AND NOT EXISTS (
        SELECT 1 FROM periode_penagihan_wilayah ppw
        WHERE ppw.periode = ${periode}
          AND ppw.wilayah_pelayanan_kode = COALESCE(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)
          AND ppw.status = 'TERKUNCI'
      )
      AND (
        p.status NOT IN ('NON AKTIF', 'NON AKTIF (R)')
        OR EXISTS (
          SELECT 1 FROM daftar_catat AS dpm_r_nomor
          WHERE dpm_r_nomor.nolg = p.nolg
            AND dpm_r_nomor.periode = ${periode}
            AND dpm_r_nomor.sumber = 'R_NOMOR'
        )
      )
    ON CONFLICT (periode, nolg) DO NOTHING
  `;
}

export function buildClosingPreviewReadingPwMismatchCount(
  periode: string,
  effectivePws: WilayahPelayananKode[] | null,
): SQL {
  const rawPelPwClause = buildRawSqlWilayahCondition(
    sql`p.wilayah_pelayanan_kode`,
    effectivePws,
  );
  const rawDpmPwClause = buildRawSqlWilayahCondition(
    sql`dc.wilayah_pelayanan_kode`,
    effectivePws,
  );

  return sql`
    SELECT count(*)::int AS count
    FROM (
      SELECT p.nolg
      FROM pelanggan p
      INNER JOIN cater_baca_meter c ON c.nolg = p.nolg AND c.thbl = ${periode}
      LEFT JOIN daftar_catat dc ON dc.nolg = p.nolg AND dc.periode = ${periode}
      WHERE dc.id IS NULL
        AND ${rawPelPwClause}
        AND c.wilayah_pelayanan_kode IS DISTINCT FROM p.wilayah_pelayanan_kode
        AND (
          p.status NOT IN ('NON AKTIF', 'NON AKTIF (R)')
          OR EXISTS (
            SELECT 1 FROM daftar_catat AS dpm_r_nomor
            WHERE dpm_r_nomor.nolg = p.nolg
              AND dpm_r_nomor.periode = ${periode}
              AND dpm_r_nomor.sumber = 'R_NOMOR'
          )
        )
        AND NOT EXISTS (
          SELECT 1 FROM periode_penagihan_wilayah ppw
          WHERE ppw.periode = ${periode}
            AND ppw.wilayah_pelayanan_kode = COALESCE(c.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)
            AND ppw.status = 'TERKUNCI'
        )
      UNION ALL
      SELECT dc.nolg
      FROM daftar_catat dc
      INNER JOIN cater_baca_meter c ON c.nolg = dc.nolg AND c.thbl = dc.periode
      INNER JOIN pelanggan p ON p.nolg = dc.nolg
      WHERE dc.periode = ${periode}
        AND dc.status = 'BELUM_DICATAT'
        AND ${rawDpmPwClause}
        AND (
          c.wilayah_pelayanan_kode IS DISTINCT FROM dc.wilayah_pelayanan_kode
          OR p.wilayah_pelayanan_kode IS DISTINCT FROM dc.wilayah_pelayanan_kode
        )
        AND NOT EXISTS (
          SELECT 1 FROM periode_penagihan_wilayah ppw
          WHERE ppw.periode = ${periode}
            AND ppw.wilayah_pelayanan_kode = dc.wilayah_pelayanan_kode
            AND ppw.status = 'TERKUNCI'
        )
    ) AS mismatched_readings
  `;
}

export function buildClosingPreviewReadingDpmUpdate(
  periode: string,
  effectivePws: WilayahPelayananKode[] | null,
): SQL {
  const rawDpmPwClause = buildRawSqlWilayahCondition(
    sql`dc.wilayah_pelayanan_kode`,
    effectivePws,
  );

  return sql`
    UPDATE daftar_cat AS dc
    SET status = 'DICATAT',
        selesai_at = COALESCE(dc.selesai_at, c.tgl_catat, NOW()),
        updated_at = NOW()
    FROM cater_baca_meter AS c
    INNER JOIN pelanggan AS p ON p.nolg = c.nolg
    WHERE dc.periode = ${periode}
      AND c.thbl = ${periode}
      AND dc.nolg = c.nolg
      AND dc.status = 'BELUM_DICATAT'
      AND c.wilayah_pelayanan_kode IS NOT DISTINCT FROM dc.wilayah_pelayanan_kode
      AND p.wilayah_pelayanan_kode IS NOT DISTINCT FROM dc.wilayah_pelayanan_kode
      AND ${rawDpmPwClause}
      AND NOT EXISTS (
        SELECT 1 FROM periode_penagihan_wilayah ppw
        WHERE ppw.periode = ${periode}
          AND ppw.wilayah_pelayanan_kode = dc.wilayah_pelayanan_kode
          AND ppw.status = 'TERKUNCI'
      )
  `;
}

export async function executeReadingDpmReconciliation(
  execute: (query: SQL) => Promise<unknown>,
  queries: readonly SQL[],
): Promise<void> {
  for (const query of queries) {
    await execute(query);
  }
}

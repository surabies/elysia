import { and, asc, eq, gt, inArray, isNull, lte, or, sql, type Column, type SQL } from 'drizzle-orm';
import {
  db,
  pegawai,
  pelanggan,
  riwayatMutasiWilayah,
  ruteCater,
  userWilayahPelayananScope,
  wilayahPelayanan,
  wilayahPelayananKelurahan,
  type AppRole,
  type DBExecutor,
} from '@cater/db';
import {
  DEFAULT_CROSS_WILAYAH_ROLES,
  WilayahValidationError,
  assertRecordWilayahAccessible,
  normalizeWilayahPelayananKode,
  parseWilayahFilterParam,
  parseWilayahPelayananKodeOrThrow,
  resolveEffectiveWilayahFilter,
  wilayahPelayananToWilayahKerja,
  type WilayahPelayananKode,
  type WilayahPelayananFilterValue,
  type WilayahScopeContext,
} from '@cater/types';
import { isInternalUser } from './access-control';

/**
 * Counter metrik observabilitas in-memory untuk pemantauan keamanan & kualitas data multiwilayah.
 * Tidak menyimpan nomor pelanggan, telepon, atau PII apa pun.
 */
const wilayahObservabilityCounters = {
  crossScopeDenials: 0,
  recordAccessDenials: 0,
  invalidWilayahRequests: 0,
};

export function getWilayahObservabilityMetrics() {
  return { ...wilayahObservabilityCounters };
}

export function applyWilayahSelection(
  scope: WilayahScopeContext,
  rawSelection?: unknown
): WilayahScopeContext {
  const selectedWilayah = parseWilayahFilterParam(rawSelection, 'cater_pw');
  if (selectedWilayah === undefined) {
    const defaultSelection: WilayahPelayananFilterValue | undefined =
      scope.isCrossWilayah
        ? undefined
        : (scope.primaryWilayah ?? scope.allowedWilayah[0]);
    if (defaultSelection) {
      resolveEffectiveWilayahFilter(scope, defaultSelection);
    }
    return { ...scope, selectedWilayah: defaultSelection };
  }

  try {
    resolveEffectiveWilayahFilter(scope, selectedWilayah);
    return { ...scope, selectedWilayah };
  } catch (error) {
    if (error instanceof WilayahValidationError) {
      const defaultSelection =
        scope.isCrossWilayah
          ? undefined
          : (scope.primaryWilayah ?? scope.allowedWilayah[0]);
      return { ...scope, selectedWilayah: defaultSelection };
    }
    throw error;
  }
}

export const SYSTEM_UNRESTRICTED_WILAYAH_SCOPE: WilayahScopeContext = {
  userId: null,
  roles: ['SUPERADMIN'],
  wilayahKerja: 'KANTOR_PUSAT',
  isCrossWilayah: true,
  allowedWilayah: [],
  primaryWilayah: null,
};

/**
 * Membangun WilayahScopeContext sintetis untuk pengujian (`NODE_ENV === 'test'`).
 * Header `x-test-wilayah` mendukung:
 * - `'PW1'` (1 wilayah)
 * - `'PW2,PW3'` (multi-wilayah)
 * - `'KANTOR_PUSAT'` / `'ALL'` (lintas-wilayah)
 * - `'NONE'` (akun tanpa penugasan wilayah -> fail-closed)
 */
export function buildTestWilayahScope(
  roles: AppRole[],
  rawTestWilayahHeader: string | null | undefined,
  userId = 'test-admin'
): WilayahScopeContext {
  if (!rawTestWilayahHeader) {
    return {
      userId,
      roles,
      wilayahKerja: 'KANTOR_PUSAT',
      isCrossWilayah: true,
      allowedWilayah: [],
      primaryWilayah: null,
    };
  }

  const trimmed = rawTestWilayahHeader.trim().toUpperCase();
  if (trimmed === 'KANTOR_PUSAT' || trimmed === 'ALL') {
    return {
      userId,
      roles,
      wilayahKerja: 'KANTOR_PUSAT',
      isCrossWilayah: true,
      allowedWilayah: [],
      primaryWilayah: null,
    };
  }

  if (trimmed === 'NONE') {
    return {
      userId,
      roles,
      wilayahKerja: null,
      isCrossWilayah: false,
      allowedWilayah: [],
      primaryWilayah: null,
    };
  }

  const parsedPws = trimmed
    .split(',')
    .map((part) => parseWilayahPelayananKodeOrThrow(part.trim(), 'x-test-wilayah'));
  const uniquePws = Array.from(new Set(parsedPws));
  const primary = uniquePws[0] ?? null;

  return {
    userId,
    roles,
    wilayahKerja: primary ? wilayahPelayananToWilayahKerja(primary) : null,
    isCrossWilayah: false,
    allowedWilayah: uniquePws,
    primaryWilayah: primary,
  };
}

/**
 * Memuat WilayahScopeContext resmi pengguna dari database (`user_wilayah_pelayanan_scope` + `pegawai`).
 * Fail-closed: tidak pernah jatuh ke fallback PW5 bila pengguna belum memiliki penugasan wilayah.
 */
export async function resolveUserWilayahScope(
  userId: string | null | undefined,
  roles: readonly AppRole[],
  database: DBExecutor = db
): Promise<WilayahScopeContext> {
  if (!userId) {
    return {
      userId: null,
      roles: [...roles],
      wilayahKerja: null,
      isCrossWilayah: false,
      allowedWilayah: [],
      primaryWilayah: null,
    };
  }

  const now = new Date();
  const [scopeRows, pegawaiRows, masterRows, evidenceRows] = await Promise.all([
    database
      .select({
        kode: userWilayahPelayananScope.wilayahPelayananKode,
        isPrimary: userWilayahPelayananScope.isPrimary,
      })
      .from(userWilayahPelayananScope)
      .where(
        and(
          eq(userWilayahPelayananScope.userId, userId),
          lte(userWilayahPelayananScope.validFrom, now),
          or(
            isNull(userWilayahPelayananScope.validTo),
            gt(userWilayahPelayananScope.validTo, now)
          )
        )
      ),
    database
      .select({
        wilayahKerja: pegawai.wilayahKerja,
      })
      .from(pegawai)
      .where(eq(pegawai.userId, userId))
      .limit(1),
    database
      .select({ kode: wilayahPelayanan.kode, nama: wilayahPelayanan.nama })
      .from(wilayahPelayanan)
      .where(eq(wilayahPelayanan.aktif, true)),
    Promise.all([
      database.select({ kode: pelanggan.wilayahPelayananKode }).from(pelanggan).limit(5000),
      database.select({ kode: ruteCater.wilayahPelayananKode }).from(ruteCater).limit(5000),
      database.select({ kode: wilayahPelayananKelurahan.wilayahPelayananKode }).from(wilayahPelayananKelurahan).limit(5000),
      database.select({ kode: userWilayahPelayananScope.wilayahPelayananKode }).from(userWilayahPelayananScope).limit(5000),
    ]),
  ]);

  const rawWilayahKerja = pegawaiRows[0]?.wilayahKerja?.trim() ?? null;
  const evidencedCodes = new Set<string>();
  for (const evidenceSet of evidenceRows) {
    for (const row of evidenceSet) {
      if (row.kode) evidencedCodes.add(row.kode);
    }
  }
  const activeMasterPws = new Set(
    masterRows
      .filter((row) => {
        const isDefaultSeed =
          /^PW[1-6]$/.test(row.kode) &&
          row.nama === `Pelayanan Wilayah ${row.kode.slice(2)}`;
        return !isDefaultSeed || evidencedCodes.has(row.kode);
      })
      .map((row) => normalizeWilayahPelayananKode(row.kode))
      .filter((kode): kode is WilayahPelayananKode => Boolean(kode)),
  );
  const hasTopCrossRole = roles.some((r) =>
    (DEFAULT_CROSS_WILAYAH_ROLES as readonly string[]).includes(r)
  );
  const isHqEmployee =
    rawWilayahKerja?.toUpperCase() === 'KANTOR_PUSAT' && isInternalUser(roles);

  const explicitPws: WilayahPelayananKode[] = [];
  let explicitPrimary: WilayahPelayananKode | null = null;
  for (const row of scopeRows) {
    const pw = normalizeWilayahPelayananKode(row.kode);
    if (pw && activeMasterPws.has(pw) && !explicitPws.includes(pw)) {
      explicitPws.push(pw);
      if (row.isPrimary && !explicitPrimary) {
        explicitPrimary = pw;
      }
    }
  }

  if (hasTopCrossRole || isHqEmployee) {
    return {
      userId,
      roles: [...roles],
      wilayahKerja: rawWilayahKerja ?? 'KANTOR_PUSAT',
      isCrossWilayah: true,
      allowedWilayah: Array.from(activeMasterPws),
      primaryWilayah: explicitPrimary,
    };
  }

  if (explicitPws.length > 0) {
    const primary = explicitPrimary ?? explicitPws[0] ?? null;
    return {
      userId,
      roles: [...roles],
      wilayahKerja:
        rawWilayahKerja ?? (primary ? wilayahPelayananToWilayahKerja(primary) : null),
      isCrossWilayah: false,
      allowedWilayah: explicitPws,
      primaryWilayah: primary,
    };
  }

  const fromPegawaiPw = normalizeWilayahPelayananKode(rawWilayahKerja);
  if (fromPegawaiPw && activeMasterPws.has(fromPegawaiPw)) {
    return {
      userId,
      roles: [...roles],
      wilayahKerja: rawWilayahKerja,
      isCrossWilayah: false,
      allowedWilayah: [fromPegawaiPw],
      primaryWilayah: fromPegawaiPw,
    };
  }

  // Fail-closed: akun tanpa penugasan wilayah mendapatkan allowedWilayah kosong (bukan PW5!)
  return {
    userId,
    roles: [...roles],
    wilayahKerja: rawWilayahKerja,
    isCrossWilayah: false,
    allowedWilayah: [],
    primaryWilayah: null,
  };
}

/**
 * Menyelesaikan daftar PW efektif untuk query backend dengan pencatatan log observabilitas
 * ketika terjadi penolakan akses lintas-wilayah atau kode PW tidak dikenal.
 */
export function resolveScopedWilayahList(
  scope: WilayahScopeContext | undefined,
  requestedPw?: unknown,
  contextLabel = 'backend_query'
): WilayahPelayananKode[] | null {
  try {
    if (!scope) {
      const parsed = parseWilayahFilterParam(requestedPw);
      if (!parsed || parsed === 'ALL') return null;
      return [parsed];
    }
    return resolveEffectiveWilayahFilter(scope, requestedPw);
  } catch (err) {
    if (err instanceof WilayahValidationError) {
      if (err.code === 'FORBIDDEN_WILAYAH_SCOPE') {
        wilayahObservabilityCounters.crossScopeDenials++;
        console.warn('[WILAYAH_SCOPE_DENIED]', {
          context: contextLabel,
          userId: scope?.userId ?? null,
          allowedWilayah: scope?.allowedWilayah ?? [],
          requestedPw: String(requestedPw ?? ''),
        });
      } else {
        wilayahObservabilityCounters.invalidWilayahRequests++;
      }
    }
    throw err;
  }
}

/**
 * Membangun kondisi Drizzle ORM (`SQL | undefined`) dari kolom `wilayah_pelayanan_kode` dan hasil `resolveScopedWilayahList`.
 */
export function buildDrizzleWilayahCondition(
  column: Column,
  effectivePws: WilayahPelayananKode[] | null
): SQL | undefined {
  if (effectivePws === null) return undefined;
  if (effectivePws.length === 0) return sql`1 = 0`;
  if (effectivePws.length === 1) return eq(column, effectivePws[0]!);
  return inArray(column, effectivePws);
}

/**
 * Membangun klausa SQL mentah (`AND col IN (...)` atau `TRUE`) untuk query `db.execute(sql\`...\`)`.
 */
export function buildRawSqlWilayahCondition(
  columnExpr: SQL,
  effectivePws: WilayahPelayananKode[] | null
): SQL {
  if (effectivePws === null) return sql`TRUE`;
  if (effectivePws.length === 0) return sql`FALSE`;
  if (effectivePws.length === 1) return sql`${columnExpr} = ${effectivePws[0]!}`;
  return sql`${columnExpr} IN (${sql.join(
    effectivePws.map((pw) => sql`${pw}`),
    sql`, `
  )})`;
}

/**
 * Memvalidasi akses pengguna terhadap satu record berdasarkan `wilayah_pelayanan_kode` record tersebut.
 */
export function assertScopedRecordAccess(
  scope: WilayahScopeContext | undefined,
  recordWilayahRaw: string | null | undefined,
  resourceLabel = 'Data',
  contextLabel = 'record_access'
): void {
  if (!scope) return;
  try {
    assertRecordWilayahAccessible(scope, recordWilayahRaw, resourceLabel);
  } catch (err) {
    if (err instanceof WilayahValidationError) {
      wilayahObservabilityCounters.recordAccessDenials++;
      console.warn('[WILAYAH_RECORD_DENIED]', {
        context: contextLabel,
        resource: resourceLabel,
        userId: scope.userId,
        allowedWilayah: scope.allowedWilayah,
        recordWilayah: recordWilayahRaw ?? null,
      });
    }
    throw err;
  }
}

/**
 * Memastikan pengguna berwenang melakukan mutasi lintas-PW (dari `pwLama` ke `pwBaru`).
 */
export function assertCrossWilayahMutationAllowed(
  scope: WilayahScopeContext | undefined,
  pwLamaRaw: string | null | undefined,
  pwBaruRaw: string | null | undefined,
  contextLabel = 'cross_wilayah_mutation'
): { pwLama: WilayahPelayananKode | null; pwBaru: WilayahPelayananKode | null; isCrossPw: boolean } {
  const pwLama = normalizeWilayahPelayananKode(pwLamaRaw);
  const pwBaru = normalizeWilayahPelayananKode(pwBaruRaw);
  const isCrossPw = Boolean(pwLama && pwBaru && pwLama !== pwBaru);

  if (!scope) {
    return { pwLama, pwBaru, isCrossPw };
  }

  if (pwLama) {
    assertScopedRecordAccess(scope, pwLama, 'Wilayah asal mutasi', contextLabel);
  }
  if (pwBaru) {
    assertScopedRecordAccess(scope, pwBaru, 'Wilayah tujuan mutasi', contextLabel);
  }

  if (isCrossPw && !scope.isCrossWilayah) {
    const hasBoth =
      Boolean(pwLama && scope.allowedWilayah.includes(pwLama)) &&
      Boolean(pwBaru && scope.allowedWilayah.includes(pwBaru));
    if (!hasBoth) {
      wilayahObservabilityCounters.crossScopeDenials++;
      throw new WilayahValidationError(
        `Mutasi lintas wilayah (${pwLama} -> ${pwBaru}) memerlukan otorisasi lintas-wilayah.`,
        'FORBIDDEN_WILAYAH_SCOPE',
        403
      );
    }
  }

  return { pwLama, pwBaru, isCrossPw };
}

/**
 * Mencatat audit log mutasi wilayah pelayanan pelanggan, rute, atau perubahan scope pengguna.
 */
export async function recordMutasiWilayahAudit(
  entry: {
    entityType: 'PELANGGAN' | 'RUTE' | 'USER_SCOPE';
    entityId: string;
    wilayahLama?: WilayahPelayananKode | null;
    wilayahBaru?: WilayahPelayananKode | null;
    ruteLama?: string | null;
    ruteBaru?: string | null;
    effectiveAt?: Date;
    alasan: string;
    actorUserId?: string | null;
    metadata?: Record<string, unknown>;
  },
  database: DBExecutor = db
) {
  await database.insert(riwayatMutasiWilayah).values({
    entityType: entry.entityType,
    entityId: entry.entityId,
    wilayahLama: entry.wilayahLama ?? null,
    wilayahBaru: entry.wilayahBaru ?? null,
    ruteLama: entry.ruteLama ?? null,
    ruteBaru: entry.ruteBaru ?? null,
    effectiveAt: entry.effectiveAt ?? new Date(),
    alasan: entry.alasan,
    actorUserId: entry.actorUserId ?? null,
    metadata: entry.metadata ?? null,
  });
}

/**
 * Mengambil daftar master Wilayah Pelayanan dinamis beserta ringkasan statistik riil dari database.
 * Jika `scope` disertakan dan pengguna bukan lintas-wilayah (`!scope.isCrossWilayah`),
 * daftar opsi otomatis dibatasi hanya ke wilayah dalam `scope.allowedWilayah`.
 */
export async function listMasterWilayahPelayanan(
  options: {
    scope?: WilayahScopeContext;
    includeStats?: boolean;
    onlyAllowedForScope?: boolean;
  } = {},
  database: DBExecutor = db
) {
  const rows = await database
    .select()
    .from(wilayahPelayanan)
    .where(eq(wilayahPelayanan.aktif, true))
    .orderBy(asc(wilayahPelayanan.urutan));

  const [pelCsvEvidence, ruteEvidence, kelEvidence, scopeEvidence] =
    await Promise.all([
      database
        .select({ kode: pelanggan.wilayahPelayananKode })
        .from(pelanggan)
        .where(sql`${pelanggan.wilayahPelayananKode} IS NOT NULL`)
        .limit(5000),
      database
        .select({ kode: ruteCater.wilayahPelayananKode })
        .from(ruteCater)
        .where(sql`${ruteCater.wilayahPelayananKode} IS NOT NULL`)
        .limit(5000),
      database
        .select({ kode: wilayahPelayananKelurahan.wilayahPelayananKode })
        .from(wilayahPelayananKelurahan)
        .limit(5000),
      database
        .select({ kode: userWilayahPelayananScope.wilayahPelayananKode })
        .from(userWilayahPelayananScope)
        .limit(5000),
    ]);
  const evidencedCodes = new Set<string>();
  for (const row of [...pelCsvEvidence, ...ruteEvidence, ...kelEvidence, ...scopeEvidence]) {
    if (row.kode) evidencedCodes.add(row.kode);
  }

  const operationalRows = rows.filter((row) => {
    const isDefaultSeed =
      /^PW[1-6]$/.test(row.kode) &&
      row.nama === `Pelayanan Wilayah ${row.kode.slice(2)}`;
    return !isDefaultSeed || evidencedCodes.has(row.kode);
  });

  const filteredRows =
    options.onlyAllowedForScope &&
    options.scope &&
    !options.scope.isCrossWilayah
      ? rows.filter((r) =>
          options.scope!.allowedWilayah.includes(r.kode as WilayahPelayananKode)
        )
      : operationalRows;

  if (!options.includeStats) {
    return filteredRows.map((r) => ({
      kode: r.kode as WilayahPelayananKode,
      wpNomor: r.wpNomor,
      nama: r.nama,
      namaKantor: r.namaKantor,
      alamatKantor: r.alamatKantor,
      teleponKantor: r.teleponKantor,
      latitude: r.latitude,
      longitude: r.longitude,
      aktif: r.aktif,
      urutan: r.urutan,
    }));
  }

  const [pelCounts, ruteCounts, kelCounts] = await Promise.all([
    database
      .select({
        kode: pelanggan.wilayahPelayananKode,
        total: sql<number>`count(*)::int`,
        aktif: sql<number>`count(*) filter (where upper(trim(${pelanggan.status})) = 'PELANGGAN AKTIF')::int`,
      })
      .from(pelanggan)
      .groupBy(pelanggan.wilayahPelayananKode),
    database
      .select({
        kode: ruteCater.wilayahPelayananKode,
        total: sql<number>`count(*)::int`,
      })
      .from(ruteCater)
      .where(eq(ruteCater.aktif, true))
      .groupBy(ruteCater.wilayahPelayananKode),
    database
      .select({
        kode: wilayahPelayananKelurahan.wilayahPelayananKode,
        total: sql<number>`count(*)::int`,
      })
      .from(wilayahPelayananKelurahan)
      .groupBy(wilayahPelayananKelurahan.wilayahPelayananKode),
  ]);

  const pelByPw = new Map(pelCounts.map((c) => [c.kode, c]));
  const ruteByPw = new Map(ruteCounts.map((c) => [c.kode, c.total]));
  const kelByPw = new Map(kelCounts.map((c) => [c.kode, c.total]));

  return filteredRows.map((r) => {
    const pel = pelByPw.get(r.kode);
    return {
      kode: r.kode as WilayahPelayananKode,
      wpNomor: r.wpNomor,
      nama: r.nama,
      namaKantor: r.namaKantor,
      alamatKantor: r.alamatKantor,
      teleponKantor: r.teleponKantor,
      latitude: r.latitude,
      longitude: r.longitude,
      aktif: r.aktif,
      urutan: r.urutan,
      stats: {
        totalPelanggan: pel?.total ?? 0,
        pelangganAktif: pel?.aktif ?? 0,
        totalRute: ruteByPw.get(r.kode) ?? 0,
        totalKelurahan: kelByPw.get(r.kode) ?? 0,
      },
    };
  });
}

export async function updateMasterWilayahPelayanan(
  rawKode: string,
  input: {
    nama?: string;
    namaKantor?: string | null;
    alamatKantor?: string | null;
    teleponKantor?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    aktif?: boolean;
  },
  database: DBExecutor = db
) {
  const kode = parseWilayahPelayananKodeOrThrow(rawKode, 'kode');
  const [updated] = await database
    .update(wilayahPelayanan)
    .set({
      ...(input.nama !== undefined ? { nama: input.nama.trim() } : {}),
      ...(input.namaKantor !== undefined ? { namaKantor: input.namaKantor?.trim() || null } : {}),
      ...(input.alamatKantor !== undefined
        ? { alamatKantor: input.alamatKantor?.trim() || null }
        : {}),
      ...(input.teleponKantor !== undefined
        ? { teleponKantor: input.teleponKantor?.trim() || null }
        : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
      ...(input.aktif !== undefined ? { aktif: input.aktif } : {}),
      updatedAt: new Date(),
    })
    .where(eq(wilayahPelayanan.kode, kode))
    .returning();

  return updated ?? null;
}

export async function createMasterWilayahPelayanan(
  input: {
    kode: string;
    nama?: string;
    namaKantor?: string | null;
    alamatKantor?: string | null;
    teleponKantor?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    aktif?: boolean;
    urutan?: number;
  },
  database: DBExecutor = db
) {
  const kode = parseWilayahPelayananKodeOrThrow(input.kode, 'kode');
  const wpNomor = /^PW[1-9][0-9]*$/.test(kode) ? kode.slice(2) : kode;
  const [created] = await database
    .insert(wilayahPelayanan)
    .values({
      kode,
      wpNomor,
      nama: input.nama?.trim() || `Pelayanan Wilayah ${wpNomor}`,
      namaKantor: input.namaKantor?.trim() || null,
      alamatKantor: input.alamatKantor?.trim() || null,
      teleponKantor: input.teleponKantor?.trim() || null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      aktif: input.aktif ?? true,
      urutan: input.urutan ?? Number(wpNomor),
    })
    .onConflictDoUpdate({
      target: wilayahPelayanan.kode,
      set: {
        nama: input.nama?.trim() || `Pelayanan Wilayah ${wpNomor}`,
        namaKantor: input.namaKantor?.trim() || null,
        alamatKantor: input.alamatKantor?.trim() || null,
        teleponKantor: input.teleponKantor?.trim() || null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        aktif: input.aktif ?? true,
        urutan: input.urutan ?? Number(wpNomor),
        updatedAt: new Date(),
      },
    })
    .returning();

  return created ?? null;
}

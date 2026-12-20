import fs from 'fs';
import path from 'path';
import { inArray, sql } from 'drizzle-orm';
import {
  db,
  areaLayanan,
  pelanggan,
  pengaduan,
  ruteCater,
  kelurahan,
  kecamatan,
  pipaJaringan,
  sumberAir,
  wilayahPelayananKelurahan,
} from '@cater/db';
import type { WilayahPelayananKode, WilayahScopeContext } from '@cater/types';
import {
  buildRawSqlWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import type {
  FC,
  RingkasanAsetPeta,
  RingkasanLaporanPeta,
  StatistikPipaJaringan,
  SumberAirItem,
  StatistikStatusPelanggan,
} from './types';

export interface PetaWilayahScopeOptions {
  scope?: WilayahScopeContext;
  pw?: string;
}

export interface BarisKebocoran {
  id: string;
  tiket: string;
  judul: string;
  status: string;
  prioritas: string;
  alamat: string | null;
  kelurahan: string | null;
  dibuat: Date;
  longitude: number;
  latitude: number;
}

function dapatkanBaris<T = any>(res: any): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.rows)) return res.rows;
  return [];
}

function resolveGeoJsonPath(filename: string): string | null {
  const candidates = [
    path.join(process.cwd(), 'packages', 'db', 'data', filename),
    path.join(process.cwd(), '..', '..', 'packages', 'db', 'data', filename),
    path.join(process.cwd(), '..', 'packages', 'db', 'data', filename),
  ];

  for (const p of candidates) {
    if (fs.existsSync(/* turbopackIgnore: true */ p)) return p;
  }
  return null;
}

let cachedVerifikasiFeatures: any[] | null = null;
function dapatkanVerifikasiFeatures(): any[] {
  if (cachedVerifikasiFeatures) return cachedVerifikasiFeatures;
  try {
    const geoJsonPath = resolveGeoJsonPath('Data_verifikasi.geojson');
    if (geoJsonPath) {
      const raw = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ geoJsonPath, 'utf-8'));
      if (Array.isArray(raw.features)) {
        cachedVerifikasiFeatures = raw.features;
        return raw.features;
      }
    }
  } catch (err) {
    console.warn('[LOAD_DATA_VERIFIKASI_WARN]', err);
  }
  return [];
}

const JUMLAH_WARNA = 3;

/**
 * Pewarnaan peta: kelurahan yang bersinggungan diusahakan tidak sewarna.
 */
async function hitungWarnaPerKelurahan(ids: string[]): Promise<Map<string, number>> {
  const warna = new Map<string, number>();
  if (ids.length === 0) return warna;

  try {
    const res = await db.execute<{ a: string; b: string }>(sql`
      SELECT a.kode_desa AS a, b.kode_desa AS b
      FROM area_layanan a
      JOIN area_layanan b ON a.kode_desa < b.kode_desa
        AND ST_Touches(
          ST_SetSRID(ST_GeomFromGeoJSON(a.geometry::text), 4326),
          ST_SetSRID(ST_GeomFromGeoJSON(b.geometry::text), 4326)
        )
      WHERE a.geometry IS NOT NULL AND b.geometry IS NOT NULL
    `);

    const tetangga = new Map<string, Set<string>>(ids.map((x) => [x, new Set<string>()]));
    for (const row of dapatkanBaris(res)) {
      tetangga.get(row.a)?.add(row.b);
      tetangga.get(row.b)?.add(row.a);
    }

    const urut = [...ids].sort(
      (x, y) => (tetangga.get(y)?.size ?? 0) - (tetangga.get(x)?.size ?? 0)
    );

    for (const k of urut) {
      const terpakai = new Set<number>();
      for (const t of tetangga.get(k) ?? []) {
        const w = warna.get(t);
        if (w !== undefined) terpakai.add(w);
      }
      let pilih = 0;
      while (pilih < JUMLAH_WARNA && terpakai.has(pilih)) pilih++;
      warna.set(k, pilih);
    }
    return warna;
  } catch {
    ids.forEach((id, idx) => {
      warna.set(id, idx % JUMLAH_WARNA);
    });
    return warna;
  }
}

/**
 * Poligon batas kelurahan sesuai cakupan wilayah pelayanan aktif dari master.
 */
export async function batasKelurahanFC(
  options?: PetaWilayahScopeOptions
): Promise<FC> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.kelurahan'
  );
  if (effectivePws !== null && effectivePws.length === 0) {
    return { type: 'FeatureCollection', features: [] };
  }

  const features: FC['features'] = [];
  const ids: string[] = [];

  try {
    let allowedKelKodes: Set<string> | null = null;
    if (effectivePws !== null) {
      const bridgeRows = await db
        .select({ kelurahanKode: wilayahPelayananKelurahan.kelurahanKode })
        .from(wilayahPelayananKelurahan)
        .where(inArray(wilayahPelayananKelurahan.wilayahPelayananKode, effectivePws));
      allowedKelKodes = new Set(bridgeRows.map((r) => r.kelurahanKode));
      if (allowedKelKodes.size === 0) {
        return { type: 'FeatureCollection', features: [] };
      }
    }

    // 1. Ambil kelurahan resmi dari master database (difilter sesuai PW bila scoped)
    const allDbKels = await db.select().from(kelurahan);
    const dbKels = allowedKelKodes
      ? allDbKels.filter((k) => allowedKelKodes!.has(k.kode))
      : allDbKels;
    const dbKecs = await db.select().from(kecamatan);
    const kecMap = new Map(dbKecs.map((k) => [k.kode, k.nama]));

    // 2. Ambil geometri dari tabel area_layanan
    let rows: (typeof areaLayanan.$inferSelect)[] = [];
    try {
      rows = await db.select().from(areaLayanan);
    } catch (dbErr) {
      console.warn('[BATAS_KELURAHAN_AREA_LAYANAN_WARN]', dbErr);
    }
    const areaMap = new Map(rows.map((r) => [r.kodeDesa, r]));

    // 3. Fallback jika area_layanan kosong, baca dari Area_layanan.geojson
    const geoJsonMap = new Map<string, any>();
    if (rows.length === 0) {
      const p = resolveGeoJsonPath('Area_layanan.geojson');
      if (p) {
        const raw = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ p, 'utf-8'));
        const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
        for (const f of raw.features || []) {
          const desa = f.properties?.DESA_KELUR || f.properties?.DESA || '';
          geoJsonMap.set(normalize(desa), f);
        }
      }
    }

    const pelPwClause = buildRawSqlWilayahCondition(
      sql`p.wilayah_pelayanan_kode`,
      effectivePws
    );

    // 4. Hitung statistik pelanggan per kelurahan dari tabel pelanggan (sesuai PW aktif)
    const statsMap = new Map<string, any>();
    try {
      const statsRes = await db.execute<any>(sql`
        SELECT 
          p.kelurahan_kode AS "kelurahanKode",
          count(*) FILTER (WHERE p.status = 'PELANGGAN AKTIF' OR p.status = 'AKTIF')::int AS "pelangganAktif",
          count(*) FILTER (WHERE p.status NOT IN ('PELANGGAN AKTIF', 'AKTIF'))::int AS "pelangganNonaktif",
          count(*) FILTER (WHERE p.status = 'TUTUP_SEMENTARA')::int AS "tutupSementara",
          count(*) FILTER (WHERE p.status = 'DISEGEL')::int AS "disegel",
          count(*) FILTER (WHERE p.status = 'TUTUP_SPT')::int AS "tutupSpt",
          count(*) FILTER (WHERE p.status = 'DICABUT' OR p.status = 'DIHAPUS')::int AS "pelangganDihapus",
          count(*)::int AS "totalPelanggan"
        FROM pelanggan p
        WHERE p.kelurahan_kode IS NOT NULL
          AND ${pelPwClause}
        GROUP BY p.kelurahan_kode
      `);
      for (const s of dapatkanBaris(statsRes)) {
        if (s.kelurahanKode) statsMap.set(s.kelurahanKode, s);
      }
    } catch (e) {
      console.warn('[PETA_WILAYAH_STATS_WARN]', e);
    }

    // 4b. Hitung statistik pengaduan & kebocoran riil per kelurahan dari tabel pengaduan
    const pengaduanMap = new Map<string, any>();
    try {
      const pgPwClause = buildRawSqlWilayahCondition(
        sql`COALESCE(pg.wilayah_pelayanan_kode, p.wilayah_pelayanan_kode)`,
        effectivePws
      );
      const pgRes = await db.execute<any>(sql`
        SELECT 
          p.kelurahan_kode AS "kelurahanKode",
          count(*)::int AS "totalPengaduan",
          count(*) FILTER (WHERE pg.status NOT IN ('SELESAI', 'DITOLAK', 'DITUTUP'))::int AS "pengaduanAktif",
          count(*) FILTER (WHERE pg.jenis = 'BOCOR_PIPA_DINAS')::int AS "kebocoran"
        FROM pengaduan pg
        JOIN pelanggan p ON p.nolg = pg.pelanggan_id
        WHERE p.kelurahan_kode IS NOT NULL
          AND ${pgPwClause}
        GROUP BY p.kelurahan_kode
      `);
      for (const pg of dapatkanBaris(pgRes)) {
        if (pg.kelurahanKode) pengaduanMap.set(pg.kelurahanKode, pg);
      }
    } catch (e) {
      console.warn('[PETA_WILAYAH_PENGADUAN_WARN]', e);
    }

    // 5. Data verifikasi hanya dipakai jika sumber master berisi pemetaan wilayah yang relevan.
    const verifikasiList = dapatkanVerifikasiFeatures();
    const verifMap = new Map<string, { potensi: number; eksPelanggan: number }>();
    const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

    for (const vf of verifikasiList) {
      const kelNama = vf.properties?.KELURAHAN;
      if (!kelNama) continue;
      const key = normalize(kelNama);
      const cur = verifMap.get(key) || { potensi: 0, eksPelanggan: 0 };
      if (vf.properties?.['Status Kepelangganan'] === 'Non Pelanggan') {
        cur.potensi++;
      } else if (vf.properties?.['Status Kepelangganan'] === 'Eks Pelanggan') {
        cur.eksPelanggan++;
      }
      verifMap.set(key, cur);
    }

    // 6. Bentuk fitur GeoJSON hanya untuk 21 kelurahan resmi
    for (const k of dbKels) {
      let geom = areaMap.get(k.kode)?.geometry;
      const namaKec = (k.kecamatanKode ? kecMap.get(k.kecamatanKode) : undefined) || areaMap.get(k.kode)?.kecamatan || 'BANDUNG';

      if (!geom && geoJsonMap.size > 0) {
        const feat = geoJsonMap.get(normalize(k.nama));
        if (feat) {
          geom = feat.geometry;
        }
      }

      if (!geom) continue;

      ids.push(k.kode);
      const st = statsMap.get(k.kode) || {};
      const vfStat = verifMap.get(normalize(k.nama)) || { potensi: 0, eksPelanggan: 0 };
      const pgStat = pengaduanMap.get(k.kode) || {};

      const plgAktif = st.pelangganAktif ?? 0;
      const tutupSementara = st.tutupSementara ?? 0;
      const disegel = st.disegel ?? 0;
      const tutupSpt = st.tutupSpt ?? 0;
      const pelangganDihapus = st.pelangganDihapus ?? 0;
      const eksPelanggan = vfStat.eksPelanggan ?? 0;
      const pelangganDicabut = tutupSementara + disegel + tutupSpt + pelangganDihapus + eksPelanggan;
      const pelangganPotensial = vfStat.potensi ?? 0;

      features.push({
        type: 'Feature',
        geometry: geom,
        properties: {
          id: k.kode,
          kode: k.kode,
          nama: k.nama,
          kecamatan: namaKec,
          totalPelanggan: plgAktif + pelangganDicabut,
          pelangganAktif: plgAktif,
          pelangganDicabut,
          pelangganPotensial,
          potensi: pelangganPotensial,
          tutupSementara,
          disegel,
          tutupSpt,
          pelangganDihapus,
          eksPelanggan,
          riwayatPemutusan: pelangganDicabut,
          pengaduan: pgStat.totalPengaduan ?? 0,
          pengaduanAktif: pgStat.pengaduanAktif ?? 0,
          kebocoran: pgStat.kebocoran ?? 0,
        },
      });
    }
  } catch (err) {
    console.warn('[BATAS_KELURAHAN_DB_WARN]', err);
  }

  const warnaMap = await hitungWarnaPerKelurahan(ids);
  for (const f of features) {
    const id = f.properties.id as string;
    f.properties.warna = warnaMap.get(id) ?? 0;
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Poligon batas kecamatan: Dibatasi HANYA 7 Kecamatan resmi yang ada di tabel master kecamatan database.
 */
export async function batasKecamatanFC(
  options?: PetaWilayahScopeOptions
): Promise<FC> {
  const kelFC = await batasKelurahanFC(options);
  if (!kelFC || kelFC.features.length === 0) {
    return { type: 'FeatureCollection', features: [] };
  }

  const kecMap = new Map<string, any[]>();
  for (const f of kelFC.features) {
    const kec = f.properties.kecamatan as string;
    if (!kec) continue;
    const list = kecMap.get(kec) ?? [];
    list.push(f);
    kecMap.set(kec, list);
  }

  const features: FC['features'] = [];
  for (const [kec, feats] of kecMap.entries()) {
    const firstGeom = feats[0]?.geometry;
    if (firstGeom) {
      const stats = feats.reduce(
        (acc, curr) => ({
          totalPelanggan: acc.totalPelanggan + (curr.properties.totalPelanggan || 0),
          pelangganAktif: acc.pelangganAktif + (curr.properties.pelangganAktif || 0),
          pelangganDicabut: acc.pelangganDicabut + (curr.properties.pelangganDicabut || 0),
          pelangganPotensial: acc.pelangganPotensial + (curr.properties.pelangganPotensial || 0),
          tutupSementara: acc.tutupSementara + (curr.properties.tutupSementara || 0),
          disegel: acc.disegel + (curr.properties.disegel || 0),
          tutupSpt: acc.tutupSpt + (curr.properties.tutupSpt || 0),
          pelangganDihapus: acc.pelangganDihapus + (curr.properties.pelangganDihapus || 0),
          potensi: acc.potensi + (curr.properties.potensi || 0),
          eksPelanggan: acc.eksPelanggan + (curr.properties.eksPelanggan || 0),
          riwayatPemutusan: acc.riwayatPemutusan + (curr.properties.riwayatPemutusan || 0),
          pengaduan: acc.pengaduan + (curr.properties.pengaduan || 0),
          pengaduanAktif: acc.pengaduanAktif + (curr.properties.pengaduanAktif || 0),
          kebocoran: acc.kebocoran + (curr.properties.kebocoran || 0),
        }),
        {
          totalPelanggan: 0,
          pelangganAktif: 0,
          pelangganDicabut: 0,
          pelangganPotensial: 0,
          tutupSementara: 0,
          disegel: 0,
          tutupSpt: 0,
          pelangganDihapus: 0,
          potensi: 0,
          eksPelanggan: 0,
          riwayatPemutusan: 0,
          pengaduan: 0,
          pengaduanAktif: 0,
          kebocoran: 0,
        }
      );

      features.push({
        type: 'Feature',
        geometry: firstGeom,
        properties: {
          id: `kec-${kec.toLowerCase().replace(/\s+/g, '-')}`,
          kode: `KEC-${kec.toUpperCase()}`,
          nama: kec,
          ...stats,
        },
      });
    }
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Titik sambungan pelanggan berkoordinat dari tabel pelanggan.
 */
export async function titikPelangganFC(
  limit = 25000,
  options?: PetaWilayahScopeOptions
): Promise<FC> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.titik-pelanggan'
  );
  const pelPwClause = buildRawSqlWilayahCondition(
    sql`p.wilayah_pelayanan_kode`,
    effectivePws
  );
  try {
    const res = await db.execute<any>(sql`
      SELECT 
        p.nolg AS id, 
        p.nama, 
        p.alamat, 
        p.nolg AS nomor,
        p.status, 
        k.nama AS kelurahan,
        kc.nama AS kecamatan,
        p.rute_kode AS "kodeRute",
        p.no_urut_rute AS "noUrutRute", 
        (p.status = 'DICABUT' OR p.status = 'DIHAPUS') AS dihapus,
        ST_AsGeoJSON(p.titik_lokasi)::json AS geom
      FROM pelanggan p
      LEFT JOIN kelurahan k ON k.kode = p.kelurahan_kode
      LEFT JOIN kecamatan kc ON kc.kode = k.kecamatan_kode
      WHERE p.titik_lokasi IS NOT NULL
        AND ${pelPwClause}
      ORDER BY p.nolg
      LIMIT ${limit}
    `);

    const features: FC['features'] = dapatkanBaris(res).map((row: any) => {
      const isAktif = row.status === 'PELANGGAN AKTIF' || row.status === 'AKTIF';
      const kategoriUtama = isAktif ? 'Pelanggan Aktif' : 'Dicabut';
      const kriteriaCabut = isAktif
        ? null
        : row.status === 'TUTUP_SEMENTARA'
        ? 'Tutup Sementara'
        : row.status === 'TUTUP_SPT'
        ? 'Tutup SPT'
        : row.status === 'DISEGEL'
        ? 'Disegel'
        : 'Dicabut';

      return {
        type: 'Feature',
        geometry: row.geom,
        properties: {
          id: row.id,
          nama: row.nama,
          alamat: row.alamat,
          nomor: row.nomor,
          status: row.status,
          kategoriUtama,
          kriteriaCabut,
          kelurahan: row.kelurahan,
          kecamatan: row.kecamatan,
          kodeRute: row.kodeRute,
          noUrutRute: row.noUrutRute,
          dihapus: !isAktif,
        },
      };
    });

    return {
      type: 'FeatureCollection',
      features,
    };
  } catch (err) {
    console.warn('[TITIK_PELANGGAN_PETA_WARN]', err);
    return { type: 'FeatureCollection', features: [] };
  }
}

/**
 * Ringkasan cakupan koordinat pelanggan untuk panel informasi.
 */
export async function ringkasanKoordinatPelanggan(
  options?: PetaWilayahScopeOptions
) {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.ringkasan-koordinat'
  );
  const pelPwClause = buildRawSqlWilayahCondition(
    sql`wilayah_pelayanan_kode`,
    effectivePws
  );
  try {
    const res = await db.execute<{ total: number; berkoordinat: number }>(sql`
      SELECT 
        count(*)::int AS total,
        count(*) FILTER (WHERE titik_lokasi IS NOT NULL)::int AS berkoordinat
      FROM pelanggan
      WHERE ${pelPwClause}
    `);
    const row = dapatkanBaris(res)[0];
    const total = Number(row?.total ?? 0);
    const berkoordinat = Number(row?.berkoordinat ?? 0);
    return {
      total,
      berkoordinat,
      tanpaKoordinat: Math.max(0, total - berkoordinat),
    };
  } catch {
    return { total: 0, berkoordinat: 0, tanpaKoordinat: 0 };
  }
}

/**
 * Geometri rute catat meter (jika tersedia).
 */
export async function ruteFC(
  options?: PetaWilayahScopeOptions
): Promise<FC> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.rute'
  );
  const rutePwClause = buildRawSqlWilayahCondition(
    sql`wilayah_pelayanan_kode`,
    effectivePws
  );
  try {
    const _res = await db.execute<any>(sql`
      SELECT kode AS id, kode, seksi_kode AS "noUrut"
      FROM rute_cater
      WHERE ${rutePwClause}
      LIMIT 100
    `);

    return {
      type: 'FeatureCollection',
      features: [],
    };
  } catch {
    return { type: 'FeatureCollection', features: [] };
  }
}

/**
 * Titik pelanggan potensial: Mengambil 728 titik 'Non Pelanggan' dari Data_verifikasi.geojson.
 */
export async function titikPotensiFC(
  options?: PetaWilayahScopeOptions
): Promise<FC> {
  void resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.potensi'
  );
  const verifFeatures: any[] = [];
  const potFeatures = verifFeatures
    .filter((f) => f.properties?.['Status Kepelangganan'] === 'Non Pelanggan' && f.geometry?.coordinates)
    .map((f, idx) => {
      const p = f.properties || {};
      const alamat = [
        p.Alamat,
        p['Nama Jalan'] ? `Jl. ${p['Nama Jalan']}` : '',
        p['Nomor Rumah'] ? `No. ${p['Nomor Rumah']}` : '',
        p.RT ? `RT ${p.RT}` : '',
        p.RW ? `RW ${p.RW}` : '',
        p.KELURAHAN,
      ]
        .filter(Boolean)
        .join(' ');

      return {
        type: 'Feature' as const,
        geometry: f.geometry,
        properties: {
          id: p['Response Code'] || `potensi-${idx}`,
          alamat: alamat || 'Lokasi Potensial',
          status: 'PROSPEK',
          kategori: p['Kategori Pelanggan'] || p['Peruntukan Bangunan'] || 'Rumah Tangga',
          catatan:
            p['Catatan Survei'] ||
            p['Jenis Lahan'] ||
            (p['Luas Bangunan (m2)'] ? `Luas: ${p['Luas Bangunan (m2)']} m²` : null),
          kodeRute: p.KODE || null,
          kodeSurvei: p['Response Code'] || null,
        },
      };
    });

  return {
    type: 'FeatureCollection',
    features: potFeatures,
  };
}

/**
 * Titik riwayat pencabutan / eks pelanggan: Mengambil 219 titik 'Eks Pelanggan' dari Data_verifikasi.geojson.
 */
export async function titikEksPelangganFC(
  options?: PetaWilayahScopeOptions
): Promise<FC> {
  void resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.eks-pelanggan'
  );
  const verifFeatures: any[] = [];
  const eksFeatures = verifFeatures
    .filter((f) => f.properties?.['Status Kepelangganan'] === 'Eks Pelanggan' && f.geometry?.coordinates)
    .map((f, idx) => {
      const p = f.properties || {};
      const tglCabut = p['Tanggal Cabut']
        ? String(p['Tanggal Cabut']).replace(/[^0-9]/g, '').slice(0, 6)
        : 202508;
      const alamat = [
        p.Alamat,
        p['Nama Jalan'] ? `Jl. ${p['Nama Jalan']}` : '',
        p['Nomor Rumah'] ? `No. ${p['Nomor Rumah']}` : '',
        p.KELURAHAN,
      ]
        .filter(Boolean)
        .join(' ');

      return {
        type: 'Feature' as const,
        geometry: f.geometry,
        properties: {
          id: p['Nomor Eks Pelanggan'] || p['Response Code'] || `eks-${idx}`,
          nomor: p['Nomor Eks Pelanggan'] || p['Nomor Pelanggan'] || '-',
          nama: p['Nama Jalan'] ? `Eks di ${p['Nama Jalan']}` : (alamat || 'Pelanggan Dicabut'),
          kategoriUtama: 'Dicabut',
          kriteriaCabut: 'Eks Pelanggan',
          periode: Number(tglCabut) || 202508,
          jenis: 'PENCABUTAN_SURVEI',
          sumberData: 'SURVEI_GEOJSON',
          catatan: p['Catatan Survei'] || 'Verifikasi Lapangan mWater',
          kodeSurvei: p['Response Code'] || null,
        },
      };
    });

  return {
    type: 'FeatureCollection',
    features: eksFeatures,
  };
}

/**
 * Semua pengaduan yang memiliki titik kejadian.
 */
export async function titikPengaduanFC(
  options?: PetaWilayahScopeOptions
): Promise<FC> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.pengaduan'
  );
  const pgPwClause = buildRawSqlWilayahCondition(
    sql`COALESCE(p.wilayah_pelayanan_kode, pl.wilayah_pelayanan_kode)`,
    effectivePws
  );
  try {
    const res = await db.execute<any>(sql`
      SELECT 
        p.id, 
        p.nomor_tiket AS tiket, 
        p.jenis::text AS jenis, 
        p.judul,
        p.status::text AS status, 
        p.prioritas::text AS prioritas,
        p.alamat_kejadian AS alamat,
        ST_AsGeoJSON(p.koordinat)::json AS geom
      FROM pengaduan p
      LEFT JOIN pelanggan pl ON pl.nolg = p.pelanggan_id
      WHERE p.koordinat IS NOT NULL
        AND ${pgPwClause}
      ORDER BY p.created_at DESC
      LIMIT 2000
    `);

    const features: FC['features'] = dapatkanBaris(res).map((r: any) => ({
      type: 'Feature',
      geometry: r.geom,
      properties: {
        id: r.id,
        tiket: r.tiket,
        jenis: r.jenis,
        judul: r.judul,
        status: r.status,
        prioritas: r.prioritas,
        alamat: r.alamat,
      },
    }));

    return {
      type: 'FeatureCollection',
      features,
    };
  } catch (err) {
    console.warn('[TITIK_PENGADUAN_PETA_WARN]', err);
    return { type: 'FeatureCollection', features: [] };
  }
}

/**
 * Daftar kebocoran pipa dinas yang masih aktif untuk antrean di panel peta.
 */
export async function daftarKebocoranAktifPeta(
  options?: PetaWilayahScopeOptions
): Promise<BarisKebocoran[]> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.kebocoran-aktif'
  );
  const pgPwClause = buildRawSqlWilayahCondition(
    sql`COALESCE(p.wilayah_pelayanan_kode, pl.wilayah_pelayanan_kode)`,
    effectivePws
  );
  try {
    const res = await db.execute<any>(sql`
      SELECT 
        p.id, 
        p.nomor_tiket AS tiket, 
        p.judul, 
        p.status::text AS status,
        p.prioritas::text AS prioritas, 
        p.alamat_kejadian AS alamat,
        p.created_at AS dibuat,
        ST_X(p.koordinat) AS longitude, 
        ST_Y(p.koordinat) AS latitude
      FROM pengaduan p
      LEFT JOIN pelanggan pl ON pl.nolg = p.pelanggan_id
      WHERE p.jenis = 'BOCOR_PIPA_DINAS'
        AND p.status NOT IN ('SELESAI', 'DITOLAK', 'DITUTUP')
        AND p.koordinat IS NOT NULL
        AND ${pgPwClause}
      ORDER BY 
        CASE p.prioritas
          WHEN 'DARURAT' THEN 4
          WHEN 'TINGGI' THEN 3
          WHEN 'NORMAL' THEN 2
          WHEN 'RENDAH' THEN 1
          ELSE 0
        END DESC,
        p.created_at DESC
      LIMIT 100
    `);

    return dapatkanBaris(res).map((row: any) => ({
      id: row.id,
      tiket: row.tiket,
      judul: row.judul,
      status: row.status,
      prioritas: row.prioritas,
      alamat: row.alamat,
      kelurahan: null,
      dibuat: new Date(row.dibuat),
      longitude: Number(row.longitude),
      latitude: Number(row.latitude),
    }));
  } catch (err) {
    console.warn('[DAFTAR_KEBOCORAN_PETA_WARN]', err);
    return [];
  }
}

/**
 * Ringkasan KPI dan tren laporan kebocoran.
 */
export async function ringkasanLaporanPeta(
  options?: PetaWilayahScopeOptions
): Promise<RingkasanLaporanPeta> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.ringkasan-laporan'
  );
  const pgPwClause = buildRawSqlWilayahCondition(
    sql`COALESCE(p.wilayah_pelayanan_kode, pl.wilayah_pelayanan_kode)`,
    effectivePws
  );
  try {
    const [kpiRes, trenRes] = await Promise.all([
      db.execute<any>(sql`
        SELECT
          count(*) FILTER (WHERE p.status NOT IN ('SELESAI', 'DITOLAK', 'DITUTUP'))::int AS aktif,
          count(*) FILTER (WHERE p.created_at >= now() - interval '30 days')::int AS "laporan30Hari",
          avg(extract(epoch FROM (p.respons_at - p.created_at)) / 3600)
            FILTER (WHERE p.respons_at IS NOT NULL)::float AS "rataRataResponsJam",
          avg(extract(epoch FROM (p.selesai_at - p.created_at)) / 3600)
            FILTER (WHERE p.selesai_at IS NOT NULL)::float AS "rataRataPenyelesaianJam"
        FROM pengaduan p
        LEFT JOIN pelanggan pl ON pl.nolg = p.pelanggan_id
        WHERE p.jenis = 'BOCOR_PIPA_DINAS'
          AND ${pgPwClause}
      `),
      db.execute<any>(sql`
        WITH bulan AS (
          SELECT generate_series(
            date_trunc('month', now()) - interval '5 months',
            date_trunc('month', now()),
            interval '1 month'
          ) AS mulai
        ),
        scoped_pengaduan AS (
          SELECT p.id, p.created_at
          FROM pengaduan p
          LEFT JOIN pelanggan pl ON pl.nolg = p.pelanggan_id
          WHERE p.jenis = 'BOCOR_PIPA_DINAS'
            AND ${pgPwClause}
        )
        SELECT 
          to_char(bulan.mulai, 'YYYY-MM') AS bulan, 
          count(p.id)::int AS jumlah
        FROM bulan
        LEFT JOIN scoped_pengaduan p
          ON p.created_at >= bulan.mulai
          AND p.created_at < bulan.mulai + interval '1 month'
        GROUP BY bulan.mulai
        ORDER BY bulan.mulai
      `),
    ]);

    const kpi = dapatkanBaris(kpiRes)[0] || {};
    return {
      aktif: Number(kpi.aktif ?? 0),
      laporan30Hari: Number(kpi.laporan30Hari ?? 0),
      rataRataResponsJam:
        kpi.rataRataResponsJam !== null && kpi.rataRataResponsJam !== undefined
          ? Number(kpi.rataRataResponsJam)
          : null,
      rataRataPenyelesaianJam:
        kpi.rataRataPenyelesaianJam !== null && kpi.rataRataPenyelesaianJam !== undefined
          ? Number(kpi.rataRataPenyelesaianJam)
          : null,
      trenBulanan: dapatkanBaris(trenRes).map((r: any) => ({
        bulan: r.bulan,
        jumlah: Number(r.jumlah ?? 0),
      })),
      hotspot: [],
    };
  } catch (err) {
    console.warn('[RINGKASAN_LAPORAN_PETA_WARN]', err);
    return {
      aktif: 0,
      laporan30Hari: 0,
      rataRataResponsJam: null,
      rataRataPenyelesaianJam: null,
      trenBulanan: [],
      hotspot: [],
    };
  }
}

/**
 * Ringkasan kesiapan data aset spasial: tepat 21 kelurahan operasional.
 */
export async function ringkasanAsetPeta(
  options?: PetaWilayahScopeOptions
): Promise<RingkasanAsetPeta> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.ringkasan-aset'
  );
  const rutePwClause = buildRawSqlWilayahCondition(
    sql`wilayah_pelayanan_kode`,
    effectivePws
  );
  const pelPwClause = buildRawSqlWilayahCondition(
    sql`wilayah_pelayanan_kode`,
    effectivePws
  );
  const kelPwClause = buildRawSqlWilayahCondition(
    sql`wpk.wilayah_pelayanan_kode`,
    effectivePws
  );

  try {
    const [ruteRes, plgRes, kelRes] = await Promise.all([
      db.execute<any>(sql`SELECT count(*)::int AS total FROM rute_cater WHERE ${rutePwClause}`),
      db.execute<any>(
        sql`SELECT count(*)::int AS total FROM pelanggan WHERE titik_lokasi IS NOT NULL AND ${pelPwClause}`
      ),
      effectivePws === null
        ? db.execute<any>(sql`SELECT count(*)::int AS total FROM area_layanan WHERE geometry IS NOT NULL`)
        : db.execute<any>(sql`
            SELECT count(DISTINCT a.kode_desa)::int AS total
            FROM area_layanan a
            INNER JOIN wilayah_pelayanan_kelurahan wpk ON wpk.kelurahan_kode = a.kode_desa
            WHERE a.geometry IS NOT NULL AND ${kelPwClause}
          `),
    ]);

    const kelCount = Number(dapatkanBaris(kelRes)[0]?.total ?? 0);
    return {
      totalRute: Number(dapatkanBaris(ruteRes)[0]?.total ?? 0),
      ruteDenganGeometri: 0,
      pelangganBerkoordinat: Number(dapatkanBaris(plgRes)[0]?.total ?? 0),
      kelurahanDenganGeometri: kelCount,
    };
  } catch {
    return {
      totalRute: 0,
      ruteDenganGeometri: 0,
      pelangganBerkoordinat: 0,
      kelurahanDenganGeometri: 0,
    };
  }
}

export const KOORDINAT_SUMBER_AIR: Record<string, [number, number]> = {
  IPA_BADAK_SINGA: [107.6105, -6.8992],
  IPA_CIKALONG: [107.5682, -7.0251],
  IPA_SABILULUNGAN: [107.5235, -7.0242],
  BSP01: [107.6189, -6.9245],
  BSP03: [107.6251, -6.9312],
  BSP05: [107.6120, -6.9450],
  BSP06: [107.5998, -6.9295],
  MA_CISURUPAN: [107.6890, -6.9150],
};

/**
 * Titik master sumber air & booster pump PDAM.
 */
export async function sumberAirFC(): Promise<FC> {
  try {
    const rows = await db.select().from(sumberAir);
    const features: FC['features'] = rows.map((s) => {
      const coords = KOORDINAT_SUMBER_AIR[s.id] || [107.6098, -6.9147];
      return {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: coords,
        },
        properties: {
          id: s.id,
          nama: s.nama,
          tipe: s.tipe,
          wilayah: s.wilayah,
          kapasitasLps: s.kapasitasLps,
          status: s.status,
          keterangan: s.keterangan,
          latitude: coords[1],
          longitude: coords[0],
        },
      };
    });
    return { type: 'FeatureCollection', features };
  } catch (err) {
    console.warn('[SUMBER_AIR_FC_WARN]', err);
    throw err;
  }
}

/**
 * Geometri jaringan pipa distribusi dan transmisi PDAM (GIS LineString/MultiLineString).
 */
export async function pipaJaringanFC(limit = 6000): Promise<FC> {
  try {
    const res = await db.execute<any>(sql`
      SELECT 
        id,
        fid,
        kode_pipa AS "kodePipa",
        jenis_pipa AS "jenisPipa",
        material,
        diameter,
        fungsi,
        dma,
        sumber_air AS "sumberAir",
        panjang_meter AS "panjangMeter",
        status_pipa AS "statusPipa",
        geometry
      FROM pipa_jaringan
      WHERE geometry IS NOT NULL
      ORDER BY id ASC
      LIMIT ${limit}
    `);

    const features: FC['features'] = dapatkanBaris(res).map((r: any) => ({
      type: 'Feature',
      geometry: r.geometry,
      properties: {
        id: r.id,
        fid: r.fid,
        kodePipa: r.kodePipa,
        jenisPipa: r.jenisPipa,
        material: r.material,
        diameter: r.diameter,
        fungsi: r.fungsi || 'Distribusi',
        dma: r.dma,
        sumberAir: r.sumberAir,
        panjangMeter: r.panjangMeter ? Number(r.panjangMeter) : 0,
        statusPipa: r.statusPipa || 'Aktif',
      },
    }));
    return { type: 'FeatureCollection', features };
  } catch (err) {
    console.warn('[PIPA_JARINGAN_DB_WARN]', err);
    throw err;
  }
}

/**
 * Statistik jaringan pipa untuk panel kendali & ringkasan aset.
 */
export async function statistikPipaJaringan(): Promise<StatistikPipaJaringan> {
  try {
    const [statRes, matRes, fungRes, saRes] = await Promise.all([
      db.execute<any>(sql`
        SELECT 
          count(*)::int AS "totalSegmen",
          coalesce(sum(panjang_meter), 0)::float / 1000.0 AS "totalPanjangKm"
        FROM pipa_jaringan
      `),
      db.execute<any>(sql`
        SELECT 
          coalesce(material, 'Lainnya') AS material,
          coalesce(sum(panjang_meter), 0)::float / 1000.0 AS "panjangKm",
          count(*)::int AS segmen
        FROM pipa_jaringan
        GROUP BY material
        ORDER BY "panjangKm" DESC
        LIMIT 6
      `),
      db.execute<any>(sql`
        SELECT 
          coalesce(fungsi, 'Distribusi') AS fungsi,
          coalesce(sum(panjang_meter), 0)::float / 1000.0 AS "panjangKm",
          count(*)::int AS segmen
        FROM pipa_jaringan
        GROUP BY fungsi
        ORDER BY "panjangKm" DESC
      `),
      db.execute<any>(sql`SELECT count(*)::int AS total FROM sumber_air`),
    ]);

    const stat = dapatkanBaris(statRes)[0] || {};
    return {
      totalSegmen: Number(stat.totalSegmen || 0),
      totalPanjangKm: Number(stat.totalPanjangKm ? Number(stat.totalPanjangKm).toFixed(2) : 0),
      panjangPerMaterial: dapatkanBaris(matRes).map((r: any) => ({
        material: r.material,
        panjangKm: Number(Number(r.panjangKm || 0).toFixed(2)),
        segmen: Number(r.segmen || 0),
      })),
      panjangPerFungsi: dapatkanBaris(fungRes).map((r: any) => ({
        fungsi: r.fungsi,
        panjangKm: Number(Number(r.panjangKm || 0).toFixed(2)),
        segmen: Number(r.segmen || 0),
      })),
      totalSumberAir: Number(dapatkanBaris(saRes)[0]?.total ?? 0),
    };
  } catch (err) {
    console.warn('[STATISTIK_PIPA_WARN]', err);
    throw err;
  }
}

/**
 * Statistik 3 Kategori Utama Pelanggan PDAM:
 * 1. Pelanggan Aktif
 * 2. Dicabut (kriteria: Tutup Sementara, Tutup SPT, Disegel, Dicabut Dinas, Eks Pelanggan)
 * 3. Potensial (Calon pelanggan hasil survei)
 */
export async function statistikStatusPelanggan(
  options?: PetaWilayahScopeOptions
): Promise<StatistikStatusPelanggan> {
  const effectivePws = resolveScopedWilayahList(
    options?.scope,
    options?.pw,
    'geo.peta-wilayah.statistik-status'
  );
  const pelPwClause = buildRawSqlWilayahCondition(
    sql`wilayah_pelayanan_kode`,
    effectivePws
  );

  try {
    const res = await db.execute<any>(sql`
      SELECT 
        count(*)::int AS total,
        count(*) FILTER (WHERE status = 'PELANGGAN AKTIF' OR status = 'AKTIF')::int AS "pelangganAktif",
        count(*) FILTER (WHERE status = 'TUTUP_SEMENTARA')::int AS "tutupSementara",
        count(*) FILTER (WHERE status = 'DISEGEL')::int AS "disegel",
        count(*) FILTER (WHERE status = 'TUTUP_SPT')::int AS "tutupSpt",
        count(*) FILTER (WHERE status = 'DICABUT' OR status = 'DIHAPUS')::int AS "dicabutDinas"
      FROM pelanggan
      WHERE ${pelPwClause}
    `);
    const row = dapatkanBaris(res)[0] || {};
    const verifList: any[] = [];
    let eksPelangganCount = 0;
    let potensialCount = 0;
    for (const vf of verifList) {
      const status = vf.properties?.['Status Kepelangganan'];
      if (status === 'Eks Pelanggan') eksPelangganCount++;
      else if (status === 'Non Pelanggan') potensialCount++;
    }

    const tutupSementara = Number(row.tutupSementara || 0);
    const tutupSpt = Number(row.tutupSpt || 0);
    const disegel = Number(row.disegel || 0);
    const dicabutDinas = Number(row.dicabutDinas || 0);
    const totalDicabut = tutupSementara + tutupSpt + disegel + dicabutDinas + eksPelangganCount;

    return {
      total: Number(row.total || 0) + potensialCount + eksPelangganCount,
      pelangganAktif: Number(row.pelangganAktif || 0),
      pelangganDicabut: totalDicabut,
      pelangganPotensial: potensialCount,
      kriteriaDicabut: {
        tutupSementara,
        tutupSpt,
        disegel,
        dicabut: dicabutDinas,
        eksPelanggan: eksPelangganCount,
      },
    };
  } catch (err) {
    console.warn('[STATISTIK_STATUS_PELANGGAN_WARN]', err);
    return {
      total: 0,
      pelangganAktif: 0,
      pelangganDicabut: 0,
      pelangganPotensial: 0,
      kriteriaDicabut: {
        tutupSementara: 0,
        tutupSpt: 0,
        disegel: 0,
        dicabut: 0,
        eksPelanggan: 0,
      },
    };
  }
}

export const titikPelangganDicabutFC = titikEksPelangganFC;


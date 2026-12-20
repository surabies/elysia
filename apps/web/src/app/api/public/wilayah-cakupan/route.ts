// apps/web/src/app/api/public/wilayah-cakupan/route.ts
// Endpoint Cakupan Wilayah Pelayanan Multiwilayah (PW1 s.d. PW6)
// Mengembalikan statistik database riil per wilayah pelayanan tanpa angka fallback statis.

import { NextRequest, NextResponse } from 'next/server';
import { asc, eq, sql } from 'drizzle-orm';
import { db, wilayahPelayanan } from '@cater/db';
import {
  WilayahValidationError,
  parseWilayahFilterParam,
  type WilayahPelayananKode,
} from '@cater/types';

export const dynamic = 'force-dynamic';

export interface KelurahanStatistik {
  kode: string;
  nama: string;
  jumlahPelanggan: number;
}

export interface KecamatanCakupan {
  id: string;
  nama: string;
  namaSingkat: string;
  kantor: string | null;
  kontak: string | null;
  status: 'Aktif' | 'Belum Ada Data';
  lat: number | null;
  lng: number | null;
  totalPelanggan: number;
  kelurahanList: KelurahanStatistik[];
}

export interface WilayahPelayananRingkasanItem {
  kode: WilayahPelayananKode;
  wpNomor: string;
  nama: string;
  namaKantor: string | null;
  alamatKantor: string | null;
  teleponKantor: string | null;
  lat: number | null;
  lng: number | null;
  totalPelanggan: number;
  totalKecamatan: number;
  totalKelurahan: number;
  totalRuteCater: number;
}

export interface WilayahCakupanResponse {
  kodeWilayah: WilayahPelayananKode | 'ALL';
  wilayah: string;
  label: string;
  unitKerja: string | null;
  totalPelanggan: number;
  totalKecamatan: number;
  totalKelurahan: number;
  totalRuteCater: number;
  poskoInduk: {
    nama: string;
    alamat: string | null;
    telepon: string | null;
    whatsapp: string | null;
    lat: number | null;
    lng: number | null;
  } | null;
  daftarWilayah: WilayahPelayananRingkasanItem[];
  kecamatan: KecamatanCakupan[];
}

export async function GET(request: NextRequest) {
  try {
    const rawPw =
      request.nextUrl.searchParams.get('pw') ??
      request.nextUrl.searchParams.get('wilayah');
    const parsedFilter = parseWilayahFilterParam(rawPw, 'pw');
    const selectedPw: WilayahPelayananKode | 'ALL' = parsedFilter ?? 'ALL';

    const masterList = await db
      .select()
      .from(wilayahPelayanan)
      .where(eq(wilayahPelayanan.aktif, true))
      .orderBy(asc(wilayahPelayanan.urutan));

    const pwSummaryRows = (await db.execute(sql`
      SELECT
        wp.kode,
        COALESCE(pel.cnt, 0)::int AS total_pelanggan,
        COALESCE(pel.kec_cnt, 0)::int AS total_kecamatan,
        COALESCE(pel.kel_cnt, 0)::int AS total_kelurahan,
        COALESCE(rt.rute_cnt, 0)::int AS total_rute
      FROM wilayah_pelayanan wp
      LEFT JOIN (
        SELECT
          p.wilayah_pelayanan_kode AS kode,
          COUNT(p.nolg)::int AS cnt,
          COUNT(DISTINCT k.kecamatan_kode)::int AS kec_cnt,
          COUNT(DISTINCT p.kelurahan_kode)::int AS kel_cnt
        FROM pelanggan p
        LEFT JOIN kelurahan k ON p.kelurahan_kode = k.kode
        WHERE p.wilayah_pelayanan_kode IS NOT NULL
        GROUP BY p.wilayah_pelayanan_kode
      ) pel ON pel.kode = wp.kode
      LEFT JOIN (
        SELECT
          r.wilayah_pelayanan_kode AS kode,
          COUNT(r.kode)::int AS rute_cnt
        FROM rute_cater r
        WHERE r.aktif = true AND r.wilayah_pelayanan_kode IS NOT NULL
        GROUP BY r.wilayah_pelayanan_kode
      ) rt ON rt.kode = wp.kode
      ORDER BY wp.urutan ASC
    `)) as unknown as Array<Record<string, unknown>>;

    const summaryByPw = new Map(
      pwSummaryRows.map((row) => [
        String(row.kode),
        {
          totalPelanggan: Number(row.total_pelanggan ?? 0),
          totalKecamatan: Number(row.total_kecamatan ?? 0),
          totalKelurahan: Number(row.total_kelurahan ?? 0),
          totalRuteCater: Number(row.total_rute ?? 0),
        },
      ])
    );

    const daftarWilayah: WilayahPelayananRingkasanItem[] = masterList.map((m) => {
      const s = summaryByPw.get(m.kode);
      return {
        kode: m.kode as WilayahPelayananKode,
        wpNomor: m.wpNomor,
        nama: m.nama,
        namaKantor: m.namaKantor,
        alamatKantor: m.alamatKantor,
        teleponKantor: m.teleponKantor,
        lat: m.latitude,
        lng: m.longitude,
        totalPelanggan: s?.totalPelanggan ?? 0,
        totalKecamatan: s?.totalKecamatan ?? 0,
        totalKelurahan: s?.totalKelurahan ?? 0,
        totalRuteCater: s?.totalRuteCater ?? 0,
      };
    });

    const pwWhereClause =
      selectedPw === 'ALL'
        ? sql`p.wilayah_pelayanan_kode IS NOT NULL`
        : sql`p.wilayah_pelayanan_kode = ${selectedPw}`;

    const perKelurahanQuery = (await db.execute(sql`
      SELECT
        kc.kode AS kecamatan_kode,
        kc.nama AS kecamatan_nama,
        k.kode AS kelurahan_kode,
        k.nama AS kelurahan_nama,
        COUNT(p.nolg)::int AS jumlah_pelanggan,
        AVG(ST_Y(p.titik_lokasi::geometry))::float8 AS avg_lat,
        AVG(ST_X(p.titik_lokasi::geometry))::float8 AS avg_lng
      FROM pelanggan p
      JOIN kelurahan k ON p.kelurahan_kode = k.kode
      JOIN kecamatan kc ON k.kecamatan_kode = kc.kode
      WHERE ${pwWhereClause}
      GROUP BY kc.kode, kc.nama, k.kode, k.nama
      ORDER BY kc.nama ASC, jumlah_pelanggan DESC
    `)) as unknown as Array<Record<string, unknown>>;

    const kecMap = new Map<
      string,
      {
        total: number;
        latSum: number;
        lngSum: number;
        coordWeight: number;
        kelurahan: KelurahanStatistik[];
      }
    >();

    let grandTotalPelanggan = 0;
    for (const row of perKelurahanQuery) {
      const kecNama = String(row.kecamatan_nama || '').trim().toUpperCase();
      if (!kecNama) continue;
      const jml = Number(row.jumlah_pelanggan) || 0;
      const avgLat =
        row.avg_lat !== null && row.avg_lat !== undefined ? Number(row.avg_lat) : null;
      const avgLng =
        row.avg_lng !== null && row.avg_lng !== undefined ? Number(row.avg_lng) : null;

      grandTotalPelanggan += jml;

      if (!kecMap.has(kecNama)) {
        kecMap.set(kecNama, {
          total: 0,
          latSum: 0,
          lngSum: 0,
          coordWeight: 0,
          kelurahan: [],
        });
      }

      const item = kecMap.get(kecNama)!;
      item.total += jml;
      if (
        avgLat !== null &&
        avgLng !== null &&
        Number.isFinite(avgLat) &&
        Number.isFinite(avgLng)
      ) {
        item.latSum += avgLat * jml;
        item.lngSum += avgLng * jml;
        item.coordWeight += jml;
      }
      item.kelurahan.push({
        kode: String(row.kelurahan_kode),
        nama: String(row.kelurahan_nama),
        jumlahPelanggan: jml,
      });
    }

    const daftarKecamatan: KecamatanCakupan[] = [];
    for (const [namaKec, dataKec] of kecMap.entries()) {
      const centroidLat =
        dataKec.coordWeight > 0
          ? Number((dataKec.latSum / dataKec.coordWeight).toFixed(6))
          : null;
      const centroidLng =
        dataKec.coordWeight > 0
          ? Number((dataKec.lngSum / dataKec.coordWeight).toFixed(6))
          : null;

      daftarKecamatan.push({
        id: `kec-${namaKec.toLowerCase().replace(/\s+/g, '-')}`,
        nama: `Kecamatan ${namaKec}`,
        namaSingkat: namaKec,
        kantor: null,
        kontak: null,
        status: dataKec.total > 0 ? 'Aktif' : 'Belum Ada Data',
        lat: centroidLat,
        lng: centroidLng,
        totalPelanggan: dataKec.total,
        kelurahanList: dataKec.kelurahan,
      });
    }

    daftarKecamatan.sort((a, b) => b.totalPelanggan - a.totalPelanggan);

    if (selectedPw !== 'ALL') {
      const currentMaster = daftarWilayah.find((w) => w.kode === selectedPw);
      const [unlinkedPelRow] = (await db.execute(sql`
        SELECT COUNT(nolg)::int AS total
        FROM pelanggan
        WHERE wilayah_pelayanan_kode = ${selectedPw}
      `)) as unknown as Array<{ total: number }>;

      const totalPelangganPw = Number(unlinkedPelRow?.total ?? grandTotalPelanggan);

      const hasil: WilayahCakupanResponse = {
        kodeWilayah: selectedPw,
        wilayah: `${currentMaster?.nama ?? selectedPw} (${selectedPw})`,
        label: currentMaster?.nama ?? selectedPw,
        unitKerja: currentMaster?.namaKantor ?? null,
        totalPelanggan: totalPelangganPw,
        totalKecamatan: daftarKecamatan.length,
        totalKelurahan: perKelurahanQuery.length,
        totalRuteCater: currentMaster?.totalRuteCater ?? 0,
        poskoInduk: currentMaster?.namaKantor
          ? {
              nama: currentMaster.namaKantor,
              alamat: currentMaster.alamatKantor,
              telepon: currentMaster.teleponKantor,
              whatsapp: null,
              lat: currentMaster.lat,
              lng: currentMaster.lng,
            }
          : null,
        daftarWilayah,
        kecamatan: daftarKecamatan,
      };

      return NextResponse.json({ success: true, data: hasil });
    }

    // Mode ALL (seluruh wilayah pelayanan aktif dari master)
    const [allTotalsRow] = (await db.execute(sql`
      SELECT
        (SELECT COUNT(nolg)::int FROM pelanggan WHERE wilayah_pelayanan_kode IS NOT NULL) AS total_pelanggan,
        (SELECT COUNT(kode)::int FROM rute_cater WHERE aktif = true AND wilayah_pelayanan_kode IS NOT NULL) AS total_rute
    `)) as unknown as Array<{ total_pelanggan: number; total_rute: number }>;

    const hasilAll: WilayahCakupanResponse = {
      kodeWilayah: 'ALL',
      wilayah: 'Seluruh Wilayah Pelayanan Aktif',
      label: 'Cakupan Pelayanan Terpadu',
      unitKerja: null,
      totalPelanggan: Number(allTotalsRow?.total_pelanggan ?? grandTotalPelanggan),
      totalKecamatan: daftarKecamatan.length,
      totalKelurahan: new Set(perKelurahanQuery.map((r) => String(r.kelurahan_kode))).size,
      totalRuteCater: Number(allTotalsRow?.total_rute ?? 0),
      poskoInduk: null,
      daftarWilayah,
      kecamatan: daftarKecamatan,
    };

    return NextResponse.json({ success: true, data: hasilAll });
  } catch (error) {
    if (
      error instanceof WilayahValidationError ||
      (error as { name?: string })?.name === 'WilayahValidationError'
    ) {
      const wErr = error as WilayahValidationError;
      return NextResponse.json(
        {
          success: false,
          code: wErr.code,
          error: wErr.message,
        },
        { status: wErr.statusCode || 400 }
      );
    }

    console.error('[API_WILAYAH_CAKUPAN_ERROR]', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memuat cakupan wilayah pelayanan dari basis data' },
      { status: 500 }
    );
  }
}

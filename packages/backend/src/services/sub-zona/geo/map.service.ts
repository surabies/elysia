/**
 * Service: Visualisasi Spasial Pemetaan Pelanggan & Anti-Nembak Meter (PostGIS Spasial)
 * Lapisan: 2. Service Layer (Orkestrasi PostGIS Spasial & GeoJSON Output)
 */

import { eq, and, sql } from 'drizzle-orm';
import { db, pelanggan, caterBacaMeter, petugasCater, getActivePeriode } from '@cater/db';
import type { WilayahScopeContext } from '@cater/types';
import {
  buildDrizzleWilayahCondition,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';

export interface GisMeterFilter {
  ruteKode?: string;
  thbl?: string;
  hanyaAnomali?: boolean;
  hanyaGeofenceAlert?: boolean;
  limit?: number;
  scope?: WilayahScopeContext;
  pw?: string;
}

export class MapService {
  /**
   * Mengambil data pemetaan meter spasial lengkap dengan deteksi geofence deviasi jarak
   */
  async getMonitoringSpasial(filter: GisMeterFilter = {}) {
    const effectivePws = resolveScopedWilayahList(
      filter.scope,
      filter.pw,
      'geo.map.monitoring'
    );
    const singlePw = effectivePws && effectivePws.length === 1 ? effectivePws[0] : undefined;
    const activeThbl = filter.thbl || (await getActivePeriode(db, singlePw));
    const limit = Math.min(filter.limit ?? 500, 2000);
    const pelCond = buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, effectivePws);

    const conditions = [
      sql`${pelanggan.titikLokasi} is not null`,
      ...(pelCond ? [pelCond] : []),
    ];
    if (filter.ruteKode) {
      conditions.push(eq(pelanggan.ruteKode, filter.ruteKode));
    }

    const rows = await db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        tarifKode: pelanggan.tarifKode,
        ruteKode: pelanggan.ruteKode,
        wilayahPelayananKode: pelanggan.wilayahPelayananKode,
        titikLokasi: pelanggan.titikLokasi,
        caterId: caterBacaMeter.id,
        stml: caterBacaMeter.stml,
        stma: caterBacaMeter.stma,
        pakaiM3: caterBacaMeter.pakaiM3,
        ketCatat: caterBacaMeter.ketCatat,
        statusVerifikasi: caterBacaMeter.statusVerifikasi,
        fotoMeterUrl: caterBacaMeter.fotoMeterUrl,
        lokasiGps: caterBacaMeter.lokasiGps,
        jarakPelangganMeter: caterBacaMeter.jarakPelangganMeter,
        petugasId: caterBacaMeter.petugasId,
        namaPetugas: petugasCater.nama,
        tglCatat: caterBacaMeter.tglCatat,
      })
      .from(pelanggan)
      .leftJoin(
        caterBacaMeter,
        and(
          eq(pelanggan.nolg, caterBacaMeter.nolg),
          eq(caterBacaMeter.thbl, activeThbl)
        )
      )
      .leftJoin(petugasCater, eq(caterBacaMeter.petugasId, petugasCater.id))
      .where(and(...conditions))
      .limit(limit);

    let totalTercatat = 0;
    let totalAnomali = 0;
    let totalGeofenceAlert = 0;

    const data = rows.map((r) => {
      const custGeo = r.titikLokasi as { x: number; y: number } | null;
      const caterGeo = r.lokasiGps as { x: number; y: number } | null;

      const isTercatat = r.stma !== null && r.stma !== undefined;
      if (isTercatat) totalTercatat++;

      const isAnomali =
        Boolean(r.statusVerifikasi && r.statusVerifikasi.includes('ANOMALY')) ||
        (r.pakaiM3 !== null && Number(r.pakaiM3) < 0) ||
        (r.ketCatat !== null && !['Normal', 'nihil', ''].includes(r.ketCatat.trim()));
      if (isAnomali) totalAnomali++;

      const jarakMeter = r.jarakPelangganMeter ? Number(r.jarakPelangganMeter) : null;
      const isGeofenceAlert = Boolean(jarakMeter !== null && jarakMeter > 50);
      if (isGeofenceAlert) totalGeofenceAlert++;

      return {
        nolg: r.nolg,
        nama: r.nama,
        alamat: r.alamat,
        tarifKode: r.tarifKode,
        ruteKode: r.ruteKode,
        wilayahPelayananKode: r.wilayahPelayananKode,
        pelangganCoord: custGeo ? [custGeo.x, custGeo.y] : null,
        caterCoord: caterGeo ? [caterGeo.x, caterGeo.y] : null,
        jarakMeter,
        isGeofenceAlert,
        isTercatat,
        isAnomali,
        stml: r.stml ? Number(r.stml) : null,
        stma: r.stma ? Number(r.stma) : null,
        pakaiM3: r.pakaiM3 ? Number(r.pakaiM3) : null,
        ketCatat: r.ketCatat ?? 'BELUM_DIBACA',
        statusVerifikasi: r.statusVerifikasi ?? 'BELUM_DIBACA',
        fotoMeterUrl: r.fotoMeterUrl,
        petugasId: r.petugasId,
        namaPetugas: r.namaPetugas ?? (r.petugasId ? `Petugas #${r.petugasId}` : '—'),
        tglCatat: r.tglCatat ? new Date(r.tglCatat).toISOString() : null,
      };
    });

    let filteredData = data;
    if (filter.hanyaAnomali) {
      filteredData = filteredData.filter((d) => d.isAnomali);
    }
    if (filter.hanyaGeofenceAlert) {
      filteredData = filteredData.filter((d) => d.isGeofenceAlert);
    }

    return {
      thbl: activeThbl,
      summary: {
        totalTitik: data.length,
        tercatat: totalTercatat,
        belumTercatat: data.length - totalTercatat,
        anomali: totalAnomali,
        geofenceAlert: totalGeofenceAlert,
      },
      items: filteredData,
    };
  }

  /**
   * Menghasilkan GeoJSON FeatureCollection untuk visualisasi peta
   */
  async getPelangganGeoJson(
    ruteKode?: string,
    thbl?: string,
    options?: { scope?: WilayahScopeContext; pw?: string }
  ) {
    const monitoring = await this.getMonitoringSpasial({
      ruteKode,
      thbl,
      scope: options?.scope,
      pw: options?.pw,
    });

    const features = monitoring.items.flatMap((item) => {
      if (!item.pelangganCoord) return [];

      const coords = item.pelangganCoord;
      return {
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: coords,
        },
        properties: {
          nolg: item.nolg,
          nama: item.nama,
          alamat: item.alamat,
          tarifKode: item.tarifKode,
          ruteKode: item.ruteKode,
          wilayahPelayananKode: item.wilayahPelayananKode,
          isTercatat: item.isTercatat,
          isAnomali: item.isAnomali,
          isGeofenceAlert: item.isGeofenceAlert,
          jarakMeter: item.jarakMeter,
          stma: item.stma,
          pakaiM3: item.pakaiM3,
          ketCatat: item.ketCatat,
          statusVerifikasi: item.statusVerifikasi,
          caterCoord: item.caterCoord,
          fotoMeterUrl: item.fotoMeterUrl,
        },
      };
    });

    return {
      type: 'FeatureCollection' as const,
      thbl: monitoring.thbl,
      summary: monitoring.summary,
      total: features.length,
      features,
    };
  }

  /**
   * Menghasilkan Poligon Persil / Jejak Bangunan di sekitar titik koordinat untuk Snapping
   */
  async getCadastralParcels(
    lat: number,
    lng: number,
    radiusMeters: number = 150,
    options?: { scope?: WilayahScopeContext; pw?: string }
  ) {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'geo.map.parcels'
    );
    const pelCond = buildDrizzleWilayahCondition(pelanggan.wilayahPelayananKode, effectivePws);

    const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const degreeRadius = radiusMeters / (111139 * cosLat);

    const nearbyCustomers = await db
      .select({
        nolg: pelanggan.nolg,
        nama: pelanggan.nama,
        alamat: pelanggan.alamat,
        lng: sql<number>`ST_X(${pelanggan.titikLokasi})`,
        lat: sql<number>`ST_Y(${pelanggan.titikLokasi})`,
      })
      .from(pelanggan)
      .where(
        and(
          sql`${pelanggan.titikLokasi} is not null`,
          sql`ST_DWithin(ST_SetSRID(${pelanggan.titikLokasi}, 4326), ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326), ${degreeRadius})`,
          pelCond
        )
      )
      .limit(60);

    const features: Array<{
      type: 'Feature';
      id: string;
      geometry: {
        type: 'Polygon';
        coordinates: number[][][];
      };
      properties: {
        id: string;
        nolg: string;
        nama: string;
        alamat: string | null;
        tipe: string;
        frontageLine: number[][];
      };
    }> = nearbyCustomers.map((c) => {
      const cLng = Number(c.lng) || lng;
      const cLat = Number(c.lat) || lat;

      const widthDeg = 8 / (111139 * cosLat);
      const depthDeg = 12 / 111139;

      const p1 = [cLng - widthDeg / 2, cLat];
      const p2 = [cLng + widthDeg / 2, cLat];
      const p3 = [cLng + widthDeg / 2, cLat + depthDeg];
      const p4 = [cLng - widthDeg / 2, cLat + depthDeg];

      return {
        type: 'Feature' as const,
        id: c.nolg,
        geometry: {
          type: 'Polygon' as const,
          coordinates: [[p1, p2, p3, p4, p1]],
        },
        properties: {
          id: c.nolg,
          nolg: c.nolg,
          nama: c.nama,
          alamat: c.alamat,
          tipe: 'Persil Pelanggan Terdaftar',
          frontageLine: [p1, p2],
        },
      };
    });

    return {
      type: 'FeatureCollection' as const,
      count: features.length,
      features,
    };
  }
}

export const mapService = new MapService();

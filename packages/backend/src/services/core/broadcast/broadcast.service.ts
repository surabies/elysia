import { eq, desc, asc, or, isNull } from 'drizzle-orm';
import { db, broadcast, pengaturanKonten, type NewBroadcastModel, type BroadcastModel } from '@cater/db';
import {
  getWilayahPelayananNama,
  normalizeWilayahPelayananKode,
  parseWilayahFilterParam,
  type WilayahScopeContext,
} from '@cater/types';
import {
  assertScopedRecordAccess,
  resolveScopedWilayahList,
} from '@cater/backend/lib/auth/wilayah-scope';
import { DAFTAR_BROADCAST_AWAL } from '@/data/broadcast';
import type { BroadcastGangguanItem } from '@/types/broadcast';
import type {
  LandingImageOverrides,
  LandingSectionsCMS,
} from '@/types/home';
import {
  applyLandingImageOverrides,
  DEFAULT_LANDING_CMS,
  mergeLandingCMSContent,
} from '@/lib/landing-cms-content';

const KUNCI_LANDING_CMS = 'landing_sections_cms';

export { DEFAULT_LANDING_CMS } from '@/lib/landing-cms-content';

function mapDbToItem(row: BroadcastModel): BroadcastGangguanItem {
  const wilayahPelayananKode = normalizeWilayahPelayananKode(
    row.wilayahPelayananKode,
  );
  return {
    id: row.id,
    judul: row.judul,
    ringkasan: row.ringkasan,
    kategori: row.kategori as any,
    status: row.status as any,
    progresPersen: row.progresPersen,
    prioritas: row.prioritas as any,
    waktuMulai: row.waktuMulai,
    estimasiSelesai: row.estimasiSelesai,
    penyebab: row.penyebab,
    dampak: row.dampak,
    tindakanPenanganan: row.tindakanPenanganan,
    wilayahTerdampak: (row.wilayahTerdampak as any) || [],
    kontakBantuan: (row.kontakBantuan as any) || undefined,
    gambarUtama: row.gambarUtama || undefined,
    gambarUtamaPublicId: row.gambarUtamaPublicId || undefined,
    tipeGambarUtama: (row.tipeGambarUtama as any) || undefined,
    galeriMedia: (row.galeriMedia as any) || [],
    promoDetails: (row.promoDetails as any) || undefined,
    lokasiWilayah:
      row.lokasiWilayah ||
      (wilayahPelayananKode
        ? getWilayahPelayananNama(wilayahPelayananKode)
        : row.wilayahPelayananKode
          ? 'Wilayah belum terpetakan'
          : 'Seluruh Wilayah Pelayanan'),
    wilayahPelayananKode,
    aktif: row.aktif,
    tampilkanDiTicker: row.tampilkanDiTicker,
    tampilkanDiSpotlight: row.tampilkanDiSpotlight,
    urutan: row.urutan,
    diperbaruiPada: row.diperbaruiPada || 'Baru saja',
  };
}

class BroadcastService {
  async getPublicBroadcasts(pw?: string): Promise<BroadcastGangguanItem[]> {
    const parsedPw = parseWilayahFilterParam(pw, 'pw');
    try {
      const rows = await db
        .select()
        .from(broadcast)
        .where(eq(broadcast.aktif, true))
        .orderBy(asc(broadcast.urutan), desc(broadcast.updatedAt));

      const filtered =
        parsedPw && parsedPw !== 'ALL'
          ? rows.filter(
              (r) =>
                !r.wilayahPelayananKode || r.wilayahPelayananKode === parsedPw
            )
          : rows;
      return filtered.map(mapDbToItem);
    } catch (err) {
      console.error('[BROADCAST_GET_PUBLIC_ERR]', err);
      throw err;
    }
  }

  async getAllBroadcasts(
    options?: { scope?: WilayahScopeContext; pw?: string }
  ): Promise<BroadcastGangguanItem[]> {
    const effectivePws = resolveScopedWilayahList(
      options?.scope,
      options?.pw,
      'broadcast.list'
    );
    try {
      const rows = await db
        .select()
        .from(broadcast)
        .orderBy(asc(broadcast.urutan), desc(broadcast.updatedAt));

      const filtered =
        effectivePws !== null
          ? rows.filter(
              (r) =>
                !r.wilayahPelayananKode ||
                effectivePws.includes(r.wilayahPelayananKode as any)
            )
          : rows;
      return filtered.map(mapDbToItem);
    } catch (err) {
      console.error('[BROADCAST_GET_ALL_ERR]', err);
      throw err;
    }
  }

  async getBroadcastById(id: string): Promise<BroadcastGangguanItem | null> {
    try {
      const [row] = await db
        .select()
        .from(broadcast)
        .where(eq(broadcast.id, id))
        .limit(1);

      if (row) {
        return mapDbToItem(row);
      }
    } catch (err) {
      console.error('[BROADCAST_GET_BY_ID_ERR]', err);
      throw err;
    }
    return null;
  }

  async createBroadcast(
    input: Partial<BroadcastGangguanItem>,
    options?: { scope?: WilayahScopeContext }
  ): Promise<BroadcastGangguanItem> {
    const id = input.id || `bc-${Date.now().toString().slice(-6)}`;
    const resolvedPw =
      normalizeWilayahPelayananKode((input as any).wilayahPelayananKode) ??
      normalizeWilayahPelayananKode(input.lokasiWilayah);
    if (options?.scope) {
      if (!resolvedPw) {
        if (!options.scope.isCrossWilayah) {
          throw new Error('Siaran lintas wilayah memerlukan otoritas lintas-wilayah.');
        }
      } else {
        assertScopedRecordAccess(
          options.scope,
          resolvedPw,
          'Wilayah siaran',
          'broadcast.create'
        );
      }
    }
    const resolvedLabel =
      input.lokasiWilayah?.trim() ||
      (resolvedPw ? getWilayahPelayananNama(resolvedPw) : 'Seluruh Wilayah Pelayanan');
    const values: NewBroadcastModel = {
      id,
      judul: input.judul || 'Siaran Baru',
      ringkasan: input.ringkasan || '',
      kategori: input.kategori || 'DARURAT',
      status: input.status || 'DALAM_PENGERJAAN',
      progresPersen: input.progresPersen ?? 50,
      prioritas: input.prioritas || 'NORMAL',
      waktuMulai: input.waktuMulai || 'Hari ini',
      estimasiSelesai: input.estimasiSelesai || 'Hari ini',
      penyebab: input.penyebab || '',
      dampak: input.dampak || '',
      tindakanPenanganan: input.tindakanPenanganan || '',
      wilayahTerdampak: input.wilayahTerdampak || [],
      kontakBantuan: input.kontakBantuan,
      gambarUtama: input.gambarUtama,
      gambarUtamaPublicId: input.gambarUtamaPublicId,
      tipeGambarUtama: input.tipeGambarUtama || 'FOTO_KEGIATAN',
      galeriMedia: input.galeriMedia || [],
      promoDetails: input.promoDetails,
      wilayahPelayananKode: resolvedPw,
      lokasiWilayah: resolvedLabel,
      aktif: input.aktif !== undefined ? input.aktif : true,
      tampilkanDiTicker: input.tampilkanDiTicker !== undefined ? input.tampilkanDiTicker : true,
      tampilkanDiSpotlight: input.tampilkanDiSpotlight !== undefined ? input.tampilkanDiSpotlight : true,
      urutan: input.urutan ?? 0,
      diperbaruiPada: 'Baru saja',
      updatedAt: new Date(),
    };

    const [inserted] = await db
      .insert(broadcast)
      .values(values)
      .returning();
    if (!inserted) {
      throw new Error('Siaran tidak tersimpan ke basis data.');
    }
    return mapDbToItem(inserted);
  }

  async updateBroadcast(
    id: string,
    input: Partial<BroadcastGangguanItem>,
    options?: { scope?: WilayahScopeContext }
  ): Promise<BroadcastGangguanItem> {
    if (options?.scope) {
      const existing = await this.getBroadcastById(id);
      if (!existing) {
        throw new Error(`Broadcast dengan ID ${id} tidak ditemukan.`);
      }
      assertScopedRecordAccess(
        options.scope,
        existing.wilayahPelayananKode,
        'Siaran',
        'broadcast.update'
      );
      if ((input as any).wilayahPelayananKode !== undefined) {
        assertScopedRecordAccess(
          options.scope,
          normalizeWilayahPelayananKode((input as any).wilayahPelayananKode),
          'Wilayah siaran baru',
          'broadcast.update'
        );
      } else if (input.lokasiWilayah !== undefined) {
        assertScopedRecordAccess(
          options.scope,
          normalizeWilayahPelayananKode(input.lokasiWilayah),
          'Wilayah siaran baru',
          'broadcast.update'
        );
      }
    }

    const updatePayload: Partial<NewBroadcastModel> = {
      updatedAt: new Date(),
      diperbaruiPada: 'Baru saja',
    };

    if (input.judul !== undefined) updatePayload.judul = input.judul;
    if (input.ringkasan !== undefined) updatePayload.ringkasan = input.ringkasan;
    if (input.kategori !== undefined) updatePayload.kategori = input.kategori;
    if (input.status !== undefined) updatePayload.status = input.status;
    if (input.progresPersen !== undefined) updatePayload.progresPersen = input.progresPersen;
    if (input.prioritas !== undefined) updatePayload.prioritas = input.prioritas;
    if (input.waktuMulai !== undefined) updatePayload.waktuMulai = input.waktuMulai;
    if (input.estimasiSelesai !== undefined) updatePayload.estimasiSelesai = input.estimasiSelesai;
    if (input.penyebab !== undefined) updatePayload.penyebab = input.penyebab;
    if (input.dampak !== undefined) updatePayload.dampak = input.dampak;
    if (input.tindakanPenanganan !== undefined) updatePayload.tindakanPenanganan = input.tindakanPenanganan;
    if (input.wilayahTerdampak !== undefined) updatePayload.wilayahTerdampak = input.wilayahTerdampak;
    if (input.kontakBantuan !== undefined) updatePayload.kontakBantuan = input.kontakBantuan;
    if (input.gambarUtama !== undefined) updatePayload.gambarUtama = input.gambarUtama;
    if (input.gambarUtamaPublicId !== undefined) updatePayload.gambarUtamaPublicId = input.gambarUtamaPublicId;
    if (input.tipeGambarUtama !== undefined) updatePayload.tipeGambarUtama = input.tipeGambarUtama;
    if (input.galeriMedia !== undefined) updatePayload.galeriMedia = input.galeriMedia;
    if (input.promoDetails !== undefined) updatePayload.promoDetails = input.promoDetails;
    if ((input as any).wilayahPelayananKode !== undefined) {
      updatePayload.wilayahPelayananKode = normalizeWilayahPelayananKode(
        (input as any).wilayahPelayananKode
      );
    }
    if (input.lokasiWilayah !== undefined) {
      updatePayload.lokasiWilayah = input.lokasiWilayah;
      if ((input as any).wilayahPelayananKode === undefined) {
        updatePayload.wilayahPelayananKode = normalizeWilayahPelayananKode(
          input.lokasiWilayah
        );
      }
    }
    if (input.aktif !== undefined) updatePayload.aktif = input.aktif;
    if (input.tampilkanDiTicker !== undefined) updatePayload.tampilkanDiTicker = input.tampilkanDiTicker;
    if (input.tampilkanDiSpotlight !== undefined) updatePayload.tampilkanDiSpotlight = input.tampilkanDiSpotlight;
    if (input.urutan !== undefined) updatePayload.urutan = input.urutan;

    const [updatedRow] = await db
      .update(broadcast)
      .set(updatePayload)
      .where(eq(broadcast.id, id))
      .returning();
    const updated = updatedRow ? mapDbToItem(updatedRow) : null;
    if (!updated) {
      throw new Error(`Broadcast dengan ID ${id} tidak ditemukan.`);
    }
    return updated;
  }

  async toggleAktif(
    id: string,
    options?: { scope?: WilayahScopeContext }
  ): Promise<BroadcastGangguanItem> {
    const item = await this.getBroadcastById(id);
    if (!item) {
      throw new Error(`Broadcast dengan ID ${id} tidak ditemukan.`);
    }
    return this.updateBroadcast(id, { aktif: !item.aktif }, options);
  }

  async deleteBroadcast(
    id: string,
    options?: { scope?: WilayahScopeContext }
  ): Promise<boolean> {
    const existing = await this.getBroadcastById(id);
    if (!existing) return false;
    if (options?.scope) {
      assertScopedRecordAccess(
        options.scope,
        existing.wilayahPelayananKode,
        'Siaran',
        'broadcast.delete'
      );
    }
    const [deleted] = await db
      .delete(broadcast)
      .where(eq(broadcast.id, id))
      .returning({ id: broadcast.id });
    return Boolean(deleted);
  }

  async resetToDefault(): Promise<BroadcastGangguanItem[]> {
    try {
      await db.delete(broadcast);
      for (let i = 0; i < DAFTAR_BROADCAST_AWAL.length; i++) {
        const item = DAFTAR_BROADCAST_AWAL[i];
        await db.insert(broadcast).values({
          id: item.id,
          judul: item.judul,
          ringkasan: item.ringkasan,
          kategori: item.kategori,
          status: item.status,
          progresPersen: item.progresPersen,
          prioritas: item.prioritas,
          waktuMulai: item.waktuMulai,
          estimasiSelesai: item.estimasiSelesai,
          penyebab: item.penyebab,
          dampak: item.dampak,
          tindakanPenanganan: item.tindakanPenanganan,
          wilayahTerdampak: item.wilayahTerdampak,
          kontakBantuan: item.kontakBantuan,
          gambarUtama: item.gambarUtama,
          tipeGambarUtama: item.tipeGambarUtama,
          galeriMedia: item.galeriMedia || [],
          promoDetails: item.promoDetails,
          wilayahPelayananKode: normalizeWilayahPelayananKode(item.lokasiWilayah),
          lokasiWilayah: item.lokasiWilayah || null,
          aktif: item.aktif,
          tampilkanDiTicker: true,
          tampilkanDiSpotlight: true,
          urutan: i,
          diperbaruiPada: item.diperbaruiPada,
        });
      }
      return await this.getAllBroadcasts();
    } catch (err) {
      console.error('[BROADCAST_RESET_ERR]', err);
      throw err;
    }
  }

  async getLandingCMS(): Promise<LandingSectionsCMS> {
    try {
      return await this.readLandingCMS();
    } catch (err) {
      console.warn('[LANDING_CMS_GET_WARN]', err);
      return DEFAULT_LANDING_CMS;
    }
  }

  private async readLandingCMS(): Promise<LandingSectionsCMS> {
    const [row] = await db
      .select()
      .from(pengaturanKonten)
      .where(eq(pengaturanKonten.kunci, KUNCI_LANDING_CMS))
      .limit(1);

    return row ? mergeLandingCMSContent(row.nilai) : DEFAULT_LANDING_CMS;
  }

  async getLandingCMSStrict(): Promise<LandingSectionsCMS> {
    return this.readLandingCMS();
  }

  private async persistLandingCMS(value: LandingSectionsCMS): Promise<void> {
    await db
      .insert(pengaturanKonten)
      .values({
        kunci: KUNCI_LANDING_CMS,
        nilai: value,
        kategori: 'landing_cms',
        keterangan: 'Konten dinamis seksi Kemudahan Layanan, Keunggulan, dan Fitur Utama Landing Page',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: pengaturanKonten.kunci,
        set: {
          nilai: value,
          updatedAt: new Date(),
        },
      });
  }

  async updateLandingCMS(payload: Partial<LandingSectionsCMS>): Promise<LandingSectionsCMS> {
    try {
      const current = await this.readLandingCMS();
      const merged: LandingSectionsCMS = {
        ticketing: payload.ticketing ?? current.ticketing,
        benefits: payload.benefits ?? current.benefits,
        features: payload.features ?? current.features,
      };
      await this.persistLandingCMS(merged);
      return merged;
    } catch (err) {
      console.error('[LANDING_CMS_UPDATE_ERR]', err);
      throw err;
    }
  }

  async updateLandingImages(
    updates: LandingImageOverrides
  ): Promise<LandingSectionsCMS> {
    try {
      const current = await this.readLandingCMS();
      const updated = applyLandingImageOverrides(current, updates);
      await this.persistLandingCMS(updated);
      return updated;
    } catch (err) {
      console.error('[LANDING_CMS_IMAGES_UPDATE_ERR]', err);
      throw err;
    }
  }

  async resetLandingCMS(): Promise<LandingSectionsCMS> {
    return this.updateLandingCMS(DEFAULT_LANDING_CMS);
  }
}

export const broadcastService = new BroadcastService();

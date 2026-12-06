import { and, eq, inArray } from 'drizzle-orm';
import { describe, expect, it } from 'bun:test';
import { app } from '@/server/app';
import {
  db,
  daftarCatat,
  getActivePeriode,
  pelanggan,
  ruteCater,
} from '@cater/db';

const adminHeaders = {
  'x-test-role': 'SUPERADMIN',
  'x-test-user-id': 'test-admin',
  'content-type': 'application/json',
};

function kodeUji() {
  return `TST${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

function assertTestDatabase() {
  const testUrl = process.env.TEST_DATABASE_URL;
  const configuredUrl = process.env.DATABASE_URL;
  if (!testUrl || configuredUrl !== testUrl) {
    throw new Error('Tes integrasi katalog rute hanya boleh berjalan dengan TEST_DATABASE_URL yang aktif.');
  }

  const databaseName = new URL(testUrl).pathname.slice(1).toLowerCase();
  if (!databaseName.includes('test')) {
    throw new Error('TEST_DATABASE_URL harus menunjuk ke database pengujian.');
  }
}

describe('Katalog Rute', () => {
  it('menolak membaca katalog tanpa autentikasi', async () => {
    const response = await app.handle(new Request('http://localhost/api/rute/katalog'));
    expect(response.status).toBe(401);
  });

  it('menolak pembuatan rute untuk role yang hanya memiliki akses baca', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/rute/katalog', {
        method: 'POST',
        headers: {
          ...adminHeaders,
          'x-test-role': 'EXECUTIVE',
        },
        body: JSON.stringify({ kode: kodeUji() }),
      })
    );

    expect(response.status).toBe(403);
  });

  it('menolak pengarsipan dan pemulihan untuk role yang hanya memiliki akses baca', async () => {
    const headers = { ...adminHeaders, 'x-test-role': 'EXECUTIVE' };
    const archiveResponse = await app.handle(
      new Request('http://localhost/api/rute/katalog/TST-READONLY', {
        method: 'DELETE',
        headers,
      })
    );
    const restoreResponse = await app.handle(
      new Request('http://localhost/api/rute/katalog/TST-READONLY/restore', {
        method: 'POST',
        headers,
      })
    );

    expect(archiveResponse.status).toBe(403);
    expect(restoreResponse.status).toBe(403);
  });

  it('memuat pemetaan petugas dan opsi petugas dari rute aktif', async () => {
    const [pemetaanResponse, petugasResponse, catalogResponse] = await Promise.all([
      app.handle(
        new Request('http://localhost/api/master/pemetaan-petugas', {
          headers: adminHeaders,
        })
      ),
      app.handle(
        new Request('http://localhost/api/rute/petugas?wilayahId=WP%205', {
          headers: adminHeaders,
        })
      ),
      app.handle(
        new Request('http://localhost/api/rute/katalog', {
          headers: adminHeaders,
        })
      ),
    ]);

    expect(pemetaanResponse.status).toBe(200);
    expect((await pemetaanResponse.json()).success).toBe(true);
    expect(petugasResponse.status).toBe(200);
    expect((await petugasResponse.json()).success).toBe(true);
    expect(catalogResponse.status).toBe(200);
    const catalog = await catalogResponse.json();
    expect(
      catalog.data.every(
        (rute: {
          totalAlamat: number;
          jumlahDpmAktif: number;
          periodeAktif: string;
        }) =>
          typeof rute.totalAlamat === 'number' &&
          typeof rute.jumlahDpmAktif === 'number' &&
          typeof rute.periodeAktif === 'string'
      )
    ).toBe(true);

    const routeWithDpm = catalog.data.find(
      (rute: { kode: string; jumlahDpmAktif: number }) =>
        rute.jumlahDpmAktif > 0
    );
    if (routeWithDpm) {
      const dpmResponse = await app.handle(
        new Request(
          `http://localhost/api/rute/katalog/${encodeURIComponent(routeWithDpm.kode)}/dpm`,
          { headers: adminHeaders }
        )
      );
      expect(dpmResponse.status).toBe(200);
      const dpm = await dpmResponse.json();
      expect(dpm.data.items).toHaveLength(routeWithDpm.jumlahDpmAktif);
    }
  });

  it('menolak kode rute yang hanya berisi spasi tanpa mengakses database', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/rute/katalog', {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ kode: '   ' }),
      })
    );

    expect(response.status).toBe(422);
    expect((await response.json()).success).toBe(false);
  });

  it('menolak nomor urut yang bukan bilangan positif', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/rute/katalog', {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ kode: kodeUji(), noUrut: 0 }),
      })
    );

    expect(response.status).toBe(422);
  });

  it('membuat dan menampilkan rute serta menolak kode duplikat', async () => {
    assertTestDatabase();
    const kode = kodeUji();
    let inserted = false;

    try {
      const beforeResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', { headers: adminHeaders })
      );
      const before = await beforeResponse.json();
      const urutanTerakhir = before.data
        .filter(
          (rute: { pencatatDefault: string | null; aktif: boolean }) =>
            !rute.pencatatDefault && rute.aktif
        )
        .reduce(
          (highest: number, rute: { noUrut: number }) => Math.max(highest, rute.noUrut),
          0
        );

      const createResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({
            kode: kode.toLowerCase(),
            seksiKode: 'TEST',
            seksiNama: 'Seksi Pengujian',
          }),
        })
      );

      inserted = createResponse.status === 201;
      expect(createResponse.status).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      expect(createBody.data.kode).toBe(kode);
      expect(createBody.data.totalAlamat).toBe(0);
      expect(createBody.data.noUrut).toBe(urutanTerakhir + 1);

      const listResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', { headers: adminHeaders })
      );
      expect(listResponse.status).toBe(200);
      const list = await listResponse.json();
      expect(list.success).toBe(true);
      expect(list.data.some((rute: { kode: string }) => rute.kode === kode)).toBe(true);

      const duplicateResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ kode }),
        })
      );
      expect(duplicateResponse.status).toBe(409);
      expect((await duplicateResponse.json()).success).toBe(false);
    } finally {
      if (inserted) {
        await db.delete(ruteCater).where(eq(ruteCater.kode, kode));
      }
    }
  });

  it('menolak petugas default yang tidak aktif atau tidak terdaftar', async () => {
    assertTestDatabase();
    const response = await app.handle(
      new Request('http://localhost/api/rute/katalog', {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          kode: kodeUji(),
          pencatatDefault: 'PETUGAS_TIDAK_TERDAFTAR',
        }),
      })
    );

    expect(response.status).toBe(422);
    expect((await response.json()).success).toBe(false);
  });

  it('mengarsipkan rute kosong, menyembunyikannya dari opsi, lalu memulihkannya', async () => {
    assertTestDatabase();
    const kode = kodeUji();
    let inserted = false;

    try {
      const createResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ kode }),
        })
      );
      inserted = createResponse.status === 201;
      expect(createResponse.status).toBe(201);

      const archiveResponse = await app.handle(
        new Request(`http://localhost/api/rute/katalog/${kode}`, {
          method: 'DELETE',
          headers: adminHeaders,
        })
      );
      expect(archiveResponse.status).toBe(200);
      const archiveBody = await archiveResponse.json();
      expect(archiveBody.data.aktif).toBe(false);
      expect(archiveBody.data.totalAlamat).toBe(0);

      const optionsResponse = await app.handle(
        new Request('http://localhost/api/rute/tujuan', { headers: adminHeaders })
      );
      const options = await optionsResponse.json();
      expect(options.data.some((rute: { value: string }) => rute.value === kode)).toBe(false);

      const restoreResponse = await app.handle(
        new Request(`http://localhost/api/rute/katalog/${kode}/restore`, {
          method: 'POST',
          headers: adminHeaders,
        })
      );
      expect(restoreResponse.status).toBe(200);
      expect((await restoreResponse.json()).data.aktif).toBe(true);
    } finally {
      if (inserted) {
        await db.delete(ruteCater).where(eq(ruteCater.kode, kode));
      }
    }
  });

  it('menolak pengarsipan rute yang masih memiliki pelanggan', async () => {
    assertTestDatabase();
    const kode = kodeUji();
    const nolg = `TST${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    let insertedRoute = false;
    let insertedCustomer = false;

    try {
      const createResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ kode }),
        })
      );
      insertedRoute = createResponse.status === 201;
      expect(createResponse.status).toBe(201);

      await db.insert(pelanggan).values({
        nolg,
        nama: 'Pelanggan Uji Arsip Rute',
        alamat: 'Alamat Uji',
        ruteKode: kode,
      });
      insertedCustomer = true;

      const catalogResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', {
          headers: adminHeaders,
        })
      );
      const catalog = await catalogResponse.json();
      const routeWithAddress = catalog.data.find(
        (rute: { kode: string }) => rute.kode === kode
      );
      expect(routeWithAddress.totalAlamat).toBe(1);

      const archiveResponse = await app.handle(
        new Request(`http://localhost/api/rute/katalog/${kode}`, {
          method: 'DELETE',
          headers: adminHeaders,
        })
      );
      expect(archiveResponse.status).toBe(409);
      expect((await archiveResponse.json()).error).toContain(
        'masih memiliki 1 pelanggan/alamat baca'
      );

      const [rute] = await db
        .select({ aktif: ruteCater.aktif })
        .from(ruteCater)
        .where(eq(ruteCater.kode, kode));
      expect(rute?.aktif).toBe(true);
    } finally {
      if (insertedCustomer) {
        await db.delete(pelanggan).where(eq(pelanggan.nolg, nolg));
      }
      if (insertedRoute) {
        await db.delete(ruteCater).where(eq(ruteCater.kode, kode));
      }
    }
  });

  it('menolak arsip saat pelanggan masih berada di DPM aktif meski rute master kosong', async () => {
    assertTestDatabase();
    const kode = kodeUji();
    const nolg = `TST${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const periode = await getActivePeriode();
    let insertedRoute = false;
    let insertedCustomer = false;
    let insertedDpm = false;

    try {
      const createResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ kode }),
        })
      );
      insertedRoute = createResponse.status === 201;
      expect(createResponse.status).toBe(201);

      await db.insert(pelanggan).values({
        nolg,
        nama: 'Pelanggan Uji DPM Rute',
        alamat: 'Alamat Uji DPM',
      });
      insertedCustomer = true;

      await db.insert(daftarCatat).values({
        id: crypto.randomUUID(),
        periode,
        nolg,
        ruteKode: kode,
      });
      insertedDpm = true;

      const catalogResponse = await app.handle(
        new Request('http://localhost/api/rute/katalog', {
          headers: adminHeaders,
        })
      );
      const catalog = await catalogResponse.json();
      const routeInCatalog = catalog.data.find(
        (rute: { kode: string }) => rute.kode === kode
      );
      expect(routeInCatalog.totalAlamat).toBe(0);
      expect(routeInCatalog.jumlahDpmAktif).toBe(1);

      const archiveResponse = await app.handle(
        new Request(`http://localhost/api/rute/katalog/${kode}`, {
          method: 'DELETE',
          headers: adminHeaders,
        })
      );
      expect(archiveResponse.status).toBe(409);
      expect((await archiveResponse.json()).error).toContain(
        `masih digunakan dalam DPM periode ${periode}`
      );
    } finally {
      if (insertedDpm) {
        await db.delete(daftarCatat).where(eq(daftarCatat.nolg, nolg));
      }
      if (insertedCustomer) {
        await db.delete(pelanggan).where(eq(pelanggan.nolg, nolg));
      }
      if (insertedRoute) {
        await db.delete(ruteCater).where(eq(ruteCater.kode, kode));
      }
    }
  });

  it('menyinkronkan mutasi pelanggan ke DPM dan merapatkan urutan asal serta tujuan', async () => {
    assertTestDatabase();
    const ruteAsal = kodeUji();
    const ruteTujuan = kodeUji();
    const targetNolg = `TST${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const pelangganAsalBerikutnya = `TST${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const pelangganTujuanBerikutnya = `TST${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const periode = await getActivePeriode();
    const periodeLama = '202511';
    const periodeUji = [...new Set([periode, periodeLama])];
    const kodeRuteTersimpan: string[] = [];
    const nolgTersimpan: string[] = [];

    try {
      for (const kode of [ruteAsal, ruteTujuan]) {
        const response = await app.handle(
          new Request('http://localhost/api/rute/katalog', {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({ kode }),
          })
        );
        expect(response.status).toBe(201);
        kodeRuteTersimpan.push(kode);
      }

      await db.insert(pelanggan).values([
        {
          nolg: targetNolg,
          nama: 'Target Mutasi Uji',
          alamat: 'Alamat Uji',
          ruteKode: ruteAsal,
          noUrutRute: 1,
        },
        {
          nolg: pelangganAsalBerikutnya,
          nama: 'Pelanggan Asal Uji',
          alamat: 'Alamat Asal Uji',
          ruteKode: ruteAsal,
          noUrutRute: 2,
        },
        {
          nolg: pelangganTujuanBerikutnya,
          nama: 'Pelanggan Tujuan Uji',
          alamat: 'Alamat Tujuan Uji',
          ruteKode: ruteTujuan,
          noUrutRute: 1,
        },
      ]);
      nolgTersimpan.push(targetNolg, pelangganAsalBerikutnya, pelangganTujuanBerikutnya);

      await db.insert(daftarCatat).values(
        periodeUji.flatMap((periodeData) => [
          { id: crypto.randomUUID(), periode: periodeData, nolg: targetNolg, ruteKode: ruteAsal, urutan: 1 },
          {
            id: crypto.randomUUID(),
            periode: periodeData,
            nolg: pelangganAsalBerikutnya,
            ruteKode: ruteAsal,
            urutan: 2,
          },
          {
            id: crypto.randomUUID(),
            periode: periodeData,
            nolg: pelangganTujuanBerikutnya,
            ruteKode: ruteTujuan,
            urutan: 1,
          },
        ])
      );

      const mutationResponse = await app.handle(
        new Request('http://localhost/api/rute/mutasi', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({
            noPel: targetNolg,
            wilayahId: 'WP 5',
            ruteKode: ruteTujuan,
            noUrut: 1,
          }),
        })
      );
      expect(mutationResponse.status).toBe(200);
      expect((await mutationResponse.json()).data.baru.urut).toBe(1);

      const masterOrders = await db
        .select({ nolg: pelanggan.nolg, rute: pelanggan.ruteKode, urutan: pelanggan.noUrutRute })
        .from(pelanggan)
        .where(inArray(pelanggan.nolg, nolgTersimpan));
      expect(masterOrders).toContainEqual({ nolg: targetNolg, rute: ruteTujuan, urutan: 1 });
      expect(masterOrders).toContainEqual({
        nolg: pelangganAsalBerikutnya,
        rute: ruteAsal,
        urutan: 1,
      });
      expect(masterOrders).toContainEqual({
        nolg: pelangganTujuanBerikutnya,
        rute: ruteTujuan,
        urutan: 2,
      });

      for (const periodeData of periodeUji) {
        const dpmOrders = await db
          .select({
            nolg: daftarCatat.nolg,
            rute: daftarCatat.ruteKode,
            urutan: daftarCatat.urutan,
          })
          .from(daftarCatat)
          .where(and(
            eq(daftarCatat.periode, periodeData),
            inArray(daftarCatat.nolg, nolgTersimpan)
          ));
        expect(dpmOrders).toContainEqual({ nolg: targetNolg, rute: ruteTujuan, urutan: 1 });
        expect(dpmOrders).toContainEqual({
          nolg: pelangganAsalBerikutnya,
          rute: ruteAsal,
          urutan: 1,
        });
        expect(dpmOrders).toContainEqual({
          nolg: pelangganTujuanBerikutnya,
          rute: ruteTujuan,
          urutan: 2,
        });
      }
    } finally {
      for (const nolg of nolgTersimpan) {
        await db.delete(pelanggan).where(eq(pelanggan.nolg, nolg));
      }
      for (const kode of kodeRuteTersimpan) {
        await db.delete(ruteCater).where(eq(ruteCater.kode, kode));
      }
    }
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'bun:test';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  db,
  pelanggan,
  daftarCatat,
  caterBacaMeter,
  periodePenagihan,
  getActivePeriode,
} from '@cater/db';
import { importDataService } from '../packages/backend/src/services/pencatat-meter/import/import-data.service';
import { manualAddMasalService } from '../packages/backend/src/services/pencatat-meter/cater/manual-add-masal.service';
import { pbpkService } from '../packages/backend/src/services/penagihan/closing/pbpk.service';
import { sinkronkanRuteDpmSemuaPeriode } from '../packages/backend/src/services/pencatat-meter/rute/rute-dpm-sync.service';

function extractFullErrorText(err: unknown): string {
  const parts: string[] = [];
  let cur: unknown = err;
  while (cur && typeof cur === 'object') {
    const rec = cur as { message?: unknown; cause?: unknown };
    if (typeof rec.message === 'string') parts.push(rec.message);
    cur = rec.cause;
  }
  if (parts.length === 0) parts.push(String(err));
  return parts.join(' | ');
}

async function expectDbGuardRejection(
  fn: () => Promise<unknown>,
  pattern: RegExp
): Promise<void> {
  let caught: unknown;
  try {
    await fn();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeDefined();
  expect(extractFullErrorText(caught)).toMatch(pattern);
}

async function getLockedPeriodes(): Promise<string[]> {
  const rows = await db
    .select({ periode: periodePenagihan.periode })
    .from(periodePenagihan)
    .where(eq(periodePenagihan.status, 'TERKUNCI'));
  return rows.map((r) => r.periode).sort();
}

describe('Proteksi Berlapis Periode TERKUNCI (DB Trigger + Import + PBPK)', () => {
  it('1. Trigger PostgreSQL menolak INSERT, UPDATE, dan DELETE langsung pada daftar_catat periode TERKUNCI', async () => {
    const locked = await getLockedPeriodes();
    expect(locked.length).toBeGreaterThan(0);
    const targetLocked = locked[locked.length - 1]!;

    const [sampleCust] = await db
      .select({ nolg: pelanggan.nolg })
      .from(pelanggan)
      .limit(1);
    expect(sampleCust).toBeDefined();

    // Uji INSERT ditolak trigger
    await expectDbGuardRejection(
      () =>
        db.transaction(async (tx) => {
          await tx.execute(sql`
            INSERT INTO daftar_catat (id, periode, nolg, urutan, stand_awal, pakai_lalu, sumber, status)
            VALUES (${`dpm-test-lock-${targetLocked}`}, ${targetLocked}, ${sampleCust!.nolg}, 99999, 0, 0, 'PBPK', 'BELUM_DICATAT')
          `);
        }),
      /TERKUNCI/
    );

    // Uji UPDATE ditolak trigger
    const [existingDpm] = await db
      .select({ id: daftarCatat.id })
      .from(daftarCatat)
      .where(eq(daftarCatat.periode, targetLocked))
      .limit(1);
    if (existingDpm) {
      await expectDbGuardRejection(
        () =>
          db.transaction(async (tx) => {
            await tx
              .update(daftarCatat)
              .set({ catatan: 'COBA UBAH PERIODE TERKUNCI' })
              .where(eq(daftarCatat.id, existingDpm.id));
          }),
        /TERKUNCI/
      );

      // Uji DELETE ditolak trigger
      await expectDbGuardRejection(
        () =>
          db.transaction(async (tx) => {
            await tx.delete(daftarCatat).where(eq(daftarCatat.id, existingDpm.id));
          }),
        /TERKUNCI/
      );
    }
  });

  it('2. Trigger PostgreSQL menolak INSERT, UPDATE, dan DELETE pada cater_baca_meter periode TERKUNCI', async () => {
    const locked = await getLockedPeriodes();
    const targetLocked = locked[locked.length - 1]!;

    const [existingCater] = await db
      .select({ id: caterBacaMeter.id, nolg: caterBacaMeter.nolg })
      .from(caterBacaMeter)
      .where(eq(caterBacaMeter.thbl, targetLocked))
      .limit(1);
    expect(existingCater).toBeDefined();

    // UPDATE angka stand pada periode TERKUNCI wajib ditolak
    await expectDbGuardRejection(
      () =>
        db.transaction(async (tx) => {
          await tx
            .update(caterBacaMeter)
            .set({ stma: '999999' })
            .where(eq(caterBacaMeter.id, existingCater!.id));
        }),
      /TERKUNCI/
    );

    // DELETE pada periode TERKUNCI wajib ditolak
    await expectDbGuardRejection(
      () =>
        db.transaction(async (tx) => {
          await tx
            .delete(caterBacaMeter)
            .where(eq(caterBacaMeter.id, existingCater!.id));
        }),
      /TERKUNCI|LOCKED_BILLING/
    );
  });

  it('3. Trigger PostgreSQL menolak perubahan nilai tagihan rekening_drd periode TERKUNCI, namun mengizinkan update status_lunas', async () => {
    const locked = await getLockedPeriodes();
    const targetLocked = locked[0]!;

    const [drdRow] = await db.execute(sql`
      SELECT id, status_lunas, total_tagihan FROM rekening_drd WHERE thbl = ${targetLocked} LIMIT 1
    `);
    expect(drdRow).toBeDefined();
    const drdId = String((drdRow as any).id);

    // Mengubah total_tagihan wajib ditolak
    await expectDbGuardRejection(
      () =>
        db.transaction(async (tx) => {
          await tx.execute(sql`
            UPDATE rekening_drd SET total_tagihan = total_tagihan + 1000 WHERE id = ${drdId}
          `);
        }),
      /TERKUNCI/
    );

    // Menghapus rekening_drd wajib ditolak
    await expectDbGuardRejection(
      () =>
        db.transaction(async (tx) => {
          await tx.execute(sql`DELETE FROM rekening_drd WHERE id = ${drdId}`);
        }),
      /TERKUNCI/
    );

    // Mengubah status_lunas (pelunasan pembayaran) tetap diizinkan (diuji dalam transaksi rollback)
    let paymentAllowed = false;
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`
          UPDATE rekening_drd SET status_lunas = NOT status_lunas, updated_at = NOW() WHERE id = ${drdId}
        `);
        paymentAllowed = true;
        throw new Error('ROLLBACK_CLEAN');
      });
    } catch (err: any) {
      if (err.message !== 'ROLLBACK_CLEAN') throw err;
    }
    expect(paymentAllowed).toBe(true);
  });

  it('4. importDataPencatatan, importFotoBackupFiles, importLapDataMeter, importRNomor, dan eksekusiTaksasiMasal menolak periode TERKUNCI', async () => {
    const locked = await getLockedPeriodes();
    const targetLocked = locked[locked.length - 1]!;

    const [existingCater] = await db
      .select({ nolg: caterBacaMeter.nolg, stma: caterBacaMeter.stma })
      .from(caterBacaMeter)
      .where(eq(caterBacaMeter.thbl, targetLocked))
      .limit(1);
    expect(existingCater).toBeDefined();
    const nolg = existingCater!.nolg;

    // a) importDataPencatatan
    const resData = await importDataService.importDataPencatatan([
      {
        thbl: targetLocked,
        nolg,
        stml: 10,
        stma: 9999,
        pakaiM3: 9989,
      },
    ]);
    expect(resData.sukses).toBe(0);
    expect(resData.gagal).toBe(1);
    expect(resData.detail[0]?.error).toMatch(/TERKUNCI/);

    // Pastikan angka asli di DB tidak berubah sedikit pun
    const [afterDataCheck] = await db
      .select({ stma: caterBacaMeter.stma, status: caterBacaMeter.statusVerifikasi })
      .from(caterBacaMeter)
      .where(and(eq(caterBacaMeter.thbl, targetLocked), eq(caterBacaMeter.nolg, nolg)));
    expect(afterDataCheck?.stma).toBe(existingCater!.stma);

    // b) importFotoBackupFiles (ditolak sebelum menulis file ke disk)
    const tinyJpgBase64 = Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');
    const resFoto = await importDataService.importFotoBackupFiles([
      {
        fileName: `${targetLocked}_stand_${nolg}.jpg`,
        fileData: tinyJpgBase64,
      },
    ]);
    expect(resFoto.sukses).toBe(0);
    expect(resFoto.gagal).toBe(1);
    expect(resFoto.detail[0]?.error).toMatch(/TERKUNCI/);

    // c) importLapDataMeter (bahkan dengan mode FORCE_RESET_OVERWRITE)
    const resLap = await importDataService.importLapDataMeter(
      [
        {
          thbl: targetLocked,
          nolg,
          stml: 10,
          stma: 50,
          pakaiM3: 40,
        },
      ],
      'FORCE_RESET_OVERWRITE'
    );
    expect(resLap.sukses).toBe(0);
    expect(resLap.gagal).toBe(1);
    expect(resLap.detail[0]?.error).toMatch(/TERKUNCI/);

    // d) manualAddMasalService.eksekusiTaksasiMasal
    await expect(
      manualAddMasalService.eksekusiTaksasiMasal({
        periode: targetLocked,
        alasanKategori: 'DARURAT',
        catatanBeritaAcara: 'Uji coba tulis ke periode terkunci',
        items: [{ nolg, stml: 10, stma: 25, pakaiM3: 15 }],
      })
    ).rejects.toThrow(/TERKUNCI/);
  });

  it('5. sinkronkanRuteDpmSemuaPeriode melewati periode historis TERKUNCI dan hanya memperbarui periode berjalan', async () => {
    const locked = await getLockedPeriodes();
    const active = await getActivePeriode();

    const [sampleActive] = await db
      .select({
        nolg: daftarCatat.nolg,
        ruteKode: daftarCatat.ruteKode,
        urutan: daftarCatat.urutan,
      })
      .from(daftarCatat)
      .where(
        and(
          eq(daftarCatat.periode, active),
          sql`${daftarCatat.ruteKode} IS NOT NULL`,
          sql`${daftarCatat.status} != 'DICABUT'`
        )
      )
      .limit(1);
    expect(sampleActive).toBeDefined();

    const [lockedBefore] = await db
      .select({ ruteKode: daftarCatat.ruteKode, urutan: daftarCatat.urutan })
      .from(daftarCatat)
      .where(
        and(
          eq(daftarCatat.periode, locked[0]!),
          eq(daftarCatat.nolg, sampleActive!.nolg)
        )
      );

    let syncCompleted = false;
    try {
      await db.transaction(async (tx) => {
        await sinkronkanRuteDpmSemuaPeriode(
          tx,
          sampleActive!.nolg,
          sampleActive!.ruteKode!,
          1
        );
        const [lockedAfter] = await tx
          .select({ ruteKode: daftarCatat.ruteKode, urutan: daftarCatat.urutan })
          .from(daftarCatat)
          .where(
            and(
              eq(daftarCatat.periode, locked[0]!),
              eq(daftarCatat.nolg, sampleActive!.nolg)
            )
          );
        expect(lockedAfter).toEqual(lockedBefore);
        syncCompleted = true;
        throw new Error('ROLLBACK_CLEAN');
      });
    } catch (err: any) {
      if (err.message !== 'ROLLBACK_CLEAN') throw err;
    }
    expect(syncCompleted).toBe(true);
  });

  it('6. importPbpk & pbpkService menolak mutlak target periode TERKUNCI maupun berkas PBPK milik bulan TERKUNCI (PBPK202611-PW5.csv), namun memproses berkas bulan terbuka tanpa bentrok urutan', async () => {
    const csvPath = path.resolve(
      process.cwd(),
      'packages/db/data/raw/PBPK202611-PW5.csv'
    );
    expect(fs.existsSync(csvPath)).toBe(true);

    const csvText = fs.readFileSync(csvPath, 'utf-8');
    const parsedRows = importDataService.parsePbpkCsv(csvText);
    expect(parsedRows.length).toBe(4);

    const targetNolgs = parsedRows.map((r) => r.nolg);
    const activePeriode = await getActivePeriode();
    const locked = await getLockedPeriodes();
    const latestLocked = locked[locked.length - 1]!; // mis. '202611'

    // Uji 6a: Impor ke targetPeriode yang sudah TERKUNCI ('202611') WAJIB DITOLAK 100% (0 berhasil, 4 gagal, pb=0, pk=0)
    const rejectedByTarget = await importDataService.importPbpk(
      parsedRows,
      latestLocked
    );
    expect(rejectedByTarget.sukses).toBe(0);
    expect(rejectedByTarget.gagal).toBe(4);
    expect(rejectedByTarget.pb).toBe(0);
    expect(rejectedByTarget.pk).toBe(0);
    expect(rejectedByTarget.detail[0]?.error).toMatch(/TERKUNCI/);

    // Uji 6b: Meskipun targetPeriode diarahkan ke periode terbuka ('202612'), berkas PBPK202611-PW5.csv
    // tetap DITOLAK karena tglaktif PB berasal dari bulan 202611 yang sudah TERKUNCI!
    if (locked.includes('202611')) {
      const rejectedBySourceMonth = await importDataService.importPbpk(
        parsedRows,
        activePeriode
      );
      expect(rejectedBySourceMonth.sukses).toBe(0);
      expect(rejectedBySourceMonth.gagal).toBe(4);
      expect(rejectedBySourceMonth.pb).toBe(0);
      expect(rejectedBySourceMonth.pk).toBe(0);
      expect(rejectedBySourceMonth.detail[0]?.error).toMatch(/202611.*TERKUNCI/);
    }

    // Uji 6c: pbpkService.inputPasangBaru & inputPerubahanKategori pada periode TERKUNCI juga wajib ditolak
    await expect(
      pbpkService.inputPasangBaru({
        nolg: '99999999997',
        nama: 'TES PB TERKUNCI',
        alamat: 'JL. UJI',
        tarifKode: '2A3',
        ruteKode: 'CD103',
        noMeter: 'MTR-LOCK-TEST',
        periode: latestLocked,
        userId: 'user-superadmin',
      })
    ).rejects.toThrow(/TERKUNCI/);

    await expect(
      pbpkService.inputPerubahanKategori({
        nolg: parsedRows[3]!.nolg,
        tarifKodeBaru: '2A3',
        periode: latestLocked,
        userId: 'user-superadmin',
      })
    ).rejects.toThrow(/TERKUNCI/);

    // Snapshot kondisi awal untuk menguji berkas bulan terbuka secara bersih
    const snapshotPelanggan = await db
      .select()
      .from(pelanggan)
      .where(inArray(pelanggan.nolg, targetNolgs));
    const snapshotDpmActive = await db
      .select()
      .from(daftarCatat)
      .where(
        and(
          eq(daftarCatat.periode, activePeriode),
          inArray(daftarCatat.nolg, targetNolgs)
        )
      );

    try {
      // Uji 6d: Untuk berkas PBPK yang sah pada bulan berjalan terbuka (activePeriode),
      // pemetaan rute & nomor urut bebas bentrok berjalan 100% sukses
      const activeYear = activePeriode.slice(0, 4);
      const activeMonth = activePeriode.slice(4, 6);
      const openMonthRows = parsedRows.map((row) =>
        row.mutasian === 'PB'
          ? { ...row, tglaktif: `${activeYear}-${activeMonth}-15 08:45:00` }
          : row
      );

      const openResult = await importDataService.importPbpk(
        openMonthRows,
        activePeriode
      );
      expect(openResult.total).toBe(4);
      expect(openResult.sukses).toBe(4);
      expect(openResult.gagal).toBe(0);
      expect(openResult.pb).toBe(3);
      expect(openResult.pk).toBe(1);

      const detailByNolg = new Map(openResult.detail.map((d) => [d.nolg, d]));
      expect(detailByNolg.get('00800710621')?.ruteKode).toBe('CD103');
      expect(detailByNolg.get('00900800343')?.ruteKode).toBe('TA103');
      expect(detailByNolg.get('00903101028')?.ruteKode).toBe('TC101');
      expect(detailByNolg.get('00903900250')?.ruteKode).toBe('KD502');

      // Uji 6e: Bila baris PB gagal (rute fiktif), stats.pb tetap 0
      const failedResult = await importDataService.importPbpk(
        [
          {
            nolg: '99999999998',
            nama: 'TES RUTE FIKTIF',
            alamat: 'JL. FIKTIF',
            kd_rute: 'ZZ999',
            tglaktif: `${activeYear}-${activeMonth}-15 09:00:00`,
            mutasian: 'PB',
          },
        ],
        activePeriode
      );
      expect(failedResult.sukses).toBe(0);
      expect(failedResult.gagal).toBe(1);
      expect(failedResult.pb).toBe(0);
      expect(failedResult.pk).toBe(0);
    } finally {
      // Pulihkan state persis seperti sebelum test dijalankan
      const snapshotPelByNolg = new Map(snapshotPelanggan.map((p) => [p.nolg, p]));
      for (const nolg of targetNolgs) {
        const orig = snapshotPelByNolg.get(nolg);
        if (orig) {
          await db
            .update(pelanggan)
            .set({
              nama: orig.nama,
              alamat: orig.alamat,
              rt: orig.rt,
              rw: orig.rw,
              noTelp: orig.noTelp,
              jmlPenghuni: orig.jmlPenghuni,
              tarifKode: orig.tarifKode,
              kelurahanKode: orig.kelurahanKode,
              ruteKode: orig.ruteKode,
              noUrutRute: orig.noUrutRute,
              noMeter: orig.noMeter,
              noMeterAsli: orig.noMeterAsli,
              merkMeter: orig.merkMeter,
              ukuranMeter: orig.ukuranMeter,
              status: orig.status,
              updatedAt: orig.updatedAt,
            })
            .where(eq(pelanggan.nolg, nolg));
        } else {
          await db.delete(pelanggan).where(eq(pelanggan.nolg, nolg));
        }
      }

      const snapshotDpmByNolg = new Map(snapshotDpmActive.map((d) => [d.nolg, d]));
      for (const nolg of targetNolgs) {
        const origDpm = snapshotDpmByNolg.get(nolg);
        if (origDpm) {
          await db
            .update(daftarCatat)
            .set({
              ruteKode: origDpm.ruteKode,
              petugasId: origDpm.petugasId,
              urutan: origDpm.urutan,
              standAwal: origDpm.standAwal,
              pakaiLalu: origDpm.pakaiLalu,
              sumber: origDpm.sumber,
              status: origDpm.status,
              catatan: origDpm.catatan,
              updatedAt: origDpm.updatedAt,
            })
            .where(eq(daftarCatat.id, origDpm.id));
        } else {
          await db
            .delete(daftarCatat)
            .where(
              and(
                eq(daftarCatat.periode, activePeriode),
                eq(daftarCatat.nolg, nolg)
              )
            );
        }
      }
    }
  });
});

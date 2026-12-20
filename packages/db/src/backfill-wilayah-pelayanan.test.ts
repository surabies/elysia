import { describe, expect, it } from 'bun:test';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import dotenv from 'dotenv';
import { loadWilayahEvidenceFromCsvs } from './backfill-wilayah-pelayanan';

describe('Phase 2: Wilayah Pelayanan evidence & migration 0031 safeguards', () => {
  it('loads official STI wpkode evidence and detects file-vs-wpkode, duplicate nolg, and shared rute conflicts', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-evidence-test-'));
    try {
      const pw2File = path.join(tmpDir, 'ProgresCater-PW2.csv');
      const pw3File = path.join(tmpDir, 'ProgresCater-PW3.csv');

      fs.writeFileSync(
        pw2File,
        [
          'nolg;rute_kode;pencatat;kdkel;wpkode',
          '00A00101132;CF104;DASUKI;CF1;2',
          '00999999999;SHARED01;DASUKI;CF1;2',
          '00888888888;CF105;DASUKI;CF1;3', // Mismatch: wpkode=3 inside PW2 file!
        ].join('\n'),
        'utf8'
      );

      fs.writeFileSync(
        pw3File,
        [
          'nolg;rute_kode;pencatat;kdkel;wpkode',
          '00008901209;KC731;SUTISNA;KC7;3',
          '00999999999;SHARED01;SUTISNA;KC7;3', // Duplicate nolg & shared route across PW2 and PW3!
          '00777777777;99999;-;CD1;3', // Temporary route 99999 should NOT trigger shared route conflict
        ].join('\n'),
        'utf8'
      );

      const pw2Temp = path.join(tmpDir, 'PBPK-PW2.csv');
      fs.writeFileSync(
        pw2Temp,
        ['nolg;kd_rute;kd_kelurahan;wpkode', '00666666666;99999;CF1;2'].join('\n'),
        'utf8'
      );

      const evidence = await loadWilayahEvidenceFromCsvs([pw2File, pw3File, pw2Temp]);

      expect(evidence.nolgToPws.get('00A00101132')).toEqual(new Set(['PW2']));
      expect(evidence.nolgToPws.get('00008901209')).toEqual(new Set(['PW3']));
      expect(evidence.ruteToPws.has('99999')).toBe(false);

      const conflictTypes = evidence.conflicts.map((c) => c.type);
      expect(conflictTypes).toContain('FILE_HEADER_MISMATCH');
      expect(conflictTypes).toContain('DUPLICATE_NOLG_CROSS_PW');
      expect(conflictTypes).toContain('SHARED_RUTE_CROSS_PW');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('uses dynamic region master constraints and isolates locked periods per-PW via trigger 0031/0032', async () => {
    // Pada NODE_ENV=test, Bun hanya memuat .env (bukan .env.local), sehingga baca .env.local bila tersedia.
    const localEnv = dotenv.parse(
      fs.existsSync(path.resolve(__dirname, '../../../.env.local'))
        ? fs.readFileSync(path.resolve(__dirname, '../../../.env.local'), 'utf8')
        : ''
    );
    const testDbUrl = localEnv.DATABASE_URL || process.env.DATABASE_URL;
    if (!testDbUrl) return;

    const sqlClient = postgres(testDbUrl, { max: 1, connect_timeout: 3 });
    const testDb = drizzle(sqlClient);

    try {
      try {
        await testDb.execute(sql`SELECT 1`);
      } catch {
        // Lewati uji integrasi DB bila PostgreSQL lokal sedang tidak berjalan (mis. lingkungan CI murni unit test)
        return;
      }

      // Seluruh pengujian DB berjalan di dalam transaksi yang di-rollback agar database tetap bersih 100%.
      await expect(
        testDb.transaction(async (tx) => {
          // 1. Pastikan 6 master wilayah_pelayanan PW1..PW6 sudah ada
          const masterRows = await tx.execute(
            sql`SELECT kode, wp_nomor FROM wilayah_pelayanan ORDER BY urutan`
          );
          expect(masterRows.map((r: any) => r.kode)).toEqual([
            'PW1',
            'PW2',
            'PW3',
            'PW4',
            'PW5',
            'PW6',
          ]);

          // 2. Pastikan CHECK constraint menolak kode PW ilegal (mis. PW9)
          await tx.execute(sql`SAVEPOINT sp_invalid_pw`);
          let checkRejected = false;
          try {
            await tx.execute(
              sql`INSERT INTO wilayah_pelayanan (kode, wp_nomor, nama) VALUES ('PW9', '9', 'Invalid')`
            );
          } catch {
            checkRejected = true;
            await tx.execute(sql`ROLLBACK TO SAVEPOINT sp_invalid_pw`);
          }
          expect(checkRejected).toBe(true);

          // 3. Uji isolasi per-PW pada periode 209901: PW5 TERKUNCI, sedangkan PW2 BERJALAN
          await tx.execute(sql`
            INSERT INTO pelanggan (nolg, wilayah_pelayanan_kode, nama, alamat)
            VALUES
              ('TESTPW50001', 'PW5', 'Pelanggan Uji PW5', 'Jl. Uji PW5'),
              ('TESTPW20001', 'PW2', 'Pelanggan Uji PW2', 'Jl. Uji PW2')
          `);

          await tx.execute(sql`
            INSERT INTO periode_penagihan (periode, status) VALUES ('209901', 'TERKUNCI')
          `);
          await tx.execute(sql`
            INSERT INTO periode_penagihan_wilayah (periode, wilayah_pelayanan_kode, status)
            VALUES
              ('209901', 'PW5', 'TERKUNCI'),
              ('209901', 'PW2', 'BERJALAN')
          `);

          // Insert DPM pada PW2 (BERJALAN) di periode 209901 HARUS BERHASIL walaupun PW5 sudah TERKUNCI!
          await tx.execute(sql`
            INSERT INTO daftar_catat (id, periode, nolg, wilayah_pelayanan_kode, urutan, stand_awal, sumber, status)
            VALUES ('dpm-test-pw2', '209901', 'TESTPW20001', 'PW2', 1, 10, 'MANUAL', 'BELUM_DICATAT')
          `);

          // Insert DPM pada PW5 (TERKUNCI) di periode 209901 HARUS DITOLAK oleh trigger PostgreSQL!
          await tx.execute(sql`SAVEPOINT sp_locked_pw5`);
          let pw5Blocked = false;
          try {
            await tx.execute(sql`
              INSERT INTO daftar_catat (id, periode, nolg, wilayah_pelayanan_kode, urutan, stand_awal, sumber, status)
              VALUES ('dpm-test-pw5', '209901', 'TESTPW50001', 'PW5', 1, 10, 'MANUAL', 'BELUM_DICATAT')
            `);
          } catch (err: any) {
            const fullMsg = `${err?.message ?? ''} ${err?.cause?.message ?? ''}`;
            pw5Blocked = fullMsg.includes('TERKUNCI');
            await tx.execute(sql`ROLLBACK TO SAVEPOINT sp_locked_pw5`);
          }
          expect(pw5Blocked).toBe(true);

          throw new Error('INTENTIONAL_ROLLBACK_CLEANUP');
        })
      ).rejects.toThrow('INTENTIONAL_ROLLBACK_CLEANUP');
    } finally {
      await sqlClient.end({ timeout: 2 });
    }
  });
});

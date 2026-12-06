import { describe, expect, it } from 'bun:test';
import { periodeSchema } from '../packages/backend/src/modules/penagihan/closing/closing.schema';
import { ClosingError, toClosingErrorResponse } from '../packages/backend/src/services/penagihan/closing/closing-errors';
import { assertPeriodeValid, parseTanggalJatuhTempo } from '../packages/backend/src/services/penagihan/closing/closing-validation';
import {
  withPeriodeLock,
  withPeriodeLocks,
} from '../packages/backend/src/services/penagihan/closing/closing-lock';

describe('Closing hardening', () => {
  it('menerima periode YYYYMM yang sah di validasi rute', () => {
    const pattern = periodeSchema.pattern;
    if (!pattern) throw new Error('Skema periode harus mendeklarasikan pattern.');
    const periodePattern = new RegExp(pattern);
    expect(periodePattern.test('202611')).toBe(true);
    expect(periodePattern.test('202613')).toBe(false);
    expect(periodePattern.test('abcdef')).toBe(false);
  });

  it('menolak periode tidak valid', () => {
    expect(() => assertPeriodeValid('202613')).toThrow(ClosingError);
    expect(() => assertPeriodeValid('abcdef')).toThrow(ClosingError);
    expect(() => assertPeriodeValid('202601')).not.toThrow();
  });

  it('menolak tanggal jatuh tempo tidak valid', () => {
    expect(() => parseTanggalJatuhTempo('bukan-tanggal')).toThrow(ClosingError);
    expect(() => parseTanggalJatuhTempo('1999-01-01')).toThrow(ClosingError);
    expect(parseTanggalJatuhTempo('2026-02-20').getUTCFullYear()).toBe(2026);
  });

  it('memetakan galat ke status HTTP yang benar tanpa membocorkan galat database', () => {
    expect(toClosingErrorResponse(new ClosingError('FORBIDDEN', 'x'), 'POST').status).toBe(403);
    expect(toClosingErrorResponse(new ClosingError('CONFLICT', 'x'), 'POST').status).toBe(409);
    expect(toClosingErrorResponse(new Error('Periode 202601 sudah ditutup'), 'POST').status).toBe(409);
    expect(toClosingErrorResponse(new Error('aturan bisnis'), 'POST').status).toBe(400);
    expect(toClosingErrorResponse(new Error('detail internal'), 'GET').status).toBe(500);
    const pg = Object.assign(new Error('insert into "x" violates foreign key'), { code: '23503' });
    const res = toClosingErrorResponse(pg, 'POST');
    expect(res.status).toBe(500);
    expect(res.body.error).not.toContain('foreign key');
  });

  it('advisory lock menolak proses kedua pada periode yang sama dan lepas setelah selesai', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const first = withPeriodeLocks(['209901', '209902'], 'sibuk', () => gate);
    await new Promise((r) => setTimeout(r, 300));
    await expect(
      withPeriodeLocks(['209902', '209901'], 'sibuk', async () => 1),
    ).rejects.toThrow('sibuk');
    // periode lain tidak terpengaruh
    expect(await withPeriodeLock('209903', 'sibuk', async () => 2)).toBe(2);
    release();
    await first;
    expect(await withPeriodeLock('209901', 'sibuk', async () => 3)).toBe(3);
  }, 30000);
});

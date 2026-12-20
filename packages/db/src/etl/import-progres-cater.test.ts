import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'bun:test';
import {
  importProgresCater,
  orchestrateMultiPwImport,
} from './import-progres-cater';

function makeCsvRow(customerNumber: string, installDate = '', wpkode = '') {
  const columns = Array.from({ length: 85 }, () => '');
  columns[0] = '202501';
  columns[1] = customerNumber;
  columns[3] = 'Nama Contoh';
  columns[4] = '"Alamat; Contoh"';
  columns[5] = 'A1';
  columns[6] = 'Golongan A1';
  columns[24] = 'K1';
  columns[25] = 'Kecamatan Contoh';
  columns[26] = 'L1';
  columns[27] = 'Kelurahan Contoh';
  columns[32] = 'L101';
  columns[50] = `MTR-${customerNumber}`;
  columns[52] = installDate;
  columns[78] = wpkode;
  columns[81] = 'PELANGGAN AKTIF';
  return columns.join(';');
}

async function withCsv<T>(
  rows: string[],
  callback: (csvPath: string) => Promise<T>,
  filename = 'source.csv',
) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'progres-cater-test-'));
  const csvPath = path.join(directory, filename);
  const header = Array.from({ length: 85 }, (_, index) => `kolom${index + 1}`).join(';');

  try {
    await writeFile(csvPath, [header, ...rows].join('\n'), 'utf8');
    return await callback(csvPath);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

describe('importProgresCater dry-run validation', () => {
  it('does not select a default PW5 source when no source or target is provided', async () => {
    await expect(
      importProgresCater({ dryRun: true, masterOnly: true }),
    ).rejects.toThrow(/berikan csvPath atau targetPw eksplisit/);
  });

  it('skips missing optional regions instead of blocking apply', async () => {
    const csvDir = await mkdtemp(path.join(os.tmpdir(), 'progres-cater-missing-pw-'));
    try {
      const result = await orchestrateMultiPwImport({
        pws: ['PW1', 'PW2', 'PW12'],
        csvDir,
        dryRun: false,
      });
      expect(result.perPw.map((item) => item.status)).toEqual([
        'SKIPPED_FILE_MISSING',
        'SKIPPED_FILE_MISSING',
        'SKIPPED_FILE_MISSING',
      ]);
    } finally {
      await rm(csvDir, { recursive: true, force: true });
    }
  });

  it('rejects a CSV with no detectable or explicit wilayah before import', async () => {
    await withCsv([makeCsvRow('00123')], async (csvPath) => {
      await expect(
        importProgresCater({
          csvPath,
          dryRun: true,
          masterOnly: true,
          exportAuditCsv: false,
        }),
      ).rejects.toThrow(/Wilayah pelayanan berkas tidak dapat ditentukan/);
    });
  });

  it('returns aggregate customer and area counts without database writes', async () => {
    const result = await withCsv([makeCsvRow('00123')], (csvPath) =>
      importProgresCater({
        csvPath,
        targetPw: 'PW2',
        masterOnly: true,
        dryRun: true,
        exportAuditCsv: false,
      }),
    );

    expect(result).toMatchObject({
      rowsProcessed: 1,
      customerCount: 1,
      sourcePeriod: '202501',
      kelurahanCodes: ['L1'],
    });
  });

  it('rejects duplicate customer numbers before database writes', async () => {
    await withCsv(
      [makeCsvRow('00123'), makeCsvRow('00123')],
      async (csvPath) => {
        await expect(
          importProgresCater({
            csvPath,
            masterOnly: true,
            dryRun: true,
            exportAuditCsv: false,
          }),
        ).rejects.toThrow(/nomor pelanggan duplikat/);
      },
    );
  });

  it('supports semicolons inside quoted fields and rejects malformed rows', async () => {
    const validResult = await withCsv([makeCsvRow('00123')], (csvPath) =>
      importProgresCater({
        csvPath,
        targetPw: 'PW2',
        masterOnly: true,
        dryRun: true,
        exportAuditCsv: false,
      }),
    );
    expect(validResult.rowsProcessed).toBe(1);

    await withCsv([`${makeCsvRow('00123').slice(0, -1)}"`], async (csvPath) => {
      await expect(
        importProgresCater({
          csvPath,
          masterOnly: true,
          dryRun: true,
          exportAuditCsv: false,
        }),
      ).rejects.toThrow(/tanda kutip CSV tidak berpasangan/);
    });
  });

  it('rejects invalid master dates during preview', async () => {
    await withCsv([makeCsvRow('00123', 'not-a-date')], async (csvPath) => {
      await expect(
        importProgresCater({
          csvPath,
          masterOnly: true,
          dryRun: true,
          exportAuditCsv: false,
        }),
      ).rejects.toThrow(/tanggal pemasangan meter tidak valid/);
    });
  });

  it('detects dynamic wpkode and accepts alphanumeric customer numbers', async () => {
    const preview = await withCsv(
      [makeCsvRow('00A00101132', '', '2')],
      (csvPath) =>
        importProgresCater({
          csvPath,
          targetPw: 'PW2',
          masterOnly: true,
          dryRun: true,
          exportAuditCsv: false,
        }),
      'ProgresCater-PW2.csv',
    );

    expect(preview.detectedPw).toBe('PW2');
    expect(preview.targetPw).toBe('PW2');
    expect(preview.effectivePw).toBe('PW2');
    expect(preview.activeCustomerCount).toBe(1);
    expect(preview.validMeterCandidateCount).toBe(1);
  });

  it('rejects PW2 file when targetPw is PW3 before writing any data', async () => {
    await withCsv(
      [makeCsvRow('00A00101132', '', '2')],
      async (csvPath) => {
        await expect(
          importProgresCater({
            csvPath,
            targetPw: 'PW3',
            masterOnly: true,
            dryRun: true,
            exportAuditCsv: false,
          }),
        ).rejects.toThrow(/Ketidakcocokan wilayah pelayanan/);
      },
      'source.csv',
    );

    await withCsv(
      [makeCsvRow('00A00101132', '', '2')],
      async (csvPath) => {
        await expect(
          importProgresCater({
            csvPath,
            targetPw: 'PW3',
            masterOnly: true,
            dryRun: true,
            exportAuditCsv: false,
          }),
        ).rejects.toThrow(/Ketidakcocokan wilayah pelayanan/);
      },
      'ProgresCater-PW2.csv',
    );
  });

  it('rejects CSV files that mix multiple wilayah pelayanan codes', async () => {
    await withCsv(
      [makeCsvRow('00A00101132', '', '2'), makeCsvRow('00008901209', '', '3')],
      async (csvPath) => {
        await expect(
          importProgresCater({
            csvPath,
            masterOnly: true,
            dryRun: true,
            exportAuditCsv: false,
          }),
        ).rejects.toThrow(/mencampur lebih dari satu wilayah pelayanan/);
      },
    );
  });
});

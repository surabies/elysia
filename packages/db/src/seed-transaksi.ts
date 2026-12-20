import { orchestrateMultiPwImport } from './etl/import-progres-cater';
import { resolveSeedPws } from './seed-pw-config';
import { db } from './client';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function main() {
  console.log('=== STARTING SEED TRANSAKSI CATER & DRD ===');
  const pws = resolveSeedPws();
  const preview = await orchestrateMultiPwImport({
    pws,
    dryRun: true,
    masterOnly: false,
    checkDatabaseConflictsInDryRun: true,
  });
  const missingSources = preview.perPw
    .filter((item) => item.status === 'SKIPPED_FILE_MISSING')
    .map((item) => item.pw);
  if (missingSources.length > 0) {
    throw new Error(
      `Impor transaksi dibatalkan sebelum menulis data. Berkas CSV tidak tersedia untuk: ${missingSources.join(', ')}.`,
    );
  }
  const result = await db.transaction((transaction) =>
    orchestrateMultiPwImport(
      { pws, dryRun: false, masterOnly: false },
      transaction,
    ),
  );
  console.log('Import result:', result);
  console.log('=== COMPLETED SEED TRANSAKSI CATER & DRD ===');
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to seed transaksi:', err);
  process.exit(1);
});

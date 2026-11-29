export interface MasterDpmReconciliation {
  masterWithoutDpm: string[];
  dpmWithoutMaster: string[];
  dpmWithoutReading: string[];
  readingWithoutDpm: string[];
  matches: boolean;
}

export function getAffectedMasterDpmAccounts(
  reconciliation: MasterDpmReconciliation,
): string[] {
  return Array.from(
    new Set([
      ...reconciliation.masterWithoutDpm,
      ...reconciliation.dpmWithoutMaster,
      ...reconciliation.dpmWithoutReading,
      ...reconciliation.readingWithoutDpm,
    ]),
  ).sort();
}

export function reconcileMasterDpm(
  masterNolgs: readonly string[],
  dpmNolgs: readonly string[],
  readingNolgs: readonly string[],
  eligibleReadingNolgs: readonly string[] = readingNolgs,
): MasterDpmReconciliation {
  const master = new Set(masterNolgs);
  const dpm = new Set(dpmNolgs);
  const readings = new Set(readingNolgs);
  const eligibleReadings = new Set(eligibleReadingNolgs);
  const masterWithoutDpm = [...master].filter((nolg) => !dpm.has(nolg));
  const dpmWithoutMaster = [...dpm].filter((nolg) => !master.has(nolg));
  const dpmWithoutReading = [...dpm].filter((nolg) => !readings.has(nolg));
  const readingWithoutDpm = [...eligibleReadings].filter(
    (nolg) => !dpm.has(nolg),
  );

  return {
    masterWithoutDpm,
    dpmWithoutMaster,
    dpmWithoutReading,
    readingWithoutDpm,
    matches:
      masterWithoutDpm.length === 0 &&
      dpmWithoutMaster.length === 0 &&
      dpmWithoutReading.length === 0 &&
      readingWithoutDpm.length === 0,
  };
}

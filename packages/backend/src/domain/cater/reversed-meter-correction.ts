export function isExplicitSameUsageOverrideForReversedStand(input: {
  standAwal: number;
  standAkhir: number;
  pemakaianAsli: number;
  pemakaianRevisi: number | null | undefined;
}): boolean {
  return (
    input.pemakaianRevisi != null &&
    input.pemakaianRevisi === input.pemakaianAsli &&
    input.standAkhir < input.standAwal
  );
}

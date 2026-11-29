export function normalizePelNolg(raw: string): string | null {
  const nolg = raw.trim().toUpperCase();
  if (!nolg || !/^[A-Z0-9]+$/.test(nolg)) return null;

  return /^\d+$/.test(nolg) && nolg.length < 11
    ? nolg.padStart(11, '0')
    : nolg;
}

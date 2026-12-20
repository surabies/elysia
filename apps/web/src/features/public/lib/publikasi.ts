export function filterPublishedNews<T extends { aktif?: boolean }>(
  berita: readonly T[]
): T[] {
  return berita.filter((item) => item.aktif !== false);
}

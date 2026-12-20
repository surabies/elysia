import {
  parseWilayahPelayananKodeOrThrow,
  type WilayahPelayananKode,
} from '@cater/types';

export function resolveSeedPws(
  value = process.env.SEED_PWS,
): WilayahPelayananKode[] {
  if (!value?.trim()) {
    throw new Error(
      'SEED_PWS wajib diisi dengan daftar target eksplisit, misalnya PW2,KA,TB. Seed tidak memiliki wilayah default.',
    );
  }

  const rawPws = value.split(',').map((pw) => pw.trim());
  if (rawPws.some((pw) => !pw)) {
    throw new Error('SEED_PWS berisi entri kosong. Gunakan daftar kode PW dipisahkan koma.');
  }

  const pws = rawPws.map((pw) =>
    parseWilayahPelayananKodeOrThrow(pw, 'SEED_PWS'),
  );
  if (new Set(pws).size !== pws.length) {
    throw new Error('SEED_PWS tidak boleh memuat kode PW duplikat.');
  }

  return pws;
}

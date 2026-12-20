import { describe, expect, it } from 'bun:test';
import { filterPetugasByWilayah } from './mutasi-rute.service';

describe('filterPetugasByWilayah', () => {
  it('normalizes legacy PW codes and keeps petugas assigned through routes', () => {
    const petugas = [
      { id: 'legacy', wilayahPelayananKode: 'WP 2' },
      { id: 'route-only', wilayahPelayananKode: null },
      { id: 'other', wilayahPelayananKode: 'PW5' },
    ];

    expect(
      filterPetugasByWilayah(petugas, ['PW2'], new Set(['route-only'])).map(
        (item) => item.id,
      ),
    ).toEqual(['legacy', 'route-only']);
  });
});

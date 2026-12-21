import { describe, expect, it } from 'bun:test';
import {
  MASTER_WILAYAH_PELAYANAN_SEED,
  DEFAULT_CROSS_WILAYAH_ROLES,
  WilayahValidationError,
  normalizeWilayahPelayananKode,
  parseWilayahPelayananKodeOrThrow,
  parseWilayahFilterParam,
  wilayahPelayananToWpNomor,
  wilayahPelayananToWilayahKerja,
  isTemporaryOrSharedRuteKode,
  isValidNolgFormat,
  resolveEffectiveWilayahFilter,
  assertRecordWilayahAccessible,
  assertRecordWithinWilayahFilter,
  isWilayahPelayananKode,
  type WilayahScopeContext,
} from './wilayah-pelayanan';

describe('wilayah-pelayanan canonical domain helpers', () => {
  it('keeps Direksi and Executive in the cross-wilayah role set', () => {
    expect(DEFAULT_CROSS_WILAYAH_ROLES).toContain('DIREKSI');
    expect(DEFAULT_CROSS_WILAYAH_ROLES).toContain('EXECUTIVE');
    expect(DEFAULT_CROSS_WILAYAH_ROLES).toContain('SUPERADMIN');
  });

  it('supports region expansion beyond the initial PW1-PW6 seed', () => {
    expect(normalizeWilayahPelayananKode('PW7')).toBe('PW7');
    expect(normalizeWilayahPelayananKode('WP 12')).toBe('PW12');
    expect(isWilayahPelayananKode('PW12')).toBe(true);
  });

  it('rejects the incomplete PW prefix while accepting complete PW codes', () => {
    expect(isWilayahPelayananKode('PW')).toBe(false);
    expect(normalizeWilayahPelayananKode('PW')).toBeNull();
    expect(() => parseWilayahPelayananKodeOrThrow('PW')).toThrow(
      'Kode PW belum lengkap',
    );
    expect(normalizeWilayahPelayananKode('PW2')).toBe('PW2');
  });

  it('preserves arbitrary region names without converting them to PW codes', () => {
    expect(normalizeWilayahPelayananKode('KA')).toBe('KA');
    expect(normalizeWilayahPelayananKode('TB')).toBe('TB');
    expect(normalizeWilayahPelayananKode('CA')).toBe('CA');
    expect(isWilayahPelayananKode('CA')).toBe(true);
    expect(resolveEffectiveWilayahFilter({
      userId: 'ka-user',
      roles: ['STAFF'],
      wilayahKerja: 'WILAYAH_KA',
      isCrossWilayah: false,
      allowedWilayah: ['KA'],
      primaryWilayah: 'KA',
    }, 'KA')).toEqual(['KA']);
  });

  it('does not create a fixed master seed', () => {
    expect(MASTER_WILAYAH_PELAYANAN_SEED).toEqual([]);
  });

  it('normalizes STI wpkode, legacy pegawai wilayah_kerja, WP 1..6, and full labels into PW1..PW6', () => {
    expect(normalizeWilayahPelayananKode('PW1')).toBe('PW1');
    expect(normalizeWilayahPelayananKode('pw6')).toBe('PW6');
    expect(normalizeWilayahPelayananKode('2')).toBe('PW2');
    expect(normalizeWilayahPelayananKode('05')).toBe('PW5');
    expect(normalizeWilayahPelayananKode('WILAYAH_3')).toBe('PW3');
    expect(normalizeWilayahPelayananKode('wilayah-4')).toBe('PW4');
    expect(normalizeWilayahPelayananKode('WP 1')).toBe('PW1');
    expect(normalizeWilayahPelayananKode('WP6')).toBe('PW6');
    expect(normalizeWilayahPelayananKode('Pelayanan Wilayah 5')).toBe('PW5');
    expect(normalizeWilayahPelayananKode('Wilayah Pelayanan 2 (PW2)')).toBe('PW2');
  });

  it('never falls back unknown, empty, HQ, or cater section codes to PW5', () => {
    expect(normalizeWilayahPelayananKode('')).toBeNull();
    expect(normalizeWilayahPelayananKode(null)).toBeNull();
    expect(normalizeWilayahPelayananKode(undefined)).toBeNull();
    expect(normalizeWilayahPelayananKode('0')).toBeNull();
    expect(normalizeWilayahPelayananKode('7')).toBe('PW7');
    expect(normalizeWilayahPelayananKode('PW7')).toBe('PW7');
    expect(normalizeWilayahPelayananKode('KANTOR_PUSAT')).toBeNull();
    expect(normalizeWilayahPelayananKode('ALL')).toBeNull();
    expect(normalizeWilayahPelayananKode('C4')).toBe('C4');
    expect(normalizeWilayahPelayananKode('WIL CATER 4')).toBeNull();
  });

  it('converts between PW1..PW6, STI wpNomor, and pegawai wilayahKerja', () => {
    expect(wilayahPelayananToWpNomor('PW4')).toBe('4');
    expect(wilayahPelayananToWilayahKerja('PW4')).toBe('WILAYAH_4');
    expect(parseWilayahPelayananKodeOrThrow('3')).toBe('PW3');
    expect(parseWilayahPelayananKodeOrThrow('PW9')).toBe('PW9');
  });

  it('validates alphanumeric 11-char nolg formats found in PW2 & PW3', () => {
    expect(isValidNolgFormat('00009001343')).toBe(true);
    expect(isValidNolgFormat('00A00101132')).toBe(true);
    expect(isValidNolgFormat('00A00200170')).toBe(true);
    expect(isValidNolgFormat('12')).toBe(false);
    expect(isValidNolgFormat('001; DROP TABLE')).toBe(false);
  });

  it('identifies temporary/shared PBPK route codes (99999)', () => {
    expect(isTemporaryOrSharedRuteKode('99999')).toBe(true);
    expect(isTemporaryOrSharedRuteKode('')).toBe(true);
    expect(isTemporaryOrSharedRuteKode(null)).toBe(true);
    expect(isTemporaryOrSharedRuteKode('CD104')).toBe(false);
    expect(isTemporaryOrSharedRuteKode('CF104')).toBe(false);
  });

  it('enforces server-side wilayah scope for single-PW, multi-PW, and HQ users', () => {
    const pw1User: WilayahScopeContext = {
      userId: 'u-pw1',
      roles: ['STAFF_ADMIN_BILLING'],
      wilayahKerja: 'WILAYAH_1',
      isCrossWilayah: false,
      allowedWilayah: ['PW1'],
      primaryWilayah: 'PW1',
    };
    const multiPwUser: WilayahScopeContext = {
      userId: 'u-multi',
      roles: ['VERIFIKATOR_2'],
      wilayahKerja: 'WILAYAH_2',
      isCrossWilayah: false,
      allowedWilayah: ['PW2', 'PW3'],
      primaryWilayah: 'PW2',
    };
    const hqUser: WilayahScopeContext = {
      userId: 'u-hq',
      roles: ['DIREKSI'],
      wilayahKerja: 'KANTOR_PUSAT',
      isCrossWilayah: true,
      allowedWilayah: ['PW1', 'PW2', 'PW3', 'PW4', 'PW5', 'PW6'],
      primaryWilayah: null,
    };

    // Single-PW user without param -> locked to ['PW1']
    expect(resolveEffectiveWilayahFilter(pw1User, undefined)).toEqual(['PW1']);
    expect(resolveEffectiveWilayahFilter(pw1User, 'PW1')).toEqual(['PW1']);
    // Single-PW user asking for PW2 or ALL -> 403 Forbidden
    expect(() => resolveEffectiveWilayahFilter(pw1User, 'PW2')).toThrow(WilayahValidationError);
    expect(() => resolveEffectiveWilayahFilter(pw1User, 'ALL')).toThrow(WilayahValidationError);

    // Multi-PW user
    expect(resolveEffectiveWilayahFilter(multiPwUser, undefined)).toEqual(['PW2', 'PW3']);
    expect(resolveEffectiveWilayahFilter(multiPwUser, 'ALL')).toEqual(['PW2', 'PW3']);
    expect(resolveEffectiveWilayahFilter(multiPwUser, 'PW3')).toEqual(['PW3']);
    expect(() => resolveEffectiveWilayahFilter(multiPwUser, 'PW5')).toThrow(WilayahValidationError);
    expect(
      resolveEffectiveWilayahFilter(
        { ...multiPwUser, selectedWilayah: 'PW3' },
        undefined
      )
    ).toEqual(['PW3']);
    expect(
      resolveEffectiveWilayahFilter(
        { ...multiPwUser, selectedWilayah: 'ALL' },
        undefined
      )
    ).toEqual(['PW2', 'PW3']);
    const selectedPwFilter = resolveEffectiveWilayahFilter(
      { ...multiPwUser, selectedWilayah: 'PW2' },
      undefined
    );
    expect(() =>
      assertRecordWithinWilayahFilter(selectedPwFilter, 'PW2')
    ).not.toThrow();
    expect(() =>
      assertRecordWithinWilayahFilter(selectedPwFilter, 'PW3')
    ).toThrow(WilayahValidationError);
    expect(() =>
      assertRecordWithinWilayahFilter([], 'PW2')
    ).toThrow(WilayahValidationError);

    // HQ user
    expect(resolveEffectiveWilayahFilter(hqUser, undefined)).toBeNull();
    expect(resolveEffectiveWilayahFilter(hqUser, 'ALL')).toBeNull();
    expect(resolveEffectiveWilayahFilter(hqUser, 'PW6')).toEqual(['PW6']);
    expect(
      resolveEffectiveWilayahFilter(
        { ...hqUser, selectedWilayah: 'PW6' },
        undefined
      )
    ).toEqual(['PW6']);
    expect(() =>
      assertRecordWithinWilayahFilter(['PW6'], 'PW5')
    ).toThrow(WilayahValidationError);
    expect(() =>
      assertRecordWithinWilayahFilter(['PW6'], 'PW6')
    ).not.toThrow();
    expect(parseWilayahFilterParam('ALL')).toBe('ALL');

    // Record ID access check
    expect(() => assertRecordWilayahAccessible(pw1User, 'PW1')).not.toThrow();
    expect(() => assertRecordWilayahAccessible(pw1User, 'PW2')).toThrow(WilayahValidationError);
    expect(() => assertRecordWilayahAccessible(pw1User, null)).toThrow(WilayahValidationError);
    expect(() => assertRecordWilayahAccessible(hqUser, 'PW5')).not.toThrow();
  });

  it('denies access when a scoped user has no assigned wilayah', () => {
    const unassignedUser: WilayahScopeContext = {
      userId: 'u-unassigned',
      roles: ['STAFF'],
      wilayahKerja: null,
      isCrossWilayah: false,
      allowedWilayah: [],
      primaryWilayah: null,
    };

    expect(resolveEffectiveWilayahFilter(unassignedUser, undefined)).toEqual([]);
    expect(() => resolveEffectiveWilayahFilter(unassignedUser, 'PW1')).toThrow(
      WilayahValidationError
    );
    expect(() => resolveEffectiveWilayahFilter(unassignedUser, 'ALL')).toThrow(
      WilayahValidationError
    );
  });
});

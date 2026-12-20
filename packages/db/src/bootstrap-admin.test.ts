import { describe, expect, it } from 'bun:test';
import { validateBootstrapAdminInput } from './bootstrap-admin';

describe('initial administrator input', () => {
  it('normalizes the email and supplies a display name', () => {
    expect(
      validateBootstrapAdminInput({
        email: '  ADMIN@Example.org ',
        password: 'S3cure-install-phrase-2026',
      }),
    ).toEqual({
      email: 'admin@example.org',
      password: 'S3cure-install-phrase-2026',
      name: 'Administrator',
    });
  });

  it('rejects invalid addresses, short passwords, and placeholders', () => {
    expect(() =>
      validateBootstrapAdminInput({
        email: 'not-an-email',
        password: 'S3cure-install-phrase-2026',
      }),
    ).toThrow(/alamat email/);
    expect(() =>
      validateBootstrapAdminInput({
        email: 'admin@example.org',
        password: 'too-short',
      }),
    ).toThrow(/minimal 16 karakter/);
    expect(() =>
      validateBootstrapAdminInput({
        email: 'admin@example.org',
        password: 'example-password-value-1234',
      }),
    ).toThrow(/minimal 16 karakter/);
  });
});

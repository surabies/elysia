import { describe, expect, it } from 'bun:test';
import {
  assertAllowedDatabaseName,
  assertResetEnvironmentAllowed,
  getDatabaseConfirmationArgument,
  parseAllowedDatabaseNames,
} from './database-operations';

describe('database operation guards', () => {
  it('parses an explicit, trimmed database allowlist', () => {
    expect(parseAllowedDatabaseNames(' dev_db, customer_db , ,')).toEqual([
      'dev_db',
      'customer_db',
    ]);
  });

  it('rejects a database name that is not explicitly allowed', () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://localhost/test';

    try {
      expect(() =>
        assertAllowedDatabaseName('production', 'development', 'ALLOW_RESET_DB'),
      ).toThrow(/database aktif 'production'/);
      expect(() =>
        assertAllowedDatabaseName('development', undefined, 'ALLOW_RESET_DB'),
      ).toThrow(/belum diatur/);
    } finally {
      if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it('reads only an explicit confirmation argument', () => {
    expect(getDatabaseConfirmationArgument(['--all', '--confirm=dev_db'])).toBe('dev_db');
    expect(getDatabaseConfirmationArgument(['--all'])).toBeUndefined();
  });

  it('blocks resets in production even when an allowlist is configured', () => {
    expect(() => assertResetEnvironmentAllowed('production')).toThrow(
      /diblokir pada NODE_ENV=production/,
    );
    expect(() => assertResetEnvironmentAllowed('development')).not.toThrow();
  });
});

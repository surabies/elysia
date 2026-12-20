import { sql } from 'drizzle-orm';
import { db } from '@cater/db';

export interface DatabaseSystemStatus {
  engine: 'PostgreSQL';
  version: string;
  postgisAvailable: boolean;
  publicTableCount: number;
  checkedAt: string;
}

export async function getDatabaseSystemStatus(): Promise<DatabaseSystemStatus> {
  const [row] = await db.execute(sql`
    SELECT
      current_setting('server_version') AS server_version,
      EXISTS (
        SELECT 1
        FROM pg_extension
        WHERE extname = 'postgis'
      ) AS postgis_available,
      (
        SELECT count(*)::int
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
      ) AS public_table_count
  `);
  const status = row as {
    server_version: string;
    postgis_available: boolean;
    public_table_count: number;
  };

  return {
    engine: 'PostgreSQL',
    version: status.server_version,
    postgisAvailable: status.postgis_available,
    publicTableCount: Number(status.public_table_count),
    checkedAt: new Date().toISOString(),
  };
}

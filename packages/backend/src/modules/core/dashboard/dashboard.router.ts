import { Elysia, t } from 'elysia';
import { authPlugin } from '../../../plugins/auth';
import { dashboardService } from '../../../services/core/dashboard/dashboard.service';
import { getDatabaseSystemStatus } from '../../../services/core/dashboard/system-status.service';
import {
  executeInitialMasterImport,
  executePipeNetworkImport,
  InitialMasterImportBusyError,
  InitialMasterImportValidationError,
  type InitialMasterImportFiles,
  previewInitialMasterImport,
  previewPipeNetworkImport,
} from '../../../services/core/dashboard/initial-master-import.service';

const initialMasterImportFilesSchema = {
  customerCsvs: t.Optional(
    // CSV is plain text without a dependable magic-byte MIME type; the service validates its extension and structure.
    t.Files({ maxItems: 100, maxSize: '50m' }),
  ),
  customerTargets: t.Optional(
    t.Array(t.String({ pattern: '^[A-Z][A-Z0-9_-]{1,19}$' })),
  ),
  areaGeoJson: t.Optional(t.File({ maxSize: '20m' })),
  verificationGeoJson: t.Optional(t.File({ maxSize: '20m' })),
};

function mapInitialMasterImportFiles(body: {
  customerCsvs?: File[];
  customerTargets?: string[];
  areaGeoJson?: File;
  verificationGeoJson?: File;
}): InitialMasterImportFiles {
  const customerCsvs = body.customerCsvs ?? [];
  const customerTargets = body.customerTargets ?? [];
  if (!Array.isArray(customerTargets) || customerTargets.length !== customerCsvs.length) {
    throw new InitialMasterImportValidationError(
      'Jumlah target PW harus sama dengan jumlah CSV pelanggan yang diunggah.',
    );
  }
  if (!customerTargets.every((target) => typeof target === 'string')) {
    throw new InitialMasterImportValidationError(
      'Setiap CSV pelanggan harus memiliki target PW yang eksplisit.',
    );
  }

  return {
    customerImports: customerCsvs.map((file, index) => ({
      file,
      targetPw: customerTargets[index]!,
    })),
    areaGeoJson: body.areaGeoJson,
    verificationGeoJson: body.verificationGeoJson,
  };
}

function respondWithImportError(
  error: unknown,
  set: { status?: number | string },
  operation: 'preview' | 'execute',
) {
  console.error(`[INITIAL_MASTER_IMPORT_${operation.toUpperCase()}_ERROR]`, error);

  if (error instanceof InitialMasterImportValidationError) {
    set.status = 422;
    return {
      success: false,
      error: { code: 'INVALID_IMPORT_PACKAGE', message: error.message },
    };
  }
  if (error instanceof InitialMasterImportBusyError) {
    set.status = 409;
    return {
      success: false,
      error: { code: 'IMPORT_ALREADY_RUNNING', message: error.message },
    };
  }

  set.status = 500;
  return {
    success: false,
    error: {
      code: 'INITIAL_MASTER_IMPORT_FAILED',
      message:
        operation === 'execute'
          ? 'Status impor belum dapat dipastikan. Periksa log dan data master sebelum mencoba kembali.'
          : 'Validasi paket impor gagal karena masalah server. Periksa log server.',
    },
  };
}

function respondWithPipeImportError(
  error: unknown,
  set: { status?: number | string },
  operation: 'preview' | 'execute',
) {
  console.error(`[PIPE_NETWORK_IMPORT_${operation.toUpperCase()}_ERROR]`, error);

  if (error instanceof InitialMasterImportValidationError) {
    set.status = 422;
    return {
      success: false,
      error: { code: 'INVALID_PIPE_NETWORK_IMPORT', message: error.message },
    };
  }
  if (error instanceof InitialMasterImportBusyError) {
    set.status = 409;
    return {
      success: false,
      error: { code: 'IMPORT_ALREADY_RUNNING', message: error.message },
    };
  }

  set.status = 500;
  return {
    success: false,
    error: {
      code: 'PIPE_NETWORK_IMPORT_FAILED',
      message:
        operation === 'execute'
          ? 'Status penerapan jaringan pipa belum dapat dipastikan. Periksa data dan log server sebelum mencoba kembali.'
          : 'Validasi GeoJSON jaringan pipa gagal karena masalah server. Periksa log server.',
    },
  };
}

export const dashboardRouter = new Elysia({ prefix: '/dashboard' })
  .use(authPlugin)
  .guard({ requireAuth: true })
  .get('/available-periods', async ({ query, wilayahScope, set }) => {
    try {
      return {
        success: true,
        data: await dashboardService.getAvailablePeriods({
          scope: wilayahScope,
          pw: (query as { pw?: string })?.pw,
        }),
      };
    } catch (error) {
      if ((error as { name?: string })?.name === 'WilayahValidationError') {
        throw error;
      }
      console.error('[DASHBOARD_AVAILABLE_PERIODS_ERROR]', error);
      set.status = 500;
      return {
        success: false,
        error: {
          code: 'AVAILABLE_PERIODS_FAILED',
          message: 'Gagal memuat daftar periode.',
        },
      };
    }
  })
  .get(
    '/system-status',
    async ({ set }) => {
      set.headers['cache-control'] = 'no-store';
      try {
        return {
          success: true,
          data: await getDatabaseSystemStatus(),
        };
      } catch (error) {
        console.error('[DASHBOARD_SYSTEM_STATUS_ERROR]', error);
        set.status = 503;
        return {
          success: false,
          error: {
            code: 'DATABASE_STATUS_UNAVAILABLE',
            message: 'Status database tidak dapat dimuat saat ini.',
          },
        };
      }
    },
    { requireRole: ['SUPERADMIN'] },
  )
  .post(
    '/initial-master-import/preview',
    async ({ body, set }) => {
      set.headers['cache-control'] = 'no-store';
      try {
        return {
          success: true,
          data: await previewInitialMasterImport(
            mapInitialMasterImportFiles(body),
            { checkDatabaseConflicts: true },
          ),
        };
      } catch (error) {
        return respondWithImportError(error, set, 'preview');
      }
    },
    {
      body: t.Object(initialMasterImportFilesSchema),
      requireRole: ['SUPERADMIN'],
    },
  )
  .post(
    '/initial-master-import/execute',
    async ({ body, set }) => {
      set.headers['cache-control'] = 'no-store';
      try {
        return {
          success: true,
          data: await executeInitialMasterImport(
            mapInitialMasterImportFiles(body),
            body.confirmation,
            body.expectedFingerprint,
          ),
        };
      } catch (error) {
        return respondWithImportError(error, set, 'execute');
      }
    },
    {
      body: t.Object({
        ...initialMasterImportFilesSchema,
        confirmation: t.Literal('IMPOR_MASTER'),
        expectedFingerprint: t.String({ pattern: '^[a-f0-9]{64}$' }),
      }),
      requireRole: ['SUPERADMIN'],
    },
  )
  .post(
    '/initial-master-import/pipe-network/preview',
    async ({ body, set }) => {
      set.headers['cache-control'] = 'no-store';
      try {
        return {
          success: true,
          data: await previewPipeNetworkImport(body.pipeGeoJson),
        };
      } catch (error) {
        return respondWithPipeImportError(error, set, 'preview');
      }
    },
    {
      body: t.Object({
        pipeGeoJson: t.File({ maxSize: '20m' }),
      }),
      requireRole: ['SUPERADMIN'],
    },
  )
  .post(
    '/initial-master-import/pipe-network/execute',
    async ({ body, set }) => {
      set.headers['cache-control'] = 'no-store';
      try {
        return {
          success: true,
          data: await executePipeNetworkImport(
            body.pipeGeoJson,
            body.confirmation,
            body.expectedFingerprint,
          ),
        };
      } catch (error) {
        return respondWithPipeImportError(error, set, 'execute');
      }
    },
    {
      body: t.Object({
        pipeGeoJson: t.File({ maxSize: '20m' }),
        confirmation: t.String({ minLength: 1, maxLength: 80 }),
        expectedFingerprint: t.String({ minLength: 64, maxLength: 64 }),
      }),
      requireRole: ['SUPERADMIN'],
    },
  );

import { Elysia } from 'elysia';
import { authPlugin } from '../../../plugins/auth';
import { dashboardService } from '../../../services/core/dashboard/dashboard.service';

export const dashboardRouter = new Elysia({ prefix: '/dashboard' })
  .use(authPlugin)
  .guard({ requireAuth: true })
  .get('/available-periods', async ({ set }) => {
    try {
      return {
        success: true,
        data: await dashboardService.getAvailablePeriods(),
      };
    } catch (error) {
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
  });

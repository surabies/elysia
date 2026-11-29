'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { PeriodeOption } from '@/server/services/dashboard/dashboard.service';

interface AvailablePeriodsResponse {
  success: boolean;
  data?: PeriodeOption[];
  error?: {
    message?: string;
  };
}

function formatThbl(thbl: string) {
  const year = thbl.slice(0, 4);
  const month = Number(thbl.slice(4, 6));
  const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(
    new Date(Number(year), month - 1, 1),
  );
  return {
    thbl,
    label: `${monthName} ${year}`,
    bulan: monthName,
    tahun: year,
    hasData: false,
    isCurrentMonth: false,
    isActivePeriod: false,
    totalCater: 0,
    totalDrd: 0,
  };
}

export function useAvailablePeriods(fallbackThbl?: string) {
  const [periods, setPeriods] = React.useState<PeriodeOption[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;

    fetch('/api/dashboard/available-periods', { cache: 'no-store' })
      .then(async (response) => {
        const result = (await response.json()) as AvailablePeriodsResponse;
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
          throw new Error(
            result.error?.message || 'Gagal memuat daftar periode.',
          );
        }
        if (!cancelled) setPeriods(result.data);
      })
      .catch((error: unknown) => {
        console.error('Failed to load available periods:', error);
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : 'Gagal memuat daftar periode.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const availablePeriods = React.useMemo(() => {
    const options = new Map(periods.map((period) => [period.thbl, period]));
    if (fallbackThbl && /^\d{6}$/.test(fallbackThbl) && !options.has(fallbackThbl)) {
      options.set(fallbackThbl, formatThbl(fallbackThbl));
    }
    return Array.from(options.values()).sort((a, b) =>
      b.thbl.localeCompare(a.thbl),
    );
  }, [fallbackThbl, periods]);

  return { availablePeriods, loading };
}

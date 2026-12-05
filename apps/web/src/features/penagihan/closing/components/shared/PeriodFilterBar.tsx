'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, Lock, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { fetchPeriodeKerjaInfo } from '../../lib/closing-api';
import { formatAngkaId, formatPeriodeLabelId } from '../../lib/closing-format';
import type { PeriodeDaftarItem } from '../../types';

export interface PeriodFilterBarProps {
  periode: string;
  onPeriodeChange: (value: string) => void;
  onRefresh: () => void;
  loading?: boolean;
  label?: string;
  options?: PeriodeDaftarItem[];
  extraActions?: React.ReactNode;
}

export function PeriodFilterBar({
  periode,
  onPeriodeChange,
  onRefresh,
  loading = false,
  label = 'Periode',
  options,
  extraActions,
}: PeriodFilterBarProps) {
  const [fetchedOptions, setFetchedOptions] = React.useState<PeriodeDaftarItem[]>(
    [],
  );

  React.useEffect(() => {
    if (options && options.length > 0) return;
    let cancelled = false;
    fetchPeriodeKerjaInfo().then((info) => {
      if (!cancelled && info?.daftarPeriode?.length) {
        setFetchedOptions(info.daftarPeriode);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [options]);

  const mergedOptions = React.useMemo(() => {
    const source: PeriodeDaftarItem[] =
      options && options.length > 0
        ? options
        : fetchedOptions.length > 0
          ? fetchedOptions
          : [];

    const map = new Map<string, PeriodeDaftarItem>();
    for (const item of source) {
      map.set(item.periode, item);
    }
    if (periode && /^\d{6}$/.test(periode) && !map.has(periode)) {
      map.set(periode, { periode, status: 'BERJALAN' });
    }
    return Array.from(map.values()).sort((a, b) =>
      b.periode.localeCompare(a.periode),
    );
  }, [options, fetchedOptions, periode]);

  const index = mergedOptions.findIndex((item) => item.periode === periode);
  const current = index >= 0 ? mergedOptions[index] : undefined;
  // Daftar terurut menurun: indeks lebih besar = periode lebih lama.
  const older = index >= 0 ? mergedOptions[index + 1] : undefined;
  const newer = index > 0 ? mergedOptions[index - 1] : undefined;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {extraActions}

      <div
        role="group"
        aria-label={label}
        className="inline-flex items-center rounded-md border border-border bg-card"
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Periode sebelumnya"
          title={older ? formatPeriodeLabelId(older.periode) : 'Tidak ada periode lebih lama'}
          disabled={!older}
          onClick={() => older && onPeriodeChange(older.periode)}
          className="h-8 rounded-r-none px-1.5"
        >
          <ChevronLeft className="size-3.5" />
        </Button>

        <Select value={periode} onValueChange={onPeriodeChange}>
          <SelectTrigger
            size="sm"
            aria-label={label}
            className="min-w-36 rounded-none border-0 border-x border-border bg-transparent px-2.5 font-sans shadow-none"
          >
            <span className="flex items-center gap-1.5">
              {current?.status === 'TERKUNCI' ? (
                <Lock className="size-3 text-(--ds-gray-700)" />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-(--ds-green-700)"
                />
              )}
              <SelectValue placeholder="Pilih Periode">
                <span className="font-medium">
                  {periode ? formatPeriodeLabelId(periode) : 'Pilih Periode'}
                </span>
              </SelectValue>
            </span>
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {mergedOptions.map((item) => {
              const locked = item.status === 'TERKUNCI';
              return (
                <SelectItem key={item.periode} value={item.periode}>
                  <span className="inline-flex items-center gap-1.5">
                    {locked ? (
                      <Lock className="size-3 text-(--ds-gray-700)" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-(--ds-green-700)"
                      />
                    )}
                    <span className="font-medium text-foreground">
                      {formatPeriodeLabelId(item.periode)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {locked ? 'Terkunci' : 'Berjalan'}
                      {item.jumlahSl ? ` · ${formatAngkaId(item.jumlahSl)} SL` : ''}
                    </span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Periode berikutnya"
          title={newer ? formatPeriodeLabelId(newer.periode) : 'Sudah periode terbaru'}
          disabled={!newer}
          onClick={() => newer && onPeriodeChange(newer.periode)}
          className="h-8 rounded-l-none px-1.5"
        >
          <ChevronRight className="size-3.5" />
        </Button>
      </div>

      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onRefresh}
        disabled={loading}
        aria-label="Muat ulang data"
        title="Muat ulang data"
        className="bg-card px-2"
      >
        <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
      </Button>
    </div>
  );
}
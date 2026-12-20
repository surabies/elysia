'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRbac } from '@/components/layout/shell/RbacContext';

interface DatabaseStatus {
  engine: 'PostgreSQL';
  version: string;
  postgisAvailable: boolean;
  publicTableCount: number;
  checkedAt: string;
}

export function DatabaseStatusPanel() {
  const { isSuperAdmin } = useRbac();
  const [status, setStatus] = React.useState<DatabaseStatus | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const loadStatus = React.useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch('/api/dashboard/system-status', {
        cache: 'no-store',
        signal,
      });
      const body = await response.json();

      if (!response.ok || !body.success) {
        if (response.status === 403) {
          throw new Error('Status ini hanya tersedia untuk SUPERADMIN.');
        }
        throw new Error(body.error?.message ?? 'Status database tidak tersedia.');
      }

      setStatus(body.data as DatabaseStatus);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setErrorMessage(
        error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat status database.',
      );
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loadStatus(controller.signal));
    return () => controller.abort();
  }, [loadStatus]);

  return (
    <Card className="border-border/80 bg-card shadow-none">
      <CardHeader className="p-5 pb-0">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-primary" aria-hidden />
              <CardTitle className="text-sm font-semibold tracking-tight">
                Status Database & Impor Data
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Pemeriksaan koneksi dan ekstensi database. Data hanya dapat dimuat lewat alur impor
              sesuai jenisnya.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 gap-1.5 text-xs"
            onClick={() => {
              setIsLoading(true);
              setErrorMessage(null);
              void loadStatus();
            }}
            disabled={isLoading}
            aria-label="Perbarui status database"
          >
            <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden />
            Perbarui
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-5 pt-4">
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{errorMessage}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <StatusItem
              label="Koneksi"
              value={status ? `${status.engine} ${status.version}` : 'Memeriksa...'}
              ready={Boolean(status)}
              loading={isLoading && !status}
            />
            <StatusItem
              label="Ekstensi spasial"
              value={
                status
                  ? status.postgisAvailable
                    ? 'PostGIS aktif'
                    : 'PostGIS belum aktif'
                  : 'Memeriksa...'
              }
              ready={status?.postgisAvailable ?? false}
              loading={isLoading && !status}
            />
            <StatusItem
              label="Skema aplikasi"
              value={
                status
                  ? `${status.publicTableCount.toLocaleString('id-ID')} tabel terdeteksi`
                  : 'Memeriksa...'
              }
              ready={Boolean(status && status.publicTableCount > 0)}
              loading={isLoading && !status}
            />
          </div>
        )}

        {status?.checkedAt && (
          <p className="text-[11px] text-muted-foreground">
            Pemeriksaan terakhir: {new Date(status.checkedAt).toLocaleString('id-ID')}
          </p>
        )}

        <div className="space-y-2 border-t border-border/80 pt-4">
          <p className="text-xs font-medium text-foreground">Pilih alur impor sesuai data</p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Jangan mengisi tabel database satu per satu. Gunakan modul domain agar validasi,
            relasi, dan periode tetap konsisten. Setup awal tidak memuat dataset pelanggan
            Tirtawening secara otomatis.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/import/data"
              className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              Data pencatatan
            </Link>
            <Link
              href="/import/lapdatameter"
              className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              Lap Data Meter
            </Link>
            <Link
              href="/import/pbpk"
              className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              PBPK
            </Link>
            {isSuperAdmin && (
              <Link
                href="/import/master-awal"
                className="inline-flex h-8 items-center rounded-md border border-primary/30 bg-primary/5 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
              >
                Data master awal
              </Link>
            )}
            <Link
              href="/import/r-nomor"
              className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              R-Nomor
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusItem({
  label,
  value,
  ready,
  loading,
}: {
  label: string;
  value: string;
  ready: boolean;
  loading: boolean;
}) {
  return (
    <div className="min-w-0 rounded-md border border-border/80 bg-muted/40 p-3">
      <span className="block text-[10px] text-muted-foreground">{label}</span>
      <span
        className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${
          ready
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-amber-700 dark:text-amber-300'
        }`}
      >
        {loading ? (
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
        ) : ready ? (
          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
        ) : (
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
        )}
        <span className="truncate">{value}</span>
      </span>
    </div>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  GitBranch,
  Lock,
  Scale,
  UserPlus,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { prefetchClosingRouteData } from '../lib/closing-api';
import {
  getSharedClosingPeriode,
  subscribeSharedClosingPeriode,
} from '../lib/closing-cache';

const CLOSING_SUBNAV_ITEMS = [
  {
    step: 1,
    href: '/tools-tutup/stand-angkat',
    label: 'Ganti Meter',
    icon: GitBranch,
    matchPaths: ['/tools-tutup/stand-angkat'],
  },
  {
    step: 2,
    href: '/tools-tutup/pbpk',
    label: 'PBPK',
    icon: UserPlus,
    matchPaths: ['/tools-tutup/pbpk'],
  },
  {
    step: 3,
    href: '/tools-tutup/cek-selisih-pelanggan',
    label: 'Cek Selisih',
    icon: Scale,
    matchPaths: ['/tools-tutup/cek-selisih-pelanggan'],
  },
  {
    step: 4,
    href: '/tools-tutup/create-perbandingan',
    label: 'Perbandingan',
    icon: BarChart3,
    matchPaths: [
      '/tools-tutup/create-perbandingan',
      '/tools-tutup/perbandingan',
    ],
  },
  {
    step: 5,
    href: '/tools-tutup/monitoring-tutup-bulan',
    label: 'Tutup Bulan',
    icon: Lock,
    matchPaths: [
      '/tools-tutup/monitoring-tutup-bulan',
      '/tools-tutup/update-zonasi',
      '/tools-tutup/posting-datameter',
      '/tools-tutup/create-closed-drd',
      '/tools-tutup/create-bulan-baru',
      '/tools-tutup/upload-master-pelanggan',
      '/tools-tutup/sync-pelanggan-baru',
      '/tools-tutup/update-data-pelanggan',
    ],
  },
] as const;

export function ClosingSubNavBar() {
  const pathname = usePathname();
  const sharedPeriode = React.useSyncExternalStore(
    subscribeSharedClosingPeriode,
    () => getSharedClosingPeriode(),
    () => getSharedClosingPeriode({ ssrSafe: true }),
  );

  // Panaskan data cache seluruh tab di latar belakang setiap kali periode berubah
  // agar perpindahan tab 0ms tanpa kedipan bahkan setelah berganti periode kerja.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      prefetchClosingRouteData('/tools-tutup/monitoring-tutup-bulan', sharedPeriode);
      prefetchClosingRouteData('/tools-tutup/pbpk', sharedPeriode);
      prefetchClosingRouteData('/tools-tutup/cek-selisih-pelanggan', sharedPeriode);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [sharedPeriode]);

  return (
    <nav
      aria-label="Tahapan Menu Konsol Tutup Bulan"
      className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-border bg-(--ds-gray-100)/70 p-1"
    >
      <div className="flex flex-wrap items-center gap-1">
        {CLOSING_SUBNAV_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const isActive = item.matchPaths.some((p) => pathname === p);

          return (
            <React.Fragment key={item.href}>
              <Link
                href={item.href}
                prefetch
                aria-current={isActive ? 'page' : undefined}
                onMouseEnter={() => prefetchClosingRouteData(item.href, sharedPeriode)}
                onFocus={() => prefetchClosingRouteData(item.href, sharedPeriode)}
                className={cn(
                  'relative inline-flex h-7.5 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 select-none',
                  isActive
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="closing-subnav-active-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md border border-border bg-card shadow-2xs"
                  />
                )}

                <span
                  className={cn(
                    'relative z-10 inline-flex size-4 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold transition-colors',
                    isActive
                      ? 'bg-foreground text-background'
                      : 'bg-(--ds-gray-200) text-muted-foreground',
                  )}
                >
                  {item.step}
                </span>
                <Icon
                  className={cn(
                    'relative z-10 size-3.5 shrink-0 transition-colors duration-150',
                    isActive ? 'text-foreground' : 'text-muted-foreground',
                  )}
                />
                <span className="relative z-10">{item.label}</span>
              </Link>

              {idx < CLOSING_SUBNAV_ITEMS.length - 1 && (
                <ChevronRight
                  aria-hidden="true"
                  className="hidden size-3 shrink-0 text-muted-foreground/45 sm:block"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      <Link
        href="/docs/tutup-bulan"
        className="hidden h-7.5 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-card/70 hover:text-foreground md:inline-flex"
      >
        <BookOpen className="size-3.5" />
        <span>Panduan SOP</span>
      </Link>
    </nav>
  );
}

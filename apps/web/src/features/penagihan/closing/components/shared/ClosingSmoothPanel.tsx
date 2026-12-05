'use client';

import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface ClosingSmoothPanelProps {
  children: ReactNode;
  refreshing?: boolean;
  className?: string;
}

/**
 * Kontainer transisi halus (tanpa kedipan putih atau redup kontras):
 * - Masuk dari opacity 0.96 -> 1 dengan pergeseran mikro 2px selama 140ms
 * - Menampilkan garis indikator mikro Geist di tepi atas saat revalidasi latar belakang (`refreshing`)
 *   sehingga teks dan angka tetap tajam 100% tanpa lompatan tata letak.
 */
export function ClosingSmoothPanel({
  children,
  refreshing = false,
  className,
}: ClosingSmoothPanelProps) {
  return (
    <motion.div
      initial={{ opacity: 0.96, y: 2 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className={cn('relative space-y-4', className)}
    >
      <AnimatePresence>
        {refreshing && (
          <motion.div
            key="closing-refresh-hairline"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 right-0 left-0 z-10 h-0.5 overflow-hidden rounded-full bg-(--ds-blue-200)"
          >
            <motion.div
              animate={{ x: ['-100%', '220%'] }}
              transition={{ duration: 1.05, repeat: Infinity, ease: 'easeInOut' }}
              className="h-full w-2/5 rounded-full bg-(--ds-blue-700)"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {children}
    </motion.div>
  );
}

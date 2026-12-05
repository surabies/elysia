'use client';

import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FeedbackNotice {
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  message: string;
  dataImpact?: string;
  nextAction?: string;
}

export interface StatusFeedbackBannerProps {
  feedback: FeedbackNotice | null;
  onDismiss?: () => void;
  actions?: ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<
  FeedbackNotice['type'],
  { container: string; icon: string; pill: string }
> = {
  success: {
    container:
      'border-(--ds-green-400) bg-(--ds-green-100) text-(--ds-green-900)',
    icon: 'text-(--ds-green-700)',
    pill: 'border-(--ds-green-400)/60 bg-card/70 text-(--ds-green-900)',
  },
  error: {
    container: 'border-(--ds-red-400) bg-(--ds-red-100) text-(--ds-red-900)',
    icon: 'text-(--ds-red-700)',
    pill: 'border-(--ds-red-400)/60 bg-card/70 text-(--ds-red-900)',
  },
  warning: {
    container:
      'border-(--ds-amber-400) bg-(--ds-amber-100) text-(--ds-amber-900)',
    icon: 'text-(--ds-amber-700)',
    pill: 'border-(--ds-amber-400)/60 bg-card/70 text-(--ds-amber-900)',
  },
  info: {
    container: 'border-(--ds-blue-400) bg-(--ds-blue-100) text-(--ds-blue-900)',
    icon: 'text-(--ds-blue-700)',
    pill: 'border-(--ds-blue-400)/60 bg-card/70 text-(--ds-blue-900)',
  },
};

export function StatusFeedbackBanner({
  feedback,
  onDismiss,
  actions,
  className,
}: StatusFeedbackBannerProps) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {feedback && (
        <motion.div
          key={`${feedback.type}-${feedback.title ?? ''}-${feedback.message}`}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
          transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live={feedback.type === 'error' ? 'assertive' : 'polite'}
          className={cn(
            'flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs',
            VARIANT_STYLES[feedback.type].container,
            className,
          )}
        >
          <div className="flex min-w-0 items-start gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2
                className={cn('mt-0.5 size-4 shrink-0', VARIANT_STYLES.success.icon)}
              />
            ) : feedback.type === 'info' ? (
              <Info
                className={cn('mt-0.5 size-4 shrink-0', VARIANT_STYLES.info.icon)}
              />
            ) : (
              <AlertTriangle
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  VARIANT_STYLES[feedback.type].icon,
                )}
              />
            )}

            <div className="min-w-0 space-y-0.5">
              {feedback.title && (
                <p className="font-semibold leading-snug">{feedback.title}</p>
              )}
              <p className="leading-relaxed">{feedback.message}</p>
              {feedback.dataImpact && (
                <p className="inline-flex items-center gap-1 pt-0.5 text-[11px] opacity-90">
                  <ShieldCheck className="size-3 shrink-0" />
                  <span>{feedback.dataImpact}</span>
                </p>
              )}
              {feedback.nextAction && (
                <p className="text-[11px] opacity-90">
                  <strong>Tindak lanjut:</strong> {feedback.nextAction}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {actions}
            {onDismiss && (
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Tutup pesan"
                onClick={onDismiss}
                className="shrink-0 text-current hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="size-3.5" />
              </Button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

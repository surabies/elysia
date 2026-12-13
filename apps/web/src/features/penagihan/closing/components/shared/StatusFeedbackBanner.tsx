'use client';

import type { ReactNode } from 'react';
import { toast } from 'sonner';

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

/**
 * Standar tunggal notifikasi aksi berbasis Sonner Toast.
 * Menggabungkan judul, pesan utama, dampak data, dan panduan tindak lanjut
 * tanpa menampilkan alert banner inline yang menggeser tata letak halaman.
 */
export function notifyFeedbackToast(notice: FeedbackNotice | null | undefined): void {
  if (!notice) return;

  const headline = notice.title?.trim() ? notice.title.trim() : notice.message;
  const detailParts = [
    notice.title?.trim() ? notice.message : undefined,
    notice.dataImpact,
    notice.nextAction ? `Tindak lanjut: ${notice.nextAction}` : undefined,
  ].filter((part): part is string => Boolean(part && part.trim()));

  const options =
    detailParts.length > 0 ? { description: detailParts.join(' · ') } : undefined;

  switch (notice.type) {
    case 'success':
      toast.success(headline, options);
      break;
    case 'error':
      toast.error(headline, options);
      break;
    case 'warning':
      toast.warning(headline, options);
      break;
    case 'info':
    default:
      toast.info(headline, options);
      break;
  }
}

export function StatusFeedbackBanner(_props: StatusFeedbackBannerProps) {
  return null;
}

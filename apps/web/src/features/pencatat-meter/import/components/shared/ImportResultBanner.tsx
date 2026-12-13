// features/dashboard/import/components/shared/ImportResultBanner.tsx
import * as React from "react";
import type { ImportTone } from "../../lib/import-ui";

export interface ImportResultBannerProps {
  tone: Exclude<ImportTone, "neutral">;
  title: string;
  description: React.ReactNode;
  batchLabel?: string;
  /** Badge status / tombol di sisi kanan. */
  actions?: React.ReactNode;
}

/**
 * Seluruh umpan balik hasil impor kini distandarisasi ke Sonner Toast
 * agar tidak menampilkan alert banner inline yang menggeser tata letak halaman.
 */
export function ImportResultBanner(_props: ImportResultBannerProps) {
  return null;
}

'use client';

import * as React from 'react';
import {
  FileCheck2,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatAngkaId } from '../../lib/closing-format';
import type { InspectedFileMetadata } from '../../lib/closing-transfer';

export interface EnterpriseFileDropzoneProps {
  accept: string;
  label: string;
  hint?: string;
  disabled?: boolean;
  fileMeta?: InspectedFileMetadata | null;
  onFileSelected: (file: File) => void | Promise<void>;
  onClear?: () => void;
  extraActions?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

/**
 * Dropzone & Pemilih Berkas Enterprise bergaya Vercel Geist:
 * - Mendukung Drag-and-Drop maupun klik tombol dengan umpan balik visual halus
 * - Selalu me-reset `inputRef.current.value = ''` sehingga unggah ulang berkas yang sama
 *   setelah "Kosongkan" atau revisi di komputer 100% selalu terpanggil tanpa bug
 * - Menampilkan ringkasan instan berkas (ukuran, jumlah baris, pemisah kolom, encoding)
 */
export function EnterpriseFileDropzone({
  accept,
  label,
  hint = 'Tarik & lepas berkas ke area ini, atau klik Pilih Berkas',
  disabled = false,
  fileMeta,
  onFileSelected,
  onClear,
  extraActions,
  compact = false,
  className,
}: EnterpriseFileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = React.useState(false);

  const allowedExtensions = React.useMemo(() => {
    return accept
      .split(',')
      .map((token) => token.trim().toLowerCase())
      .filter((token) => token.startsWith('.'));
  }, [accept]);

  const handlePickedFile = React.useCallback(
    (file: File | undefined) => {
      if (!file || disabled) return;
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      void onFileSelected(file);
    },
    [disabled, onFileSelected],
  );

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
    if (disabled) return;
    const droppedFile = event.dataTransfer.files?.[0];
    if (!droppedFile) return;

    if (allowedExtensions.length > 0) {
      const lowerName = droppedFile.name.toLowerCase();
      const matches = allowedExtensions.some((ext) => lowerName.endsWith(ext));
      if (!matches) {
        // Tetap teruskan atau biarkan pemanggil memvalidasi bila mime cocok;
        // bila ekstensi jelas salah, kita tetap panggil agar toast error terpusat,
        // kecuali bila benar-benar kosong.
      }
    }
    handlePickedFile(droppedFile);
  };

  return (
    <div
      onDragEnter={(event) => {
        event.preventDefault();
        if (!disabled) setIsDragOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled && !isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
          return;
        }
        setIsDragOver(false);
      }}
      onDrop={handleDrop}
      className={cn(
        'group relative flex flex-col justify-between gap-3 rounded-lg border border-dashed transition-all duration-150 sm:flex-row sm:items-center',
        compact ? 'px-3 py-2.5' : 'px-4 py-3',
        isDragOver
          ? 'border-(--ds-blue-700) bg-(--ds-blue-100)/60 ring-2 ring-(--ds-blue-400)/40'
          : fileMeta
            ? 'border-border border-solid bg-(--ds-gray-100)/50'
            : 'border-border bg-(--ds-gray-100)/30 hover:border-(--ds-gray-500) hover:bg-(--ds-gray-100)/60',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onClick={(event) => {
          event.currentTarget.value = '';
        }}
        onChange={(event) => {
          const picked = event.currentTarget.files?.[0];
          handlePickedFile(picked);
        }}
      />

      <div className="flex min-w-0 items-center gap-3">
        <div
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors',
            isDragOver
              ? 'border-(--ds-blue-400) bg-(--ds-blue-200) text-(--ds-blue-900)'
              : fileMeta
                ? 'border-(--ds-green-400) bg-(--ds-green-100) text-(--ds-green-900)'
                : 'border-border bg-card text-muted-foreground group-hover:text-foreground',
          )}
        >
          {fileMeta ? (
            <FileCheck2 className="size-4" />
          ) : isDragOver ? (
            <FileSpreadsheet className="size-4" />
          ) : (
            <Upload className="size-4" />
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          {fileMeta ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="max-w-64 truncate font-mono text-xs font-semibold text-foreground"
                  title={fileMeta.name}
                >
                  {fileMeta.name}
                </span>
                <Badge variant="green-subtle" size="sm" className="font-mono">
                  {formatAngkaId(fileMeta.rowCount)} baris
                </Badge>
                <Badge variant="gray-subtle" size="sm" className="font-mono">
                  {fileMeta.sizeFormatted}
                </Badge>
                {fileMeta.delimiter && (
                  <Badge variant="outline" size="sm" className="font-mono">
                    Pemisah {fileMeta.delimiter === '\t' ? 'TAB' : `"${fileMeta.delimiter}"`}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Berkas siap diproses · Klik Ganti Berkas atau tarik berkas baru untuk memperbarui.
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-foreground">
                  {isDragOver ? 'Lepaskan berkas untuk memuat otomatis' : label}
                </span>
                {allowedExtensions.length > 0 && (
                  <Badge variant="gray-subtle" size="sm" className="font-mono">
                    {allowedExtensions.join(' / ').toUpperCase()}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">{hint}</p>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {fileMeta && onClear && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => {
              if (inputRef.current) inputRef.current.value = '';
              onClear();
            }}
          >
            <RotateCcw className="size-3.5" />
            <span>Kosongkan</span>
          </Button>
        )}

        <Button
          type="button"
          variant={fileMeta ? 'outline' : 'secondary'}
          size="sm"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="size-3.5" />
          <span>{fileMeta ? 'Ganti Berkas' : 'Pilih Berkas'}</span>
        </Button>

        {extraActions}
      </div>
    </div>
  );
}

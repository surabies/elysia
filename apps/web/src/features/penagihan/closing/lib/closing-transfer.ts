export type TransferKind = 'upload' | 'import' | 'download' | 'process';

export type TransferPhase =
  | 'validating'
  | 'uploading'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface EnterpriseTransferState {
  isActive: boolean;
  kind: TransferKind;
  phase: TransferPhase;
  title: string;
  description?: string;
  fileName?: string;
  fileSizeBytes?: number;
  percent: number;
  totalRows?: number;
  processedRows?: number;
  successRows?: number;
  warningRows?: number;
  failedRows?: number;
  statusDetail?: string;
  errorHint?: string;
  startedAtMs?: number;
  completedAtMs?: number;
  canCancel?: boolean;
  isCancelling?: boolean;
  mode?: 'modal' | 'inline';
}

export interface InspectedFileMetadata {
  name: string;
  sizeBytes: number;
  sizeFormatted: string;
  extension: string;
  rowCount: number;
  delimiter: ';' | ',' | '\t' | null;
  hasBom: boolean;
}

export function formatBytesId(bytes: number | undefined | null): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb < 10 ? kb.toFixed(1).replace('.', ',') : Math.round(kb)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2).replace('.', ',')} MB`;
}

export function formatElapsedDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  if (safeMs < 1000) {
    return `${(safeMs / 1000).toFixed(1)} dtk`;
  }
  const totalSec = safeMs / 1000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(1)} dtk`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} mnt`;
}

export function detectCsvTextMetadata(
  text: string,
  file: Pick<File, 'name' | 'size'>,
): InspectedFileMetadata {
  const hasBom = text.charCodeAt(0) === 0xfeff;
  const clean = hasBom ? text.slice(1) : text;
  const lines = clean.split(/\r?\n/);
  let nonEmptyCount = 0;
  let firstLine = '';

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (!firstLine) firstLine = trimmed;
    nonEmptyCount += 1;
  }

  let delimiter: ';' | ',' | '\t' | null = null;
  if (firstLine) {
    const semi = (firstLine.match(/;/g) ?? []).length;
    const comma = (firstLine.match(/,/g) ?? []).length;
    const tab = (firstLine.match(/\t/g) ?? []).length;
    if (semi >= comma && semi >= tab && semi > 0) delimiter = ';';
    else if (comma >= semi && comma >= tab && comma > 0) delimiter = ',';
    else if (tab > 0) delimiter = '\t';
  }

  const extMatch = /\.([a-z0-9]+)$/i.exec(file.name);
  return {
    name: file.name,
    sizeBytes: file.size,
    sizeFormatted: formatBytesId(file.size),
    extension: extMatch?.[1]?.toUpperCase() ?? 'CSV',
    rowCount: Math.max(0, nonEmptyCount - 1),
    delimiter,
    hasBom,
  };
}

/**
 * Membaca berkas teks secara asinkron dengan pelaporan progres byte (`FileReader.onprogress`)
 * agar berkas CSV besar (puluhan ribu pelanggan) menampilkan umpan balik real-time.
 */
export function readTextFileWithProgress(
  file: File,
  onProgress?: (loadedBytes: number, totalBytes: number, percent: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress?.(event.loaded, event.total, pct);
      }
    };
    reader.onload = () => {
      onProgress?.(file.size, file.size, 100);
      resolve(String(reader.result ?? ''));
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error(`Gagal membaca berkas ${file.name}.`));
    };
    reader.readAsText(file, 'utf-8');
  });
}

export interface PostJsonProgressOptions {
  signal?: AbortSignal;
  onUploadProgress?: (loaded: number, total: number, percent: number) => void;
  onServerProcessing?: () => void;
  fallbackError?: string;
}

/**
 * Mengirimkan JSON berukuran besar via XMLHttpRequest agar progres unggah jaringan (`upload.onprogress`)
 * terukur secara presisi sebelum beralih ke fase transaksi database di server.
 */
export function postJsonWithProgress<T = unknown>(
  url: string,
  payload: unknown,
  options: PostJsonProgressOptions = {},
): Promise<T> {
  const {
    signal,
    onUploadProgress,
    onServerProcessing,
    fallbackError = 'Gagal memproses permintaan ke server.',
  } = options;

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Permintaan dibatalkan oleh operator.', 'AbortError'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Accept', 'application/json');

    const handleAbort = () => {
      xhr.abort();
    };
    signal?.addEventListener('abort', handleAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onUploadProgress?.(event.loaded, event.total, pct);
      }
    };

    xhr.upload.onload = () => {
      onServerProcessing?.();
    };

    xhr.onload = () => {
      signal?.removeEventListener('abort', handleAbort);
      let parsed: Record<string, unknown> | null;
      try {
        parsed = xhr.responseText ? (JSON.parse(xhr.responseText) as Record<string, unknown>) : null;
      } catch {
        reject(
          new Error(
            xhr.status >= 500
              ? `Gangguan server (${xhr.status}). Silakan coba beberapa saat lagi.`
              : fallbackError,
          ),
        );
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300 || !parsed || parsed.success === false) {
        const errMsg =
          (typeof parsed?.error === 'string' && parsed.error) ||
          (typeof parsed?.message === 'string' && parsed.message) ||
          fallbackError;
        reject(new Error(errMsg));
        return;
      }

      resolve(parsed as T);
    };

    xhr.onerror = () => {
      signal?.removeEventListener('abort', handleAbort);
      reject(new Error('Koneksi jaringan terputus saat menghubungi server.'));
    };

    xhr.onabort = () => {
      signal?.removeEventListener('abort', handleAbort);
      reject(new DOMException('Permintaan dibatalkan oleh operator.', 'AbortError'));
    };

    try {
      xhr.send(JSON.stringify(payload));
    } catch (err) {
      signal?.removeEventListener('abort', handleAbort);
      reject(err instanceof Error ? err : new Error(fallbackError));
    }
  });
}

export interface PostFormDataProgressOptions {
  signal?: AbortSignal;
  onUploadProgress?: (loaded: number, total: number, percent: number) => void;
  onServerProcessing?: () => void;
  fallbackError?: string;
}

export function postFormDataWithProgress<T = unknown>(
  url: string,
  formData: FormData,
  options: PostFormDataProgressOptions = {},
): Promise<T> {
  const {
    signal,
    onUploadProgress,
    onServerProcessing,
    fallbackError = 'Gagal memproses permintaan ke server.',
  } = options;

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Permintaan dibatalkan oleh operator.', 'AbortError'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Accept', 'application/json');

    const removeAbortListener = () => {
      signal?.removeEventListener('abort', handleAbort);
    };
    const handleAbort = () => xhr.abort();
    signal?.addEventListener('abort', handleAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress?.(
          event.loaded,
          event.total,
          Math.min(100, Math.round((event.loaded / event.total) * 100)),
        );
      }
    };
    xhr.upload.onload = () => onServerProcessing?.();

    xhr.onload = () => {
      removeAbortListener();
      let parsed: Record<string, unknown> | null;
      try {
        parsed = xhr.responseText
          ? (JSON.parse(xhr.responseText) as Record<string, unknown>)
          : null;
      } catch {
        reject(
          new Error(
            xhr.status >= 500
              ? `Gangguan server (${xhr.status}). Silakan periksa log server.`
              : fallbackError,
          ),
        );
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300 || !parsed || parsed.success === false) {
        const apiError = parsed?.error;
        const validationDetails =
          typeof apiError === 'object' &&
          apiError !== null &&
          'details' in apiError &&
          typeof apiError.details === 'object' &&
          apiError.details !== null
            ? apiError.details
            : null;
        const validationSummary =
          validationDetails &&
          'summary' in validationDetails &&
          typeof validationDetails.summary === 'string'
            ? validationDetails.summary.replace(/[\r\n\t]/g, ' ').slice(0, 240)
            : undefined;
        const nestedMessage =
          typeof apiError === 'object' &&
          apiError !== null &&
          'message' in apiError &&
          typeof apiError.message === 'string'
            ? apiError.message
            : undefined;
        const errorMessage =
          (typeof apiError === 'string' && apiError) ||
          (validationSummary ? `Format permintaan tidak valid: ${validationSummary}` : undefined) ||
          nestedMessage ||
          (typeof parsed?.message === 'string' && parsed.message) ||
          fallbackError;
        reject(new Error(errorMessage));
        return;
      }

      resolve(parsed as T);
    };

    xhr.onerror = () => {
      removeAbortListener();
      reject(new Error('Koneksi jaringan terputus saat menghubungi server.'));
    };
    xhr.onabort = () => {
      removeAbortListener();
      reject(new DOMException('Permintaan dibatalkan oleh operator.', 'AbortError'));
    };

    try {
      xhr.send(formData);
    } catch (error) {
      removeAbortListener();
      reject(error instanceof Error ? error : new Error(fallbackError));
    }
  });
}

export interface ExportCsvEnterpriseOptions {
  filename: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
  delimiter?: ';' | ',';
  chunkSize?: number;
  signal?: AbortSignal;
  onProgress?: (processedRows: number, totalRows: number, percent: number) => void;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '""';
  return `"${String(value).replaceAll('"', '""')}"`;
}

/**
 * Mengekspor CSV secara bertahap (chunked non-blocking) lengkap dengan UTF-8 BOM (`\uFEFF`)
 * agar puluhan ribu baris tidak membekukan antarmuka dan langsung rapi dibuka di Microsoft Excel.
 */
export async function exportCsvEnterprise({
  filename,
  headers,
  rows,
  delimiter = ';',
  chunkSize = 2500,
  signal,
  onProgress,
}: ExportCsvEnterpriseOptions): Promise<{ rowCount: number; byteSize: number }> {
  const total = rows.length;
  const chunks: string[] = ['\uFEFF', headers.map(escapeCsvCell).join(delimiter), '\r\n'];

  onProgress?.(0, total, total === 0 ? 100 : 5);

  for (let i = 0; i < total; i += chunkSize) {
    if (signal?.aborted) {
      throw new DOMException('Unduhan dibatalkan oleh operator.', 'AbortError');
    }

    const slice = rows.slice(i, i + chunkSize);
    const lines = slice.map((row) => row.map(escapeCsvCell).join(delimiter)).join('\r\n');
    chunks.push(lines);
    if (i + chunkSize < total) {
      chunks.push('\r\n');
    }

    const processed = Math.min(total, i + slice.length);
    const pct = Math.min(96, Math.max(8, Math.round((processed / Math.max(1, total)) * 95)));
    onProgress?.(processed, total, pct);

    // Beri kesempatan browser me-render frame progres bila baris sangat besar
    if (total > chunkSize) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  const blob = new Blob(chunks, { type: 'text/csv;charset=utf-8' });
  onProgress?.(total, total, 100);

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const safeName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return { rowCount: total, byteSize: blob.size };
}

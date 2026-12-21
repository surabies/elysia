'use client';

import * as React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Database,
  FileSpreadsheet,
  Layers3,
  Map,
  Network,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  isWilayahPelayananKode,
  type WilayahPelayananKode,
} from '@cater/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRbac } from '@/components/layout/shell/RbacContext';
import {
  ClosingSmoothPanel,
  EnterpriseFileDropzone,
  EnterpriseTransferProgress,
  MetricStatCard,
  PageSectionHeader,
} from '@/features/penagihan/closing/components/shared';
import {
  detectCsvTextMetadata,
  formatBytesId,
  postFormDataWithProgress,
  type EnterpriseTransferState,
  type InspectedFileMetadata,
} from '@/features/penagihan/closing/lib/closing-transfer';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { message?: string };
}

interface ImportPreviewRow {
  domain: string;
  fileName: string;
  uploadedCount: number;
  processedCount: number;
  detail: string;
}

interface MasterImportPreview {
  customerCount: number;
  customerImports: Array<{
    fileName: string;
    targetPw: WilayahPelayananKode;
    detectedPw: WilayahPelayananKode | null;
    effectivePw: WilayahPelayananKode | null;
    sourcePeriod: string;
    rowsProcessed: number;
    customerCount: number;
    wilayahCount: number;
    kecamatanCount: number;
    kelurahanCount: number;
    zonaCount: number;
    petugasCount: number;
    ruteCount: number;
    tarifCount: number;
    activeCustomerCount: number;
    inactiveCustomerCount: number;
    withoutRuteCount: number;
    withoutKelurahanCount: number;
    validMeterCandidateCount: number;
    invalidMeterCandidateCount: number;
    kecamatans: Array<{ kode: string; nama: string }>;
    kelurahans: Array<{ kode: string; nama: string }>;
    definitiveRuteCodes: string[];
    existingCustomerCount: number | null;
    newCustomerCount: number | null;
    crossPwCustomerMoveCount: number;
    crossPwRouteConflictCodes: string[];
  }>;
  targetPws: WilayahPelayananKode[];
  missingPws: WilayahPelayananKode[];
  blockingIssues: string[];
  fingerprint: string;
  areaCount: number;
  missingAreaGeometryCount: number;
  unmatchedAreaCount: number;
  verificationPointCount: number;
  verificationSkippedFeatureCount: number;
  verificationDuplicateFeatureCount: number;
  verificationOutOfScopeCount: number;
  verificationUnmatchedCustomerCount: number;
}

interface MasterImportResult {
  wilayahPelayananKodes: WilayahPelayananKode[];
  customerImports: Array<{
    wilayahPelayananKode: WilayahPelayananKode;
    customerCount: number;
  }>;
  customerCount: number;
  areaCount: number;
  missingAreaGeometryCount: number;
  unmatchedAreaCount: number;
  verificationPointCount: number;
  verificationSkippedFeatureCount: number;
  verificationDuplicateFeatureCount: number;
  verificationOutOfScopeCount: number;
  verificationUnmatchedCustomerCount: number;
  updatedCustomerLocationCount: number;
}

interface CustomerImportSelection {
  file: File;
  metadata: InspectedFileMetadata;
  targetPw: WilayahPelayananKode;
}

interface WilayahOption {
  kode: WilayahPelayananKode;
  nama: string;
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isWilayahPelayananKodeArray(
  value: unknown,
): value is WilayahPelayananKode[] {
  return Array.isArray(value) && value.every(isWilayahPelayananKode);
}

function isMasterImportPreview(value: unknown): value is MasterImportPreview {
  return (
    isRecord(value) &&
    isNonNegativeInteger(value.customerCount) &&
    Array.isArray(value.customerImports) &&
    value.customerImports.every(
      (item) =>
        isRecord(item) &&
        typeof item.fileName === 'string' &&
        isWilayahPelayananKode(item.targetPw) &&
        (item.detectedPw === null || isWilayahPelayananKode(item.detectedPw)) &&
        (item.effectivePw === null || isWilayahPelayananKode(item.effectivePw)) &&
        typeof item.sourcePeriod === 'string' &&
        isNonNegativeInteger(item.rowsProcessed) &&
        isNonNegativeInteger(item.customerCount) &&
        isNonNegativeInteger(item.wilayahCount) &&
        isNonNegativeInteger(item.kecamatanCount) &&
        isNonNegativeInteger(item.kelurahanCount) &&
        isNonNegativeInteger(item.zonaCount) &&
        isNonNegativeInteger(item.petugasCount) &&
        isNonNegativeInteger(item.ruteCount) &&
        isNonNegativeInteger(item.tarifCount) &&
        isNonNegativeInteger(item.activeCustomerCount) &&
        isNonNegativeInteger(item.inactiveCustomerCount) &&
        isNonNegativeInteger(item.withoutRuteCount) &&
        isNonNegativeInteger(item.withoutKelurahanCount) &&
        isNonNegativeInteger(item.validMeterCandidateCount) &&
        isNonNegativeInteger(item.invalidMeterCandidateCount) &&
        Array.isArray(item.kecamatans) &&
        item.kecamatans.every(
          (area) =>
            isRecord(area) &&
            typeof area.kode === 'string' &&
            typeof area.nama === 'string',
        ) &&
        Array.isArray(item.kelurahans) &&
        item.kelurahans.every(
          (area) =>
            isRecord(area) &&
            typeof area.kode === 'string' &&
            typeof area.nama === 'string',
        ) &&
        Array.isArray(item.definitiveRuteCodes) &&
        item.definitiveRuteCodes.every((code) => typeof code === 'string') &&
        (item.existingCustomerCount === null ||
          isNonNegativeInteger(item.existingCustomerCount)) &&
        (item.newCustomerCount === null ||
          isNonNegativeInteger(item.newCustomerCount)) &&
        isNonNegativeInteger(item.crossPwCustomerMoveCount) &&
        Array.isArray(item.crossPwRouteConflictCodes) &&
        item.crossPwRouteConflictCodes.every(
          (code) => typeof code === 'string',
        ),
    ) &&
    isWilayahPelayananKodeArray(value.targetPws) &&
    isWilayahPelayananKodeArray(value.missingPws) &&
    Array.isArray(value.blockingIssues) &&
    value.blockingIssues.every((issue) => typeof issue === 'string') &&
    typeof value.fingerprint === 'string' &&
    /^[a-f0-9]{64}$/i.test(value.fingerprint) &&
    isNonNegativeInteger(value.areaCount) &&
    isNonNegativeInteger(value.missingAreaGeometryCount) &&
    isNonNegativeInteger(value.unmatchedAreaCount) &&
    isNonNegativeInteger(value.verificationPointCount) &&
    isNonNegativeInteger(value.verificationSkippedFeatureCount) &&
    isNonNegativeInteger(value.verificationDuplicateFeatureCount) &&
    isNonNegativeInteger(value.verificationOutOfScopeCount) &&
    isNonNegativeInteger(value.verificationUnmatchedCustomerCount)
  );
}

function isMasterImportResult(value: unknown): value is MasterImportResult {
  return (
    isRecord(value) &&
    isWilayahPelayananKodeArray(value.wilayahPelayananKodes) &&
    Array.isArray(value.customerImports) &&
    value.customerImports.every(
      (item) =>
        isRecord(item) &&
        isWilayahPelayananKode(item.wilayahPelayananKode) &&
        isNonNegativeInteger(item.customerCount),
    ) &&
    isNonNegativeInteger(value.customerCount) &&
    isNonNegativeInteger(value.areaCount) &&
    isNonNegativeInteger(value.missingAreaGeometryCount) &&
    isNonNegativeInteger(value.unmatchedAreaCount) &&
    isNonNegativeInteger(value.verificationPointCount) &&
    isNonNegativeInteger(value.verificationSkippedFeatureCount) &&
    isNonNegativeInteger(value.verificationDuplicateFeatureCount) &&
    isNonNegativeInteger(value.verificationOutOfScopeCount) &&
    isNonNegativeInteger(value.verificationUnmatchedCustomerCount) &&
    isNonNegativeInteger(value.updatedCustomerLocationCount)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isWilayahOption(value: unknown): value is WilayahOption {
  return (
    isRecord(value) &&
    isWilayahPelayananKode(value.kode) &&
    typeof value.nama === 'string'
  );
}

function isWilayahOptionsResponse(
  value: unknown,
): value is { success: true; data: WilayahOption[] } {
  return (
    isRecord(value) &&
    value.success === true &&
    Array.isArray(value.data) &&
    value.data.every(isWilayahOption)
  );
}

interface PipeImportPreview {
  totalFeatureCount: number;
  importableFeatureCount: number;
  insertCount: number;
  updateCount: number;
  unchangedCount: number;
  skippedMissingGeometryCount: number;
  skippedInvalidGeometryCount: number;
  fingerprint: string;
}

interface PipeImportResult {
  totalFeatureCount: number;
  importableFeatureCount: number;
  appliedCount: number;
  insertCount: number;
  updateCount: number;
  unchangedCount: number;
  skippedMissingGeometryCount: number;
  skippedInvalidGeometryCount: number;
}

type UploadOptions = {
  signal?: AbortSignal;
  onUploadProgress?: (loaded: number, total: number, percent: number) => void;
  onServerProcessing?: () => void;
};

const CSV_MAX_BYTES = 50 * 1024 * 1024;
const GEOJSON_MAX_BYTES = 20 * 1024 * 1024;

async function uploadForm<T>(
  url: string,
  formData: FormData,
  options: UploadOptions,
): Promise<T> {
  const response = await postFormDataWithProgress<ApiResponse<T>>(
    url,
    formData,
    {
      ...options,
      fallbackError: 'Permintaan impor tidak berhasil.',
    },
  );
  if (!response.success || response.data === undefined) {
    throw new Error(response.error?.message ?? 'Respons server tidak lengkap.');
  }
  return response.data;
}

async function inspectFile(
  file: File,
  format: 'csv' | 'geojson',
): Promise<InspectedFileMetadata> {
  const maxBytes = format === 'csv' ? CSV_MAX_BYTES : GEOJSON_MAX_BYTES;
  if (file.size === 0) throw new Error('Berkas kosong.');
  if (file.size > maxBytes) {
    throw new Error(
      `Ukuran berkas melebihi batas ${Math.round(maxBytes / 1024 / 1024)} MB.`,
    );
  }

  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toUpperCase();
  if (format === 'csv') {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      throw new Error('Pilih berkas dengan ekstensi .csv.');
    }
    const text = await file.text();
    return detectCsvTextMetadata(text, file);
  }

  if (!/\.(geojson|json)$/i.test(file.name)) {
    throw new Error('Pilih berkas dengan ekstensi .geojson atau .json.');
  }
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, '')) as unknown;
  } catch {
    throw new Error('Isi berkas bukan JSON yang valid.');
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('type' in parsed) ||
    parsed.type !== 'FeatureCollection' ||
    !('features' in parsed) ||
    !Array.isArray(parsed.features)
  ) {
    throw new Error('GeoJSON harus berupa FeatureCollection dengan daftar features.');
  }

  return {
    name: file.name,
    sizeBytes: file.size,
    sizeFormatted: formatBytesId(file.size),
    extension: extension ?? 'GEOJSON',
    rowCount: parsed.features.length,
    delimiter: null,
    hasBom: text.charCodeAt(0) === 0xfeff,
  };
}

function useImportTransfer() {
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  const cancel = React.useCallback(() => {
    if (!abortControllerRef.current) return;
    setTransfer((current) =>
      current ? { ...current, isCancelling: true } : null,
    );
    abortControllerRef.current.abort();
  }, []);

  const dismiss = React.useCallback(() => setTransfer(null), []);

  const createController = React.useCallback(() => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    return controller;
  }, []);

  return { transfer, setTransfer, cancel, dismiss, createController };
}

export function InitialMasterImport() {
  const { isSuperAdmin } = useRbac();
  const [activeDomain, setActiveDomain] = React.useState('pelanggan');

  return (
    <ClosingSmoothPanel>
      <PageSectionHeader
        title="Impor & Pembaruan Data Master"
        description="Kelola master pelanggan dan aset GIS dari satu tempat. Setiap berkas melewati validasi dan pratinjau sebelum perubahan diterapkan."
        badge={
          <Badge variant="blue-subtle" size="sm">
            <ShieldCheck className="size-3" aria-hidden />
            Akses SUPERADMIN
          </Badge>
        }
      />

      {!isSuperAdmin ? (
        <Card className="border-(--ds-amber-400) bg-(--ds-amber-100)/50 shadow-none">
          <CardContent className="flex items-start gap-3 p-4">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-(--ds-amber-900)" aria-hidden />
            <div className="space-y-1">
              <p className="text-sm font-semibold">Akses terbatas</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Modul impor master hanya dapat digunakan oleh SUPERADMIN. Otorisasi ini
                juga diperiksa kembali oleh server pada setiap permintaan.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricStatCard
              label="Domain master"
              value="2"
              description="Pelanggan & wilayah · Jaringan pipa"
              icon={Layers3}
              tone="info"
            />
            <MetricStatCard
              label="Strategi pembaruan"
              value="Upsert"
              description="Tambah ID baru dan perbarui ID yang cocok"
              icon={Database}
              tone="success"
            />
            <MetricStatCard
              label="Kontrol perubahan"
              value="Preview lalu Apply"
              description="Validasi, diff, konfirmasi, transaksi atomik"
              icon={ShieldCheck}
              tone="subtle"
            />
          </div>

          <div className="rounded-lg border border-(--ds-blue-400) bg-(--ds-blue-100)/40 px-4 py-3 text-xs leading-relaxed text-foreground">
            <p className="font-semibold">Tidak ada penghapusan otomatis</p>
            <p className="mt-1 text-muted-foreground">
              Data yang tidak ada di berkas tetap tersimpan. Impor hanya menambah
              data baru atau memperbarui record dengan kunci yang cocok. Gunakan
              pratinjau untuk memeriksa dampak sebelum konfirmasi.
            </p>
          </div>

          <Tabs value={activeDomain} onValueChange={setActiveDomain} className="space-y-4">
            <TabsList
              variant="line"
              className="h-10 w-full justify-start gap-1 border-0 bg-transparent p-0"
            >
              <TabsTrigger value="pelanggan" className="h-10 gap-2 px-3.5 text-label-13">
                <Map className="size-3.5" aria-hidden />
                Pelanggan & wilayah
              </TabsTrigger>
              <TabsTrigger value="pipa" className="h-10 gap-2 px-3.5 text-label-13">
                <Network className="size-3.5" aria-hidden />
                Jaringan pipa GIS
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="pelanggan"
              forceMount
              className="mt-0 outline-none data-[state=inactive]:hidden"
            >
              <CustomerMasterImport />
            </TabsContent>
            <TabsContent
              value="pipa"
              forceMount
              className="mt-0 outline-none data-[state=inactive]:hidden"
            >
              <PipeNetworkImport />
            </TabsContent>
          </Tabs>
        </>
      )}
    </ClosingSmoothPanel>
  );
}

function CustomerMasterImport() {
  const [customerImports, setCustomerImports] = React.useState<CustomerImportSelection[]>([]);
  const [customerCsv, setCustomerCsv] = React.useState<File | null>(null);
  const [targetPw, setTargetPw] = React.useState<WilayahPelayananKode | ''>('');
  const [wilayahOptions, setWilayahOptions] = React.useState<WilayahOption[]>([]);
  const [wilayahOptionsLoading, setWilayahOptionsLoading] = React.useState(true);
  const [wilayahOptionsError, setWilayahOptionsError] = React.useState<string | null>(null);
  const [customerMeta, setCustomerMeta] =
    React.useState<InspectedFileMetadata | null>(null);
  const [areaGeoJson, setAreaGeoJson] = React.useState<File | null>(null);
  const [areaMeta, setAreaMeta] =
    React.useState<InspectedFileMetadata | null>(null);
  const [verificationGeoJson, setVerificationGeoJson] =
    React.useState<File | null>(null);
  const [verificationMeta, setVerificationMeta] =
    React.useState<InspectedFileMetadata | null>(null);
  const [preview, setPreview] = React.useState<MasterImportPreview | null>(null);
  const [expandedPreviewPws, setExpandedPreviewPws] = React.useState<
    Set<WilayahPelayananKode>
  >(() => new Set());
  const [result, setResult] = React.useState<MasterImportResult | null>(null);
  const [confirmed, setConfirmed] = React.useState(false);
  const [action, setAction] = React.useState<'idle' | 'preview' | 'execute'>('idle');
  const [isInspecting, setIsInspecting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const {
    transfer,
    setTransfer,
    cancel,
    dismiss,
    createController,
  } = useImportTransfer();

  React.useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const response = await fetch(
          '/api/master/wilayah-pelayanan?onlyAllowed=true',
          { cache: 'no-store' },
        );
        if (!response.ok) {
          throw new Error(`Gagal memuat daftar PW (HTTP ${response.status}).`);
        }

        const payload: unknown = await response.json();
        if (!isWilayahOptionsResponse(payload)) {
          throw new Error('Respons daftar PW tidak valid.');
        }

        if (active) setWilayahOptions(payload.data);
      } catch (error) {
        if (active) {
          setWilayahOptionsError(
            error instanceof Error ? error.message : 'Gagal memuat daftar PW.',
          );
        }
      } finally {
        if (active) setWilayahOptionsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const isBusy = action !== 'idle' || isInspecting;
  const isTargetPwAvailable =
    targetPw !== '' && isWilayahPelayananKode(targetPw);
  const hasCustomerImports = customerImports.length > 0;
  const canPreview = Boolean(
    !customerCsv &&
      (hasCustomerImports || areaGeoJson || verificationGeoJson) &&
      (!verificationGeoJson || hasCustomerImports) &&
      (!hasCustomerImports || (!wilayahOptionsLoading && !wilayahOptionsError)) &&
      !isBusy,
  );
  const previewRows: ImportPreviewRow[] = [];
  if (preview && areaGeoJson) {
    previewRows.push({
      domain: 'Area layanan',
      fileName: areaGeoJson.name,
      uploadedCount: areaMeta?.rowCount ?? preview.areaCount,
      processedCount: preview.areaCount,
      detail: `${preview.unmatchedAreaCount} tidak cocok · ${preview.missingAreaGeometryCount} tanpa geometri`,
    });
  }
  if (preview && verificationGeoJson) {
    previewRows.push({
      domain: 'Titik verifikasi',
      fileName: verificationGeoJson.name,
      uploadedCount: verificationMeta?.rowCount ?? preview.verificationPointCount,
      processedCount: preview.verificationPointCount,
      detail: `${preview.verificationSkippedFeatureCount} tidak lengkap · ${preview.verificationDuplicateFeatureCount} duplikat · ${preview.verificationOutOfScopeCount} di luar scope · ${preview.verificationUnmatchedCustomerCount} pelanggan tidak ditemukan`,
    });
  }

  const resetPreview = React.useCallback(() => {
    setPreview(null);
    setExpandedPreviewPws(new Set());
    setResult(null);
    setConfirmed(false);
    setErrorMessage(null);
    dismiss();
  }, [dismiss]);

  const selectFile = React.useCallback(
    async (
      file: File,
      format: 'csv' | 'geojson',
      setter: (file: File | null) => void,
      metaSetter: (metadata: InspectedFileMetadata | null) => void,
    ) => {
      resetPreview();
      setter(null);
      metaSetter(null);
      setIsInspecting(true);
      try {
        const metadata = await inspectFile(file, format);
        setter(file);
        metaSetter(metadata);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Berkas tidak dapat dibaca.',
        );
      } finally {
        setIsInspecting(false);
      }
    },
    [resetPreview],
  );

  const clearFile = React.useCallback(
    (
      setter: (file: File | null) => void,
      metaSetter: (metadata: InspectedFileMetadata | null) => void,
    ) => {
      setter(null);
      metaSetter(null);
      resetPreview();
    },
    [resetPreview],
  );

  const addCustomerImport = () => {
    if (
      !customerCsv ||
      !customerMeta ||
      targetPw === '' ||
      !isTargetPwAvailable ||
      isBusy
    ) return;
    if (customerImports.some((item) => item.targetPw === targetPw)) {
      setErrorMessage(`Batch sudah memiliki CSV untuk ${targetPw}. Hapus atau ganti berkas tersebut terlebih dahulu.`);
      return;
    }

    const newImport: CustomerImportSelection = {
      file: customerCsv,
      metadata: customerMeta,
      targetPw,
    };
    setCustomerImports((current) =>
      [...current, newImport].sort(
        (left, right) =>
          left.targetPw.localeCompare(right.targetPw, 'id', { numeric: true }),
      ),
    );
    setCustomerCsv(null);
    setCustomerMeta(null);
    setTargetPw('');
    resetPreview();
  };

  const removeCustomerImport = (pw: WilayahPelayananKode) => {
    setCustomerImports((current) =>
      current.filter((item) => item.targetPw !== pw),
    );
    resetPreview();
  };

  const createFormData = React.useCallback(
    (operation: 'preview' | 'execute') => {
      const formData = new FormData();
      if (customerCsv) {
        throw new Error('Tambahkan atau hapus CSV yang sedang dipilih sebelum memulai pratinjau.');
      }
      if (customerImports.length > 0) {
        formData.set(
          'customerTargets',
          JSON.stringify(customerImports.map((item) => item.targetPw)),
        );
        for (const item of customerImports) {
          formData.append('customerCsvs', item.file, item.file.name);
        }
      }
      if (areaGeoJson) formData.set('areaGeoJson', areaGeoJson);
      if (verificationGeoJson) formData.set('verificationGeoJson', verificationGeoJson);
      if (operation === 'execute') {
        if (!preview) throw new Error('Pratinjau tidak tersedia. Validasi ulang sebelum menerapkan data.');
        formData.set('confirmation', 'IMPOR_MASTER');
        formData.set('expectedFingerprint', preview.fingerprint);
      }
      return formData;
    },
    [areaGeoJson, customerCsv, customerImports, preview, verificationGeoJson],
  );

  const runImport = async (operation: 'preview' | 'execute') => {
    if (
      operation === 'execute' &&
      (!preview || !confirmed || preview.blockingIssues.length > 0)
    ) return;
    if (operation === 'preview') {
      setPreview(null);
      setResult(null);
      setConfirmed(false);
    }
    const controller = createController();
    const startedAtMs = Date.now();
    const selectedFiles = [
      ...customerImports.map((item) => item.file),
      areaGeoJson,
      verificationGeoJson,
    ].filter(
      (file): file is File => file !== null,
    );
    const selectedFileNames = [
      ...customerImports.map((item) => item.file.name),
      areaGeoJson?.name,
      verificationGeoJson?.name,
    ].filter((name): name is string => Boolean(name));
    const rowCount = preview
      ? preview.customerCount +
        preview.areaCount +
        preview.verificationPointCount
      : customerImports.reduce((total, item) => total + item.metadata.rowCount, 0) +
        (areaMeta?.rowCount ?? 0) +
        (verificationMeta?.rowCount ?? 0);
    setAction(operation);
    setErrorMessage(null);
    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'import',
      phase: 'uploading',
      title:
        operation === 'preview'
          ? 'Memvalidasi data master terpilih'
          : 'Menerapkan data master terpilih',
      description:
        operation === 'preview'
          ? `Mengirim ${selectedFiles.length} berkas untuk pemeriksaan tanpa mengubah database.`
          : 'Menerapkan domain yang dipilih dalam satu transaksi atomik.',
      fileName:
        selectedFileNames.length === 1
          ? selectedFileNames[0]
          : `${selectedFileNames.length} berkas terpilih`,
      fileSizeBytes: selectedFiles.reduce((total, file) => total + file.size, 0),
      totalRows: rowCount,
      processedRows: 0,
      percent: 0,
      statusDetail: 'Mengunggah paket data ke server...',
      startedAtMs,
      canCancel: true,
    });

    try {
      const data = await uploadForm<MasterImportPreview | MasterImportResult>(
        `/api/dashboard/initial-master-import/${operation}`,
        createFormData(operation),
        {
          signal: controller.signal,
          onUploadProgress: (_loaded, _total, percent) => {
            setTransfer((current) =>
              current
                ? {
                    ...current,
                    phase: 'uploading',
                    percent: Math.min(60, Math.round(percent * 0.6)),
                    statusDetail: `Mengirim paket impor (${percent}%)...`,
                  }
                : null,
            );
          },
          onServerProcessing: () => {
            setTransfer((current) =>
              current
                ? {
                    ...current,
                    phase: 'processing',
                    percent: 75,
                    canCancel: false,
                    statusDetail:
                      operation === 'preview'
                        ? 'Memeriksa struktur dan relasi domain yang dipilih...'
                        : 'Menjalankan transaksi master; proses tidak dapat dibatalkan setelah dimulai.',
                  }
                : null,
            );
          },
        },
      );

      if (operation === 'preview') {
        if (!isMasterImportPreview(data)) {
          throw new Error('Respons pratinjau impor tidak sesuai kontrak. Jalankan validasi ulang.');
        }
        const previewData = data;
        const processedCount =
          previewData.customerCount +
          previewData.areaCount +
          previewData.verificationPointCount;
        setPreview(previewData);
        setResult(null);
        setTransfer((current) =>
          current
            ? {
                ...current,
                phase: 'completed',
                percent: 100,
                totalRows: processedCount,
                processedRows: processedCount,
                successRows: processedCount,
                warningRows:
                  previewData.unmatchedAreaCount +
                  previewData.missingAreaGeometryCount +
                  previewData.verificationSkippedFeatureCount +
                  previewData.verificationDuplicateFeatureCount +
                  previewData.verificationOutOfScopeCount +
                  previewData.verificationUnmatchedCustomerCount,
                failedRows: 0,
                statusDetail: 'Pratinjau selesai. Tidak ada perubahan database.',
                completedAtMs: Date.now(),
              }
            : null,
        );
      } else {
        if (!isMasterImportResult(data)) {
          throw new Error('Respons penerapan impor tidak sesuai kontrak. Periksa data master sebelum mencoba kembali.');
        }
        const resultData = data;
        const processedCount =
          resultData.customerCount +
          resultData.areaCount +
          resultData.verificationPointCount;
        setResult(resultData);
        setPreview(null);
        setConfirmed(false);
        setTransfer((current) =>
          current
            ? {
                ...current,
                phase: 'completed',
                percent: 100,
                totalRows: processedCount,
                processedRows: processedCount,
                successRows: processedCount,
                warningRows:
                  resultData.unmatchedAreaCount +
                  resultData.missingAreaGeometryCount +
                  resultData.verificationSkippedFeatureCount +
                  resultData.verificationDuplicateFeatureCount +
                  resultData.verificationOutOfScopeCount +
                  resultData.verificationUnmatchedCustomerCount,
                failedRows: 0,
                statusDetail: 'Transaksi master selesai dan berhasil dikomit.',
                completedAtMs: Date.now(),
              }
            : null,
        );
      }
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === 'AbortError';
      const message = aborted
        ? 'Permintaan dihentikan. Tidak ada perubahan database pada tahap unggah atau pratinjau.'
        : error instanceof Error
          ? error.message
          : 'Status impor belum dapat dipastikan. Periksa data dan log server sebelum mencoba kembali.';
      setErrorMessage(message);
      setTransfer((current) =>
        current
          ? {
              ...current,
              phase: aborted ? 'cancelled' : 'failed',
              percent: 0,
              canCancel: false,
              statusDetail: message,
              errorHint:
                operation === 'execute' && !aborted
                  ? 'Jika koneksi terputus saat komit, periksa data master sebelum mengulang proses.'
                  : undefined,
              completedAtMs: Date.now(),
            }
          : null,
      );
    } finally {
      setAction('idle');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-border/80 shadow-none">
        <CardHeader className="p-5 pb-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="size-4 text-primary" aria-hidden />
            <CardTitle className="text-sm font-semibold">
              Data master pelanggan, area & koordinat
            </CardTitle>
            <Badge variant="gray-subtle" size="sm">Domain opsional</Badge>
          </div>
          <CardDescription className="text-xs leading-relaxed">
            Pilih satu atau lebih berkas sesuai data yang tersedia. CSV pelanggan
            kompatibel dengan ekspor ProgresCater. Setiap CSV ditetapkan ke satu
            PW; beberapa CSV dapat divalidasi dan diterapkan bersama dalam satu
            transaksi. Batch parsial diperbolehkan dan cakupannya akan ditampilkan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 p-5 pt-4">
          <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold">CSV pelanggan dalam batch</p>
              <Badge variant={customerImports.length === 0 ? 'gray-subtle' : 'blue-subtle'} size="sm">
                {customerImports.length} / {wilayahOptions.length} PW aktif
              </Badge>
            </div>
            {customerImports.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada CSV pelanggan. Pilih berkas, tentukan PW, lalu tambahkan ke batch.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {customerImports.map((item) => (
                  <li
                    key={item.targetPw}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-background px-2.5 py-2"
                  >
                    <div className="min-w-0 text-xs">
                      <span className="mr-2 font-semibold">{item.targetPw}</span>
                      <span className="break-all text-muted-foreground">{item.file.name}</span>
                      <span className="ml-2 text-muted-foreground">
                        {item.metadata.rowCount.toLocaleString('id-ID')} baris
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => removeCustomerImport(item.targetPw)}
                    >
                      Hapus
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {customerImports.length > 0 && (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                PW yang belum disertakan:{' '}
                {wilayahOptions
                  .map((option) => option.kode)
                  .filter((pw) => !customerImports.some((item) => item.targetPw === pw))
                  .join(', ') || 'tidak ada'}.
                Batch tidak lengkap tetap boleh dipreview dan diterapkan; hanya PW yang tercantum yang berubah.
              </p>
            )}
          </div>
          <EnterpriseFileDropzone
            accept=".csv,text/csv"
            label="Pilih CSV pelanggan untuk ditambahkan"
            hint="Opsional · 85 kolom · delimiter titik koma · satu baris per pelanggan"
            disabled={isBusy}
            fileMeta={customerMeta}
            onFileSelected={(file) =>
              selectFile(file, 'csv', setCustomerCsv, setCustomerMeta)
            }
            onClear={() => clearFile(setCustomerCsv, setCustomerMeta)}
          />
          {customerCsv && (
            <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
              <Label htmlFor="initial-master-target-pw" className="text-xs font-medium">
                Target wilayah CSV
              </Label>
              <Select
                value={targetPw}
                onValueChange={(value) => {
                  if (!isWilayahPelayananKode(value)) return;
                  setTargetPw(value);
                  resetPreview();
                }}
                disabled={isBusy || wilayahOptionsLoading || Boolean(wilayahOptionsError)}
              >
                <SelectTrigger id="initial-master-target-pw" className="max-w-64">
                  <SelectValue
                    placeholder={wilayahOptionsLoading ? 'Memuat daftar PW...' : 'Pilih PW'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {wilayahOptions.map((option) => (
                    <SelectItem key={option.kode} value={option.kode}>
                      {option.kode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="space-y-1">
                <Label htmlFor="initial-master-custom-pw" className="text-[11px] text-muted-foreground">
                  Atau ketik kode wilayah baru
                </Label>
                <Input
                  id="initial-master-custom-pw"
                  value={targetPw}
                  onChange={(event) => {
                    const value = event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
                    setTargetPw(value as WilayahPelayananKode);
                    resetPreview();
                  }}
                  placeholder="Contoh: PW2, PW12, KA, atau TB"
                  className="max-w-64 font-mono"
                  disabled={isBusy}
                />
              </div>
              {targetPw === 'PW' && (
                <p role="alert" className="text-xs text-(--ds-red-900)">
                  Kode PW belum lengkap. Tambahkan nomor, misalnya PW2 atau PW12.
                </p>
              )}
              {wilayahOptionsError ? (
                <p role="alert" className="text-xs text-(--ds-red-900)">
                  {wilayahOptionsError}
                </p>
              ) : wilayahOptionsLoading ? null : wilayahOptions.length === 0 ? (
                <p role="status" className="text-xs text-muted-foreground">
                  Belum ada PW aktif. Masukkan kode lengkap di atas, misalnya PW2.
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Daftar hanya menampilkan PW aktif. Untuk PW baru, masukkan kode lengkap:
                  PW harus diikuti nomor (PW2, PW12); kode PW saja tidak valid. Kode seperti
                  KA atau TB juga boleh jika itu kode resmi. Target harus cocok dengan CSV.
                </p>
              )}
              {customerCsv && (
                <Button
                  type="button"
                  size="sm"
                  onClick={addCustomerImport}
                  disabled={!isTargetPwAvailable || isBusy || customerImports.length >= 100}
                >
                  Tambahkan CSV ke batch
                </Button>
              )}
            </div>
          )}
          <EnterpriseFileDropzone
            accept=".geojson,.json,application/geo+json,application/json"
            label="GeoJSON area layanan"
            hint="Opsional · nama kecamatan dan kelurahan harus cocok dengan CSV yang dipilih atau master database."
            disabled={isBusy}
            fileMeta={areaMeta}
            onFileSelected={(file) =>
              selectFile(file, 'geojson', setAreaGeoJson, setAreaMeta)
            }
            onClear={() => clearFile(setAreaGeoJson, setAreaMeta)}
          />
          <EnterpriseFileDropzone
            accept=".geojson,.json,application/geo+json,application/json"
            label="GeoJSON titik verifikasi"
            hint="Opsional · hanya memperbarui pelanggan dalam PW yang ada pada batch CSV."
            disabled={isBusy}
            fileMeta={verificationMeta}
            onFileSelected={(file) =>
              selectFile(file, 'geojson', setVerificationGeoJson, setVerificationMeta)
            }
            onClear={() => clearFile(setVerificationGeoJson, setVerificationMeta)}
          />

          <ImportSafetyNote>
            Hanya domain dan PW yang tercantum di atas yang diproses. Semua CSV
            divalidasi sebelum perubahan; pelanggan duplikat lintas-PW dan
            pemindahan pelanggan antar-PW diblokir. Titik verifikasi dibatasi
            ke target PW batch. Data yang tidak ada dalam berkas tidak dihapus.
          </ImportSafetyNote>

          {errorMessage && <InlineError message={errorMessage} />}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              onClick={() => void runImport('preview')}
              disabled={!canPreview}
              className="gap-2"
            >
              <ShieldCheck className="size-3.5" aria-hidden />
              Validasi & pratinjau
            </Button>
            {isInspecting && (
              <span className="text-xs text-muted-foreground">
                Membaca metadata berkas...
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <EnterpriseTransferProgress
        transfer={transfer}
        onCancel={cancel}
        onDismiss={dismiss}
      />

      {preview && !result && (
        <Card className="border-border/80 shadow-none">
          <CardHeader className="p-5 pb-0">
            <div className="flex flex-wrap items-center gap-2">
              {preview.blockingIssues.length > 0 ? (
                <AlertCircle className="size-4 text-(--ds-red-900)" aria-hidden />
              ) : (
                <CheckCircle2 className="size-4 text-(--ds-green-700)" aria-hidden />
              )}
              <CardTitle className="text-sm font-semibold">Pratinjau perubahan master</CardTitle>
              <Badge
                variant={preview.blockingIssues.length > 0 ? 'red-subtle' : 'green-subtle'}
                size="sm"
              >
                {preview.blockingIssues.length > 0 ? 'Apply diblokir' : 'Belum diterapkan'}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {preview.blockingIssues.length > 0
                ? 'Selesaikan semua konflik sebelum batch dapat diterapkan.'
                : 'Periksa setiap PW, jumlah data, konflik, dan berkas sebelum konfirmasi.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-5 pt-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <MetricStatCard
                label="Pelanggan unik"
                value={preview.customerCount.toLocaleString('id-ID')}
                description={`${preview.customerImports.reduce((total, batch) => total + batch.rowsProcessed, 0).toLocaleString('id-ID')} baris dari ${preview.customerImports.length} CSV`}
              />
              <MetricStatCard
                label="PW dalam batch"
                value={preview.targetPws.join(' · ') || '—'}
                description="Data PW lain tidak disentuh"
                tone="info"
              />
              <MetricStatCard
                label="Konflik pemblokir"
                value={preview.blockingIssues.length.toLocaleString('id-ID')}
                description={preview.blockingIssues.length > 0
                  ? 'Harus diselesaikan sebelum diterapkan'
                  : 'Tidak ada konflik yang memblokir'}
                tone={preview.blockingIssues.length > 0 ? 'warning' : 'success'}
              />
            </div>

            {preview.missingPws.length > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-(--ds-amber-400) bg-(--ds-amber-100)/50 px-3 py-2 text-xs leading-relaxed text-(--ds-amber-900)">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <p>
                  Batch parsial. <span className="font-semibold">{preview.missingPws.join(', ')}</span>
                  {' '}tidak disertakan dan tidak akan berubah.
                </p>
              </div>
            )}

            {preview.blockingIssues.length > 0 && (
              <div
                role="alert"
                className="rounded-md border border-(--ds-red-400) bg-(--ds-red-100)/40 p-3 text-xs"
              >
                <p className="font-semibold text-(--ds-red-900)">
                  Konflik yang memblokir penerapan
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
                  {preview.blockingIssues.map((issue) => <li key={issue}>{issue}</li>)}
                </ul>
              </div>
            )}

            <section
              aria-label="Cakupan master pelanggan per PW"
              className="overflow-hidden rounded-lg border border-border"
            >
              <div className="border-b border-border bg-muted/20 px-4 py-3">
                <h3 className="text-label-13 font-semibold">Rincian per PW</h3>
                <p className="mt-0.5 text-copy-12 text-muted-foreground">
                  Ringkasan dibaca dari setiap CSV. Gunakan chevron di samping kode PW untuk melihat nama wilayah dan rute.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-copy-12">
                  <thead className="bg-muted/30 text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">PW / berkas</th>
                      <th scope="col" className="px-3 py-2 font-medium">Periode</th>
                      <th scope="col" className="px-3 py-2 font-medium">Pelanggan</th>
                      <th scope="col" className="px-3 py-2 font-medium">Cakupan</th>
                      <th scope="col" className="px-3 py-2 font-medium">Master</th>
                      <th scope="col" className="px-3 py-2 font-medium">Perlu diperiksa</th>
                    </tr>
                  </thead>
                  {preview.customerImports.map((batch) => {
                    const isExpanded = expandedPreviewPws.has(batch.targetPw);
                    return (
                      <tbody key={batch.targetPw} className="border-t border-border">
                        <tr className="align-top">
                          <th scope="row" className="px-3 py-3 font-medium">
                            <div className="flex items-start gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 shrink-0 gap-1 px-1.5 text-xs"
                                aria-expanded={isExpanded}
                                aria-controls={`initial-master-pw-detail-${batch.targetPw}`}
                                aria-label={`${isExpanded ? 'Tutup' : 'Buka'} rincian ${batch.targetPw}`}
                                onClick={() =>
                                  setExpandedPreviewPws((current) => {
                                    const next = new Set(current);
                                    if (next.has(batch.targetPw)) next.delete(batch.targetPw);
                                    else next.add(batch.targetPw);
                                    return next;
                                  })
                                }
                              >
                                <ChevronDown
                                  className={`size-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                  aria-hidden
                                />
                                <Badge variant="blue-subtle" size="sm">{batch.targetPw}</Badge>
                              </Button>
                              <div className="min-w-0">
                                <p className="max-w-48 truncate font-medium" title={batch.fileName}>
                                  {batch.fileName}
                                </p>
                                <p className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                                  {batch.rowsProcessed.toLocaleString('id-ID')} baris · sumber {batch.detectedPw ?? '—'}
                                </p>
                              </div>
                            </div>
                          </th>
                          <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                            {batch.sourcePeriod}
                          </td>
                          <td className="px-3 py-3 tabular-nums">
                            <p className="font-semibold">
                              {batch.customerCount.toLocaleString('id-ID')} unik
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {batch.activeCustomerCount.toLocaleString('id-ID')} aktif · {batch.inactiveCustomerCount.toLocaleString('id-ID')} nonaktif
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {batch.newCustomerCount?.toLocaleString('id-ID') ?? '—'} baru · {batch.existingCustomerCount?.toLocaleString('id-ID') ?? '—'} sudah ada
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                            {batch.kecamatanCount.toLocaleString('id-ID')} kec. · {batch.kelurahanCount.toLocaleString('id-ID')} kel.
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                            {batch.ruteCount.toLocaleString('id-ID')} rute · {batch.zonaCount.toLocaleString('id-ID')} zona
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {batch.petugasCount.toLocaleString('id-ID')} petugas · {batch.tarifCount.toLocaleString('id-ID')} tarif
                            </p>
                          </td>
                          <td className="px-3 py-3 tabular-nums">
                            <p className={batch.withoutRuteCount + batch.withoutKelurahanCount + batch.invalidMeterCandidateCount > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground'}>
                              {batch.withoutRuteCount.toLocaleString('id-ID')} tanpa rute · {batch.withoutKelurahanCount.toLocaleString('id-ID')} tanpa kel.
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {batch.invalidMeterCandidateCount.toLocaleString('id-ID')} meter perlu cek
                            </p>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr id={`initial-master-pw-detail-${batch.targetPw}`}>
                            <td colSpan={6} className="bg-muted/10 px-4 py-3">
                              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                <SummaryItem label="Wilayah administrasi" value={batch.wilayahCount} />
                                <SummaryItem label="Kandidat meter valid" value={batch.validMeterCandidateCount} />
                                <SummaryItem label="Konflik pelanggan lintas-PW" value={batch.crossPwCustomerMoveCount} />
                              </div>
                              <div className="mt-3 grid gap-3 md:grid-cols-3">
                                <CoverageList
                                  label="Kecamatan"
                                  items={batch.kecamatans.map((area) => `${area.nama} (${area.kode})`)}
                                />
                                <CoverageList
                                  label="Kelurahan"
                                  items={batch.kelurahans.map((area) => `${area.nama} (${area.kode})`)}
                                />
                                <CoverageList
                                  label="Rute definitif"
                                  items={batch.definitiveRuteCodes}
                                />
                              </div>
                              {batch.crossPwRouteConflictCodes.length > 0 && (
                                <p className="mt-3 text-xs text-(--ds-red-900)">
                                  Rute konflik lintas-PW: {batch.crossPwRouteConflictCodes.join(', ')}
                                </p>
                              )}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    );
                  })}
                </table>
              </div>
            </section>

            {previewRows.length > 0 && (
              <section
                aria-label="Rincian GeoJSON tambahan"
                className="overflow-hidden rounded-lg border border-border"
              >
                <div className="border-b border-border bg-muted/20 px-4 py-3">
                  <h3 className="text-label-13 font-semibold">Domain GeoJSON tambahan</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-copy-12">
                    <thead className="bg-muted/30 text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-4 py-2 font-medium">Domain</th>
                        <th scope="col" className="px-4 py-2 font-medium">Berkas</th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">Terbaca</th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">Diproses</th>
                        <th scope="col" className="px-4 py-2 font-medium">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {previewRows.map((row) => (
                        <tr key={row.domain}>
                          <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium">{row.domain}</th>
                          <td className="max-w-56 truncate px-4 py-3 text-muted-foreground" title={row.fileName}>
                            {row.fileName}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {row.uploadedCount.toLocaleString('id-ID')}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            {row.processedCount.toLocaleString('id-ID')}
                          </td>
                          <td className="min-w-60 px-4 py-3 text-muted-foreground">{row.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <WarningList
              items={[
                preview.unmatchedAreaCount > 0
                  ? `${preview.unmatchedAreaCount.toLocaleString('id-ID')} area tidak cocok dengan master kelurahan dan tidak akan diimpor.`
                  : null,
                preview.missingAreaGeometryCount > 0
                  ? `${preview.missingAreaGeometryCount.toLocaleString('id-ID')} area tidak memiliki geometri.`
                  : null,
                preview.verificationSkippedFeatureCount > 0
                  ? `${preview.verificationSkippedFeatureCount.toLocaleString('id-ID')} feature verifikasi tidak lengkap dan dilewati.`
                  : null,
                preview.verificationDuplicateFeatureCount > 0
                  ? `${preview.verificationDuplicateFeatureCount.toLocaleString('id-ID')} feature verifikasi duplikat dilewati.`
                  : null,
                preview.verificationOutOfScopeCount > 0
                  ? `${preview.verificationOutOfScopeCount.toLocaleString('id-ID')} titik verifikasi milik PW di luar batch tidak akan diperbarui.`
                  : null,
                preview.verificationUnmatchedCustomerCount > 0
                  ? `${preview.verificationUnmatchedCustomerCount.toLocaleString('id-ID')} titik verifikasi tidak cocok dengan pelanggan yang tersedia.`
                  : null,
              ]}
            />

            <details className="rounded-md border border-border px-3 py-2">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                Informasi teknis pratinjau
              </summary>
              <p className="mt-2 break-all font-mono text-[11px] text-muted-foreground">
                Fingerprint: {preview.fingerprint}
              </p>
            </details>

            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-muted/20 p-3 text-xs leading-relaxed">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                disabled={isBusy}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                Saya telah memeriksa target PW dan jumlah perubahan. Record dengan
                kunci sama dalam PW yang sama dapat diperbarui; data PW lain dan
                record yang tidak ada di berkas tidak dihapus.
              </span>
            </label>
            <Button
              type="button"
              onClick={() => void runImport('execute')}
              disabled={
                !confirmed ||
                isBusy ||
                preview.blockingIssues.length > 0
              }
              className="gap-2"
            >
              <Upload className="size-3.5" aria-hidden />
              Terapkan data terpilih
            </Button>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Seluruh CSV dan domain opsional dijalankan dalam satu transaksi atomik.
              Jika koneksi terputus saat komit, periksa data master sebelum mencoba kembali.
            </p>
          </CardContent>
        </Card>
      )}

      {result && (
        <ImportResultCard
          title="Penerapan data master selesai"
          description={[
            result.wilayahPelayananKodes.length > 0
              ? `PW ${result.wilayahPelayananKodes.join(', ')}`
              : null,
            result.customerImports.length > 0
              ? `${result.customerCount.toLocaleString('id-ID')} pelanggan`
              : null,
            areaGeoJson ? `${result.areaCount.toLocaleString('id-ID')} area` : null,
            verificationGeoJson
              ? `${result.updatedCustomerLocationCount.toLocaleString('id-ID')} koordinat diperbarui`
              : null,
          ].filter(Boolean).join(' · ')}
          details={[
            ...result.customerImports.map(
              (item) =>
                `${item.wilayahPelayananKode}: ${item.customerCount.toLocaleString('id-ID')} pelanggan diproses.`,
            ),
            result.updatedCustomerLocationCount > 0
              ? `${result.updatedCustomerLocationCount.toLocaleString('id-ID')} koordinat pelanggan diperbarui dari ${result.verificationPointCount.toLocaleString('id-ID')} titik yang valid.`
              : null,
            result.verificationOutOfScopeCount > 0
              ? `${result.verificationOutOfScopeCount.toLocaleString('id-ID')} titik verifikasi di luar PW batch tidak diterapkan.`
              : null,
            result.verificationUnmatchedCustomerCount > 0
              ? `${result.verificationUnmatchedCustomerCount.toLocaleString('id-ID')} titik tidak cocok dengan pelanggan dalam PW batch.`
              : null,
            result.unmatchedAreaCount > 0
              ? `${result.unmatchedAreaCount.toLocaleString('id-ID')} area tidak cocok dan dilewati.`
              : null,
            result.missingAreaGeometryCount > 0
              ? `${result.missingAreaGeometryCount.toLocaleString('id-ID')} area tanpa geometri.`
              : null,
            result.verificationSkippedFeatureCount > 0
              ? `${result.verificationSkippedFeatureCount.toLocaleString('id-ID')} feature verifikasi tidak lengkap dilewati.`
              : null,
            result.verificationDuplicateFeatureCount > 0
              ? `${result.verificationDuplicateFeatureCount.toLocaleString('id-ID')} feature verifikasi duplikat dilewati.`
              : null,
          ]}
        />
      )}
    </div>
  );
}

function PipeNetworkImport() {
  const [pipeGeoJson, setPipeGeoJson] = React.useState<File | null>(null);
  const [pipeMeta, setPipeMeta] =
    React.useState<InspectedFileMetadata | null>(null);
  const [preview, setPreview] = React.useState<PipeImportPreview | null>(null);
  const [result, setResult] = React.useState<PipeImportResult | null>(null);
  const [confirmation, setConfirmation] = React.useState('');
  const [action, setAction] = React.useState<'idle' | 'preview' | 'execute'>('idle');
  const [isInspecting, setIsInspecting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const {
    transfer,
    setTransfer,
    cancel,
    dismiss,
    createController,
  } = useImportTransfer();

  const isBusy = action !== 'idle' || isInspecting;
  const requiredConfirmation = preview
    ? `TERAPKAN_PIPA_${preview.importableFeatureCount}`
    : '';

  const resetPreview = React.useCallback(() => {
    setPreview(null);
    setResult(null);
    setConfirmation('');
    setErrorMessage(null);
    dismiss();
  }, [dismiss]);

  const selectPipeFile = async (file: File) => {
    resetPreview();
    setPipeGeoJson(null);
    setPipeMeta(null);
    setIsInspecting(true);
    try {
      setPipeMeta(await inspectFile(file, 'geojson'));
      setPipeGeoJson(file);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Berkas GeoJSON tidak dapat dibaca.',
      );
    } finally {
      setIsInspecting(false);
    }
  };

  const clearPipeFile = () => {
    setPipeGeoJson(null);
    setPipeMeta(null);
    resetPreview();
  };

  const runImport = async (operation: 'preview' | 'execute') => {
    if (!pipeGeoJson) return;
    if (
      operation === 'execute' &&
      (!preview ||
        confirmation.trim() !== requiredConfirmation)
    ) {
      return;
    }
    if (operation === 'preview') {
      setPreview(null);
      setResult(null);
      setConfirmation('');
    }

    const controller = createController();
    const startedAtMs = Date.now();
    const formData = new FormData();
    formData.set('pipeGeoJson', pipeGeoJson);
    if (operation === 'execute' && preview) {
      formData.set('confirmation', confirmation.trim());
      formData.set('expectedFingerprint', preview.fingerprint);
    }
    setAction(operation);
    setErrorMessage(null);
    setTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'import',
      phase: 'uploading',
      title:
        operation === 'preview'
          ? 'Memvalidasi GeoJSON jaringan pipa'
          : 'Menerapkan perubahan jaringan pipa',
      description:
        operation === 'preview'
          ? 'Memeriksa ID stabil, geometri, properti, dan perbedaan database.'
          : 'Mengisi atau memperbarui segmen yang berubah dalam transaksi atomik.',
      fileName: pipeGeoJson.name,
      fileSizeBytes: pipeGeoJson.size,
      totalRows: preview?.importableFeatureCount ?? pipeMeta?.rowCount ?? 0,
      processedRows: 0,
      percent: 0,
      statusDetail: 'Mengunggah GeoJSON ke server...',
      startedAtMs,
      canCancel: true,
    });

    try {
      const data = await uploadForm<PipeImportPreview | PipeImportResult>(
        `/api/dashboard/initial-master-import/pipe-network/${operation}`,
        formData,
        {
          signal: controller.signal,
          onUploadProgress: (_loaded, _total, percent) => {
            setTransfer((current) =>
              current
                ? {
                    ...current,
                    phase: 'uploading',
                    percent: Math.min(60, Math.round(percent * 0.6)),
                    statusDetail: `Mengirim GeoJSON (${percent}%)...`,
                  }
                : null,
            );
          },
          onServerProcessing: () => {
            setTransfer((current) =>
              current
                ? {
                    ...current,
                    phase: 'processing',
                    percent: 75,
                    canCancel: false,
                    statusDetail:
                      operation === 'preview'
                        ? 'Memvalidasi geometri dan membandingkan ID pipa...'
                        : 'Menulis batch perubahan; proses tidak dapat dibatalkan setelah transaksi dimulai.',
                  }
                : null,
            );
          },
        },
      );

      if (operation === 'preview') {
        const previewData = data as PipeImportPreview;
        setPreview(previewData);
        setResult(null);
        setConfirmation('');
        setTransfer((current) =>
          current
            ? {
                ...current,
                phase: 'completed',
                percent: 100,
                totalRows: previewData.importableFeatureCount,
                processedRows: previewData.importableFeatureCount,
                successRows: previewData.importableFeatureCount,
                warningRows:
                  previewData.skippedMissingGeometryCount +
                  previewData.skippedInvalidGeometryCount,
                failedRows: 0,
                statusDetail: 'Pratinjau selesai. Database belum diubah.',
                completedAtMs: Date.now(),
              }
            : null,
        );
      } else {
        const resultData = data as PipeImportResult;
        setResult(resultData);
        setPreview(null);
        setConfirmation('');
        setTransfer((current) =>
          current
            ? {
                ...current,
                phase: 'completed',
                percent: 100,
                totalRows: resultData.importableFeatureCount,
                processedRows: resultData.appliedCount,
                successRows: resultData.appliedCount,
                warningRows:
                  resultData.skippedMissingGeometryCount +
                  resultData.skippedInvalidGeometryCount,
                failedRows: 0,
                statusDetail: 'Perubahan jaringan pipa berhasil dikomit.',
                completedAtMs: Date.now(),
              }
            : null,
        );
      }
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === 'AbortError';
      const message = aborted
        ? 'Permintaan dihentikan sebelum transaksi dimulai.'
        : error instanceof Error
          ? error.message
          : 'Status penerapan belum dapat dipastikan. Periksa data dan log server sebelum mencoba kembali.';
      setErrorMessage(message);
      setTransfer((current) =>
        current
          ? {
              ...current,
              phase: aborted ? 'cancelled' : 'failed',
              percent: 0,
              canCancel: false,
              statusDetail: message,
              errorHint:
                operation === 'execute' && !aborted
                  ? 'Periksa jumlah segmen yang berubah sebelum mengirim ulang berkas.'
                  : undefined,
              completedAtMs: Date.now(),
            }
          : null,
      );
    } finally {
      setAction('idle');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-border/80 shadow-none">
        <CardHeader className="p-5 pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <Network className="size-4 text-primary" aria-hidden />
            <CardTitle className="text-sm font-semibold">
              Jaringan pipa distribusi & transmisi
            </CardTitle>
            <Badge variant="gray-subtle" size="sm">GeoJSON</Badge>
          </div>
          <CardDescription className="text-xs leading-relaxed">
            Impor segmen dari GeoJSON FeatureCollection. Properti{' '}
            <code className="rounded bg-muted px-1">properties.id</code> menjadi
            kunci stabil untuk pencocokan; nilai <code className="rounded bg-muted px-1">fid</code>{' '}
            hanya metadata dan tidak dipakai sebagai kunci.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 p-5 pt-4">
          <EnterpriseFileDropzone
            accept=".geojson,.json,application/geo+json,application/json"
            label="GeoJSON jaringan pipa"
            hint="LineString atau MultiLineString dengan ID integer unik dan koordinat WGS84."
            disabled={isBusy}
            fileMeta={pipeMeta}
            onFileSelected={selectPipeFile}
            onClear={clearPipeFile}
          />
          <ImportSafetyNote>
            Segmen tanpa geometri atau dengan koordinat tidak valid akan dilewati dan
            dihitung pada pratinjau. Record yang tidak disertakan dalam file tidak
            dihapus. Hanya ID baru atau record dengan nilai berbeda yang ditulis.
          </ImportSafetyNote>

          {errorMessage && <InlineError message={errorMessage} />}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              onClick={() => void runImport('preview')}
              disabled={!pipeGeoJson || isBusy}
              className="gap-2"
            >
              <ShieldCheck className="size-3.5" aria-hidden />
              Validasi & bandingkan
            </Button>
            {isInspecting && (
              <span className="text-xs text-muted-foreground">
                Membaca jumlah feature GeoJSON...
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <EnterpriseTransferProgress
        transfer={transfer}
        onCancel={cancel}
        onDismiss={dismiss}
      />

      {preview && !result && (
        <Card className="border-border/80 shadow-none">
          <CardHeader className="p-5 pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="size-4 text-(--ds-green-700)" aria-hidden />
              <CardTitle className="text-sm font-semibold">
                Pratinjau perubahan jaringan pipa
              </CardTitle>
              <Badge variant="green-subtle" size="sm">Dry-run · belum diterapkan</Badge>
            </div>
            <CardDescription className="text-xs">
              Total {preview.totalFeatureCount.toLocaleString('id-ID')} feature;
              {` ${preview.importableFeatureCount.toLocaleString('id-ID')} segmen valid dapat dicocokkan dengan database.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-5 pt-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricStatCard label="Segmen baru" value={preview.insertCount.toLocaleString('id-ID')} description="ID belum terdaftar" tone="success" />
              <MetricStatCard label="Akan diperbarui" value={preview.updateCount.toLocaleString('id-ID')} description="ID sama, isi berbeda" tone="info" />
              <MetricStatCard label="Tidak berubah" value={preview.unchangedCount.toLocaleString('id-ID')} description="Tidak akan ditulis ulang" tone="subtle" />
              <MetricStatCard label="Feature dilewati" value={(preview.skippedMissingGeometryCount + preview.skippedInvalidGeometryCount).toLocaleString('id-ID')} description="Tidak memiliki geometri valid" tone={preview.skippedMissingGeometryCount + preview.skippedInvalidGeometryCount ? 'warning' : 'success'} />
            </div>

            <WarningList
              items={[
                preview.skippedMissingGeometryCount > 0
                  ? `${preview.skippedMissingGeometryCount.toLocaleString('id-ID')} feature tidak memiliki geometri dan tidak akan diimpor.`
                  : null,
                preview.skippedInvalidGeometryCount > 0
                  ? `${preview.skippedInvalidGeometryCount.toLocaleString('id-ID')} feature memiliki tipe atau koordinat geometri tidak valid dan tidak akan diimpor.`
                  : null,
              ]}
            />

            <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
              <label htmlFor="pipe-import-confirmation" className="block text-xs font-medium">
                Konfirmasi terketik
              </label>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Untuk mengunci pratinjau ini, ketik persis{' '}
                <code className="rounded bg-background px-1.5 py-0.5 font-mono font-semibold text-foreground">
                  {requiredConfirmation}
                </code>
              </p>
              <input
                id="pipe-import-confirmation"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                disabled={isBusy}
                autoComplete="off"
                spellCheck={false}
                className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-xs outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
                placeholder={requiredConfirmation}
              />
            </div>

            <Button
              type="button"
              onClick={() => void runImport('execute')}
              disabled={isBusy || confirmation.trim() !== requiredConfirmation}
              className="gap-2"
            >
              <Upload className="size-3.5" aria-hidden />
              Terapkan perubahan pipa
            </Button>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Server memeriksa ulang sidik berkas SHA-256 dan prasyarat saat
              penerapan. Seluruh batch dibungkus satu transaksi; kegagalan akan
              membatalkan seluruh perubahan.
            </p>
          </CardContent>
        </Card>
      )}

      {result && (
        <ImportResultCard
          title="Pembaruan jaringan pipa selesai"
          description={`${result.appliedCount.toLocaleString('id-ID')} record ditulis dari ${result.importableFeatureCount.toLocaleString('id-ID')} segmen valid.`}
          details={[
            `${result.insertCount.toLocaleString('id-ID')} segmen baru ditambahkan.`,
            `${result.updateCount.toLocaleString('id-ID')} segmen yang berubah diperbarui.`,
            `${result.unchangedCount.toLocaleString('id-ID')} segmen identik tidak ditulis ulang.`,
            result.skippedMissingGeometryCount > 0
              ? `${result.skippedMissingGeometryCount.toLocaleString('id-ID')} feature tanpa geometri dilewati.`
              : null,
            result.skippedInvalidGeometryCount > 0
              ? `${result.skippedInvalidGeometryCount.toLocaleString('id-ID')} feature dengan geometri tidak valid dilewati.`
              : null,
          ]}
        />
      )}
    </div>
  );
}

function ImportSafetyNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-(--ds-blue-400)/60 bg-(--ds-blue-100)/30 p-3 text-xs leading-relaxed">
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <ShieldCheck className="size-3.5 text-(--ds-blue-700)" aria-hidden />
        Pengaman impor
      </p>
      <p className="mt-1 text-muted-foreground">{children}</p>
    </div>
  );
}

function InlineError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-(--ds-red-400) bg-(--ds-red-100)/60 p-3 text-xs text-(--ds-red-900)"
    >
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

function WarningList({ items }: { items: Array<string | null> }) {
  const warnings = items.filter((item): item is string => Boolean(item));
  if (warnings.length === 0) return null;
  return (
    <div className="space-y-2">
      {warnings.map((warning) => (
        <div
          key={warning}
          className="flex items-start gap-2 rounded-md border border-(--ds-amber-400) bg-(--ds-amber-100)/50 p-3 text-xs leading-relaxed text-(--ds-amber-900)"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>{warning}</span>
        </div>
      ))}
    </div>
  );
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-md border border-border bg-muted/20 px-3 py-2">
      <span className="block text-[10px] text-muted-foreground">{label}</span>
      <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums">
        {value.toLocaleString('id-ID')}
      </span>
    </div>
  );
}

function CoverageList({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[11px] font-semibold">
        {label} <span className="text-muted-foreground">({items.length})</span>
      </p>
      {items.length > 0 ? (
        <ul className="max-h-40 space-y-1 overflow-y-auto rounded border border-border bg-background p-2 text-[11px] text-muted-foreground">
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : (
        <p className="rounded border border-dashed border-border p-2 text-[11px] text-muted-foreground">
          Tidak ada data yang tercantum.
        </p>
      )}
    </div>
  );
}

function ImportResultCard({
  title,
  description,
  details,
}: {
  title: string;
  description: string;
  details: Array<string | null>;
}) {
  const visibleDetails = details.filter((detail): detail is string => Boolean(detail));
  return (
    <Card className="border-(--ds-green-400) bg-(--ds-green-100)/20 shadow-none">
      <CardContent className="space-y-2 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-(--ds-green-900)">
          <CheckCircle2 className="size-4" aria-hidden />
          {title}
        </p>
        <p className="text-xs leading-relaxed text-foreground">{description}</p>
        {visibleDetails.length > 0 && (
          <ul className="list-inside list-disc space-y-1 text-xs text-muted-foreground">
            {visibleDetails.map((detail) => <li key={detail}>{detail}</li>)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

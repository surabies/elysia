'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Loader2,
  RotateCcw,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@cater/ui';
import { ImportControlPanel } from '../../../pencatat-meter/import/components/shared/ImportPanels';
import { ImportFileButton } from '../../../pencatat-meter/import/components/shared/ImportFileButton';
import { ImportProgressModal } from '../../../pencatat-meter/import/components/shared/ImportProgressModal';
import { ImportResultBanner } from '../../../pencatat-meter/import/components/shared/ImportResultBanner';
import {
  ImportStatCard,
  ImportStatGrid,
} from '../../../pencatat-meter/import/components/shared/ImportStatCard';
import type { ImportProgressState } from '../../../pencatat-meter/import/types/import.types';

interface PreviewResult {
  periode: string;
  periodeTarget: string;
  mode: 'PRATINJAU' | 'DIKONFIRMASI';
  totalPel: number;
  totalAktifPel: number;
  tutupanPs: number;
  tambah: number;
  kurang: number;
  perubahanStatus: number;
  duplikat: number;
  daftarTidakAdaDiPel: Array<{
    nolg: string;
    nama: string;
    alamat: string;
    status: string;
  }>;
  daftarTargetPel?: Array<{
    nolg: string;
    nama: string;
    alamat: string;
    ruteKode: string | null;
    noUrutRute: number;
    statusTarget: string;
  }>;
  message: string;
}

export function UploadMasterPelangganView({
  periode: periodeProp,
  isSourceLocked,
  onConfirmed,
}: {
  periode?: string;
  isSourceLocked: boolean;
  onConfirmed?: () => void | Promise<void>;
}) {
  const [csvText, setCsvText] = React.useState('');
  const [fileName, setFileName] = React.useState('');
  const [periode, setPeriode] = React.useState(periodeProp ?? '202611');
  const [preview, setPreview] = React.useState<PreviewResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [confirmPhrase, setConfirmPhrase] = React.useState('');
  const [targetListOpen, setTargetListOpen] = React.useState(false);
  const [targetSearch, setTargetSearch] = React.useState('');
  const [targetVisibleCount, setTargetVisibleCount] = React.useState(100);
  const [progress, setProgress] =
    React.useState<ImportProgressState | null>(null);

  const readFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setCsvText(await file.text());
    setPreview(null);
  };

  const clearFile = () => {
    setCsvText('');
    setFileName('');
    setPreview(null);
  };

  const postUpload = async (konfirmasi: boolean) => {
    if (!csvText) {
      toast.error('Pilih berkas PEL terlebih dahulu.');
      return;
    }
    if (konfirmasi && !isSourceLocked) {
      toast.error('Tutup dan kunci periode sumber terlebih dahulu sebelum menerapkan PEL.');
      return;
    }

    setLoading(true);

    if (konfirmasi) {
      setProgress({
        isActive: true,
        stage: 'uploading',
        total: preview?.totalPel ?? 0,
        processed: 0,
        sukses: 0,
        gagal: 0,
        percent: 0,
        currentLabel: `Menunggu server menerapkan ${preview?.totalPel.toLocaleString('id-ID') ?? '0'} baris PEL`,
        customTitle: 'Menerapkan Master Pelanggan PEL',
        customDescription:
          'Memperbarui master dan menyiapkan target DPM bulan berikutnya.',
        isCancelling: false,
      });
    }

    try {
      const response = await fetch('/api/closing/upload-master-pelanggan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periode, csvText, konfirmasi }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.error || 'Gagal memproses master PEL.');
      }

      const result = json.data as PreviewResult;
      setPreview((current) => ({
        ...result,
        daftarTargetPel:
          result.daftarTargetPel ?? current?.daftarTargetPel,
      }));

      if (konfirmasi) {
        void onConfirmed?.();
        setProgress((current) =>
          current
            ? {
                ...current,
                processed: result.totalPel,
                sukses: result.totalPel,
                percent: 100,
                stage: 'completed',
                currentLabel: result.message,
              }
            : null,
        );
        await new Promise((resolve) => setTimeout(resolve, 900));
        setProgress(null);
        setConfirmPhrase('');
      }

      toast.success(result.message);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal memproses master PEL.';
      toast.error(message);

      if (konfirmasi) {
        setProgress((current) =>
          current
            ? {
                ...current,
                stage: 'failed',
                gagal: current.total || 1,
                currentLabel: message,
              }
            : null,
        );
        await new Promise((resolve) => setTimeout(resolve, 1200));
        setProgress(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const requiredConfirmPhrase = preview?.kurang
    ? `TERAPKAN ${periode} NONAKTIFKAN ${preview.kurang}`
    : `TERAPKAN ${periode}`;
  const canConfirm = confirmPhrase === requiredConfirmPhrase;
  const filteredTargetRows = React.useMemo(() => {
    const query = targetSearch.trim().toLocaleLowerCase('id-ID');
    const rows = preview?.daftarTargetPel ?? [];
    if (!query) return rows;
    return rows.filter((row) =>
      [row.nolg, row.nama, row.alamat, row.ruteKode ?? '', row.statusTarget]
        .join(' ')
        .toLocaleLowerCase('id-ID')
        .includes(query),
    );
  }, [preview, targetSearch]);

  const downloadTargetCsv = () => {
    const rows = preview?.daftarTargetPel;
    if (!rows) return;
    const escapeCell = (value: string | number) =>
      `"${String(value).replaceAll('"', '""')}"`;
    const csvRows = [
      ['NOLG', 'Nama', 'Alamat', 'Rute', 'Urutan', 'Status Target'],
      ...rows.map((row) => [
        row.nolg,
        row.nama,
        row.alamat,
        row.ruteKode ?? '',
        row.noUrutRute,
        row.statusTarget,
      ]),
    ];
    const blob = new Blob(
      [`\uFEFF${csvRows.map((row) => row.map(escapeCell).join(';')).join('\r\n')}`],
      { type: 'text/csv;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `target-pel-${preview?.periodeTarget ?? periode}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      <ImportStatGrid columns={4}>
        <ImportStatCard
          label="Rekening PEL"
          value={preview ? preview.totalPel : '—'}
          unit="SL"
          caption={fileName || 'Belum ada berkas dipilih'}
          icon={Users}
          tone="neutral"
        />
        <ImportStatCard
          label="Pelanggan Aktif"
          value={preview ? preview.totalAktifPel : '—'}
          unit="SL"
          caption="Baseline master PEL"
          icon={CheckCircle2}
          tone="green"
        />
        <ImportStatCard
          label="Tutupan PS"
          value={preview ? preview.tutupanPs : '—'}
          unit="SL"
          caption="Masuk DPM dan ditagihkan pada N+1"
          icon={AlertTriangle}
          tone="amber"
        />
        <ImportStatCard
          label="Selisih Master"
          value={
            preview
              ? preview.tambah + preview.kurang + preview.perubahanStatus
              : '—'
          }
          unit="SL"
          caption="Tambah, kurang, dan perubahan status"
          icon={Database}
          tone="blue"
        />
      </ImportStatGrid>

      <ImportControlPanel
        title="Rekonsiliasi Master Pelanggan PEL"
        badge={
          <Badge variant="secondary" className="font-mono text-label-11">
            THBL {periode}
          </Badge>
        }
        description="Setelah periode sumber terkunci, PEL menjadi daftar pasti DPM dan tagihan N+1. Master yang tidak ada di PEL dinonaktifkan setelah operator meninjau dan mengonfirmasi selisih."
        hasData={Boolean(preview)}
        actions={
          <>
            {csvText && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFile}
                disabled={loading}
              >
                <RotateCcw className="size-3.5" />
                Kosongkan
              </Button>
            )}
            <ImportFileButton
              accept=".csv,text/csv"
              onChange={readFile}
              icon={Upload}
              disabled={loading}
            >
              Unggah CSV PEL
            </ImportFileButton>
            <Button
              type="button"
              size="sm"
              onClick={() => postUpload(false)}
              disabled={loading || !csvText}
            >
              {loading && !progress ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Database className="size-3.5" />
              )}
              Pratinjau Rekonsiliasi
            </Button>
          </>
        }
        filters={
          <div className="flex items-center gap-2">
            <span className="text-label-12 text-muted-foreground">
              Periode THBL
            </span>
            <Input
              value={periode}
              onChange={(event) => setPeriode(event.target.value)}
              className="h-8 w-28 font-mono"
              inputMode="numeric"
              maxLength={6}
              disabled={loading}
            />
          </div>
        }
      />

      {preview && (
        <ImportResultBanner
          tone={
            preview.mode === 'DIKONFIRMASI'
              ? 'green'
              : preview.kurang + preview.tambah + preview.perubahanStatus > 0
                ? 'amber'
                : 'blue'
          }
          title={
            preview.mode === 'DIKONFIRMASI'
              ? 'Master PEL Dikonfirmasi'
              : 'Pratinjau Rekonsiliasi PEL'
          }
          description={preview.message}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {preview.mode === 'PRATINJAU' && preview.daftarTargetPel && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTargetListOpen(true)}
                >
                  <Users className="size-3.5" />
                  Lihat {preview.totalPel.toLocaleString('id-ID')} target PEL
                </Button>
              )}
              {preview.mode === 'PRATINJAU' ? (
                isSourceLocked ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setConfirmPhrase('');
                      setConfirmOpen(true);
                    }}
                    disabled={loading}
                  >
                    <CheckCircle2 className="size-3.5" />
                    Konfirmasi & Terapkan PEL
                  </Button>
                ) : (
                  <Badge variant="secondary" className="text-label-11">
                    Konfirmasi tersedia setelah kunci buku
                  </Badge>
                )
              ) : (
                <Badge variant="secondary" className="font-mono text-label-11">
                  PEL {preview.periodeTarget}
                </Badge>
              )}
            </div>
          }
        />
      )}

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => !loading && setConfirmOpen(open)}
      >
        <DialogContent
          className="max-w-xl"
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-600">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <DialogTitle>Konfirmasi Penerapan Master PEL</DialogTitle>
                <DialogDescription className="mt-1 leading-relaxed">
                  Semua {preview?.totalPel.toLocaleString('id-ID')} NOLG di PEL
                  akan masuk DPM dan tagihan periode{' '}
                  <span className="font-mono font-semibold text-foreground">
                    {preview?.periodeTarget ?? periode}
                  </span>
                  . Termasuk {preview?.tutupanPs.toLocaleString('id-ID')}{' '}
                  Tutupan PS yang tetap ditagihkan. {preview?.kurang.toLocaleString('id-ID')}{' '}
                  NOLG master yang tidak ada di PEL akan menjadi NON AKTIF dan
                  tidak ditagihkan mulai periode target. Periode sumber sudah
                  terkunci; tagihan bulan ini tidak diubah.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {preview && (
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
              {[
                ['PEL', preview.totalPel],
                ['Tambah', preview.tambah],
                ['Tidak Ada di PEL', preview.kurang],
                ['Tutupan PS', preview.tutupanPs],
                ['Duplikat', preview.duplikat],
                ['Perubahan Status', preview.perubahanStatus],
              ].map(([label, value]) => (
                <div key={String(label)} className="bg-card p-3">
                  <span className="block text-label-11 text-muted-foreground">
                    {label}
                  </span>
                  <span className="mt-1 block font-mono text-sm font-semibold text-foreground">
                    {Number(value).toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>
          )}

          {preview && preview.daftarTidakAdaDiPel.length > 0 && (
            <div className="space-y-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
              <p className="text-label-12 font-medium text-foreground">
                Master-only — akan dinonaktifkan untuk N+1
              </p>
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {preview.daftarTidakAdaDiPel.map((row) => (
                  <div
                    key={row.nolg}
                    className="flex flex-col gap-0.5 border-b border-border/60 pb-2 last:border-b-0 last:pb-0"
                  >
                    <span className="font-mono text-label-11 text-foreground">
                      {row.nolg} · {row.nama} · {row.status}
                    </span>
                    <span className="text-copy-12 text-muted-foreground">
                      {row.alamat}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-label-12 text-foreground">
              Ketik{' '}
              <span className="font-mono font-semibold">
                {requiredConfirmPhrase}
              </span>{' '}
              untuk melanjutkan
            </label>
            <Input
              value={confirmPhrase}
              onChange={(event) =>
                setConfirmPhrase(event.target.value.toUpperCase())
              }
              placeholder={requiredConfirmPhrase}
              className="font-mono"
              disabled={loading}
              autoComplete="off"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => setConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={loading || !canConfirm || !isSourceLocked}
              onClick={() => {
                setConfirmOpen(false);
                void postUpload(true);
              }}
            >
              {loading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3.5" />
              )}
              Terapkan PEL
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={targetListOpen} onOpenChange={setTargetListOpen}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              Daftar target PEL {preview?.periodeTarget}
            </DialogTitle>
            <DialogDescription>
              {preview?.totalPel.toLocaleString('id-ID')} NOLG dari berkas PEL
              akan menjadi target DPM periode{' '}
              <span className="font-mono">{preview?.periodeTarget}</span>.
              Pratinjau ini belum mengubah master, tagihan, atau DPM.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={targetSearch}
                onChange={(event) => {
                  setTargetSearch(event.target.value);
                  setTargetVisibleCount(100);
                }}
                placeholder="Cari NOLG, nama, atau rute"
                className="pl-8"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={downloadTargetCsv}
            >
              <Download className="size-3.5" />
              Unduh CSV
            </Button>
          </div>

          <div className="max-h-[55vh] overflow-auto rounded-md border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">NOLG</th>
                  <th className="px-3 py-2 font-medium">Nama</th>
                  <th className="px-3 py-2 font-medium">Alamat</th>
                  <th className="px-3 py-2 font-medium">Rute</th>
                  <th className="px-3 py-2 font-medium">Status target</th>
                </tr>
              </thead>
              <tbody>
                {filteredTargetRows.slice(0, targetVisibleCount).map((row) => (
                  <tr key={row.nolg} className="border-t border-border">
                    <td className="whitespace-nowrap px-3 py-2 font-mono">{row.nolg}</td>
                    <td className="px-3 py-2">{row.nama}</td>
                    <td className="px-3 py-2">{row.alamat}</td>
                    <td className="whitespace-nowrap px-3 py-2">{row.ruteKode ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2">{row.statusTarget}</td>
                  </tr>
                ))}
                {filteredTargetRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                      Tidak ada rekening yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <DialogFooter className="flex-row items-center justify-between sm:justify-between">
            <span className="text-xs text-muted-foreground">
              Menampilkan{' '}
              {Math.min(targetVisibleCount, filteredTargetRows.length).toLocaleString('id-ID')}
              {' '}dari {filteredTargetRows.length.toLocaleString('id-ID')} rekening tersaring
            </span>
            {targetVisibleCount < filteredTargetRows.length && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTargetVisibleCount((count) => count + 100)}
              >
                Tampilkan berikutnya
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImportProgressModal
        progress={progress}
        defaultTitle="Menerapkan Master Pelanggan PEL"
        defaultDescription="Memperbarui master dan menyiapkan target DPM."
      />
    </div>
  );
}

'use client';

import * as React from 'react';
import { Download, Lock, RefreshCw, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/layout/page/PageContainer';
import {
  ClosingSmoothPanel,
  EnterpriseTransferProgress,
  PageSectionHeader,
  PeriodFilterBar,
  StatusFeedbackBanner,
} from '@/features/penagihan/closing/components/shared';
import { useClosingWorkflow } from '../hooks/use-closing-workflow';
import { formatPeriodeLabelId } from '../lib/closing-format';
import {
  exportCsvEnterprise,
  type EnterpriseTransferState,
} from '../lib/closing-transfer';
import type { MonitoringTutupBulanProps } from '../types';
import { ClosingDialogs } from './ClosingDialogs';
import { ClosingSubNavBar } from './ClosingSubNavBar';
import { ClosingWizardStepper } from './ClosingWizardStepper';
import { UploadMasterPelangganView } from './UploadMasterPelangganView';

export function MonitoringTutupBulan({
  highlightStage,
  initialTab,
  initialStep,
}: MonitoringTutupBulanProps = {}) {
  const {
    periode,
    daftarPeriode,
    setPeriode,
    setActiveTab,
    activeWizardStep,
    setActiveWizardStep,
    wizardSteps,
    reviewConfirmed,
    setReviewConfirmed,
    confirmPhraseInput,
    setConfirmPhraseInput,
    stages,
    pratinjau,
    standAngkatList,
    perbandingan,
    loading,
    refreshing,
    actionLoading,
    feedback,
    setFeedback,
    activeDialog,
    setActiveDialog,
    tanggalJatuhTempo,
    setTanggalJatuhTempo,
    targetBulanBaru,
    setTargetBulanBaru,
    isTerkunci,
    loadClosingData,
    handleDismissOnboarding,
    handlePostingDatameter,
    handleEksekusiClosing,
    handleBukaBulanBaru,
    handleVerifikasiStandAngkat,
    handleReconcilePreviewReadings,
    handleExecuteStageAction,
  } = useClosingWorkflow(initialTab, initialStep);

  const [exportTransfer, setExportTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  const stagePel = stages.find((s) => s.id === 'upload-master-pelanggan');
  const pelConfirmedForNext = Boolean(stagePel?.detail?.confirmedForTarget);

  const handleExportRingkasan = async () => {
    if (!pratinjau) return;
    const filename = `ringkasan-tutup-bulan-${periode}.csv`;
    const startedAtMs = Date.now();
    setExportTransfer({
      isActive: true,
      mode: 'inline',
      kind: 'download',
      phase: 'processing',
      title: `Mengekspor Ringkasan Audit Tutup Bulan (${periode})`,
      fileName: filename,
      percent: 25,
      startedAtMs,
    });

    try {
      const rows: Array<Array<string | number>> = [
        ['Periode Kerja', `${formatPeriodeLabelId(periode)} (${periode})`],
        ['Status Buku', pratinjau.status],
        ['Target DPM (SL)', pratinjau.daftarCatat.total],
        ['Realisasi Terbaca (SL)', pratinjau.daftarCatat.selesai],
        ['Belum Terbaca (SL)', pratinjau.daftarCatat.belumSelesai],
        ['Read Rate (%)', pratinjau.daftarCatat.readRatePersen],
        ['Total Bacaan (SL)', pratinjau.pembacaan.total],
        ['Disahkan V3 / Final (SL)', pratinjau.verifikasi.selesaiV3],
        ['Butuh Koreksi / Anomali (SL)', pratinjau.verifikasi.butuhKoreksi ?? 0],
        ['Proyeksi / Terbit Rekening DRD (SL)', pratinjau.perkiraan.jumlahSl],
        ['Total Kubikasi Air (m3)', pratinjau.perkiraan.totalM3],
        ['Total Nilai Tagihan DRD (Rp)', pratinjau.perkiraan.totalTagihan],
        ['Tanggal Jatuh Tempo', tanggalJatuhTempo],
        ['Ditutup Pada', pratinjau.audit?.ditutupAt ?? '-'],
        [
          'Ditutup Oleh',
          pratinjau.audit?.ditutupOlehNama ?? pratinjau.audit?.ditutupById ?? '-',
        ],
        ...stages.map((s) => [
          `Tahap ${s.stageNumber}: ${s.nama}`,
          `${s.status} (${s.metrikUtama})`,
        ]),
      ];

      const { byteSize } = await exportCsvEnterprise({
        filename,
        headers: ['Komponen Audit', 'Nilai / Status'],
        rows,
      });

      setExportTransfer({
        isActive: true,
        mode: 'inline',
        kind: 'download',
        phase: 'completed',
        title: 'Ringkasan Audit Tutup Bulan Diunduh',
        fileName: filename,
        fileSizeBytes: byteSize,
        totalRows: rows.length,
        processedRows: rows.length,
        successRows: rows.length,
        percent: 100,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.success(`Berhasil mengunduh ${filename}`);
    } catch (err) {
      setExportTransfer(null);
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengunduh ringkasan.',
      );
    }
  };

  return (
    <PageContainer className="space-y-4">
      <PageSectionHeader
        title="5. Tutup Bulan"
        description="Konsol kendali akhir: verifikasi 5 syarat kesiapan, sahkan bacaan meter (V3), kunci buku DRD resmi, rekonsiliasi PEL, dan buka siklus baru."
        badge={
          <Badge variant={isTerkunci ? 'gray-subtle' : 'green-subtle'} size="md">
            {isTerkunci ? (
              <Lock className="size-3" />
            ) : (
              <Unlock className="size-3" />
            )}
            <span>
              {formatPeriodeLabelId(periode)} ·{' '}
              {isTerkunci ? 'Terkunci' : 'Berjalan'}
            </span>
          </Badge>
        }
        actions={
          <PeriodFilterBar
            periode={periode}
            options={daftarPeriode}
            onPeriodeChange={setPeriode}
            onRefresh={loadClosingData}
            loading={loading || refreshing}
            label="Periode Kerja"
            extraActions={
              <div className="flex flex-wrap items-center gap-1.5">
                {!isTerkunci && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const confirmed = window.confirm(
                        `Rekonsiliasi bacaan periode ${periode} ke DPM? Baris DPM yang belum ada dan memiliki bacaan akan ditambahkan sesuai aturan status pelanggan; status BELUM_DICATAT akan diperbarui hanya untuk wilayah/periode yang belum terkunci. Snapshot PW yang berbeda akan menghentikan operasi tanpa perubahan. Lanjutkan?`,
                      );
                      if (confirmed) void handleReconcilePreviewReadings();
                    }}
                    disabled={loading || refreshing || actionLoading || !pratinjau}
                    className="bg-card"
                  >
                    <RefreshCw className="size-3.5" />
                    <span className="hidden sm:inline">
                      Rekonsiliasi Bacaan ke DPM
                    </span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleExportRingkasan()}
                  disabled={loading || !pratinjau}
                  className="bg-card"
                >
                  <Download className="size-3.5" />
                  <span className="hidden sm:inline">Unduh Audit CSV</span>
                </Button>
              </div>
            }
          />
        }
      />

      <ClosingSubNavBar />

      <ClosingSmoothPanel refreshing={refreshing}>
        <StatusFeedbackBanner
          feedback={feedback}
          onDismiss={() => setFeedback(null)}
        />

        {exportTransfer && (
          <EnterpriseTransferProgress
            transfer={exportTransfer}
            onDismiss={() => setExportTransfer(null)}
          />
        )}

        <ClosingWizardStepper
          periode={periode}
          targetBulanBaru={targetBulanBaru}
          activeStep={activeWizardStep}
          onStepChange={setActiveWizardStep}
          onSwitchPeriode={setPeriode}
          highlightStage={highlightStage}
          steps={wizardSteps}
          pratinjau={pratinjau}
          stages={stages}
          standAngkatList={standAngkatList}
          perbandingan={perbandingan}
          loading={loading}
          actionLoading={actionLoading}
          reviewConfirmed={reviewConfirmed}
          onReviewConfirmedChange={setReviewConfirmed}
          tanggalJatuhTempo={tanggalJatuhTempo}
          onTanggalJatuhTempoChange={setTanggalJatuhTempo}
          onOpenDialog={setActiveDialog}
          onSelectTab={setActiveTab}
          onExecuteStageAction={handleExecuteStageAction}
          pelReconciliationSlot={
            <UploadMasterPelangganView
              periode={periode}
              isSourceLocked={isTerkunci}
              isConfirmedForNext={pelConfirmedForNext}
              highlighted={highlightStage === 'upload-master-pelanggan'}
              embeddedInConsole
              onConfirmed={loadClosingData}
            />
          }
        />
      </ClosingSmoothPanel>

      <ClosingDialogs
        periode={periode}
        pratinjau={pratinjau}
        standAngkatList={standAngkatList}
        activeDialog={activeDialog}
        onDialogChange={setActiveDialog}
        actionLoading={actionLoading}
        tanggalJatuhTempo={tanggalJatuhTempo}
        onTanggalJatuhTempoChange={setTanggalJatuhTempo}
        targetBulanBaru={targetBulanBaru}
        onTargetBulanBaruChange={setTargetBulanBaru}
        confirmPhraseInput={confirmPhraseInput}
        onConfirmPhraseInputChange={setConfirmPhraseInput}
        onConfirmPosting={handlePostingDatameter}
        onConfirmClosing={handleEksekusiClosing}
        onConfirmBulanBaru={handleBukaBulanBaru}
        onVerifyStandAngkat={handleVerifikasiStandAngkat}
        onDismissOnboarding={handleDismissOnboarding}
        onOpenFullGuide={setActiveTab}
      />
    </PageContainer>
  );
}

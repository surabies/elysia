'use client';

import * as React from 'react';
import { notifyFeedbackToast } from '@/features/penagihan/closing/components/shared';
import {
  executeClosingPeriode,
  executeClosingPreviewReadingReconciliation,
  executeSyncPelangganBaru,
  executeUpdateDataPelanggan,
  executeUpdateZonasi,
  executeUploadMasterPelanggan,
  fetchClosingBundle,
  fetchPeriodeKerjaInfo,
  initializeBulanBaru,
  postDatameterMassal,
  verifyStandAngkatMutasi,
} from '../lib/closing-api';
import {
  getCachedClosingBundle,
  getCachedPeriodeInfo,
  getSharedClosingPeriode,
  isClosingBundleFresh,
  setSharedClosingPeriode,
  subscribeSharedClosingPeriode,
} from '../lib/closing-cache';
import {
  buildOperatorErrorFeedback,
  CLOSING_ONBOARDING_STORAGE_KEY,
  CLOSING_SESSION_STATE_KEY,
  computeDefaultDueDate,
  computeNextPeriode,
  evaluateClosingWizardSteps,
  formatAngkaId,
  formatPeriodeLabelId,
  formatRupiahId,
  isValidIsoCalendarDate,
} from '../lib/closing-format';
import type {
  ClosingConsoleTab,
  ClosingWizardStep,
  OperatorFeedback,
  PerbandinganPeriodeData,
  PeriodeDaftarItem,
  PratinjauData,
  StandAngkatDecisionStatus,
  StandAngkatMutasiItem,
  WorkflowStageItem,
} from '../types';

export type ActiveClosingDialog =
  | 'posting'
  | 'closing'
  | 'bulan-baru'
  | 'mutasi'
  | 'onboarding'
  | null;

interface StoredSessionState {
  periode: string;
  activeWizardStep: ClosingWizardStep;
  reviewConfirmed: boolean;
  tanggalJatuhTempo: string;
}

function subscribeSessionState(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', onStoreChange);
  return () => window.removeEventListener('storage', onStoreChange);
}

function getSessionStateSnapshot() {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(CLOSING_SESSION_STATE_KEY);
  } catch (err) {
    console.error('Gagal membaca sesi penutupan:', err);
    return null;
  }
}

function resolveInitialTab(initialTab?: string): ClosingConsoleTab {
  if (initialTab === 'stand-angkat') return 'stand-angkat';
  if (initialTab === 'perbandingan') return 'perbandingan';
  if (initialTab === 'panduan') return 'panduan';
  return 'pipeline';
}

export function useClosingWorkflow(
  initialTab?: string,
  initialStep?: ClosingWizardStep,
) {
  const initialPeriode = getSharedClosingPeriode({ ssrSafe: true });
  const initialCachedBundle = getCachedClosingBundle(initialPeriode);
  const initialCachedPeriodeInfo = getCachedPeriodeInfo();
  const sessionSnapshot = React.useSyncExternalStore(
    subscribeSessionState,
    getSessionStateSnapshot,
    () => null,
  );
  const restoredSession = React.useMemo(() => {
    if (!sessionSnapshot) return null;
    try {
      return JSON.parse(sessionSnapshot) as Partial<StoredSessionState>;
    } catch (err) {
      console.error('Gagal membaca sesi penutupan:', err);
      return null;
    }
  }, [sessionSnapshot]);

  const [periode, setPeriodeState] = React.useState(initialPeriode);
  const [activeTab, setActiveTab] = React.useState<ClosingConsoleTab>(() =>
    resolveInitialTab(initialTab),
  );
  const [activeWizardStepValue, setActiveWizardStepValue] =
    React.useState<ClosingWizardStep>(initialStep ?? 1);
  const [wizardStepOverridden, setWizardStepOverridden] =
    React.useState(Boolean(initialStep));
  const activeWizardStep =
    !wizardStepOverridden &&
    !initialStep &&
    restoredSession?.activeWizardStep &&
    [1, 2, 3, 4].includes(restoredSession.activeWizardStep)
      ? restoredSession.activeWizardStep
      : activeWizardStepValue;
  const setActiveWizardStep = React.useCallback((step: ClosingWizardStep) => {
    setWizardStepOverridden(true);
    setActiveWizardStepValue(step);
  }, []);

  const [reviewConfirmedValue, setReviewConfirmedValue] = React.useState(false);
  const [reviewConfirmedOverridden, setReviewConfirmedOverridden] =
    React.useState(false);
  const reviewConfirmed =
    !reviewConfirmedOverridden &&
    typeof restoredSession?.reviewConfirmed === 'boolean'
      ? restoredSession.reviewConfirmed
      : reviewConfirmedValue;
  const setReviewConfirmed = React.useCallback((confirmed: boolean) => {
    setReviewConfirmedOverridden(true);
    setReviewConfirmedValue(confirmed);
  }, []);
  const [confirmPhraseInput, setConfirmPhraseInput] = React.useState('');

  const [daftarPeriode, setDaftarPeriode] = React.useState<PeriodeDaftarItem[]>(
    () => initialCachedPeriodeInfo?.daftarPeriode ?? [],
  );
  const [stages, setStages] = React.useState<WorkflowStageItem[]>(
    () => initialCachedBundle?.stages ?? [],
  );
  const [pratinjau, setPratinjau] = React.useState<PratinjauData | null>(
    () => initialCachedBundle?.pratinjau ?? null,
  );
  const [standAngkatList, setStandAngkatList] = React.useState<
    StandAngkatMutasiItem[]
  >(() => initialCachedBundle?.standAngkatList ?? []);
  const [perbandingan, setPerbandingan] =
    React.useState<PerbandinganPeriodeData | null>(
      () => initialCachedBundle?.perbandingan ?? null,
    );

  // `loading` hanya bernilai true saat belum ada data sama sekali di cache (cold load awal).
  // Saat pindah tab atau refresh manual, data tetap utuh di layar dan hanya `refreshing` yang aktif.
  const [loading, setLoading] = React.useState(() => !initialCachedBundle);
  const [refreshing, setRefreshing] = React.useState(false);
  const [actionLoading, setActionLoading] = React.useState(false);
  const feedback: OperatorFeedback | null = null;
  const setFeedback = React.useCallback((notice: OperatorFeedback | null) => {
    notifyFeedbackToast(notice);
  }, []);

  const [activeDialog, setActiveDialog] =
    React.useState<ActiveClosingDialog>(() =>
      initialTab === 'bulan-baru' ? 'bulan-baru' : null,
    );
  const [tanggalJatuhTempoValue, setTanggalJatuhTempoValue] = React.useState(() =>
    computeDefaultDueDate(initialPeriode),
  );
  const [tanggalJatuhTempoOverridden, setTanggalJatuhTempoOverridden] =
    React.useState(false);
  const tanggalJatuhTempo =
    !tanggalJatuhTempoOverridden &&
    restoredSession?.tanggalJatuhTempo &&
    isValidIsoCalendarDate(restoredSession.tanggalJatuhTempo)
      ? restoredSession.tanggalJatuhTempo
      : tanggalJatuhTempoValue;
  const setTanggalJatuhTempo = React.useCallback((date: string) => {
    setTanggalJatuhTempoOverridden(true);
    setTanggalJatuhTempoValue(date);
  }, []);
  const [targetBulanBaru, setTargetBulanBaru] = React.useState(() =>
    computeNextPeriode(initialPeriode),
  );

  const hasRestoredSessionRef = React.useRef(Boolean(initialStep));
  const latestFetchSeqRef = React.useRef(0);
  const reviewConfirmedRef = React.useRef(reviewConfirmed);
  const tanggalJatuhTempoRef = React.useRef(tanggalJatuhTempo);

  React.useEffect(() => {
    reviewConfirmedRef.current = reviewConfirmed;
    tanggalJatuhTempoRef.current = tanggalJatuhTempo;
  }, [reviewConfirmed, tanggalJatuhTempo]);

  // Sinkronkan bila tab lain mengubah periode aktif di memori bersama
  React.useEffect(() => {
    return subscribeSharedClosingPeriode((nextPeriode) => {
      setPeriodeState((prev) => (prev === nextPeriode ? prev : nextPeriode));
      if (restoredSession?.periode !== nextPeriode) {
        setTanggalJatuhTempo(computeDefaultDueDate(nextPeriode));
      }
      setTargetBulanBaru(computeNextPeriode(nextPeriode));
      setLoading(true);
      setFeedback(null);
    });
  }, [restoredSession?.periode, setTanggalJatuhTempo]);

  React.useEffect(() => {
    if (!restoredSession) return;
    if (restoredSession.periode && /^\d{6}$/.test(restoredSession.periode)) {
      setSharedClosingPeriode(restoredSession.periode);
    }
    if (
      !initialStep &&
      restoredSession.activeWizardStep &&
      [1, 2, 3, 4].includes(restoredSession.activeWizardStep)
    ) {
      hasRestoredSessionRef.current = true;
    }
  }, [restoredSession, initialStep]);

  // 1. Pulihkan sesi lokal & muat daftar periode kerja (deduplicated + cached)
  React.useEffect(() => {
    let cancelled = false;

    fetchPeriodeKerjaInfo().then((info) => {
      if (cancelled) return;
      if (!info) {
        setFeedback(
          buildOperatorErrorFeedback(
            new Error('Informasi periode kerja tidak tersedia.'),
            'Gagal Memuat Informasi Periode',
          ),
        );
        return;
      }
      if (info.daftarPeriode?.length) {
        setDaftarPeriode(info.daftarPeriode);
      }
      const activeShared = getSharedClosingPeriode();
      if (activeShared) {
        setPeriodeState(activeShared);
      }
    }).catch((err: unknown) => {
      if (!cancelled) {
        setFeedback(
          buildOperatorErrorFeedback(
            err,
            'Gagal Memuat Informasi Periode',
          ),
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Simpan progres lokal ke sessionStorage TANPA memicu re-fetch API!
  React.useEffect(() => {
    try {
      const payload: StoredSessionState = {
        periode,
        activeWizardStep,
        reviewConfirmed,
        tanggalJatuhTempo,
      };
      window.sessionStorage.setItem(
        CLOSING_SESSION_STATE_KEY,
        JSON.stringify(payload),
      );
    } catch (err) {
      console.error('Gagal menyimpan sesi penutupan:', err);
    }
  }, [periode, activeWizardStep, reviewConfirmed, tanggalJatuhTempo]);

  // 3. Fungsi pemuat data dengan Stale-While-Revalidate + Proteksi Race-Condition Lintas Periode
  const fetchAndApplyBundle = React.useCallback(
    async (targetPeriode: string, options?: { force?: boolean }) => {
      const seq = ++latestFetchSeqRef.current;
      const cached = getCachedClosingBundle(targetPeriode);
      if (cached) {
        setStages(cached.stages);
        setPratinjau(cached.pratinjau);
        setStandAngkatList(cached.standAngkatList);
        setPerbandingan(cached.perbandingan);
        setLoading(false);
        if (!options?.force && isClosingBundleFresh(targetPeriode)) {
          setRefreshing(false);
          return;
        }
        setRefreshing(true);
      } else {
        setPratinjau((prev) => {
          if (!prev) setLoading(true);
          else setRefreshing(true);
          return prev;
        });
      }

      try {
        const bundle = await fetchClosingBundle(targetPeriode, options);
        if (seq !== latestFetchSeqRef.current) return;

        setStages(bundle.stages);
        setPratinjau(bundle.pratinjau);
        setStandAngkatList(bundle.standAngkatList);
        setPerbandingan(bundle.perbandingan);

        if (bundle.pratinjau?.audit?.tanggalJatuhTempo) {
          const savedIso = bundle.pratinjau.audit.tanggalJatuhTempo.slice(0, 10);
          if (isValidIsoCalendarDate(savedIso)) {
            setTanggalJatuhTempo(savedIso);
          }
        }

        const evalResult = evaluateClosingWizardSteps({
          stages: bundle.stages,
          pratinjau: bundle.pratinjau,
          standAngkatList: bundle.standAngkatList,
          reviewConfirmed: reviewConfirmedRef.current,
          tanggalJatuhTempo: tanggalJatuhTempoRef.current,
        });

        if (bundle.pratinjau?.status === 'TERKUNCI') {
          setActiveWizardStep(4);
        } else if (!hasRestoredSessionRef.current) {
          setActiveWizardStep(evalResult.recommendedStep);
          hasRestoredSessionRef.current = true;
        }
      } catch (err) {
        if (seq !== latestFetchSeqRef.current) return;
        setFeedback(
          buildOperatorErrorFeedback(
            err,
            'Gagal Memuat Data Periode Penagihan',
          ),
        );
      } finally {
        if (seq === latestFetchSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [setActiveWizardStep, setTanggalJatuhTempo],
  );

  React.useEffect(() => {
    let active = true;
    fetchClosingBundle(periode)
      .then((bundle) => {
        if (!active) return;
        setStages(bundle.stages);
        setPratinjau(bundle.pratinjau);
        setStandAngkatList(bundle.standAngkatList);
        setPerbandingan(bundle.perbandingan);

        if (bundle.pratinjau?.audit?.tanggalJatuhTempo) {
          const savedIso = bundle.pratinjau.audit.tanggalJatuhTempo.slice(0, 10);
          if (isValidIsoCalendarDate(savedIso)) setTanggalJatuhTempo(savedIso);
        }

        const evaluation = evaluateClosingWizardSteps({
          stages: bundle.stages,
          pratinjau: bundle.pratinjau,
          standAngkatList: bundle.standAngkatList,
          reviewConfirmed: reviewConfirmedRef.current,
          tanggalJatuhTempo: tanggalJatuhTempoRef.current,
        });
        if (bundle.pratinjau?.status === 'TERKUNCI') {
          setActiveWizardStep(4);
        } else if (!hasRestoredSessionRef.current) {
          setActiveWizardStep(evaluation.recommendedStep);
          hasRestoredSessionRef.current = true;
        }
        setFeedback(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setFeedback(
            buildOperatorErrorFeedback(
              err,
              'Gagal Memuat Data Periode Penagihan',
            ),
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      active = false;
    };
  }, [periode, setActiveWizardStep, setTanggalJatuhTempo]);

  const loadClosingData = React.useCallback(async () => {
    await fetchAndApplyBundle(periode, { force: true });
  }, [periode, fetchAndApplyBundle]);

  const wizardEvaluation = React.useMemo(
    () =>
      evaluateClosingWizardSteps({
        stages,
        pratinjau,
        standAngkatList,
        reviewConfirmed,
        tanggalJatuhTempo,
      }),
    [stages, pratinjau, standAngkatList, reviewConfirmed, tanggalJatuhTempo],
  );

  const handleDismissOnboarding = React.useCallback(() => {
    try {
      window.localStorage.setItem(CLOSING_ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // Abaikan
    }
    setActiveDialog(null);
  }, []);

  const handleOpenOnboarding = React.useCallback(() => {
    setActiveDialog('onboarding');
  }, []);

  const handlePostingDatameter = React.useCallback(async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const res = await postDatameterMassal(periode);
      setFeedback({
        type: 'success',
        title: 'Pengesahan Bacaan Meter Berhasil',
        message: res.message,
      });
      setActiveDialog(null);
      await fetchAndApplyBundle(periode, { force: true });
      setActiveWizardStep(3);
    } catch (err) {
      setFeedback(
        buildOperatorErrorFeedback(err, 'Gagal Mengesahkan Bacaan Meter'),
      );
    } finally {
      setActionLoading(false);
    }
  }, [actionLoading, periode, fetchAndApplyBundle, setActiveWizardStep]);

  const handleEksekusiClosing = React.useCallback(async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const res = await executeClosingPeriode(periode, tanggalJatuhTempo);
      setFeedback({
        type: 'success',
        title: `Tutup Buku Periode ${periode} Selesai & Terkunci`,
        message: `Berhasil menerbitkan ${formatAngkaId(res.jumlahSl)} rekening tagihan air resmi senilai ${formatRupiahId(res.totalTagihan ?? pratinjau?.perkiraan.totalTagihan)}.`,
      });
      setConfirmPhraseInput('');
      setActiveDialog(null);
      await fetchAndApplyBundle(periode, { force: true });
      setActiveWizardStep(4);
    } catch (err) {
      setFeedback(
        buildOperatorErrorFeedback(err, 'Tutup Buku Tidak Dapat Diselesaikan'),
      );
    } finally {
      setActionLoading(false);
    }
  }, [
    actionLoading,
    periode,
    tanggalJatuhTempo,
    pratinjau,
    fetchAndApplyBundle,
    setActiveWizardStep,
  ]);

  const handleBukaBulanBaru = React.useCallback(async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const res = await initializeBulanBaru(periode, targetBulanBaru);
      setFeedback({
        type: 'success',
        title: `Jadwal Bulan Baru ${formatPeriodeLabelId(targetBulanBaru)} (${targetBulanBaru}) Siap Digunakan`,
        message: res.message,
      });
      setActiveDialog(null);
      const info = await fetchPeriodeKerjaInfo({ force: true });
      if (info?.daftarPeriode?.length) {
        setDaftarPeriode(info.daftarPeriode);
      }
      await fetchAndApplyBundle(periode, { force: true });
    } catch (err) {
      setFeedback(
        buildOperatorErrorFeedback(
          err,
          'Gagal Menyiapkan Jadwal Bulan Baru',
        ),
      );
    } finally {
      setActionLoading(false);
    }
  }, [actionLoading, periode, targetBulanBaru, fetchAndApplyBundle]);

  const handleVerifikasiStandAngkat = React.useCallback(
    async (id: string, status: StandAngkatDecisionStatus) => {
      if (actionLoading) return;
      setActionLoading(true);
      try {
        const res = await verifyStandAngkatMutasi(id, status);
        setFeedback({
          type: 'success',
          title: 'Status Pergantian Meter Diperbarui',
          message: res.message,
        });
        await fetchAndApplyBundle(periode, { force: true });
      } catch (err) {
        setFeedback(
          buildOperatorErrorFeedback(
            err,
            'Gagal Memperbarui Data Pergantian Meter',
          ),
        );
      } finally {
        setActionLoading(false);
      }
    },
    [actionLoading, periode, fetchAndApplyBundle],
  );

  const handleReconcilePreviewReadings = React.useCallback(async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const res = await executeClosingPreviewReadingReconciliation(periode);
      setFeedback({
        type: 'success',
        title: 'Rekonsiliasi Bacaan ke DPM Selesai',
        message: res.message,
      });
      await fetchAndApplyBundle(periode, { force: true });
    } catch (err) {
      setFeedback(
        buildOperatorErrorFeedback(err, 'Gagal Merekonsiliasi Bacaan ke DPM'),
      );
    } finally {
      setActionLoading(false);
    }
  }, [actionLoading, periode, fetchAndApplyBundle, setFeedback]);

  const handleExecuteStageAction = React.useCallback(
    async (stageId: string) => {
      if (stageId === 'stand-angkat') {
        setActiveTab('stand-angkat');
        return;
      }
      if (stageId === 'create-perbandingan') {
        setActiveTab('perbandingan');
        return;
      }
      if (stageId === 'posting-datameter') {
        setActiveDialog('posting');
        return;
      }
      if (stageId === 'create-closed-drd') {
        setActiveDialog('closing');
        return;
      }
      if (stageId === 'create-bulan-baru') {
        setActiveDialog('bulan-baru');
        return;
      }

      if (actionLoading) return;
      setActionLoading(true);
      try {
        const dpmTargetPeriode =
          pratinjau?.status === 'TERKUNCI' ? targetBulanBaru : periode;

        let res: { message: string } | null = null;
        if (stageId === 'update-zonasi') {
          res = await executeUpdateZonasi(periode);
        } else if (stageId === 'upload-master-pelanggan') {
          res = await executeUploadMasterPelanggan(periode);
        } else if (stageId === 'sync-pelanggan-baru') {
          res = await executeSyncPelangganBaru(dpmTargetPeriode);
        } else if (stageId === 'update-data-pelanggan') {
          res = await executeUpdateDataPelanggan(dpmTargetPeriode);
        }

        if (res) {
          setFeedback({
            type: 'success',
            title: 'Penyelarasan Data Berhasil',
            message: res.message,
          });
          await fetchAndApplyBundle(periode, { force: true });
        }
      } catch (err) {
        setFeedback(
          buildOperatorErrorFeedback(
            err,
            'Gagal Menjalankan Penyelarasan Data',
          ),
        );
      } finally {
        setActionLoading(false);
      }
    },
    [
      actionLoading,
      periode,
      targetBulanBaru,
      pratinjau,
      fetchAndApplyBundle,
    ],
  );

  const handlePeriodeChange = React.useCallback((newPeriode: string) => {
    setSharedClosingPeriode(newPeriode);
    setPeriodeState(newPeriode);
    setLoading(true);
    setFeedback(null);
    setReviewConfirmed(false);
    setConfirmPhraseInput('');
    if (/^\d{6}$/.test(newPeriode)) {
      setTanggalJatuhTempo(computeDefaultDueDate(newPeriode));
      setTargetBulanBaru(computeNextPeriode(newPeriode));
    }
    hasRestoredSessionRef.current = false;
  }, [setReviewConfirmed, setTanggalJatuhTempo]);

  return {
    periode,
    daftarPeriode,
    setPeriode: handlePeriodeChange,
    activeTab,
    setActiveTab,
    activeWizardStep,
    setActiveWizardStep,
    wizardSteps: wizardEvaluation.steps,
    recommendedStep: wizardEvaluation.recommendedStep,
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
    isTerkunci: pratinjau?.status === 'TERKUNCI',
    loadClosingData,
    handleDismissOnboarding,
    handleOpenOnboarding,
    handlePostingDatameter,
    handleEksekusiClosing,
    handleBukaBulanBaru,
    handleVerifikasiStandAngkat,
    handleReconcilePreviewReadings,
    handleExecuteStageAction,
  };
}

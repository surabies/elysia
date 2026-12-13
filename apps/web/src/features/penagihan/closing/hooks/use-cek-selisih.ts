'use client';

import * as React from 'react';
import {
  notifyFeedbackToast,
  type FeedbackNotice,
} from '@/features/penagihan/closing/components/shared';
import {
  fetchCekSelisihData,
  fetchPeriodeKerjaInfo,
} from '../lib/closing-api';
import {
  getCachedCekSelisihData,
  getCachedPeriodeInfo,
  getSharedClosingPeriode,
  isCekSelisihDataFresh,
  setSharedClosingPeriode,
  subscribeSharedClosingPeriode,
} from '../lib/closing-cache';
import type {
  CekSelisihData,
  PeriodeDaftarItem,
  RekonsiliasiRuteStatus,
} from '../types';

export type FilterRekonsiliasiStatus = 'SEMUA' | RekonsiliasiRuteStatus;

export function useCekSelisih() {
  const initialPeriode = getSharedClosingPeriode({ ssrSafe: true });
  const initialCachedData = getCachedCekSelisihData(initialPeriode);
  const initialCachedInfo = getCachedPeriodeInfo();

  const [periode, setPeriodeState] = React.useState(initialPeriode);
  const [daftarPeriode, setDaftarPeriode] = React.useState<PeriodeDaftarItem[]>(
    () => initialCachedInfo?.daftarPeriode ?? [],
  );
  const [storedData, setData] = React.useState<CekSelisihData | null>(
    () => initialCachedData,
  );
  const [loadingState, setLoading] = React.useState(() => !initialCachedData);
  const [refreshing, setRefreshing] = React.useState(false);
  const feedback: FeedbackNotice | null = null;
  const setFeedback = React.useCallback((notice: FeedbackNotice | null) => {
    notifyFeedbackToast(notice);
  }, []);
  const data =
    storedData?.periode === periode
      ? storedData
      : getCachedCekSelisihData(periode);
  const loading = loadingState && !data;

  const [searchRute, setSearchRute] = React.useState('');
  const [filterStatus, setFilterStatus] =
    React.useState<FilterRekonsiliasiStatus>('SEMUA');
  const latestFetchSeqRef = React.useRef(0);

  React.useEffect(() => {
    return subscribeSharedClosingPeriode((next) => {
      setPeriodeState((prev) => (prev === next ? prev : next));
      setLoading(true);
      setFeedback(null);
    });
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetchPeriodeKerjaInfo().then((info) => {
      if (cancelled) return;
      if (!info) {
        setFeedback({
          type: 'error',
          message: 'Gagal memuat informasi periode kerja.',
        });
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
        setFeedback({
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Gagal memuat informasi periode kerja.',
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchAndApply = React.useCallback(
    async (targetPeriode: string, options?: { force?: boolean }) => {
      const seq = ++latestFetchSeqRef.current;
      const cached = getCachedCekSelisihData(targetPeriode);
      if (cached) {
        setData(cached);
        setLoading(false);
        if (!options?.force && isCekSelisihDataFresh(targetPeriode)) {
          setRefreshing(false);
          return;
        }
        setRefreshing(true);
      } else {
        setData((prev) => {
          if (!prev) setLoading(true);
          else setRefreshing(true);
          return prev;
        });
      }

      try {
        const res = await fetchCekSelisihData(targetPeriode, options);
        if (seq !== latestFetchSeqRef.current) return;
        setData(res);
      } catch (err) {
        if (seq !== latestFetchSeqRef.current) return;
        setFeedback({
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Gagal memuat data rekonsiliasi pelanggan.',
        });
      } finally {
        if (seq === latestFetchSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  React.useEffect(() => {
    let active = true;
    fetchCekSelisihData(periode)
      .then((result) => {
        if (active) {
          setData(result);
          setFeedback(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setFeedback({
            type: 'error',
            message:
              err instanceof Error
                ? err.message
                : 'Gagal memuat data rekonsiliasi pelanggan.',
          });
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
  }, [periode]);

  const loadCekSelisih = React.useCallback(async () => {
    setFeedback(null);
    await fetchAndApply(periode, { force: true });
  }, [periode, fetchAndApply]);

  const setPeriode = React.useCallback((next: string) => {
    setSharedClosingPeriode(next);
    setPeriodeState(next);
    setLoading(true);
    setFeedback(null);
  }, []);

  const filteredRutes = React.useMemo(() => {
    const list = data?.ruteBreakdown ?? [];
    const q = searchRute.trim().toLowerCase();
    return list.filter((r) => {
      const matchSearch =
        !q ||
        r.ruteKode.toLowerCase().includes(q) ||
        r.namaRute.toLowerCase().includes(q);
      const matchStatus =
        filterStatus === 'SEMUA' || r.status === filterStatus;
      return matchSearch && matchStatus;
    });
  }, [data, searchRute, filterStatus]);

  return {
    periode,
    daftarPeriode,
    setPeriode,
    data,
    loading,
    refreshing,
    feedback,
    setFeedback,
    searchRute,
    setSearchRute,
    filterStatus,
    setFilterStatus,
    filteredRutes,
    isMatch: data?.ringkasan.statusRekonsiliasi === 'MATCH',
    loadCekSelisih,
  };
}

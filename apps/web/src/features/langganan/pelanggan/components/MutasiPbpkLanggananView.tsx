'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Layers,
  Lock,
  RotateCcw,
  Search,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { MiddleTruncate } from '@cater/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageContainer } from '@/components/layout/page/PageContainer';
import {
  ClosingSmoothPanel,
  PageSectionHeader,
  PeriodFilterBar,
} from '@/features/penagihan/closing/components/shared';
import {
  fetchPbpkData,
  fetchPelangganUntukPk,
  fetchPeriodeKerjaInfo,
  submitPasangBaru,
  submitPerubahanKategori,
  type PelangganPkPreview,
} from '@/features/penagihan/closing/lib/closing-api';
import {
  getSharedClosingPeriode,
  invalidateClosingCaches,
  setSharedClosingPeriode,
} from '@/features/penagihan/closing/lib/closing-cache';
import {
  computeNextPeriode,
  formatAngkaId,
  formatPeriodeLabelId,
} from '@/features/penagihan/closing/lib/closing-format';
import { exportCsvEnterprise } from '@/features/penagihan/closing/lib/closing-transfer';
import type {
  PasangBaruItem,
  PbpkData,
  PeriodeDaftarItem,
} from '@/features/penagihan/closing/types';
import { cn } from '@/lib/utils';

export function MutasiPbpkLanggananView() {
  const searchParams = useSearchParams();
  const editNolgParam = searchParams.get('edit')?.trim() || null;

  const [periodeAktifServer, setPeriodeAktifServer] = React.useState<string>(() =>
    getSharedClosingPeriode({ ssrSafe: true }),
  );
  const [periode, setPeriodeState] = React.useState<string>(() =>
    getSharedClosingPeriode({ ssrSafe: true }),
  );
  const [daftarPeriode, setDaftarPeriode] = React.useState<PeriodeDaftarItem[]>(
    [],
  );
  const [data, setData] = React.useState<PbpkData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Filter daftar PBPK
  const [filterMutasi, setFilterMutasi] = React.useState<'ALL' | 'PB' | 'PK'>(
    'ALL',
  );
  const [searchQuery, setSearchQuery] = React.useState('');

  // Mode form: tambah baru atau edit atribut baris eksisting
  const [editingItem, setEditingItem] = React.useState<PasangBaruItem | null>(
    null,
  );
  const [tipeMutasi, setTipeMutasi] = React.useState<'PB' | 'PK'>('PB');
  const [targetPeriodeForm, setTargetPeriodeForm] = React.useState<string>(() =>
    getSharedClosingPeriode({ ssrSafe: true }),
  );

  // State form PB
  const [nolg, setNolg] = React.useState('');
  const [nama, setNama] = React.useState('');
  const [alamat, setAlamat] = React.useState('');
  const [tarifKode, setTarifKode] = React.useState('2A2');
  const [ruteKode, setRuteKode] = React.useState('CD103');
  const [noMeter, setNoMeter] = React.useState('');
  const [noTelp, setNoTelp] = React.useState('');

  // State form PK
  const [pkNolg, setPkNolg] = React.useState('');
  const [pkFoundPelanggan, setPkFoundPelanggan] =
    React.useState<PelangganPkPreview | null>(null);
  const [pkSearching, setPkSearching] = React.useState(false);
  const [pkTarifBaru, setPkTarifBaru] = React.useState('2A2');
  const [pkNoMeterBaru, setPkNoMeterBaru] = React.useState('');
  const [pkNomorSk, setPkNomorSk] = React.useState('');
  const [pkAlasan, setPkAlasan] = React.useState('');

  const appliedEditParamRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetchPeriodeKerjaInfo()
      .then((info) => {
        if (cancelled || !info) return;
        if (info.daftarPeriode?.length) {
          setDaftarPeriode(info.daftarPeriode);
        }
        const openPeriode =
          info.periodeAktif ||
          info.daftarPeriode?.find((p) => p.status === 'BERJALAN')?.periode;
        if (openPeriode) {
          setPeriodeAktifServer(openPeriode);
          const shared = getSharedClosingPeriode();
          const isSharedLocked = (info.daftarPeriode ?? []).some(
            (p) => p.periode === shared && p.status === 'TERKUNCI',
          );
          // Untuk Bagian Langganan, arahkan default ke periode BERJALAN aktif
          const chosen = !shared || isSharedLocked ? openPeriode : shared;
          setPeriodeState(chosen);
          setTargetPeriodeForm(openPeriode);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : 'Gagal memuat informasi periode kerja.',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadPbpk = React.useCallback(
    async (target: string, force = false) => {
      if (data) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetchPbpkData(target, { force });
        setData(res);
      } catch (err: unknown) {
        toast.error(
          err instanceof Error ? err.message : 'Gagal memuat daftar mutasi PBPK.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [data],
  );

  React.useEffect(() => {
    void loadPbpk(periode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periode]);

  // Sinkronkan default pilihan tarif & rute saat master dimuat pertama kali
  React.useEffect(() => {
    if (!data || editingItem) return;
    if (
      data.masterTarif.length > 0 &&
      !data.masterTarif.some((t) => t.kode === tarifKode)
    ) {
      setTarifKode(data.masterTarif[0]!.kode);
      setPkTarifBaru(data.masterTarif[0]!.kode);
    }
    if (
      data.masterRute.length > 0 &&
      !data.masterRute.some((r) => r.kode === ruteKode)
    ) {
      setRuteKode(data.masterRute[0]!.kode);
    }
  }, [data, editingItem, tarifKode, ruteKode]);

  const isPeriodeTerkunci = React.useMemo(
    () =>
      daftarPeriode.some(
        (item) => item.periode === periode && item.status === 'TERKUNCI',
      ),
    [daftarPeriode, periode],
  );

  const isTargetFormLocked = React.useMemo(
    () =>
      daftarPeriode.some(
        (item) =>
          item.periode === targetPeriodeForm && item.status === 'TERKUNCI',
      ),
    [daftarPeriode, targetPeriodeForm],
  );

  const nextOfActive = React.useMemo(
    () => computeNextPeriode(periodeAktifServer),
    [periodeAktifServer],
  );

  const periodOptionsWithNext = React.useMemo(() => {
    const list = [...daftarPeriode];
    if (nextOfActive && !list.some((p) => p.periode === nextOfActive)) {
      list.unshift({ periode: nextOfActive, status: 'BERJALAN' });
    }
    return list;
  }, [daftarPeriode, nextOfActive]);

  const openTargetOptions = React.useMemo(() => {
    const candidates = [periodeAktifServer, nextOfActive];
    const unique = Array.from(new Set(candidates.filter(Boolean)));
    return unique.filter(
      (per) =>
        !daftarPeriode.some(
          (item) => item.periode === per && item.status === 'TERKUNCI',
        ),
    );
  }, [periodeAktifServer, nextOfActive, daftarPeriode]);

  const handleSelectPeriode = (next: string) => {
    setPeriodeState(next);
    setSharedClosingPeriode(next);
    const nextLocked = daftarPeriode.some(
      (item) => item.periode === next && item.status === 'TERKUNCI',
    );
    if (!nextLocked) {
      setTargetPeriodeForm(next);
    }
  };

  const resetForm = React.useCallback(() => {
    setEditingItem(null);
    setTipeMutasi('PB');
    setNolg('');
    setNama('');
    setAlamat('');
    setNoMeter('');
    setNoTelp('');
    setPkNolg('');
    setPkFoundPelanggan(null);
    setPkNoMeterBaru('');
    setPkNomorSk('');
    setPkAlasan('');
    if (data?.masterTarif[0]?.kode) {
      setTarifKode(data.masterTarif[0].kode);
      setPkTarifBaru(data.masterTarif[0].kode);
    }
    if (data?.masterRute[0]?.kode) {
      setRuteKode(data.masterRute[0].kode);
    }
  }, [data]);

  const startEditItem = React.useCallback(
    (item: PasangBaruItem) => {
      if (isPeriodeTerkunci) {
        toast.error(
          `Periode ${periode} sudah TERKUNCI. Data mutasi tidak dapat diubah.`,
        );
        return;
      }
      setEditingItem(item);
      const mut = item.mutasian === 'PK' ? 'PK' : 'PB';
      setTipeMutasi(mut);
      setTargetPeriodeForm(periode);

      if (mut === 'PB') {
        setNolg(item.nolg);
        setNama(item.nama);
        setAlamat(
          item.alamat === 'Alamat Terdata LapDataMeter' ? '' : item.alamat,
        );
        setTarifKode(item.tarifKode || data?.masterTarif[0]?.kode || '2A2');
        setRuteKode(
          item.ruteKode ||
            item.masterRuteKode ||
            data?.masterRute[0]?.kode ||
            'CD103',
        );
        setNoMeter(item.noMeter ?? '');
        setNoTelp(item.noTelp ?? '');
      } else {
        setPkNolg(item.nolg);
        setPkTarifBaru(item.tarifKode || data?.masterTarif[0]?.kode || '2A2');
        setPkNoMeterBaru(item.noMeter ?? '');
        setPkSearching(true);
        fetchPelangganUntukPk(item.nolg)
          .then((found) => {
            setPkFoundPelanggan(found);
            if (found.tarifKode) setPkTarifBaru(found.tarifKode);
          })
          .catch((err: unknown) => {
            toast.error(
              err instanceof Error
                ? err.message
                : `Gagal memuat arsip pelanggan ${item.nolg}.`,
            );
          })
          .finally(() => setPkSearching(false));
      }
    },
    [data, isPeriodeTerkunci, periode],
  );

  // Auto-buka mode edit bila dipanggil via query ?edit=<nolg> dari Konsol Tutup Bulan
  React.useEffect(() => {
    if (
      !editNolgParam ||
      !data?.daftarPasangBaru?.length ||
      appliedEditParamRef.current === editNolgParam
    ) {
      return;
    }
    const found = data.daftarPasangBaru.find((x) => x.nolg === editNolgParam);
    if (found) {
      appliedEditParamRef.current = editNolgParam;
      startEditItem(found);
    }
  }, [editNolgParam, data?.daftarPasangBaru, startEditItem]);

  const handleCariPelangganPk = async () => {
    const raw = pkNolg.trim();
    if (!raw) {
      toast.warning('Masukkan Nomor Langganan (NOLG) terlebih dahulu.');
      return;
    }
    setPkSearching(true);
    try {
      const found = await fetchPelangganUntukPk(raw);
      setPkFoundPelanggan(found);
      if (found.tarifKode) {
        setPkTarifBaru(found.tarifKode);
      }
      toast.success(`Data pelanggan ${found.nolg} (${found.nama}) ditemukan.`);
    } catch (err: unknown) {
      setPkFoundPelanggan(null);
      toast.error(
        err instanceof Error
          ? err.message
          : `Pelanggan dengan NOLG ${raw} tidak ditemukan dalam database.`,
      );
    } finally {
      setPkSearching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isTargetFormLocked) {
      toast.error(
        `Periode ${targetPeriodeForm} sudah TERKUNCI. Pendaftaran mutasi PBPK ditolak.`,
      );
      return;
    }

    if (tipeMutasi === 'PB') {
      if (!nolg.trim() || !nama.trim() || !alamat.trim() || !noMeter.trim()) {
        toast.warning(
          'Lengkapi Nomor Sambungan (NOLG), Nomor Seri Meter, Nama, dan Alamat.',
        );
        return;
      }

      setSubmitting(true);
      try {
        const res = await submitPasangBaru({
          nolg: nolg.trim(),
          nama: nama.trim(),
          alamat: alamat.trim(),
          tarifKode,
          ruteKode,
          noMeter: noMeter.trim(),
          noTelp: noTelp.trim() || undefined,
          periode: targetPeriodeForm,
        });
        invalidateClosingCaches();
        toast.success(res.message);
        const savedTarget = targetPeriodeForm;
        resetForm();
        if (periode !== savedTarget) {
          setPeriodeState(savedTarget);
          setSharedClosingPeriode(savedTarget);
        } else {
          await loadPbpk(savedTarget, true);
        }
      } catch (err: unknown) {
        toast.error(
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan pendaftaran Pasang Baru (PB).',
        );
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!pkNolg.trim() || !pkNoMeterBaru.trim()) {
        toast.warning(
          'Lengkapi Nomor Sambungan (NOLG) dan Nomor Seri Meter Pasang Baru.',
        );
        return;
      }
      if (!pkFoundPelanggan && !editingItem) {
        toast.warning(
          'Klik "Cari di Arsip" untuk memverifikasi data pelanggan lama sebelum menyimpan PK.',
        );
        return;
      }

      setSubmitting(true);
      try {
        const res = await submitPerubahanKategori({
          nolg: pkNolg.trim(),
          tarifKodeBaru: pkTarifBaru,
          noMeterBaru: pkNoMeterBaru.trim() || undefined,
          periode: targetPeriodeForm,
          nomorSk: pkNomorSk.trim() || undefined,
          alasan: pkAlasan.trim() || undefined,
        });
        invalidateClosingCaches();
        toast.success(res.message);
        const savedTarget = targetPeriodeForm;
        resetForm();
        if (periode !== savedTarget) {
          setPeriodeState(savedTarget);
          setSharedClosingPeriode(savedTarget);
        } else {
          await loadPbpk(savedTarget, true);
        }
      } catch (err: unknown) {
        toast.error(
          err instanceof Error
            ? err.message
            : 'Gagal memproses Pemasangan Kembali (PK).',
        );
      } finally {
        setSubmitting(false);
      }
    }
  };

  const filteredItems = React.useMemo(() => {
    const all = data?.daftarPasangBaru ?? [];
    const q = searchQuery.trim().toLowerCase();
    return all.filter((item) => {
      if (filterMutasi !== 'ALL' && item.mutasian !== filterMutasi) {
        return false;
      }
      if (!q) return true;
      return (
        item.nolg.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        item.alamat.toLowerCase().includes(q) ||
        (item.ruteKode ?? '').toLowerCase().includes(q) ||
        (item.noMeter ?? '').toLowerCase().includes(q)
      );
    });
  }, [data?.daftarPasangBaru, filterMutasi, searchQuery]);

  const handleExportCsv = async () => {
    if (filteredItems.length === 0) {
      toast.info('Tidak ada daftar mutasi PBPK untuk diekspor.');
      return;
    }
    try {
      const filename = `mutasi-pbpk-langganan-${periode}.csv`;
      await exportCsvEnterprise({
        filename,
        headers: [
          'Periode DPM',
          'Tipe Mutasi',
          'NOLG',
          'Nama Pelanggan',
          'Alamat',
          'Golongan Tarif',
          'Rute DPM',
          'No Urut Rute',
          'No Meter',
          'Status Bacaan',
        ],
        rows: filteredItems.map((item) => [
          periode,
          item.mutasian ?? 'PB',
          item.nolg,
          item.nama,
          item.alamat,
          item.tarifKode ?? '-',
          item.ruteKode ?? '-',
          item.noUrutRute ?? '',
          item.noMeter ?? '-',
          item.stma !== null && item.stma !== undefined
            ? `Tercatat (${item.pakaiM3 ?? 0} m3)`
            : 'Menunggu Stand Penagihan',
        ]),
      });
      toast.success(`Berhasil mengunduh ${filename}`);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengekspor CSV.',
      );
    }
  };

  return (
    <PageContainer className="space-y-4">
      <PageSectionHeader
        title="Mutasi PBPK (Pasang Baru & Pasang Kembali)"
        description="Layanan Bagian Langganan untuk mendaftarkan sambungan baru (PB) dan reaktivasi pelanggan (PK) langsung ke Master Pelanggan & antrean DPM bulan berjalan."
        badge={
          <Badge
            variant={isPeriodeTerkunci ? 'secondary' : 'blue-subtle'}
            size="md"
          >
            DPM {periode}
            {isPeriodeTerkunci ? ' · TERKUNCI' : ' · Aktif'}
          </Badge>
        }
        actions={
          <PeriodFilterBar
            periode={periode}
            options={periodOptionsWithNext}
            onPeriodeChange={handleSelectPeriode}
            onRefresh={() => void loadPbpk(periode, true)}
            loading={loading || refreshing}
            label="Periode DPM"
            extraActions={
              <div className="flex items-center gap-1.5">
                {!isPeriodeTerkunci && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="bg-card"
                  >
                    <Link href="/import/pbpk">
                      <Upload className="size-3.5" />
                      <span className="hidden sm:inline">Import CSV PBPK</span>
                    </Link>
                  </Button>
                )}
                <Button asChild variant="outline" size="sm" className="bg-card">
                  <Link href="/tools-tutup/pbpk">
                    <span>Konsol 2. PBPK</span>
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            }
          />
        }
      />

      <ClosingSmoothPanel refreshing={refreshing}>
        {/* Strip Telemetri Geist */}
        <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="space-y-1 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Total Pelanggan Aktif
              </span>
              <Users className="size-3.5 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading
                  ? '—'
                  : formatAngkaId(data?.ringkasan.totalMasterPelanggan ?? 0)}
              </span>
              <span className="text-xs text-muted-foreground">SL</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Master pelanggan berstatus aktif
            </p>
          </div>

          <div className="space-y-1 border-border px-4 py-3 sm:border-l lg:border-l-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Pasang Baru (PB) · {periode}
              </span>
              <UserPlus className="size-3.5 text-(--ds-blue-700)" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading
                  ? '—'
                  : formatAngkaId(data?.ringkasan.totalPasangBaru ?? 0)}
              </span>
              <span className="text-xs text-muted-foreground">SL</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Sambungan baru terdaftar di DPM {periode}
            </p>
          </div>

          <div className="space-y-1 border-border px-4 py-3 sm:border-t lg:border-t-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Pasang Kembali (PK) · {periode}
              </span>
              <Layers className="size-3.5 text-(--ds-green-700)" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading
                  ? '—'
                  : formatAngkaId(data?.ringkasan.totalPerubahanKategori ?? 0)}
              </span>
              <span className="text-xs text-muted-foreground">SL</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Reaktivasi sambungan ke DPM {periode}
            </p>
          </div>

          <div className="space-y-1 border-border px-4 py-3 sm:border-t sm:border-l lg:border-t-0 lg:border-l-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Antrean Bulan Depan ({computeNextPeriode(periode)})
              </span>
              <CheckCircle2 className="size-3.5 text-(--ds-teal-700)" />
            </div>
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-base font-semibold text-foreground">
                {loading
                  ? '—'
                  : formatAngkaId(
                      (data?.ringkasan.antreanPbDepan ?? 0) +
                        (data?.ringkasan.antreanPkDepan ?? 0),
                    )}
              </span>
              <span className="text-xs text-muted-foreground">SL</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {data?.ringkasan.antreanPbDepan ?? 0} PB ·{' '}
              {data?.ringkasan.antreanPkDepan ?? 0} PK terjadwal
            </p>
          </div>
        </div>

        {/* Workspace 2-Kolom: Formulir Pendaftaran Langganan (Kiri) + Daftar Terdaftar DPM (Kanan) */}
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
          {/* KOLOM KIRI: FORMULIR MUTASI PBPK BAGIAN LANGGANAN */}
          <div className="rounded-lg border border-border bg-card p-4 shadow-2xs xl:col-span-5">
            <div className="mb-3.5 flex items-start justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  {editingItem
                    ? `Edit Atribut Sambungan (${editingItem.nolg})`
                    : 'Formulir Pendaftaran Mutasi PBPK'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {editingItem
                    ? 'Perbarui nomor seri meter air, alamat, rute, atau golongan tarif sambungan pada DPM aktif.'
                    : 'Input sambungan baru atau reaktivasi pelanggan yang otomatis masuk ke antrean baca DPM.'}
                </p>
              </div>
              {editingItem && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={resetForm}
                >
                  <RotateCcw className="size-3" />
                  <span>Batal Edit</span>
                </Button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Pilihan Tipe Mutasi */}
              {!editingItem ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipeMutasi('PB')}
                    className={cn(
                      'flex cursor-pointer flex-col items-start gap-1 rounded-lg border p-2.5 text-left transition-all',
                      tipeMutasi === 'PB'
                        ? 'border-foreground/40 bg-muted/40 ring-1 ring-border'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted/20',
                    )}
                  >
                    <div className="flex w-full items-center gap-1.5 text-xs font-semibold text-foreground">
                      <UserPlus className="size-3.5 text-(--ds-blue-700)" />
                      <span>Pasang Baru (PB)</span>
                    </div>
                    <span className="text-[11px] leading-snug text-muted-foreground">
                      Sambungan &amp; meter air baru
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTipeMutasi('PK')}
                    className={cn(
                      'flex cursor-pointer flex-col items-start gap-1 rounded-lg border p-2.5 text-left transition-all',
                      tipeMutasi === 'PK'
                        ? 'border-foreground/40 bg-muted/40 ring-1 ring-border'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted/20',
                    )}
                  >
                    <div className="flex w-full items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Layers className="size-3.5 text-(--ds-green-700)" />
                      <span>Pasang Kembali (PK)</span>
                    </div>
                    <span className="text-[11px] leading-snug text-muted-foreground">
                      Reaktivasi dari arsip master
                    </span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-md border border-border bg-muted/25 px-3 py-2 text-xs">
                  <span className="font-medium text-foreground">
                    Mode Pembaruan Data
                  </span>
                  <Badge
                    variant={tipeMutasi === 'PK' ? 'green-subtle' : 'blue-subtle'}
                    size="sm"
                  >
                    {tipeMutasi === 'PK'
                      ? 'Pemasangan Kembali (PK)'
                      : 'Pasang Baru (PB)'}
                  </Badge>
                </div>
              )}

              {/* Target Jadwal DPM */}
              <div className="space-y-1">
                <label
                  htmlFor="langganan-target-periode"
                  className="block text-xs font-semibold text-foreground"
                >
                  Target Jadwal Baca (DPM)
                </label>
                <Select
                  value={targetPeriodeForm}
                  onValueChange={setTargetPeriodeForm}
                  disabled={Boolean(editingItem)}
                >
                  <SelectTrigger
                    id="langganan-target-periode"
                    className="h-9 w-full text-xs"
                  >
                    <SelectValue placeholder="Pilih Periode DPM" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {openTargetOptions.map((per) => (
                      <SelectItem key={per} value={per}>
                        <span className="font-medium">
                          {formatPeriodeLabelId(per)}
                        </span>{' '}
                        <span className="font-mono text-muted-foreground">
                          ({per})
                        </span>{' '}
                        <span className="text-muted-foreground">
                          ·{' '}
                          {per === periodeAktifServer
                            ? 'Periode Berjalan'
                            : 'Antrean Bulan Depan'}
                        </span>
                      </SelectItem>
                    ))}
                    {!openTargetOptions.includes(targetPeriodeForm) && (
                      <SelectItem value={targetPeriodeForm}>
                        {formatPeriodeLabelId(targetPeriodeForm)} (
                        {targetPeriodeForm}) · TERKUNCI
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {tipeMutasi === 'PB' ? (
                <div className="space-y-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pb-nolg"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Nomor Sambungan (NOLG)
                      </label>
                      <Input
                        id="langganan-pb-nolg"
                        value={nolg}
                        onChange={(e) => setNolg(e.target.value)}
                        placeholder="00901234567"
                        readOnly={Boolean(editingItem)}
                        className="h-9 font-mono text-xs"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pb-nometer"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Nomor Seri Meter Air Baru
                      </label>
                      <Input
                        id="langganan-pb-nometer"
                        value={noMeter}
                        onChange={(e) => setNoMeter(e.target.value)}
                        placeholder="A26S-167987"
                        className="h-9 font-mono text-xs"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pb-nama"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Nama Lengkap Pelanggan
                      </label>
                      <Input
                        id="langganan-pb-nama"
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        placeholder="Nama pemilik sambungan"
                        className="h-9 text-xs"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pb-notelp"
                        className="block text-xs font-semibold text-foreground"
                      >
                        No. Telepon / WhatsApp
                      </label>
                      <Input
                        id="langganan-pb-notelp"
                        value={noTelp}
                        onChange={(e) => setNoTelp(e.target.value)}
                        placeholder="08123456789"
                        className="h-9 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="langganan-pb-alamat"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Alamat Pemasangan Lengkap
                    </label>
                    <Input
                      id="langganan-pb-alamat"
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Jalan, No. Rumah, RT/RW, Kelurahan"
                      className="h-9 text-xs"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pb-tarif"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Golongan Tarif
                      </label>
                      <Select value={tarifKode} onValueChange={setTarifKode}>
                        <SelectTrigger
                          id="langganan-pb-tarif"
                          className="h-9 w-full text-xs"
                        >
                          <SelectValue placeholder="Pilih tarif" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {(data?.masterTarif ?? []).map((t) => (
                            <SelectItem key={t.kode} value={t.kode}>
                              <span className="font-mono font-medium">
                                {t.kode}
                              </span>{' '}
                              · {t.nama}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pb-rute"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Rute Pembaca (Cater)
                      </label>
                      <Select value={ruteKode} onValueChange={setRuteKode}>
                        <SelectTrigger
                          id="langganan-pb-rute"
                          className="h-9 w-full text-xs"
                        >
                          <SelectValue placeholder="Pilih rute" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {(data?.masterRute ?? []).map((r) => (
                            <SelectItem key={r.kode} value={r.kode}>
                              <span className="font-mono text-muted-foreground">
                                {r.wilayahPelayananKode ?? 'PW—'}
                              </span>{' '}
                              ·{' '}
                              <span className="font-mono font-medium">
                                {r.kode}
                              </span>{' '}
                              · {r.nama}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="langganan-pk-nolg"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Nomor Sambungan (NOLG) Pelanggan Lama
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="langganan-pk-nolg"
                          value={pkNolg}
                          readOnly={Boolean(editingItem)}
                          onChange={(e) => {
                            if (editingItem) return;
                            setPkNolg(e.target.value);
                            setPkFoundPelanggan(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !editingItem) {
                              e.preventDefault();
                              void handleCariPelangganPk();
                            }
                          }}
                          placeholder="00802300160"
                          className="h-9 pl-8 font-mono text-xs"
                          required
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCariPelangganPk()}
                        disabled={pkSearching || !pkNolg.trim()}
                        className="h-9 shrink-0 bg-card text-xs"
                      >
                        {pkSearching ? (
                          <Spinner className="size-3.5" />
                        ) : (
                          <Search className="size-3.5" />
                        )}
                        <span>Cari di Arsip</span>
                      </Button>
                    </div>
                  </div>

                  {pkFoundPelanggan && (
                    <div className="space-y-2 rounded-lg border border-border bg-card p-3 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 shrink-0 text-(--ds-green-700)" />
                          <span className="text-xs font-semibold text-foreground">
                            {pkFoundPelanggan.nama}
                          </span>
                        </div>
                        <Badge
                          variant={
                            pkFoundPelanggan.status === 'DICABUT'
                              ? 'amber-subtle'
                              : 'outline'
                          }
                          size="sm"
                        >
                          {pkFoundPelanggan.status}
                        </Badge>
                      </div>
                      <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                        <Building2 className="mt-0.5 size-3.5 shrink-0" />
                        <span>{pkFoundPelanggan.alamat}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 rounded border border-border/60 bg-muted/30 p-2 text-[11px] text-muted-foreground">
                        <div>
                          Rute:{' '}
                          <strong className="font-mono text-foreground">
                            {pkFoundPelanggan.ruteKode || '—'}
                          </strong>
                        </div>
                        <div>
                          Tarif:{' '}
                          <strong className="font-mono text-foreground">
                            {pkFoundPelanggan.tarifKode || '—'}
                          </strong>
                        </div>
                        <div>
                          Meter:{' '}
                          <strong className="font-mono text-foreground">
                            {pkFoundPelanggan.noMeter || '—'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pk-meter"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Nomor Seri Meter Pasang Baru
                      </label>
                      <Input
                        id="langganan-pk-meter"
                        value={pkNoMeterBaru}
                        onChange={(e) => setPkNoMeterBaru(e.target.value)}
                        placeholder="106582"
                        className="h-9 font-mono text-xs"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pk-tarif"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Golongan Tarif Baru
                      </label>
                      <Select
                        value={pkTarifBaru}
                        onValueChange={setPkTarifBaru}
                      >
                        <SelectTrigger
                          id="langganan-pk-tarif"
                          className="h-9 w-full text-xs"
                        >
                          <SelectValue placeholder="Pilih tarif" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {(data?.masterTarif ?? []).map((t) => (
                            <SelectItem key={t.kode} value={t.kode}>
                              <span className="font-mono font-medium">
                                {t.kode}
                              </span>{' '}
                              · {t.nama}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pk-sk"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Nomor SK / Berita Acara
                      </label>
                      <Input
                        id="langganan-pk-sk"
                        value={pkNomorSk}
                        onChange={(e) => setPkNomorSk(e.target.value)}
                        placeholder="BA-PK/12/2026/001"
                        className="h-9 font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="langganan-pk-alasan"
                        className="block text-xs font-semibold text-foreground"
                      >
                        Keterangan Reaktivasi
                      </label>
                      <Input
                        id="langganan-pk-alasan"
                        value={pkAlasan}
                        onChange={(e) => setPkAlasan(e.target.value)}
                        placeholder="Pelunasan & pasang kembali"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetForm}
                  disabled={submitting}
                  className="h-8 text-xs"
                >
                  Bersihkan
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={submitting || isTargetFormLocked}
                  className="h-8 gap-1.5 text-xs"
                >
                  {submitting ? (
                    <Spinner className="size-3.5" />
                  ) : isTargetFormLocked ? (
                    <Lock className="size-3.5" />
                  ) : (
                    <UserPlus className="size-3.5" />
                  )}
                  <span>
                    {isTargetFormLocked
                      ? `Periode ${targetPeriodeForm} Terkunci`
                      : editingItem
                        ? 'Simpan Pembaruan Atribut'
                        : tipeMutasi === 'PB'
                          ? `Daftarkan PB ke DPM ${targetPeriodeForm}`
                          : `Aktifkan PK ke DPM ${targetPeriodeForm}`}
                  </span>
                </Button>
              </div>
            </form>
          </div>

          {/* KOLOM KANAN: DAFTAR MUTASI PBPK TERDAFTAR PADA PERIODE TERPILIH */}
          <div className="space-y-2.5 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-(--ds-gray-100)/65 p-2.5">
              <div className="inline-flex items-center rounded-md border border-border bg-card p-0.5 text-xs">
                {(
                  [
                    {
                      id: 'ALL',
                      label: `Semua (${data?.daftarPasangBaru.length ?? 0})`,
                    },
                    {
                      id: 'PB',
                      label: `PB (${data?.ringkasan.totalPasangBaru ?? 0})`,
                    },
                    {
                      id: 'PK',
                      label: `PK (${data?.ringkasan.totalPerubahanKategori ?? 0})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMutasi(tab.id)}
                    className={cn(
                      'cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition-colors',
                      filterMutasi === tab.id
                        ? 'bg-(--ds-gray-200) font-semibold text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex w-48 items-center sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    size="sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari NOLG / nama / rute..."
                    className="h-8 bg-card pl-8 font-mono text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleExportCsv()}
                  disabled={filteredItems.length === 0}
                  className="h-8 bg-card text-xs"
                >
                  <Download className="size-3.5" />
                  <span>Unduh CSV</span>
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-2xs">
              <Table className="text-xs">
                <TableHeader className="bg-(--ds-gray-100)/60">
                  <TableRow className="h-8">
                    <TableHead className="h-8 w-14 px-2.5 text-[11px] font-semibold">
                      Tipe
                    </TableHead>
                    <TableHead className="h-8 w-28 px-2.5 text-[11px] font-semibold">
                      NOLG
                    </TableHead>
                    <TableHead className="h-8 px-2.5 text-[11px] font-semibold">
                      Pelanggan &amp; Alamat
                    </TableHead>
                    <TableHead className="h-8 w-16 px-2 text-center text-[11px] font-semibold">
                      Tarif
                    </TableHead>
                    <TableHead className="h-8 w-24 px-2 text-center text-[11px] font-semibold">
                      Rute / Urut
                    </TableHead>
                    <TableHead className="h-8 w-28 px-2.5 text-[11px] font-semibold">
                      No. Meter
                    </TableHead>
                    <TableHead className="h-8 w-32 px-2.5 text-center text-[11px] font-semibold">
                      Status DPM / Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        Memuat daftar mutasi PBPK periode {periode}...
                      </TableCell>
                    </TableRow>
                  ) : filteredItems.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        Belum ada mutasi PBPK terdaftar pada DPM{' '}
                        {formatPeriodeLabelId(periode)} ({periode}).
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredItems.map((item) => {
                      const tercatat =
                        item.stma !== null && item.stma !== undefined;
                      const isBeingEdited = editingItem?.nolg === item.nolg;
                      return (
                        <TableRow
                          key={item.nolg}
                          className={cn(
                            'h-10 transition-colors',
                            isBeingEdited && 'bg-(--ds-blue-100)/45',
                          )}
                        >
                          <TableCell className="px-2.5 py-1.5">
                            <Badge
                              variant={
                                item.mutasian === 'PK'
                                  ? 'green-subtle'
                                  : 'blue-subtle'
                              }
                              size="sm"
                              className="px-1.5 py-0 font-mono text-[10px]"
                            >
                              {item.mutasian ?? 'PB'}
                            </Badge>
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums">
                            {item.nolg}
                          </TableCell>

                          <TableCell className="max-w-[210px] px-2.5 py-1.5">
                            <div
                              className="truncate font-medium text-foreground"
                              title={item.nama}
                            >
                              {item.nama}
                            </div>
                            <div
                              className="truncate text-[11px] text-muted-foreground"
                              title={item.alamat}
                            >
                              {item.alamat}
                            </div>
                          </TableCell>

                          <TableCell className="px-2 py-1.5 text-center">
                            <Badge
                              variant="outline"
                              size="sm"
                              className="px-1.5 py-0 font-mono text-[11px]"
                            >
                              {item.tarifKode ?? '—'}
                            </Badge>
                          </TableCell>

                          <TableCell className="px-2 py-1.5 text-center font-mono text-xs">
                            <span className="block text-[9px] text-muted-foreground">
                              {item.wilayahPelayananKode ?? 'PW—'}
                            </span>
                            <span>{item.ruteKode ?? '—'}</span>
                            <span className="text-muted-foreground">
                              {' '}
                              / #{item.noUrutRute ?? '—'}
                            </span>
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5">
                            {item.noMeter ? (
                              <MiddleTruncate
                                text={item.noMeter}
                                start={5}
                                end={5}
                                className="font-mono text-xs"
                              />
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                —
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="px-2.5 py-1.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {tercatat ? (
                                <Badge
                                  variant="green-subtle"
                                  size="sm"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  {formatAngkaId(item.pakaiM3 ?? 0)} m³
                                </Badge>
                              ) : (
                                <Badge
                                  variant="amber-subtle"
                                  size="sm"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  Antre Baca
                                </Badge>
                              )}

                              {!isPeriodeTerkunci && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={`Edit mutasi ${item.nolg}`}
                                  title="Edit No. Meter / Alamat / Tarif"
                                  onClick={() => startEditItem(item)}
                                  className="size-6 text-muted-foreground hover:text-foreground"
                                >
                                  <Edit3 className="size-3" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </ClosingSmoothPanel>
    </PageContainer>
  );
}

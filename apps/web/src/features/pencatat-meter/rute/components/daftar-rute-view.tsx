"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Archive,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@cater/ui";
import { cn } from "@/lib/utils";
import { ruteApi } from "../api";
import { getWilayahPreference } from "@/lib/wilayah-preference";
import type {
  DpmRuteDetail,
  OpsiItem,
  PelangganItem,
  RuteKatalogItem,
} from "../types";
import { FieldSelect } from "./field-select";

type FormRute = {
  kode: string;
  wilayahPelayananKode: string;
  seksiKode: string;
  seksiNama: string;
  pencatatDefault: string;
  statusSementara: boolean;
  noUrut: string;
};

const formKosong = (wilayahPelayananKode = ""): FormRute => ({
  kode: "",
  wilayahPelayananKode,
  seksiKode: "",
  seksiNama: "",
  pencatatDefault: "",
  statusSementara: false,
  noUrut: "",
});

function urutkanRute(a: RuteKatalogItem, b: RuteKatalogItem) {
  return (
    (a.seksiKode ?? "").localeCompare(b.seksiKode ?? "") ||
    a.noUrut - b.noUrut ||
    a.kode.localeCompare(b.kode)
  );
}

function pesanError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function DaftarRuteView() {
  const [data, setData] = useState<RuteKatalogItem[]>([]);
  const [petugasOpsi, setPetugasOpsi] = useState<OpsiItem[]>([]);
  const [wilayahOpsi, setWilayahOpsi] = useState<OpsiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [mutatingKode, setMutatingKode] = useState<string | null>(null);
  const [ruteUntukDiarsipkan, setRuteUntukDiarsipkan] =
    useState<RuteKatalogItem | null>(null);
  const [ruteYangDilihat, setRuteYangDilihat] =
    useState<RuteKatalogItem | null>(null);
  const [alamatTerdaftar, setAlamatTerdaftar] = useState<PelangganItem[]>([]);
  const [dpmRute, setDpmRute] = useState<DpmRuteDetail | null>(null);
  const [loadingAlamat, setLoadingAlamat] = useState(false);
  const [errorAlamat, setErrorAlamat] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormRute>(formKosong);

  const muatRute = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setData(await ruteApi.getDaftarRute());
    } catch (error) {
      const message = pesanError(error, "Gagal memuat daftar rute");
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let masihTerpasang = true;

    ruteApi
      .getDaftarRute()
      .then((rute) => {
        if (masihTerpasang) setData(rute);
      })
      .catch((error: unknown) => {
        if (!masihTerpasang) return;
        const message = pesanError(error, "Gagal memuat daftar rute");
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (masihTerpasang) setLoading(false);
      });

    ruteApi
      .getWilayah()
      .then((opsi) => {
        if (masihTerpasang) setWilayahOpsi(opsi);
      })
      .catch((error: unknown) => {
        if (masihTerpasang) {
          toast.error(pesanError(error, "Gagal memuat daftar wilayah pelayanan"));
        }
      });

    return () => {
      masihTerpasang = false;
    };
  }, []);

  useEffect(() => {
    if (!dialogOpen || !form.wilayahPelayananKode) return;

    let active = true;
    ruteApi
      .getPetugas(form.wilayahPelayananKode)
      .then((options) => {
        if (active) setPetugasOpsi(options);
      })
      .catch((error: unknown) => {
        if (active) {
          setPetugasOpsi([]);
          toast.error(pesanError(error, "Gagal memuat petugas untuk PW terpilih"));
        }
      });

    return () => {
      active = false;
    };
  }, [dialogOpen, form.wilayahPelayananKode]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const visible = showArchived ? data : data.filter((rute) => rute.aktif);
    if (!query) return visible;

    return visible.filter((rute) =>
      [
        rute.kode,
        rute.wilayahPelayananKode,
        rute.seksiKode,
        rute.seksiNama,
        rute.pencatatDefault,
        rute.namaPetugas,
      ].some((value) => value?.toLocaleLowerCase().includes(query)),
    );
  }, [data, search, showArchived]);

  const bukaDialog = () => {
    const preference = getWilayahPreference();
    const wilayahAwal =
      preference &&
      preference !== "ALL" &&
      wilayahOpsi.some((option) => option.value === preference)
        ? preference
        : wilayahOpsi.length === 1
          ? wilayahOpsi[0]!.value
          : "";
    setPetugasOpsi([]);
    setForm(formKosong(wilayahAwal));
    setDialogOpen(true);
  };

  const simpanRute = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const kode = form.kode.trim().toUpperCase();
    const noUrut = form.noUrut.trim() ? Number(form.noUrut) : undefined;
    if (!kode) {
      toast.error("Kode rute wajib diisi.");
      return;
    }
    if (!wilayahOpsi.some((option) => option.value === form.wilayahPelayananKode)) {
      toast.error("Pilih PW yang diizinkan untuk rute baru.");
      return;
    }
    if (noUrut !== undefined && (!Number.isInteger(noUrut) || noUrut < 1)) {
      toast.error("Nomor urut rute minimal 1.");
      return;
    }

    setSaving(true);
    try {
      const created = await ruteApi.buatRute({
        kode,
        wilayahPelayananKode: form.wilayahPelayananKode,
        seksiKode: form.seksiKode.trim() || undefined,
        seksiNama: form.seksiNama.trim() || undefined,
        pencatatDefault: form.pencatatDefault || undefined,
        statusSementara: form.statusSementara,
        noUrut,
      });

      setData((current) => [...current, created].sort(urutkanRute));
      setDialogOpen(false);
      setForm(formKosong());
      toast.success(`Rute ${created.kode} berhasil dibuat.`);
    } catch (error) {
      toast.error(pesanError(error, "Gagal membuat rute."));
    } finally {
      setSaving(false);
    }
  };

  const arsipkanRute = async () => {
    if (!ruteUntukDiarsipkan) return;

    setMutatingKode(ruteUntukDiarsipkan.kode);
    try {
      const archived = await ruteApi.arsipkanRute(ruteUntukDiarsipkan.kode);
      setData((current) =>
        current.map((rute) => (rute.kode === archived.kode ? archived : rute)),
      );
      setRuteUntukDiarsipkan(null);
      toast.success(`Rute ${archived.kode} berhasil diarsipkan.`);
    } catch (error) {
      toast.error(pesanError(error, "Gagal mengarsipkan rute."));
    } finally {
      setMutatingKode(null);
    }
  };

  const pulihkanRute = async (kode: string) => {
    setMutatingKode(kode);
    try {
      const restored = await ruteApi.pulihkanRute(kode);
      setData((current) =>
        current.map((rute) => (rute.kode === restored.kode ? restored : rute)),
      );
      toast.success(`Rute ${restored.kode} berhasil dipulihkan.`);
    } catch (error) {
      toast.error(pesanError(error, "Gagal memulihkan rute."));
    } finally {
      setMutatingKode(null);
    }
  };

  const activeCount = data.filter((rute) => rute.aktif).length;
  const occupiedRouteCount = data.filter(
    (rute) =>
      rute.aktif && (rute.totalAlamat > 0 || rute.jumlahDpmAktif > 0),
  ).length;
  const emptyRouteCount = activeCount - occupiedRouteCount;

  const lihatAlamat = async (rute: RuteKatalogItem) => {
    setRuteYangDilihat(rute);
    setAlamatTerdaftar([]);
    setDpmRute(null);
    setErrorAlamat("");
    setLoadingAlamat(true);
    try {
      const [master, dpm] = await Promise.all([
        ruteApi.getPelangganByRute(rute.kode),
        ruteApi.getAlamatDpm(rute.kode),
      ]);
      setAlamatTerdaftar(master);
      setDpmRute(dpm);
    } catch (error) {
      const message = pesanError(error, "Gagal memuat alamat pada rute.");
      setErrorAlamat(message);
      toast.error(message);
    } finally {
      setLoadingAlamat(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-4.5rem)] min-h-160 w-full max-w-[1720px] flex-col gap-3 overflow-hidden p-3 mx-auto sm:p-5">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="rounded-md bg-foreground p-1.5 text-background">
              <Route className="size-4" />
            </div>
            <h1 className="font-sans text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Daftar Rute
            </h1>
            <Badge variant="outline" className="font-mono text-label-11">
              {activeCount} Aktif
            </Badge>
            <Badge variant="secondary" className="font-mono text-label-11">
              {occupiedRouteCount} Terpakai
            </Badge>
            <Badge variant="outline" className="font-mono text-label-11">
              {emptyRouteCount} Kosong
            </Badge>
          </div>
          <p className="mt-0.5 font-sans text-xs text-muted-foreground">
            Kelola rute aktif dan arsip tanpa menghapus riwayat pencatatan
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void muatRute()}
            disabled={loading}
            className="h-8 gap-1.5 text-label-12 font-mono"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            Segarkan
          </Button>
          <Button
            size="sm"
            onClick={bukaDialog}
            className="h-8 gap-1.5 text-label-12"
          >
            <Plus className="size-3.5" />
            Buat Rute
          </Button>
        </div>
      </div>

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden border-border bg-card shadow-2xs">
        <CardHeader className="shrink-0 border-b border-border/60 bg-muted/20 p-3 sm:p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-label-12 font-bold text-foreground">
                Rute Terdaftar
                <Badge variant="secondary" className="font-mono text-label-11">
                  {filtered.length}
                </Badge>
              </CardTitle>
              <CardDescription className="mt-1 text-xs">
                Jumlah pelanggan master dan DPM periode aktif{" "}
                {data[0]?.periodeAktif ?? ""}
              </CardDescription>
            </div>
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari kode, seksi, atau petugas..."
                  aria-label="Cari rute"
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <Checkbox
                  checked={showArchived}
                  onCheckedChange={(checked) =>
                    setShowArchived(checked === true)
                  }
                />
                Tampilkan arsip
              </label>
            </div>
          </div>
        </CardHeader>

        <CardContent className="min-h-0 flex-1 overflow-hidden p-0">
          <Table containerClassName="h-full overflow-auto">
            <TableHeader className="sticky top-0 z-20 bg-muted/95 backdrop-blur-xs [&_th]:sticky [&_th]:top-0 [&_th]:z-20 [&_th]:bg-muted/95 [&_th]:backdrop-blur-xs">
              <TableRow className="h-9">
                <TableHead className="font-mono text-label-11">
                  Kode Rute
                </TableHead>
                <TableHead className="font-mono text-label-11">PW</TableHead>
                <TableHead className="font-mono text-label-11">
                  Kode Seksi
                </TableHead>
                <TableHead className="font-mono text-label-11">
                  Nama Seksi
                </TableHead>
                <TableHead className="font-mono text-label-11">
                  Petugas Default
                </TableHead>
                <TableHead className="font-mono text-label-11">
                  Pelanggan / DPM
                </TableHead>
                <TableHead className="font-mono text-label-11">
                  Status
                </TableHead>
                <TableHead className="w-24 text-right font-mono text-label-11">
                  No. Urut
                </TableHead>
                <TableHead className="w-32 text-right font-mono text-label-11">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-12 text-center text-xs text-muted-foreground"
                  >
                    <Loader2 className="mx-auto mb-2 size-5 animate-spin" />
                    Memuat daftar rute...
                  </TableCell>
                </TableRow>
              ) : loadError ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-12 text-center">
                    <p className="mb-3 text-xs text-destructive">{loadError}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void muatRute()}
                    >
                      Coba lagi
                    </Button>
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-12 text-center text-xs text-muted-foreground"
                  >
                    {search.trim()
                      ? "Tidak ada rute yang cocok dengan pencarian."
                      : showArchived
                        ? "Belum ada rute yang terdaftar."
                        : "Tidak ada rute aktif. Tampilkan arsip untuk melihat rute yang telah diarsipkan."}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((rute) => (
                  <TableRow key={rute.kode} className="h-10 hover:bg-muted/40">
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="font-mono text-label-11"
                      >
                        {rute.kode}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-label-11">
                        {rute.wilayahPelayananKode ?? "PW—"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {rute.seksiKode || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {rute.seksiNama || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {rute.namaPetugas ||
                        rute.pencatatDefault ||
                        "Belum ditugaskan"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start">
                        {rute.totalAlamat > 0 ? (
                          <Button
                            variant="link"
                            size="sm"
                            className="h-6 px-0 font-mono text-xs"
                            onClick={() => void lihatAlamat(rute)}
                          >
                            {rute.totalAlamat} pelanggan master · Lihat
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            0 pelanggan master
                          </span>
                        )}
                        {rute.jumlahDpmAktif > 0 ? (
                          <Button
                            variant="link"
                            size="sm"
                            className="h-6 px-0 font-mono text-xs"
                            onClick={() => void lihatAlamat(rute)}
                          >
                            {rute.jumlahDpmAktif} DPM aktif · Lihat
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            0 DPM aktif
                          </span>
                        )}
                        {rute.totalAlamat === 0 &&
                        rute.jumlahDpmAktif === 0 ? (
                          <Badge
                            variant="outline"
                            className="mt-1 font-mono text-label-11"
                          >
                            Kosong
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge
                          variant={rute.aktif ? "default" : "secondary"}
                          className="text-label-11"
                        >
                          {rute.aktif ? "Aktif" : "Diarsipkan"}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-label-11"
                        >
                          {rute.statusSementara ? "Sementara" : "Tetap"}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {rute.noUrut}
                    </TableCell>
                    <TableCell className="text-right">
                      {rute.aktif ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                          disabled={mutatingKode !== null}
                          onClick={() => setRuteUntukDiarsipkan(rute)}
                        >
                          <Archive className="size-3.5" />
                          Arsipkan
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs"
                          disabled={mutatingKode !== null}
                          onClick={() => void pulihkanRute(rute.kode)}
                        >
                          {mutatingKode === rute.kode ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="size-3.5" />
                          )}
                          Pulihkan
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={ruteYangDilihat !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRuteYangDilihat(null);
            setAlamatTerdaftar([]);
            setDpmRute(null);
            setErrorAlamat("");
          }
        }}
      >
        <DialogContent className="max-w-4xl border-border bg-card">
          <DialogHeader>
            <DialogTitle>
              Rincian pelanggan rute {ruteYangDilihat?.kode}
            </DialogTitle>
            <DialogDescription>
              Rute tidak dapat diarsipkan jika masih memiliki pelanggan master
              atau terdaftar dalam DPM periode aktif.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[60vh] overflow-auto rounded-md border border-border">
            {loadingAlamat ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                <Loader2 className="mx-auto mb-2 size-5 animate-spin" />
                Memuat alamat...
              </div>
            ) : errorAlamat ? (
              <div className="py-8 text-center">
                <p className="mb-3 text-xs text-destructive">{errorAlamat}</p>
                {ruteYangDilihat ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void lihatAlamat(ruteYangDilihat)}
                  >
                    Coba lagi
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-5 p-3">
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold">
                    Pelanggan master ({alamatTerdaftar.length})
                  </h3>
                  {alamatTerdaftar.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Tidak ada pelanggan yang terhubung di master rute.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-32 font-mono text-label-11">
                            No. Langganan
                          </TableHead>
                          <TableHead className="w-52 font-mono text-label-11">
                            Nama
                          </TableHead>
                          <TableHead className="font-mono text-label-11">
                            Alamat
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {alamatTerdaftar.map((pelanggan) => (
                          <TableRow key={pelanggan.noPel}>
                            <TableCell className="font-mono text-xs">
                              {pelanggan.noPel}
                            </TableCell>
                            <TableCell className="text-xs">
                              {pelanggan.nama}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {pelanggan.alamat}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="text-xs font-semibold">
                    DPM periode {dpmRute?.periode ?? ruteYangDilihat?.periodeAktif} (
                    {dpmRute?.items.length ?? 0})
                  </h3>
                  {!dpmRute || dpmRute.items.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Tidak ada pelanggan DPM aktif pada rute ini.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-32 font-mono text-label-11">
                            No. Langganan
                          </TableHead>
                          <TableHead className="w-52 font-mono text-label-11">
                            Nama
                          </TableHead>
                          <TableHead className="font-mono text-label-11">
                            Alamat
                          </TableHead>
                          <TableHead className="w-36 font-mono text-label-11">
                            Status DPM
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dpmRute.items.map((pelanggan) => (
                          <TableRow key={pelanggan.noPel}>
                            <TableCell className="font-mono text-xs">
                              {pelanggan.noPel}
                            </TableCell>
                            <TableCell className="text-xs">
                              {pelanggan.nama}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {pelanggan.alamat}
                            </TableCell>
                            <TableCell className="text-xs">
                              {pelanggan.status}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </section>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={ruteUntukDiarsipkan !== null}
        onOpenChange={(open) => {
          if (!open && mutatingKode === null) setRuteUntukDiarsipkan(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Arsipkan rute {ruteUntukDiarsipkan?.kode}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Rute hanya dapat diarsipkan jika tidak memiliki pelanggan dan
              tidak digunakan dalam DPM periode aktif. Riwayat lama tetap
              dipertahankan, dan rute dapat dipulihkan nanti.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutatingKode !== null}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={mutatingKode !== null}
              onClick={(event) => {
                event.preventDefault();
                void arsipkanRute();
              }}
            >
              {mutatingKode !== null ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Arsipkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!saving) setDialogOpen(open);
        }}
      >
        <DialogContent className="max-w-xl border-border bg-card">
          <DialogHeader>
            <DialogTitle>Buat Rute Baru</DialogTitle>
            <DialogDescription>
              Masukkan kode rute dan informasi penugasan. Petugas default
              bersifat opsional.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={simpanRute} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FieldSelect
                label="Wilayah Pelayanan (PW)"
                value={form.wilayahPelayananKode}
                onChange={(wilayahPelayananKode) => {
                  setPetugasOpsi([]);
                  setForm((current) => ({
                    ...current,
                    wilayahPelayananKode,
                    pencatatDefault: "",
                  }));
                }}
                options={wilayahOpsi}
                placeholder="Pilih PW"
                disabled={saving || wilayahOpsi.length === 0}
              />
              <div className="grid gap-1.5">
                <Label
                  htmlFor="kode-rute"
                  className="text-xs text-muted-foreground"
                >
                  Kode Rute
                </Label>
                <Input
                  id="kode-rute"
                  value={form.kode}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      kode: event.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Contoh: CD104"
                  maxLength={20}
                  required
                  disabled={saving}
                  className="h-9 font-mono text-xs uppercase"
                />
              </div>
              <div className="grid gap-1.5">
                <Label
                  htmlFor="seksi-kode"
                  className="text-xs text-muted-foreground"
                >
                  Kode Seksi
                </Label>
                <Input
                  id="seksi-kode"
                  value={form.seksiKode}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      seksiKode: event.target.value,
                    }))
                  }
                  placeholder="Contoh: C4"
                  maxLength={20}
                  disabled={saving}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <div className="grid gap-1.5">
                <Label
                  htmlFor="seksi-nama"
                  className="text-xs text-muted-foreground"
                >
                  Nama Seksi
                </Label>
                <Input
                  id="seksi-nama"
                  value={form.seksiNama}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      seksiNama: event.target.value,
                    }))
                  }
                  placeholder="Contoh: WIL CATER 4"
                  maxLength={100}
                  disabled={saving}
                  className="h-9 text-xs"
                />
              </div>
              <FieldSelect
                label="Petugas Default"
                value={form.pencatatDefault}
                onChange={(pencatatDefault) =>
                  setForm((current) => ({
                    ...current,
                    pencatatDefault,
                    statusSementara: pencatatDefault
                      ? current.statusSementara
                      : false,
                  }))
                }
                options={petugasOpsi}
                placeholder="Belum ditugaskan"
                disabled={saving}
              />
              <div className="grid gap-1.5">
                <Label
                  htmlFor="no-urut-rute"
                  className="text-xs text-muted-foreground"
                >
                  Nomor Urut
                </Label>
                <Input
                  id="no-urut-rute"
                  type="number"
                  min={1}
                  step={1}
                  value={form.noUrut}
                  placeholder="Otomatis"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      noUrut: event.target.value,
                    }))
                  }
                  disabled={saving}
                  className="h-9 font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Kosongkan untuk nomor berikutnya.
                </p>
              </div>
              <div className="flex items-end pb-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="status-sementara"
                    checked={form.statusSementara}
                    onCheckedChange={(checked) =>
                      setForm((current) => ({
                        ...current,
                        statusSementara: Boolean(checked),
                      }))
                    }
                    disabled={saving || !form.pencatatDefault}
                  />
                  <Label
                    htmlFor="status-sementara"
                    className="cursor-pointer select-none text-xs text-foreground"
                  >
                    Rute sementara
                  </Label>
                </div>
              </div>
            </div>

            {petugasOpsi.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Tidak ada petugas aktif untuk ditetapkan. Rute tetap dapat
                dibuat tanpa petugas.
              </p>
            )}
            {wilayahOpsi.length === 0 && (
              <p role="status" className="text-xs text-destructive">
                Tidak ada PW yang diizinkan. Rute baru tidak dapat dibuat.
              </p>
            )}

            <DialogFooter className="border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving && <Loader2 className="size-3.5 animate-spin" />}
                Simpan Rute
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

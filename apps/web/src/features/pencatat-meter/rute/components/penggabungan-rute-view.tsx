"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, Loader2, RefreshCw, Search, Users } from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@cater/ui";
import { cn } from "@/lib/utils";
import { ruteApi } from "../api";
import type { OpsiItem, PelangganItem } from "../types";
import {
  getWilayahPreference,
  setWilayahPreference,
} from "@/lib/wilayah-preference";
import { FieldSelect } from "./field-select";
import { PindahRuteDialog } from "./pindah-rute-dialog";

export function PenggabunganRuteView() {
  // 1. Filter bertingkat: Wilayah > Petugas > Rute
  const [wilayah, setWilayah] = useState("");
  const [wilayahList, setWilayahList] = useState<OpsiItem[]>([]);
  const [wilayahLoading, setWilayahLoading] = useState(true);
  const [petugas, setPetugas] = useState("");
  const [rute, setRute] = useState("");
  const [petugasOpsi, setPetugasOpsi] = useState<OpsiItem[]>([]);
  const [ruteOpsi, setRuteOpsi] = useState<OpsiItem[]>([]);

  // 2. Data tabel & pilihan baris
  const [data, setData] = useState<PelangganItem[] | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [terpilih, setTerpilih] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState(false);

  const ubahWilayah = (value: string) => {
    if (!wilayahList.some((option) => option.value === value)) return;
    setWilayahPreference(value);
    window.location.reload();
  };

  // Muat hanya opsi wilayah yang diizinkan, lalu ikuti preferensi global bila valid.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const options = await ruteApi.getWilayah();
        if (!active) return;
        const preference = getWilayahPreference();
        const initialWilayah = options.some(
          (option) => option.value === preference,
        )
          ? preference!
          : options.length === 1
            ? options[0]!.value
            : "";
        setWilayahList(options);
        setWilayah(initialWilayah);
        if (initialWilayah) {
          setPetugasOpsi(await ruteApi.getPetugas(initialWilayah));
        }
      } catch (error) {
        if (active) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Gagal memuat wilayah atau daftar petugas.",
          );
        }
      } finally {
        if (active) setWilayahLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const ubahPetugas = async (v: string) => {
    setPetugas(v);
    setRute("");
    setRuteOpsi([]);
    try {
      const opts = await ruteApi.getRuteByPetugas(v, wilayah);
      setRuteOpsi(opts);
    } catch (err) {
      console.error("Gagal memuat rute:", err);
      toast.error("Gagal memuat daftar rute petugas");
    }
  };

  const cari = async () => {
    if (!rute) return;
    setMemuat(true);
    setTerpilih(new Set());
    try {
      const result = await ruteApi.getPelangganByRute(rute);
      setData(result);
    } catch (err: any) {
      toast.error(err.message || "Gagal memuat data pelanggan");
    } finally {
      setMemuat(false);
    }
  };

  // 3. Logika centang checkbox
  const semua = !!data?.length && terpilih.size === data.length;
  const sebagian = terpilih.size > 0 && !semua;

  const toggle = (noPel: string) =>
    setTerpilih((prev) => {
      const next = new Set(prev);
      if (next.has(noPel)) next.delete(noPel);
      else next.add(noPel);
      return next;
    });

  const toggleSemua = () =>
    setTerpilih(semua || !data ? new Set() : new Set(data.map((p) => p.noPel)));

  const dipilih = data?.filter((p) => terpilih.has(p.noPel)) ?? [];

  // 4. Setelah dialog sukses: muat ulang data rute asal secara utuh dari server
  const selesai = async (ruteBaru: string) => {
    const totalPindah = terpilih.size;
    toast.success(`${totalPindah} pelanggan berhasil dipindahkan ke rute ${ruteBaru}`);
    setTerpilih(new Set());
    setDialog(false);

    if (rute) {
      setMemuat(true);
      try {
        const fresh = await ruteApi.getPelangganByRute(rute);
        setData(fresh);
      } catch (err) {
        console.error("Gagal memuat ulang data rute:", err);
      } finally {
        setMemuat(false);
      }
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] min-h-[640px] max-w-[1720px] mx-auto w-full p-3 sm:p-5 gap-3 overflow-hidden">
      {/* 1. Header Toolbar Konsisten */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-foreground text-background">
              <Users className="size-4" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground font-sans">
              Kelola Rute Pencatatan Petugas
            </h1>
            <Badge variant="outline" className="font-mono text-label-11">
              Penggabungan Rute
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground font-sans">
            Gabungkan atau pindahkan pelanggan dari satu rute baca ke rute petugas lain
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={cari}
            disabled={memuat || !rute}
            className="h-8 gap-1.5 text-label-12 font-mono"
          >
            <RefreshCw className={cn("size-3.5", memuat && "animate-spin")} />
            Segarkan
          </Button>
        </div>
      </div>

      {/* 2. Filter Rute */}
      <Card className="border-border bg-card shadow-2xs shrink-0">
        <CardHeader className="p-3 sm:p-3.5 border-b border-border/60 bg-muted/20">
          <CardTitle className="text-label-12 font-bold flex items-center gap-2 text-foreground">
            <Search className="size-3.5 text-muted-foreground" />
            Filter Rute Asal Pelanggan
          </CardTitle>
          <CardDescription className="text-xs">
            Pilih wilayah pelayanan, petugas, dan rute baca untuk menampilkan data pelanggan
          </CardDescription>
        </CardHeader>

        <CardContent className="p-3 sm:p-3.5">
          <div className="grid items-end gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
            <FieldSelect
              label="Wilayah Pelayanan"
              value={wilayah}
              onChange={ubahWilayah}
              options={wilayahList}
              placeholder="Pilih wilayah pelayanan"
              disabled={wilayahLoading || wilayahList.length === 0}
            />
            {!wilayahLoading && wilayahList.length === 0 && (
              <p role="status" className="text-xs text-muted-foreground">
                Tidak ada wilayah pelayanan yang tersedia untuk akun ini.
              </p>
            )}
            <FieldSelect
              label="Petugas Pencatat"
              value={petugas}
              onChange={ubahPetugas}
              options={petugasOpsi}
              placeholder="Pilih petugas"
              disabled={!wilayah}
            />
            <FieldSelect
              label="Kode Rute"
              value={rute}
              onChange={setRute}
              options={ruteOpsi}
              placeholder="Pilih rute"
              disabled={!petugas}
            />
            <Button
              onClick={cari}
              disabled={!rute || memuat}
              className="h-9 gap-1.5 px-4 text-xs shrink-0"
            >
              {memuat ? (
                <Loader2 className="size-4 animate-spin mr-1.5" />
              ) : (
                <Search className="size-4 mr-1.5" />
              )}
              Tampilkan Pelanggan
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 3. Tabel Pelanggan Rute Asal */}
      <Card className="border-border bg-card shadow-2xs flex-1 min-h-0 flex flex-col overflow-hidden">
        <CardHeader className="py-2.5 px-3 sm:px-3.5 border-b border-border/60 bg-muted/20 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CardTitle className="text-label-12 font-bold text-foreground">
                Daftar Pelanggan Rute
              </CardTitle>
              {rute && (
                <Badge variant="outline" className="font-mono text-label-11">
                  Rute {rute}
                </Badge>
              )}
              {data && (
                <Badge variant="secondary" className="font-mono text-label-11">
                  {data.length} Pelanggan
                </Badge>
              )}
              {terpilih.size > 0 && (
                <Badge className="bg-primary text-primary-foreground font-mono text-label-11">
                  {terpilih.size} Terpilih
                </Badge>
              )}
            </div>

            <Button
              size="sm"
              disabled={terpilih.size === 0}
              onClick={() => setDialog(true)}
              className="h-8 gap-1.5 text-label-12"
            >
              <ArrowRightLeft className="size-3.5" />
              Pindahkan Rute
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0 flex-1 min-h-0 overflow-hidden">
          <Table containerClassName="h-full overflow-auto">
            <TableHeader className="sticky top-0 z-20 bg-muted/95 backdrop-blur-xs [&_th]:sticky [&_th]:top-0 [&_th]:bg-muted/95 [&_th]:backdrop-blur-xs [&_th]:z-20">
              <TableRow className="h-8">
                <TableHead className="w-10">
                  <Checkbox
                    checked={semua ? true : sebagian ? "indeterminate" : false}
                    onCheckedChange={toggleSemua}
                    disabled={!data?.length}
                    aria-label="Pilih semua baris"
                  />
                </TableHead>
                <TableHead className="w-16 font-mono text-label-11">No. Urut</TableHead>
                <TableHead className="font-mono text-label-11">No. Pelanggan</TableHead>
                <TableHead className="font-mono text-label-11">Nama Pelanggan</TableHead>
                <TableHead className="font-mono text-label-11">Gol. Tarif</TableHead>
                <TableHead className="font-mono text-label-11">Alamat</TableHead>
                <TableHead className="font-mono text-label-11">Rute</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {memuat ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-xs text-muted-foreground">
                    <Loader2 className="size-5 animate-spin mx-auto mb-2" />
                    Memuat data pelanggan rute...
                  </TableCell>
                </TableRow>
              ) : !data ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-xs text-muted-foreground">
                    Pilih filter rute di atas lalu klik Tampilkan Pelanggan.
                  </TableCell>
                </TableRow>
              ) : data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-xs text-muted-foreground">
                    Tidak ada pelanggan yang terdaftar pada rute ini.
                  </TableCell>
                </TableRow>
              ) : (
                data.map((p) => {
                  const aktif = terpilih.has(p.noPel);
                  return (
                    <TableRow
                      key={p.noPel}
                      data-state={aktif ? "selected" : undefined}
                      className={cn("h-9 hover:bg-muted/40", aktif && "bg-muted/50")}
                    >
                      <TableCell>
                        <Checkbox
                          checked={aktif}
                          onCheckedChange={() => toggle(p.noPel)}
                          aria-label={`Pilih ${p.nama}`}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums text-muted-foreground">
                        {p.urut}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium">
                        {p.noPel}
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {p.nama}
                      </TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="secondary" className="font-mono text-label-11">
                          {p.golTarif}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[280px] truncate">
                        {p.alamat}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        <span className="mr-1 text-[9px] text-muted-foreground">
                          {p.wilayahPelayananKode ?? "PW—"}
                        </span>
                        <Badge variant="outline">{p.rute}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 4. Modal Dialog Pindah Rute */}
      <PindahRuteDialog
        open={dialog}
        onOpenChange={setDialog}
        pelanggan={dipilih}
        ruteAsal={rute}
        onSelesai={selesai}
      />
    </div>
  );
}

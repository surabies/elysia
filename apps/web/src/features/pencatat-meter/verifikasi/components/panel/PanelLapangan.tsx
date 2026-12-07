"use client";

// features/dashboard/verifikasi/components/panelLapangan.tsx — panel detail
// halaman verifikasi laporan petugas lapangan.
//
// MURNI PENAMPIL DETAIL. Verifikasi V1/V2/V3 langsung dijalankan dari menu
// klik kanan; dialog tindakan dikelola halaman agar terbuka tanpa menunggu
// panel detail selesai memuat.
//
import * as React from "react";
import {
  CheckmarkCircle02Icon,
  CursorPointer01Icon,
} from "@/components/icons/ikon-lucide";
import { HugeiconsIcon } from "@/components/icons/IconRenderer";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTanggal } from "@/features/public";
import { ambilSatu, ApiError } from "@/lib/api-dashboard";
import { LABEL_KONDISI_CATAT } from "../../lib/label-pencatatan";
import { label } from "../../lib/label";
import type { LaporanHarianDetail } from "../../types";
import { tahapLaporanHarian, ringVerif } from "../../types";
import {
  PanelKosong,
  RingkasanPelanggan,
  Seksi,
} from "./KomponenPanel";
import { FotoSebelumnya } from "../foto/FotoSebelumnya";
import { TabFoto } from "../foto/TabFoto";
import { PetaLokasi } from "../PetaLokasi";
import { TEKS_RING } from "../../lib/warna-tahap";
import { tentukanHasilPembacaan } from "../../lib/hasil-pembacaan";
import { resolveFotoUrl } from "@/lib/foto-resolver";
import { DetailDenganRiwayat } from "../riwayat-pelanggan/detail-dengan-riwayat";

/// Baris progres ring V1/V2/V3 — penampil murni. Warna per ring SAMA dengan
/// kolom Ring di tabel, dan ketiganya diperlakukan setara.
function ProgresRing({ detail }: { detail: LaporanHarianDetail }) {
  const ring = ringVerif(detail);
  const baris: {
    label: string;
    nama: string | null;
    tanggal?: string | null;
    warna: string;
  }[] = [
    {
      label: "V1 · Supervisor",
      nama: ring.v1,
      tanggal: detail.verif1At,
      warna: TEKS_RING[1],
    },
    {
      label: "V2 · Manager",
      nama: ring.v2,
      tanggal: detail.verif2At,
      warna: TEKS_RING[2],
    },
    {
      label: "V3 · Senior Manager",
      nama: ring.v3,
      tanggal: detail.verif3At,
      warna: TEKS_RING[3],
    },
  ];
  return (
    <div className="flex flex-col divide-y divide-border/60">
      {baris.map((b) => (
        <div
          key={b.label}
          className="flex flex-col gap-0.5 py-1.5 first:pt-0 last:pb-0"
        >
          <span className="text-label-12 font-semibold tracking-wide text-muted-foreground uppercase">
            {b.label}
          </span>
          {b.nama ? (
            <span
              className={`inline-flex max-w-full items-center gap-1 text-label-12 font-medium ${b.warna} min-w-0 flex-wrap`}
            >
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                strokeWidth={2}
                className="size-3 shrink-0"
                aria-hidden
              />
              <span className="truncate">{b.nama}</span>
              {b.tanggal ? (
                <span className="shrink-0 text-muted-foreground/80">{` · ${formatTanggal(b.tanggal)}`}</span>
              ) : ""}
            </span>
          ) : (
            <span className="text-copy-13 text-muted-foreground">—</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function PanelLapangan({
  id,
  refreshKey,
  onLoadingChange,
  onTutup,
}: {
  id: string | null;
  refreshKey: number;
  onLoadingChange: (loading: boolean) => void;
  onTutup?: () => void;
}) {
  const [detail, setDetail] = React.useState<LaporanHarianDetail | null>(null);
  const [galat, setGalat] = React.useState<string | null>(null);
  const [memuat, setMemuat] = React.useState(false);
  React.useEffect(() => {
    if (!id) {
      onLoadingChange(false);
      return;
    }
    let batal = false;
    React.startTransition(() => setMemuat(true));
    onLoadingChange(true);
    React.startTransition(() => setGalat(null));
    (async () => {
      try {
        const row = await ambilSatu<LaporanHarianDetail>(
          `/laporan-harian/${id}`,
        );
        if (batal) return;
        setDetail(row);
        setGalat(null);
      } catch (err) {
        if (!batal)
          setGalat(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat detail laporan.",
          );
      }
      finally {
        if (!batal) {
          setMemuat(false);
          onLoadingChange(false);
        }
      }
    })();
    return () => {
      batal = true;
    };
  }, [id, refreshKey, onLoadingChange]);

  if (!id) {
    return (
      <PanelKosong
        icon={CursorPointer01Icon}
        pesan="Klik baris untuk melihat detail; klik kanan baris untuk aksi verifikasi (V1/V2/V3, cek ulang, batalkan)."
      />
    );
  }
  if (!detail && !galat) {
    return (
      <div className="flex flex-col gap-2 px-2 py-2">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }
  if (!detail) {
    return (
      <p className="p-4 text-center text-copy-13 text-destructive">
        {galat ?? "Detail tidak ditemukan."}
      </p>
    );
  }

  const tahap = tahapLaporanHarian(detail);
  const nama = detail.pelanggan?.nama ?? detail.namaPelanggan ?? "Tanpa nama";
  const alamat = detail.pelanggan?.alamat ?? detail.alamatPelanggan;
  const kondisiAktif = detail.kondisiRevisi ?? detail.kondisi;
  const isMB = kondisiAktif === "MB";
  // Tiga angka yang sama di panel Petugas dan Pelanggan.
  const pembacaan = tentukanHasilPembacaan(detail);

  return (
    <DetailDenganRiwayat nolg={detail.nomorLangganan} onTutup={onTutup}>
      <div className="flex w-full min-w-0 flex-col gap-2.5 p-3 overflow-x-hidden" aria-busy={memuat}>
      {galat && (
        <p role="alert" className="text-label-12 text-destructive break-words">
          {galat}
        </p>
      )}
      <RingkasanPelanggan
        nama={nama}
        nomor={detail.nomorLangganan}
        kondisi={label(LABEL_KONDISI_CATAT, kondisiAktif)}
        alamat={alamat}
        pelangganId={detail.pelanggan?.id}
        catatanPembacaan={
          isMB && detail.standAngkatLama != null
            ? `Stand angkat lama: ${detail.standAngkatLama.toLocaleString("id-ID")}`
            : undefined
        }
        peringatan={
          !detail.pelanggan && (
            <p className="text-copy-13 text-(--verif-v1)">
              Nomor langganan ini belum terhubung ke data pelanggan —
              verifikasi belum bisa dijalankan sebelum pelanggannya
              ter-import.
            </p>
          )
        }
        pembacaan={{
          periode: detail.periode,
          standAwal: pembacaan.standAwal,
          standAkhir: pembacaan.standAkhir,
          pakai: pembacaan.pemakaian,
        }}
      />

      <Seksi judul="Foto Laporan Periode Ini">
        <TabFoto
          varian="panel"
          item={[
            {
              kunci: "stand",
              label: "Stand meter",
              url: resolveFotoUrl({
                realUrl: detail.fotoStandUrl ?? detail.pembacaan?.fotoBukti,
                nolg: detail.nomorLangganan,
                jenis: "stand",
                stand: detail.standAkhir,
                periode: String(detail.periode),
                nama: detail.namaPelanggan ?? undefined,
              }),
              keteranganKosong:
                "Laporan petugas dari sistem lama tidak menyertakan foto.",
            },
            {
              kunci: "segel",
              label: "Segel",
              url: resolveFotoUrl({
                realUrl: detail.fotoSegelUrl,
                nolg: detail.nomorLangganan,
                jenis: "segel",
                stand: detail.standAkhir,
                periode: String(detail.periode),
                nama: detail.namaPelanggan ?? undefined,
              }),
              keteranganKosong: "Petugas tidak mengirim foto segel.",
            },
            {
              kunci: "rumah",
              label: "Rumah",
              url: resolveFotoUrl({
                realUrl: detail.fotoRumahUrl,
                nolg: detail.nomorLangganan,
                jenis: "rumah",
                stand: detail.standAkhir,
                periode: String(detail.periode),
                nama: detail.namaPelanggan ?? undefined,
              }),
              keteranganKosong: "Petugas tidak mengirim foto rumah/persil.",
            },
          ]}
        />
      </Seksi>

      <Seksi judul="Foto Pembanding Periode Lalu">
        <FotoSebelumnya
          pelangganId={detail.pelanggan?.id}
          nomorLangganan={detail.nomorLangganan}
          periode={detail.periode}
          standAwal={pembacaan.standAwal ?? detail.standAwal}
          nama={nama}
          rute={detail.pelanggan?.rute?.kode ?? undefined}
        />
      </Seksi>

      <Seksi judul="Verifikasi Berjenjang">
        <ProgresRing detail={detail} />
      </Seksi>

      <Seksi judul="Lokasi Pelanggan" awalBuka={false}>
        <PetaLokasi
          langsung
          lat={detail.pelanggan?.geoLat}
          lng={detail.pelanggan?.geoLong}
        />
      </Seksi>

      {tahap === "RESMI" && (
        <p className="text-copy-13 text-(--verif-v3) break-words">
          Sudah menjadi pembacaan resmi
          {detail.verifiedBy?.name
            ? ` — approve final ${detail.verifiedBy.name}`
            : ""}
          {detail.verifiedAt ? ` (${formatTanggal(detail.verifiedAt)})` : ""}.
        </p>
      )}
      {tahap === "DITOLAK" && (
        <p className="text-copy-13 text-muted-foreground break-words">
          Dikembalikan untuk cek ulang
          {detail.verifiedBy?.name ? ` oleh ${detail.verifiedBy.name}` : ""}
          {detail.catatanVerif ? ` — “${detail.catatanVerif}”` : ""}. Klik kanan
          barisnya untuk memverifikasi ulang bila ternyata benar.
        </p>
      )}
      {detail.catatanVerif && tahap !== "DITOLAK" && (
        <p className="text-copy-13 text-muted-foreground break-words">
          Catatan verifikasi: “{detail.catatanVerif}”
        </p>
      )}
      </div>
    </DetailDenganRiwayat>
  );
}

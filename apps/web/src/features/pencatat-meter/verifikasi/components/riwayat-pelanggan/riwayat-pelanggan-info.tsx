"use client"

import { Separator } from "@/components/ui/separator"
import {
  formatAngka,
  formatTanggalIndo,
  nilaiAtauDash,
} from "./format"
import type { ProfilPelangganInfolang } from "./types"

function InfoItem({
  label,
  nilai,
  mono = false,
  penuh = false,
}: {
  label: string
  nilai: string
  mono?: boolean
  penuh?: boolean
}) {
  return (
    <div className={penuh ? "col-span-2 min-w-0" : "min-w-0"}>
      <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
      <dd
        className={
          mono
            ? "mt-0.5 truncate font-mono text-xs text-foreground tabular-nums"
            : "mt-0.5 break-words text-xs text-foreground"
        }
      >
        {nilai}
      </dd>
    </div>
  )
}

export function RiwayatPelangganInfo({
  profil,
}: {
  profil: ProfilPelangganInfolang
}) {
  const rtRw =
    profil.rt || profil.rw
      ? `${nilaiAtauDash(profil.rt)} / ${nilaiAtauDash(profil.rw)}`
      : "—"

  const kelKec =
    profil.kelurahan || profil.kecamatan
      ? [profil.kelurahan, profil.kecamatan].filter(Boolean).join(" – ")
      : "—"

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Lokasi dan Wilayah">
        <h4 className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Lokasi &amp; Wilayah
        </h4>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <InfoItem
            label="Alamat"
            nilai={nilaiAtauDash(profil.alamat)}
            penuh
          />
          <InfoItem label="RT / RW" nilai={rtRw} mono />
          <InfoItem label="Kelurahan – Kecamatan" nilai={kelKec} />
          <InfoItem
            label="Wilayah Pelayanan"
            nilai={nilaiAtauDash(profil.wilayahPelayanan)}
          />
          <InfoItem
            label="Seksi / Zona"
            nilai={
              profil.wilayahSeksi || profil.zona
                ? [profil.wilayahSeksi, profil.zona].filter(Boolean).join(" · ")
                : "—"
            }
          />
          <InfoItem label="DMA" nilai={nilaiAtauDash(profil.dma)} mono />
          <InfoItem
            label="Kode Wilayah"
            nilai={nilaiAtauDash(profil.kodeWilayah)}
            mono
          />
          <InfoItem
            label="Kode Rute"
            nilai={nilaiAtauDash(profil.kodeRute)}
            mono
          />
          <InfoItem
            label="NPRS"
            nilai={nilaiAtauDash(profil.nprs)}
            mono
          />
          <InfoItem
            label="Durasi (Jam Gilir)"
            nilai={nilaiAtauDash(profil.durasiJamGilir)}
            mono
          />
          <InfoItem
            label="No. Telepon"
            nilai={nilaiAtauDash(profil.noTelp)}
            mono
          />
        </dl>
      </section>

      <Separator />

      <section aria-label="Data Meter">
        <h4 className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Data Meter
        </h4>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <InfoItem
            label="No. Meter"
            nilai={nilaiAtauDash(profil.noMeter)}
            mono
          />
          <InfoItem
            label="Merk / Ukuran"
            nilai={
              profil.merkMeter || profil.ukuranMeter
                ? [profil.merkMeter, profil.ukuranMeter]
                    .filter(Boolean)
                    .join(" · ")
                : "—"
            }
          />
          <InfoItem
            label="Umur Meter"
            nilai={nilaiAtauDash(profil.umurMeter)}
          />
          <InfoItem
            label="No. Segel"
            nilai={nilaiAtauDash(profil.noSegel)}
            mono
          />
          <InfoItem
            label="Lock-Cable"
            nilai={nilaiAtauDash(profil.lockCable)}
            mono
          />
          <InfoItem
            label="Tgl. Langganan"
            nilai={formatTanggalIndo(profil.tglLangganan)}
          />
          <InfoItem
            label="Tgl. Ganti Meter"
            nilai={formatTanggalIndo(profil.tglGantiMeter)}
          />
          <InfoItem
            label="Tgl. Tutup"
            nilai={formatTanggalIndo(profil.tglTutup)}
          />
          <InfoItem
            label="Tgl. Cabut"
            nilai={formatTanggalIndo(profil.tglCabut)}
          />
          <InfoItem
            label="Tgl. Tera"
            nilai={formatTanggalIndo(profil.tglTera)}
          />
          <InfoItem label="Qn" nilai={nilaiAtauDash(profil.qn)} mono />
          <InfoItem label="Qt" nilai={nilaiAtauDash(profil.qt)} mono />
          <InfoItem label="Qmin" nilai={nilaiAtauDash(profil.qmin)} mono />
          <InfoItem
            label="Stand Angkat"
            nilai={formatAngka(profil.standAngkat)}
            mono
          />
        </dl>
      </section>
    </div>
  )
}

"use client"

import * as React from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RiwayatPelangganPanel } from "./riwayat-pelanggan-panel"

/**
 * Pembungkus bersama untuk panel kiri Verifikasi Petugas & Verifikasi Mandiri.
 * Menjaga seluruh isi panel verifikasi yang sudah ada tetap utuh di tab "Verifikasi",
 * sekaligus menyediakan tab "Riwayat Pelanggan" (Infolang) untuk pelanggan terpilih.
 */
export function DetailDenganRiwayat({
  nolg,
  onTutup,
  children,
}: {
  nolg: string | null | undefined
  onTutup?: () => void
  children: React.ReactNode
}) {
  const [tabAktif, setTabAktif] = React.useState<"verifikasi" | "riwayat">(
    "verifikasi"
  )

  return (
    <Tabs
      value={tabAktif}
      onValueChange={(val) =>
        setTabAktif(val === "riwayat" ? "riwayat" : "verifikasi")
      }
      className="flex w-full min-w-0 flex-col"
    >
      <div className="sticky top-0 z-30 border-b border-border bg-card/95 px-3 py-2 backdrop-blur-xs">
        <TabsList className="flex w-full items-center">
          <TabsTrigger value="verifikasi" className="flex-1 py-0 text-xs">
            Verifikasi
          </TabsTrigger>
          <TabsTrigger value="riwayat" className="flex-1 py-0 text-xs">
            Riwayat Pelanggan
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="verifikasi" className="mt-0 min-w-0">
        {children}
      </TabsContent>

      <TabsContent value="riwayat" className="mt-0 min-w-0">
        <RiwayatPelangganPanel
          nolg={nolg}
          onTutup={onTutup}
          autoFocus={tabAktif === "riwayat"}
        />
      </TabsContent>
    </Tabs>
  )
}

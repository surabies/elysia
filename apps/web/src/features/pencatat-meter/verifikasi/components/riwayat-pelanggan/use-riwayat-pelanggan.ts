"use client"

import * as React from "react"
import { ambilSatu, ApiError } from "@/lib/api-dashboard"
import type { DataRiwayatPelanggan } from "./types"

export function useRiwayatPelanggan(nolg: string | null | undefined) {
  const nomor = nolg?.trim() || null
  const [data, setData] = React.useState<{
    nolg: string
    payload: DataRiwayatPelanggan
  } | null>(null)
  const [memuat, setMemuat] = React.useState(false)
  const [galat, setGalat] = React.useState<string | null>(null)
  const [muatUlangKey, setMuatUlangKey] = React.useState(0)

  const cobaLagi = React.useCallback(() => {
    setMuatUlangKey((k) => k + 1)
  }, [])

  React.useEffect(() => {
    if (!nomor) return

    let batal = false
    React.startTransition(() => {
      setMemuat(true)
      setGalat(null)
    })

    ambilSatu<DataRiwayatPelanggan>(
      `/pelanggan/${encodeURIComponent(nomor)}/riwayat`
    )
      .then((res) => {
        if (batal) return
        setData({ nolg: nomor, payload: res })
        setGalat(null)
      })
      .catch((err) => {
        if (batal) return
        setGalat(
          err instanceof ApiError
            ? err.message
            : "Gagal memuat riwayat pelanggan."
        )
      })
      .finally(() => {
        if (!batal) setMemuat(false)
      })

    return () => {
      batal = true
    }
  }, [nomor, muatUlangKey])

  return {
    data: nomor && data?.nolg === nomor ? data.payload : null,
    memuat: Boolean(nomor) && memuat,
    galat: nomor ? galat : null,
    cobaLagi,
  }
}

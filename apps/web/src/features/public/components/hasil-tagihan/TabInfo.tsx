import { FieldLabel, FieldValue, StatusDot } from "./Atoms"
import type { HasilCekTagihan } from "../../lib/api"
import { samarkanNamaPublik } from "../../lib/format"

function InfoField({
  label,
  value,
  colSpan = false,
}: {
  label: string
  value: React.ReactNode
  colSpan?: boolean
}) {
  return (
    <div
      className={`min-w-0 rounded-2xl border border-border/80 bg-muted/25 p-3 dark:border-white/8 dark:bg-zinc-900/45 ${
        colSpan ? "col-span-2" : ""
      }`}
    >
      <FieldLabel>{label}</FieldLabel>
      {value}
    </div>
  )
}

export function TabInfo({ hasil }: { hasil: HasilCekTagihan }) {
  const { pelanggan, tagihan } = hasil
  const terbaru = tagihan[0]

  const alamat = [
    pelanggan.alamat,
    pelanggan.rt && pelanggan.rw
      ? `RT ${pelanggan.rt}/RW ${pelanggan.rw}`
      : null,
  ]
    .filter(Boolean)
    .join(", ")
  const aktif = pelanggan.status === "AKTIF"

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <InfoField
        label="Nama Pelanggan"
        colSpan
        value={<FieldValue className="font-semibold">{samarkanNamaPublik(pelanggan.nama)}</FieldValue>}
      />
      <InfoField
        label="Alamat Sambungan"
        colSpan
        value={<FieldValue>{alamat || "—"}</FieldValue>}
      />
      <InfoField
        label="Kode Tarif"
        value={
          <FieldValue mono className="font-semibold">
            {pelanggan.tarifGolongan?.kodeAsli ?? "—"}
          </FieldValue>
        }
      />
      <InfoField
        label="Kategori Golongan"
        value={
          <FieldValue>{pelanggan.tarifGolongan?.kategori ?? "—"}</FieldValue>
        }
      />

      {terbaru?.standLalu != null && terbaru.standAkhir != null && (
        <>
          <InfoField
            label="Stand Meter Lalu"
            value={
              <FieldValue mono>
                {terbaru.standLalu.toLocaleString("id-ID")} m³
              </FieldValue>
            }
          />
          <InfoField
            label="Stand Meter Terkini"
            value={
              <FieldValue mono>
                {terbaru.standAkhir.toLocaleString("id-ID")} m³
              </FieldValue>
            }
          />
        </>
      )}

      <InfoField
        label="Status Sambungan"
        colSpan
        value={
          <div className="flex items-center gap-1.5 pt-0.5">
            <StatusDot
              className={
                aktif ? "bg-emerald-500" : "bg-red-500"
              }
            />
            <FieldValue
              className={
                aktif
                  ? "font-semibold text-emerald-700 dark:text-emerald-400"
                  : "font-semibold text-red-700 dark:text-red-400"
              }
            >
              {aktif ? "Sambungan Aktif" : pelanggan.status}
            </FieldValue>
          </div>
        }
      />
    </div>
  )
}

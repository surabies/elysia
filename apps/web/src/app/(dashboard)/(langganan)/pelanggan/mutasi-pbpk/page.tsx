import * as React from "react";
import { MutasiPbpkLanggananView } from "@/features/dashboard/pelanggan";

export const metadata = {
  title: "Mutasi PBPK (Pasang Baru & Pasang Kembali)",
  description:
    "Pendaftaran sambungan Pasang Baru (PB) & Pemasangan Kembali (PK) Bagian Langganan ke Master Pelanggan dan DPM bulan berjalan",
};

export default function MutasiPbpkPage() {
  return (
    <React.Suspense fallback={null}>
      <MutasiPbpkLanggananView />
    </React.Suspense>
  );
}

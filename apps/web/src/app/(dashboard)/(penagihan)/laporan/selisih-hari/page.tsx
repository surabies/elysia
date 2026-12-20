import { redirect } from "next/navigation"

export const metadata = { title: "Lap. Selisih Hari" }

export default function Page() {
  redirect("/laporan/stand-awal-akhir")
}

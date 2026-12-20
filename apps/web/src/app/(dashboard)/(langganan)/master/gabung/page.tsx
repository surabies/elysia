import { redirect } from "next/navigation"

export const metadata = { title: "Penggabungan Rute" }

export default function PenggabunganRutePage() {
  redirect("/rute/penggabungan")
}

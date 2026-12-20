import { redirect } from "next/navigation"

export const metadata = { title: "Import Tutup" }

export default function ImporTutupPage() {
  redirect("/tools-tutup/monitoring-tutup-bulan")
}

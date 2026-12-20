import { redirect } from "next/navigation"

export const metadata = { title: "Lap. Periode Cater" }

export default function Page() {
  redirect("/laporan/lap-drd")
}

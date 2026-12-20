import { redirect } from "next/navigation"

export const metadata = { title: "Lap. History" }

export default function Page() {
  redirect("/laporan/lap-drd")
}

import { redirect } from "next/navigation"

export const metadata = { title: "Import SPT" }

export default function ImporSPTPage() {
  redirect("/import/r-nomor")
}

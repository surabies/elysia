import { redirect } from "next/navigation"

export const metadata = { title: "Import Data GWM" }

export default function ImporDataGWMPage() {
  redirect("/import/data")
}

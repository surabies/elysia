import { redirect } from "next/navigation"

export const metadata = { title: "Import Data Anomali" }

export default function ImporAnomaliPage() {
  redirect("/progres/audit")
}

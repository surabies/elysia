import { redirect } from "next/navigation"

export const metadata = { title: "Import Backup Photo" }

export default function ImporFotoGWMPage() {
  redirect("/import/foto-backup")
}

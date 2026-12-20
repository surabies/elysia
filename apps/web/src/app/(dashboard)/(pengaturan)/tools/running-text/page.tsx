import { redirect } from "next/navigation"

export const metadata = { title: "Running Text" }

export default function TeksBerjalanPage() {
  redirect("/broadcast")
}

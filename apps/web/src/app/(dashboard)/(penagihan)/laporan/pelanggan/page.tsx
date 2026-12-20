import { redirect } from "next/navigation"

export const metadata = { title: "Lap. Pelanggan" }

export default function Page() {
  redirect("/info-pelanggan")
}

import { redirect } from "next/navigation"

export const metadata = { title: "Lap. Mutasi Pel" }

export default function Page() {
  redirect("/pelanggan/mutasi")
}

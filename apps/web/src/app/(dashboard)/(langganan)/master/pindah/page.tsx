import { redirect } from "next/navigation"

export const metadata = { title: "Pindah Rute" }

export default function PindahRutePage() {
  redirect("/pelanggan/mutasi")
}

import { redirect } from "next/navigation"

export const metadata = { title: "Pemantauan Pindah Rute" }

export default function PemantauanPindahRutePage() {
  redirect("/progres/cater")
}

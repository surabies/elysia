import { redirect } from "next/navigation"

export const metadata = { title: "Lap. Perubahan Pel" }

export default function Page() {
  redirect("/progres/koreksi")
}

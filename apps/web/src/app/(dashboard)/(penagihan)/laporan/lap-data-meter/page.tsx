import { redirect } from "next/navigation"

export const metadata = { title: "Lap. Data Meter" }

export default function Page() {
  redirect("/import/lapdatameter")
}

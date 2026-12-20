import { redirect } from "next/navigation"

export const metadata = { title: "Import Stand Angkat" }

export default function ImporStandAngkatPage() {
  redirect("/import/lapdatameter")
}

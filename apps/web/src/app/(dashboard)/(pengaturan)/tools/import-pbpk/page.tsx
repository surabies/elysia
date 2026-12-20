import { redirect } from "next/navigation"

export const metadata = { title: "Import PB PK" }

export default function Page() {
  redirect("/import/pbpk")
}

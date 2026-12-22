"use server"

import { eq } from "drizzle-orm"
import { db, user } from "@cater/db"
import { auth } from "@/lib/auth/index"
import { nomorHpSchema } from "../lib/auth-schema"

export async function perbaruiNomorHpAkun(noTelp: string) {
  const session = await auth()
  if (!session?.user.id) {
    return { success: false, message: "Silakan masuk untuk mengubah nomor HP." }
  }

  const parsed = nomorHpSchema.safeParse(noTelp)
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Format nomor HP tidak valid.",
    }
  }

  const [updatedUser] = await db
    .update(user)
    .set({ noTelp: parsed.data, updatedAt: new Date() })
    .where(eq(user.id, session.user.id))
    .returning({ id: user.id })

  if (!updatedUser) {
    return { success: false, message: "Akun tidak ditemukan." }
  }

  return { success: true, message: "Nomor HP akun berhasil diperbarui." }
}

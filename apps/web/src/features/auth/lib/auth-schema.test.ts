import { describe, expect, it } from "bun:test"
import { nomorHpSchema, registerSchema } from "./auth-schema"

describe("nomorHpSchema", () => {
  it("accepts a valid Indonesian phone number", () => {
    expect(nomorHpSchema.safeParse("081234567890").success).toBe(true)
  })

  it("rejects numbers outside the supported digit range", () => {
    expect(nomorHpSchema.safeParse("0812").success).toBe(false)
    expect(nomorHpSchema.safeParse("081234567890123456").success).toBe(false)
    expect(nomorHpSchema.safeParse("12345678").success).toBe(false)
  })
})

describe("registerSchema", () => {
  it("requires a phone number linked to the account", () => {
    const result = registerSchema.safeParse({
      nolg: "00123456789",
      name: "Warga",
      email: "warga@example.com",
      password: "password123",
      konfirmasi: "password123",
    })

    expect(result.success).toBe(false)
  })
})

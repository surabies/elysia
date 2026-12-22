import { describe, expect, it } from "bun:test"
import { getPostAuthRedirect } from "./access-control"

describe("getPostAuthRedirect", () => {
  it("returns customers to the account page when requested", () => {
    expect(getPostAuthRedirect(["USER"], "/akun")).toBe("/akun")
  })

  it("keeps other customer redirects on the public home page", () => {
    expect(getPostAuthRedirect(["USER"], "/dashboard")).toBe("/")
  })
})

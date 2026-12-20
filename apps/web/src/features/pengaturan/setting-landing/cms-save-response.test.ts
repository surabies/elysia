import { describe, expect, it } from "bun:test";
import { assertCmsSaveResponsesSucceeded } from "./cms-save-response";

describe("assertCmsSaveResponsesSucceeded", () => {
  it("accepts successful CMS save responses", async () => {
    await expect(
      assertCmsSaveResponsesSucceeded([
        Response.json({ success: true }),
        Response.json({ success: true }),
      ])
    ).resolves.toBeUndefined();
  });

  it("rejects unsuccessful HTTP responses with the server error", async () => {
    await expect(
      assertCmsSaveResponsesSucceeded([
        Response.json({ success: false, error: "Akses ditolak" }, { status: 403 }),
      ])
    ).rejects.toThrow("Akses ditolak");
  });

  it("rejects an error envelope returned with a successful HTTP status", async () => {
    await expect(
      assertCmsSaveResponsesSucceeded([
        Response.json({ success: false, error: "Gagal menyimpan" }),
      ])
    ).rejects.toThrow("Gagal menyimpan");
  });
});

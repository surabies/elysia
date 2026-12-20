import { afterEach, describe, expect, it } from "bun:test";
import { ruteApi } from "./api";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("ruteApi.getRuteByPetugas", () => {
  it("passes the selected PW to the route lookup", async () => {
    let requestedUrl = "";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify({ success: true, data: [] }), {
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    await ruteApi.getRuteByPetugas("petugas 1", "PW1");

    const params = new URL(requestedUrl, "http://localhost").searchParams;
    expect(params.get("petugasId")).toBe("petugas 1");
    expect(params.get("pw")).toBe("PW1");
  });
});

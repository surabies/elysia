import { describe, expect, it } from "bun:test";
import { perluKoreksiBacaanMeter } from "./guard-bacaan.engine";

describe("perluKoreksiBacaanMeter", () => {
  it("includes blocking verification statuses even when consumption is positive", () => {
    expect(
      perluKoreksiBacaanMeter({
        stml: 100,
        stma: 102,
        pakaiM3: 2,
        statusVerifikasi: "ANOMALY",
      }),
    ).toBe(true);
  });

  it("does not block a verified, positive reading", () => {
    expect(
      perluKoreksiBacaanMeter({
        stml: 100,
        stma: 102,
        pakaiM3: 2,
        statusVerifikasi: "APPROVED_FINAL",
      }),
    ).toBe(false);
  });
});

import { describe, expect, it } from "bun:test";
import {
  cekBatasPercobaan,
  catatKegagalanPercobaan,
  resetPercobaan,
  verifikasiEmpatDigitKontak,
  verifikasiNomorTelepon,
} from "./public-rate-limiter";

describe("verifikasiEmpatDigitKontak", () => {
  it("accepts only the final four digits of the registered contact", () => {
    expect(verifikasiEmpatDigitKontak("+62 812-3456-7890", "7890")).toBe(true);
    expect(verifikasiEmpatDigitKontak("+62 812-3456-7890", "7891")).toBe(false);
    expect(verifikasiEmpatDigitKontak("+62 812-3456-7890", "890")).toBe(false);
    expect(verifikasiEmpatDigitKontak(null, "7890")).toBe(false);
  });
});

describe("verifikasiNomorTelepon", () => {
  it("matches the complete registered number across Indonesian country-code formats", () => {
    expect(verifikasiNomorTelepon("+62 812-3456-7890", "0812 3456 7890")).toBe(true);
    expect(verifikasiNomorTelepon("081234567890", "+62 812-3456-7890")).toBe(true);
    expect(verifikasiNomorTelepon("+62 812-3456-7890", "0812 3456 7891")).toBe(false);
    expect(verifikasiNomorTelepon("+62 812-3456-7890", "7890")).toBe(false);
    expect(verifikasiNomorTelepon(null, "081234567890")).toBe(false);
  });
});

describe("public lookup attempt limit", () => {
  it("blocks after five failed verification attempts", () => {
    const ip = `test-${crypto.randomUUID()}`;
    const nolg = "TEST-CUSTOMER";

    expect(cekBatasPercobaan(ip, nolg).boleh).toBe(true);
    for (let attempt = 0; attempt < 5; attempt++) {
      catatKegagalanPercobaan(ip, nolg);
    }

    expect(cekBatasPercobaan(ip, nolg).boleh).toBe(false);
    resetPercobaan(ip, nolg);
  });

  it("limits attempts for a ticket even when the source IP changes", () => {
    const ticket = `TEST-${crypto.randomUUID()}`;

    for (let attempt = 0; attempt < 20; attempt++) {
      const ip = `rotated-${attempt}`;
      expect(cekBatasPercobaan(ip, ticket).boleh).toBe(true);
      catatKegagalanPercobaan(ip, ticket);
    }

    expect(cekBatasPercobaan("another-ip", ticket).boleh).toBe(false);
    resetPercobaan("another-ip", ticket);
    expect(cekBatasPercobaan("another-ip", ticket).boleh).toBe(true);
  });
});

import {
  isWilayahPelayananKode,
  type WilayahPelayananFilterValue,
} from "@cater/types";

const COOKIE_NAME = "cater_pw";

export function getWilayahPreference(): WilayahPelayananFilterValue | null {
  if (typeof document === "undefined") return null;

  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!cookie) return null;

  let value: string;
  try {
    value = decodeURIComponent(cookie.slice(COOKIE_NAME.length + 1));
  } catch (error) {
    console.warn("[WILAYAH_PREFERENCE]", error);
    return null;
  }

  return value === "ALL" || isWilayahPelayananKode(value) ? value : null;
}

export function setWilayahPreference(value: string): void {
  if (value !== "ALL" && !isWilayahPelayananKode(value)) {
    throw new Error("Kode wilayah pelayanan tidak valid.");
  }

  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

"use client";

import { useEffect, useState, startTransition } from "react";
import { Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cater/ui";
import { setWilayahPreference } from "@/lib/wilayah-preference";

type WilayahOption = {
  kode: string;
  nama: string;
};

type WilayahScopeInfo = {
  allowedWilayah: string[];
  isCrossWilayah: boolean;
  primaryWilayah: string | null;
  selectedWilayah: string | null;
};

type WilayahResponse = {
  success: boolean;
  data: WilayahOption[];
  scope: WilayahScopeInfo;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isWilayahOption(value: unknown): value is WilayahOption {
  return (
    isRecord(value) &&
    typeof value.kode === "string" &&
    /^[A-Z][A-Z0-9_-]{1,19}$/.test(value.kode) &&
    typeof value.nama === "string"
  );
}

function isWilayahCode(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z][A-Z0-9_-]{1,19}$/.test(value);
}

function isWilayahResponse(value: unknown): value is WilayahResponse {
  return (
    isRecord(value) &&
    value.success === true &&
    Array.isArray(value.data) &&
    value.data.every(isWilayahOption) &&
    isRecord(value.scope) &&
    Array.isArray(value.scope.allowedWilayah) &&
    value.scope.allowedWilayah.every(isWilayahCode) &&
    typeof value.scope.isCrossWilayah === "boolean" &&
    (isWilayahCode(value.scope.primaryWilayah) ||
      value.scope.primaryWilayah === null) &&
    (isWilayahCode(value.scope.selectedWilayah) ||
      value.scope.selectedWilayah === "ALL" ||
      value.scope.selectedWilayah === null)
  );
}

export function WilayahPelayananSwitcher({
  allowAll = true,
}: {
  allowAll?: boolean;
}) {
  const [options, setOptions] = useState<WilayahOption[]>([]);
  const [scope, setScope] = useState<WilayahScopeInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const response = await fetch(
          "/api/master/wilayah-pelayanan?onlyAllowed=true",
          { cache: "no-store" },
        );
        if (!response.ok) {
          throw new Error(`Gagal memuat wilayah (HTTP ${response.status}).`);
        }

        const payload: unknown = await response.json();
        if (!isWilayahResponse(payload)) {
          throw new Error("Respons daftar wilayah tidak valid.");
        }

        if (active) {
          startTransition(() => {
            setOptions(payload.data);
            setScope(payload.scope);
            const selected = payload.scope.selectedWilayah;
            if (
              selected &&
              selected !== "ALL" &&
              !payload.data.some((option) => option.kode === selected)
            ) {
              document.cookie =
                "cater_pw=; Path=/; Max-Age=0; SameSite=Lax";
            }
          });
        }
      } catch (loadError) {
        if (active) {
          startTransition(() => {
            setError(
              loadError instanceof Error
                ? loadError.message
                : "Gagal memuat wilayah pelayanan.",
            );
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const canSelectAll =
    allowAll &&
    options.length > 1 &&
    (Boolean(scope?.isCrossWilayah) || (scope?.allowedWilayah.length ?? 0) > 1);
  const defaultWilayah =
    options.length === 0
      ? ""
      : scope?.isCrossWilayah
        ? allowAll && options.length === 1
          ? options[0]!.kode
          : "ALL"
        : scope?.primaryWilayah ?? options[0]?.kode ?? "";
  const resolvedWilayah =
    scope?.selectedWilayah === "ALL" && !canSelectAll
      ? allowAll
        ? defaultWilayah
        : "ALL"
      : scope?.selectedWilayah ?? defaultWilayah;
  const selectedWilayah =
    !allowAll && resolvedWilayah === "ALL" ? "" : resolvedWilayah;

  function handleChange(value: string) {
    if (value === "ALL" && !allowAll) return;
    if (value !== "ALL" && !options.some((option) => option.kode === value)) {
      return;
    }

    setWilayahPreference(value);
    window.location.reload();
  }

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {error ? (
        <div className="flex items-center gap-1">
          <span
            role="status"
            title={error}
            className="max-w-32 truncate text-[11px] text-destructive"
          >
            Wilayah tidak tersedia
          </span>
          <button
            type="button"
            onClick={() => {
              document.cookie =
                "cater_pw=; Path=/; Max-Age=0; SameSite=Lax";
              window.location.reload();
            }}
            className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Reset
          </button>
        </div>
      ) : (
        <>
          <label htmlFor="wilayah-pelayanan-switcher" className="sr-only">
            Wilayah pelayanan
          </label>
          <Select
            value={selectedWilayah}
            disabled={!scope || options.length === 0}
            onValueChange={handleChange}
          >
            <SelectTrigger
              id="wilayah-pelayanan-switcher"
              size="sm"
              aria-label="Wilayah pelayanan"
              className="h-8 data-[size=sm]:h-8 w-auto min-w-0 max-w-40 gap-1.5 rounded-md border border-ds-gray-alpha-400 bg-ds-background-100 pl-2.5 pr-2 text-[13px] font-medium leading-none text-ds-gray-1000 shadow-none transition-colors duration-150 hover:border-ds-gray-alpha-500 hover:bg-ds-gray-alpha-200 focus-visible:ring-1 focus-visible:ring-ring [&>svg:last-child]:size-3.5 [&>svg:last-child]:opacity-50"
            >
              <SelectValue
                placeholder={
                  options.length === 0
                    ? "Tidak ada wilayah"
                    : allowAll
                      ? "Wilayah"
                      : "Pilih PW"
                }
              />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="end"
              className="min-w-40 rounded-xl border-ds-gray-alpha-400 p-1 shadow-lg [&_[role=option]]:h-8 [&_[role=option]]:rounded-md [&_[role=option]]:text-[13px] [&_[role=option]]:font-normal"
            >
              {canSelectAll && (
                <SelectItem value="ALL">Semua PW</SelectItem>
              )}
              {options.map((option) => (
                <SelectItem key={option.kode} value={option.kode}>
                  {option.kode}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )}
    </div>
  );
}

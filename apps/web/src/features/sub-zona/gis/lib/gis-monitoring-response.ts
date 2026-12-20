export interface GisPointItem {
  nolg: string;
  nama: string;
  alamat: string | null;
  tarifKode: string | null;
  ruteKode: string | null;
  pelangganCoord: [number, number] | null;
  caterCoord: [number, number] | null;
  jarakMeter: number | null;
  isGeofenceAlert: boolean;
  isTercatat: boolean;
  isAnomali: boolean;
  stml: number | null;
  stma: number | null;
  pakaiM3: number | null;
  ketCatat: string;
  statusVerifikasi: string;
  fotoMeterUrl: string | null;
  petugasId: string | null;
  namaPetugas: string;
  tglCatat: string | null;
}

export interface GisSummary {
  totalTitik: number;
  tercatat: number;
  belumTercatat: number;
  anomali: number;
  geofenceAlert: number;
}

interface GisMonitoringPayload {
  items: GisPointItem[];
  summary: GisSummary;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function isCoordinate(value: unknown): value is [number, number] | null {
  return (
    value === null ||
    (Array.isArray(value) &&
      value.length === 2 &&
      value.every(
        (coordinate) =>
          typeof coordinate === "number" && Number.isFinite(coordinate),
      ))
  );
}

function isGisPointItem(value: unknown): value is GisPointItem {
  return (
    isRecord(value) &&
    typeof value.nolg === "string" &&
    typeof value.nama === "string" &&
    isNullableString(value.alamat) &&
    isNullableString(value.tarifKode) &&
    isNullableString(value.ruteKode) &&
    isCoordinate(value.pelangganCoord) &&
    isCoordinate(value.caterCoord) &&
    isNullableNumber(value.jarakMeter) &&
    typeof value.isGeofenceAlert === "boolean" &&
    typeof value.isTercatat === "boolean" &&
    typeof value.isAnomali === "boolean" &&
    isNullableNumber(value.stml) &&
    isNullableNumber(value.stma) &&
    isNullableNumber(value.pakaiM3) &&
    typeof value.ketCatat === "string" &&
    typeof value.statusVerifikasi === "string" &&
    isNullableString(value.fotoMeterUrl) &&
    isNullableString(value.petugasId) &&
    typeof value.namaPetugas === "string" &&
    isNullableString(value.tglCatat)
  );
}

function isGisSummary(value: unknown): value is GisSummary {
  return (
    isRecord(value) &&
    Number.isFinite(value.totalTitik) &&
    Number.isFinite(value.tercatat) &&
    Number.isFinite(value.belumTercatat) &&
    Number.isFinite(value.anomali) &&
    Number.isFinite(value.geofenceAlert)
  );
}

export function parseGisMonitoringResponse(
  value: unknown,
): GisMonitoringPayload {
  if (!isRecord(value)) {
    throw new Error("Respons pemetaan tidak valid.");
  }

  if (value.success !== true) {
    throw new Error(
      typeof value.error === "string"
        ? value.error
        : "Server gagal memuat data pemetaan.",
    );
  }

  if (
    !isRecord(value.data) ||
    !Array.isArray(value.data.items) ||
    !value.data.items.every(isGisPointItem) ||
    !isGisSummary(value.data.summary)
  ) {
    throw new Error("Format data pemetaan dari server tidak valid.");
  }

  return {
    items: value.data.items,
    summary: value.data.summary,
  };
}

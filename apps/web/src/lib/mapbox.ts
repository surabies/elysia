import mapboxgl, {
  type Map as MapboxMap,
  type StyleSpecification,
} from "mapbox-gl"

export type MapViewMode = "2d" | "3d" | "satellite"

export const MAPBOX_ACCESS_TOKEN =
  process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? ""

export const MAPBOX_STANDARD_STYLE = "mapbox://styles/mapbox/standard"

/**
 * Gaya satelit menggunakan Esri World Imagery agar tidak terkena
 * rate-limit 429 pada akun Mapbox tanpa kartu kredit.
 */
export const MAPBOX_SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    "esri-satellite": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Tiles © Esri — World Imagery",
    },
  },
  layers: [
    {
      id: "esri-satellite-layer",
      type: "raster",
      source: "esri-satellite",
      paint: {
        "raster-fade-duration": 0,
      },
    },
  ],
}

/**
 * Mengonfigurasi accessToken Mapbox GL JS dari environment variable
 * dan mengembalikan instance modul mapboxgl.
 */
export function getMapbox(): typeof mapboxgl {
  if (MAPBOX_ACCESS_TOKEN && mapboxgl.accessToken !== MAPBOX_ACCESS_TOKEN) {
    mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN
  }
  return mapboxgl
}

/**
 * Mengatur lightPreset (day/night) dan show3dObjects pada gaya Mapbox Standard
 * tanpa menghapus layer GeoJSON kustom yang sudah ditambahkan.
 */
export function applyMapboxStandardConfig(
  map: MapboxMap,
  options: { isDark: boolean; show3d?: boolean }
): void {
  if (!MAPBOX_ACCESS_TOKEN) return
  try {
    map.setConfigProperty("basemap", "lightPreset", options.isDark ? "night" : "day")
    if (typeof options.show3d === "boolean") {
      map.setConfigProperty("basemap", "show3dObjects", options.show3d)
    }
  } catch {
    // Abaikan jika style belum siap atau sedang menggunakan style non-Standard
  }
}

/**
 * Backward-compatible alias untuk mengatur tema Mapbox Standard.
 */
export function applyMapboxStandardTheme(map: MapboxMap, isDark: boolean): void {
  applyMapboxStandardConfig(map, { isDark })
}

/**
 * Menganimasikan kamera Mapbox sesuai mode tampilan (2D, 3D, atau Satelit).
 */
export function easeCameraForViewMode(map: MapboxMap, mode: MapViewMode): void {
  if (mode === "2d") {
    map.easeTo({ pitch: 0, bearing: 0, duration: 500 })
  } else if (mode === "3d") {
    map.easeTo({ pitch: 50, bearing: -17.6, duration: 600 })
  } else {
    map.easeTo({ pitch: 0, bearing: 0, duration: 500 })
  }
}

/**
 * URL tile raster Mapbox (256px @2x) sebagai fallback atau kebutuhan raster khusus.
 */
export function mapboxRasterTileUrl(
  styleId: "streets-v12" | "satellite-streets-v12" | "satellite-v9" = "streets-v12"
): string {
  if (!MAPBOX_ACCESS_TOKEN || styleId.startsWith("satellite")) {
    return styleId.startsWith("satellite")
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      : "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
  }
  return `https://api.mapbox.com/styles/v1/mapbox/${styleId}/tiles/256/{z}/{x}/{y}@2x?access_token=${MAPBOX_ACCESS_TOKEN}`
}

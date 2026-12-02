import type * as maplibregl from "mapbox-gl"
import type { FeatureCollection } from "geojson"
import type { FC } from "../../types/TipePetaWilayah"
import { MAPBOX_ACCESS_TOKEN } from "@/lib/mapbox"

function denganSlot(
  layer: maplibregl.LayerSpecification,
  slot: "bottom" | "middle" | "top",
  useSlots: boolean
): maplibregl.LayerSpecification {
  return useSlots ? { ...layer, slot } : layer
}

export interface VisibilitasLayer {
  kecamatan: boolean
  kelurahan: boolean
  rute: boolean
  pipa: boolean
  sumberAir: boolean
  pelanggan: boolean
  potensi: boolean
  eksPelanggan: boolean
  pengaduan: boolean
}

export interface TemaLayerPeta {
  aksen: string
  aduan: string
  aduanSelesai: string
  potensi: string
  eksPelanggan: string
  tepiTitik: string
  teksCluster: string
  teksLabel: string
  tepiLabel: string
  wilayah: readonly [string, string, string, string]
  isiWilayah: number
  raster: {
    "raster-brightness-max": number
    "raster-saturation": number
    "raster-contrast": number
  }
}

const WARNA_WILAYAH = {
  terang: ["#2a78d6", "#eb6834", "#1baf7a", "#8a8a86"],
  gelap: ["#3987e5", "#d95926", "#199e70", "#9a9a95"],
} as const

const TEMA_PETA: Record<"terang" | "gelap", TemaLayerPeta> = {
  terang: {
    aksen: "#0d9488",
    aduan: "#dc2626",
    aduanSelesai: "#7c3aed",
    potensi: "#2563eb",
    eksPelanggan: "#64748b",
    tepiTitik: "#ffffff",
    teksCluster: "#ffffff",
    teksLabel: "#111827",
    tepiLabel: "#ffffff",
    wilayah: WARNA_WILAYAH.terang,
    isiWilayah: 0.22,
    raster: {
      "raster-brightness-max": 1,
      "raster-saturation": 0,
      "raster-contrast": 0,
    },
  },
  gelap: {
    aksen: "#2dd4bf",
    aduan: "#f87171",
    aduanSelesai: "#c084fc",
    potensi: "#60a5fa",
    eksPelanggan: "#94a3b8",
    tepiTitik: "#1c2427",
    teksCluster: "#062023",
    teksLabel: "#f9fbfb",
    tepiLabel: "#090b0c",
    wilayah: WARNA_WILAYAH.gelap,
    isiWilayah: 0.3,
    raster: {
      "raster-brightness-max": 0.45,
      "raster-saturation": -0.65,
      "raster-contrast": -0.15,
    },
  },
}

export function temaLayerPeta(gelap: boolean): TemaLayerPeta {
  return gelap ? TEMA_PETA.gelap : TEMA_PETA.terang
}

export function ekspresiWarnaWilayah(tema: TemaLayerPeta) {
  return [
    "match",
    ["get", "warna"],
    0,
    tema.wilayah[0],
    1,
    tema.wilayah[1],
    2,
    tema.wilayah[2],
    tema.wilayah[3],
  ] as unknown as maplibregl.ExpressionSpecification
}

export function ekspresiWarnaPelanggan(tema: TemaLayerPeta) {
  return [
    "case",
    ["==", ["get", "kategoriUtama"], "Dicabut"],
    "#f43f5e",
    ["==", ["get", "dihapus"], true],
    "#f43f5e",
    [
      "match",
      ["get", "status"],
      "AKTIF",
      tema.aksen,
      "PELANGGAN AKTIF",
      tema.aksen,
      "TUTUP_SEMENTARA",
      "#eab308",
      "DISEGEL",
      "#f97316",
      "TUTUP_SPT",
      tema.aduan,
      "DICABUT",
      "#f43f5e",
      "DIHAPUS",
      "#f43f5e",
      "#8b5cf6",
    ],
  ] as maplibregl.ExpressionSpecification
}

function tambahLayerPipa(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  _tema: TemaLayerPeta,
  useSlots: boolean
) {
  map.addSource("pipa-jaringan", {
    type: "geojson",
    data: data as unknown as FeatureCollection,
  })
  map.addLayer(
    denganSlot(
      {
        id: "pipa-casing",
        type: "line",
        source: "pipa-jaringan",
        layout: {
          visibility: visible ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": "#0f172a",
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            1.4,
            14,
            3.6,
            18,
            6.5,
          ],
          "line-opacity": 0.45,
        },
      },
      "top",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: "pipa-garis",
        type: "line",
        source: "pipa-jaringan",
        layout: {
          visibility: visible ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": [
            "step",
            ["to-number", ["get", "diameter"], 0],
            "#14b8a6", // < 100 mm
            100,
            "#0284c7", // 100 - 199 mm
            200,
            "#6366f1", // 200 - 399 mm
            400,
            "#f59e0b", // 400 - 599 mm
            600,
            "#ef4444", // >= 600 mm
          ],
          ...(useSlots ? { "line-emissive-strength": 0.85 } : {}),
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            ["step", ["to-number", ["get", "diameter"], 0], 1.0, 200, 1.4, 400, 1.9, 600, 2.4],
            14,
            ["step", ["to-number", ["get", "diameter"], 0], 2.0, 200, 2.8, 400, 3.6, 600, 4.4],
            18,
            ["step", ["to-number", ["get", "diameter"], 0], 3.8, 200, 5.0, 400, 6.2, 600, 7.5],
          ],
          "line-opacity": 0.92,
        },
      },
      "top",
      useSlots
    )
  )
}

function tambahLayerSumberAir(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  tema: TemaLayerPeta,
  useSlots: boolean
) {
  map.addSource("sumber-air", {
    type: "geojson",
    data: data as unknown as FeatureCollection,
  })
  map.addLayer(
    denganSlot(
      {
        id: "sumber-air-lingkaran-luar",
        type: "circle",
        source: "sumber-air",
        layout: { visibility: visible ? "visible" : "none" },
        paint: {
          "circle-color": "#0284c7",
          "circle-radius": 11,
          "circle-opacity": 0.25,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#38bdf8",
        },
      },
      "top",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: "sumber-air-titik",
        type: "circle",
        source: "sumber-air",
        layout: { visibility: visible ? "visible" : "none" },
        paint: {
          "circle-color": [
            "match",
            ["get", "tipe"],
            "IPA",
            "#2563eb",
            "BOOSTER_PUMP",
            "#d97706",
            "#059669",
          ],
          "circle-radius": 6.5,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      },
      "top",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: "sumber-air-nama",
        type: "symbol",
        source: "sumber-air",
        layout: {
          "text-field": ["get", "nama"],
          ...(useSlots && MAPBOX_ACCESS_TOKEN ? {} : { "text-font": ["Noto Sans Regular"] }),
          "text-size": 11,
          "text-offset": [0, 1.4],
          "text-anchor": "top",
          visibility: visible ? "visible" : "none",
        },
        paint: {
          "text-color": tema.teksLabel,
          "text-halo-color": tema.tepiLabel,
          "text-halo-width": 2,
        },
      },
      "top",
      useSlots
    )
  )
}

function tambahLayerKelurahan(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  tema: TemaLayerPeta,
  useSlots: boolean
) {
  map.addSource("kelurahan", {
    type: "geojson",
    data: data as unknown as FeatureCollection,
  })
  map.addLayer(
    denganSlot(
      {
        id: "kelurahan-isi",
        type: "fill",
        source: "kelurahan",
        layout: { visibility: visible ? "visible" : "none" },
        paint: {
          "fill-color": ekspresiWarnaWilayah(tema),
          "fill-opacity": tema.isiWilayah,
        },
      },
      "middle",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: "kelurahan-garis",
        type: "line",
        source: "kelurahan",
        layout: {
          visibility: visible ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": ekspresiWarnaWilayah(tema),
          ...(useSlots ? { "line-emissive-strength": 0.9 } : {}),
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            1.4,
            14,
            2.2,
            18,
            3.0,
          ],
          "line-opacity": 0.95,
        },
      },
      "top",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: "kelurahan-nama",
        type: "symbol",
        source: "kelurahan",
        layout: {
          "text-field": ["get", "nama"],
          ...(useSlots && MAPBOX_ACCESS_TOKEN ? {} : { "text-font": ["Noto Sans Regular"] }),
          "text-size": 11,
          "text-transform": "uppercase",
          "text-letter-spacing": 0.05,
          "text-padding": 6,
          visibility: visible ? "visible" : "none",
        },
        minzoom: 11,
        paint: {
          "text-color": tema.teksLabel,
          "text-halo-color": tema.tepiLabel,
          "text-halo-width": 1.4,
        },
      },
      "top",
      useSlots
    )
  )
}

function tambahLayerKecamatan(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  tema: TemaLayerPeta,
  useSlots: boolean
) {
  map.addSource("kecamatan", {
    type: "geojson",
    data: data as unknown as FeatureCollection,
  })
  map.addLayer(
    denganSlot(
      {
        id: "kecamatan-isi",
        type: "fill",
        source: "kecamatan",
        layout: { visibility: visible ? "visible" : "none" },
        paint: {
          "fill-color": tema.aksen,
          "fill-opacity": 0.035,
        },
      },
      "middle",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: "kecamatan-garis",
        type: "line",
        source: "kecamatan",
        layout: {
          visibility: visible ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": tema.aksen,
          ...(useSlots ? { "line-emissive-strength": 0.95 } : {}),
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            1.8,
            14,
            2.8,
            18,
            3.6,
          ],
          "line-opacity": 0.9,
          "line-dasharray": [2.5, 1.5],
        },
      },
      "top",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: "kecamatan-nama",
        type: "symbol",
        source: "kecamatan",
        layout: {
          "text-field": ["get", "nama"],
          ...(useSlots && MAPBOX_ACCESS_TOKEN ? {} : { "text-font": ["Noto Sans Regular"] }),
          "text-size": 13,
          "text-transform": "uppercase",
          "text-letter-spacing": 0.06,
          "text-padding": 8,
          visibility: visible ? "visible" : "none",
        },
        minzoom: 9,
        maxzoom: 12,
        paint: {
          "text-color": tema.teksLabel,
          "text-halo-color": tema.tepiLabel,
          "text-halo-width": 1.8,
        },
      },
      "top",
      useSlots
    )
  )
}

function tambahLayerRute(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  useSlots: boolean
) {
  map.addSource("rute", {
    type: "geojson",
    data: data as unknown as FeatureCollection,
  })
  map.addLayer(
    denganSlot(
      {
        id: "rute-garis",
        type: "line",
        source: "rute",
        layout: { visibility: visible ? "visible" : "none" },
        paint: {
          "line-color": "#7c3aed",
          "line-width": 2.5,
          "line-opacity": 0.9,
        },
      },
      "top",
      useSlots
    )
  )
}

function tambahLayerTitikTerkelompok({
  map,
  sourceId,
  data,
  visible,
  warnaCluster,
  warnaTitik,
  tema,
  useSlots,
}: {
  map: maplibregl.Map
  sourceId: string
  data: FC
  visible: boolean
  warnaCluster: string
  warnaTitik: string | maplibregl.ExpressionSpecification
  tema: TemaLayerPeta
  useSlots: boolean
}) {
  map.addSource(sourceId, {
    type: "geojson",
    data: data as unknown as FeatureCollection,
    cluster: true,
    clusterRadius: 45,
    clusterMaxZoom: 15,
  })
  map.addLayer(
    denganSlot(
      {
        id: `${sourceId}-cluster`,
        type: "circle",
        source: sourceId,
        layout: { visibility: visible ? "visible" : "none" },
        filter: ["has", "point_count"],
        paint: {
          "circle-color": warnaCluster,
          "circle-opacity": 0.88,
          "circle-radius": ["step", ["get", "point_count"], 14, 100, 20, 1000, 28],
        },
      },
      "top",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: `${sourceId}-cluster-angka`,
        type: "symbol",
        source: sourceId,
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          ...(useSlots && MAPBOX_ACCESS_TOKEN ? {} : { "text-font": ["Noto Sans Regular"] }),
          "text-size": 11,
          visibility: visible ? "visible" : "none",
        },
        filter: ["has", "point_count"],
        paint: { "text-color": tema.teksCluster },
      },
      "top",
      useSlots
    )
  )
  map.addLayer(
    denganSlot(
      {
        id: `${sourceId}-titik`,
        type: "circle",
        source: sourceId,
        layout: { visibility: visible ? "visible" : "none" },
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": warnaTitik,
          "circle-radius": 5,
          "circle-stroke-width": 1.5,
          "circle-stroke-color": tema.tepiTitik,
        },
      },
      "top",
      useSlots
    )
  )
}

function tambahLayerPelanggan(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  tema: TemaLayerPeta,
  useSlots: boolean
) {
  tambahLayerTitikTerkelompok({
    map,
    sourceId: "pelanggan",
    data,
    visible,
    warnaCluster: tema.aksen,
    warnaTitik: ekspresiWarnaPelanggan(tema),
    tema,
    useSlots,
  })
}

function tambahLayerPotensi(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  tema: TemaLayerPeta,
  useSlots: boolean
) {
  tambahLayerTitikTerkelompok({
    map,
    sourceId: "potensi",
    data,
    visible,
    warnaCluster: tema.potensi,
    warnaTitik: tema.potensi,
    tema,
    useSlots,
  })
}

function tambahLayerPengaduan(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  tema: TemaLayerPeta,
  useSlots: boolean
) {
  tambahLayerTitikTerkelompok({
    map,
    sourceId: "pengaduan",
    data,
    visible,
    warnaCluster: tema.aduan,
    warnaTitik: [
      "case",
      ["in", ["get", "status"], ["literal", ["SELESAI", "DITOLAK", "DITUTUP"]]],
      tema.aduanSelesai,
      tema.aduan,
    ] as maplibregl.ExpressionSpecification,
    tema,
    useSlots,
  })
}

function tambahLayerEksPelanggan(
  map: maplibregl.Map,
  data: FC,
  visible: boolean,
  tema: TemaLayerPeta,
  useSlots: boolean
) {
  tambahLayerTitikTerkelompok({
    map,
    sourceId: "eks-pelanggan",
    data,
    visible,
    warnaCluster: tema.eksPelanggan,
    warnaTitik: tema.eksPelanggan,
    tema,
    useSlots,
  })
}

export function tambahLayerPeta({
  map,
  kecamatan,
  kelurahan,
  rute,
  pipa,
  sumberAir,
  pelanggan,
  potensi,
  eksPelanggan,
  pengaduan,
  visibilitas,
  tema,
  useSlots = true,
}: {
  map: maplibregl.Map
  kecamatan: FC
  kelurahan: FC
  rute: FC
  pipa: FC
  sumberAir: FC
  pelanggan: FC
  potensi: FC
  eksPelanggan: FC
  pengaduan: FC
  visibilitas: VisibilitasLayer
  tema: TemaLayerPeta
  useSlots?: boolean
}) {
  tambahLayerKecamatan(map, kecamatan, visibilitas.kecamatan, tema, useSlots)
  tambahLayerKelurahan(map, kelurahan, visibilitas.kelurahan, tema, useSlots)
  tambahLayerRute(map, rute, visibilitas.rute, useSlots)
  tambahLayerPipa(map, pipa, visibilitas.pipa, tema, useSlots)
  tambahLayerSumberAir(map, sumberAir, visibilitas.sumberAir, tema, useSlots)
  tambahLayerPelanggan(map, pelanggan, visibilitas.pelanggan, tema, useSlots)
  tambahLayerPotensi(map, potensi, visibilitas.potensi, tema, useSlots)
  tambahLayerEksPelanggan(map, eksPelanggan, visibilitas.eksPelanggan, tema, useSlots)
  tambahLayerPengaduan(map, pengaduan, visibilitas.pengaduan, tema, useSlots)
}

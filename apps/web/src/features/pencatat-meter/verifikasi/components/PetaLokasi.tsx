"use client";

// features/dashboard/verifikasi/components/PetaLokasi.tsx — peta mini lokasi
// rumah pelanggan di panel verifikasi. MapLibre + raster OSM (tanpa API key;
// untuk traffic produksi tinggi ganti penyedia tile sendiri).
//
// `langsung` = tanpa pelipat sendiri. Dipakai di dalam Seksi "Lokasi" yang
// sudah bisa dilipat — dua lapis pelipat bertumpuk hanya menambah satu klik.
// Isi Seksi yang tertutup tidak dirender, jadi peta baru dibuat saat dibuka.
//
// Sumber koordinat: Pelanggan.geoLat/geoLong (Float biasa).
import * as React from "react";
import type { Map as MapboxMap } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  applyMapboxStandardConfig,
  easeCameraForViewMode,
  getMapbox,
  MAPBOX_ACCESS_TOKEN,
  MAPBOX_SATELLITE_STYLE,
  MAPBOX_STANDARD_STYLE,
  mapboxRasterTileUrl,
  type MapViewMode,
} from "@/lib/mapbox";
import { MapViewModeSwitcher } from "@/components/map/MapViewModeSwitcher";
import {
  ArrowDown01Icon,
  Location01Icon,
} from "@/components/icons/ikon-lucide";
import { HugeiconsIcon } from "@/components/icons/IconRenderer";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { KELAS_JUDUL_PANEL } from "../lib/tema-verifikasi";

function PetaMini({ lat, lng }: { lat: number; lng: number }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<MapboxMap | null>(null);
  const [mapViewMode, setMapViewMode] = React.useState<MapViewMode>("2d");
  const activeStyleRef = React.useRef<"standard" | "satellite">("standard");

  React.useEffect(() => {
    if (!containerRef.current) return;

    const mapboxgl = getMapbox();
    const map = new mapboxgl.Map({
      container: containerRef.current,
      center: [lng, lat],
      zoom: 15,
      attributionControl: false,
      style: MAPBOX_ACCESS_TOKEN
        ? MAPBOX_STANDARD_STYLE
        : {
            version: 8,
            sources: {
              osm: {
                type: "raster",
                tiles: [mapboxRasterTileUrl("streets-v12")],
                tileSize: 256,
                attribution: "© OpenStreetMap contributors",
              },
            },
            layers: [{ id: "osm", type: "raster", source: "osm" }],
          },
    });
    new mapboxgl.Marker({ color: "var(--primary)" })
      .setLngLat([lng, lat])
      .addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [lat, lng]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyMode = () => {
      map.resize();
      if (mapViewMode !== "satellite") {
        applyMapboxStandardConfig(map, {
          isDark: document.documentElement.classList.contains("dark"),
          show3d: mapViewMode === "3d",
        });
      }
      easeCameraForViewMode(map, mapViewMode);
    };

    if (MAPBOX_ACCESS_TOKEN) {
      const nextKey = mapViewMode === "satellite" ? "satellite" : "standard";
      const targetStyle =
        nextKey === "satellite"
          ? MAPBOX_SATELLITE_STYLE
          : MAPBOX_STANDARD_STYLE;

      if (activeStyleRef.current !== nextKey) {
        activeStyleRef.current = nextKey;
        map.once("style.load", applyMode);
        map.setStyle(targetStyle);
        return;
      }
    }

    if (map.isStyleLoaded()) {
      applyMode();
    }
  }, [mapViewMode]);

  return (
    <div className="relative h-36 w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />
      <MapViewModeSwitcher
        value={mapViewMode}
        onChange={setMapViewMode}
        compact
        className="absolute top-2 left-2 z-10"
      />
    </div>
  );
}

function TautanPetaPenuh({ lat, lng }: { lat: number; lng: number }) {
  return (
    <a
      href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`}
      target="_blank"
      rel="noreferrer"
      className="mt-1.5 inline-block text-label-12 font-medium text-(--verif-info) underline-offset-4 hover:underline"
    >
      Buka di peta penuh ↗
    </a>
  );
}

export function PetaLokasi({
  lat,
  lng,
  langsung = false,
}: {
  lat: number | null | undefined;
  lng: number | null | undefined;
  /** true = tampilkan peta langsung tanpa pelipat sendiri. */
  langsung?: boolean;
}) {
  // ~46168.x = placeholder Excel date serial di data legacy — anggap "tidak ada koordinat".
  const valid =
    typeof lat === "number" &&
    typeof lng === "number" &&
    lat >= -11 &&
    lat <= 6 &&
    lng >= 95 &&
    lng <= 141;

  if (!valid) {
    return (
      <div className="flex items-center gap-2.5 py-1">
        <HugeiconsIcon
          icon={Location01Icon}
          strokeWidth={2}
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
        <p className="text-copy-13 text-muted-foreground">
          Koordinat rumah pelanggan belum tersedia.
        </p>
      </div>
    );
  }

  if (langsung) {
    return (
      <div>
        <PetaMini lat={lat} lng={lng} />
        <TautanPetaPenuh lat={lat} lng={lng} />
      </div>
    );
  }

  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-left transition-colors hover:bg-accent">
        <span
          className={`inline-flex items-center gap-2 font-medium text-foreground ${KELAS_JUDUL_PANEL}`}
        >
          <HugeiconsIcon
            icon={Location01Icon}
            strokeWidth={2}
            className="size-3.5 text-(--verif-info)"
            aria-hidden
          />
          Lokasi rumah pelanggan
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          strokeWidth={2}
          className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        {/* Peta baru dibuat saat dibuka (Collapsible unmount saat tertutup). */}
        <PetaMini lat={lat} lng={lng} />
        <TautanPetaPenuh lat={lat} lng={lng} />
      </CollapsibleContent>
    </Collapsible>
  );
}

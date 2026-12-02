'use client';

import * as React from 'react';
import type { Map as MapboxMap } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  applyMapboxStandardConfig,
  easeCameraForViewMode,
  getMapbox,
  MAPBOX_ACCESS_TOKEN,
  MAPBOX_SATELLITE_STYLE,
  MAPBOX_STANDARD_STYLE,
  mapboxRasterTileUrl,
  type MapViewMode,
} from '@/lib/mapbox';
import { MapViewModeSwitcher } from '@/components/map/MapViewModeSwitcher';
import {
  Plus,
  Minus,
  Crosshair,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const DEFAULT_BANDUNG: [number, number] = [107.60981, -6.914744];

// ~0.000018 derajat ≈ 2 meter di ekuator (Bandung ~6.9° LS)
const STEP_2M = 0.000018;

export interface PetaPinpointGpsHandle {
  nudge: (dLat: number, dLng: number) => void;
}

export interface PetaPinpointGpsProps {
  lat: number | null;
  lng: number | null;
  accuracy?: number | null;
  onChange: (lat: number, lng: number) => void;
  onRecenterGps?: () => void;
  /** Kelas tinggi kustom untuk kanvas peta (mis. h-full di mode mobile app atau h-[420px] di dialog desktop) */
  mapHeightClassName?: string;
}

export const PetaPinpointGps = React.forwardRef<
  PetaPinpointGpsHandle,
  PetaPinpointGpsProps
>(function PetaPinpointGps(
  {
    lat,
    lng,
    accuracy,
    onChange,
    onRecenterGps,
    mapHeightClassName = 'h-72 sm:h-[380px]',
  },
  ref
) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<MapboxMap | null>(null);
  const isInternalMoveRef = React.useRef(false);
  const onChangeRef = React.useRef(onChange);

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const [mapViewMode, setMapViewMode] = React.useState<MapViewMode>('satellite');
  const activeStyleRef = React.useRef<'standard' | 'satellite'>('satellite');

  const validCoord =
    lat !== null &&
    lng !== null &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const initialCenter: [number, number] = validCoord
    ? [lng!, lat!]
    : DEFAULT_BANDUNG;

  // Inisialisasi Mapbox
  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const mapboxgl = getMapbox();
    const map = new mapboxgl.Map({
      container: containerRef.current,
      center: initialCenter,
      zoom: validCoord ? 18.5 : 13.5,
      maxZoom: 19.5,
      minZoom: 10,
      attributionControl: false,
      style: MAPBOX_ACCESS_TOKEN
        ? MAPBOX_SATELLITE_STYLE
        : {
            version: 8,
            sources: {
              satellite: {
                type: 'raster',
                tiles: [mapboxRasterTileUrl('satellite-streets-v12')],
                tileSize: 256,
                maxzoom: 19,
              },
              osm: {
                type: 'raster',
                tiles: [mapboxRasterTileUrl('streets-v12')],
                tileSize: 256,
                maxzoom: 19,
              },
            },
            layers: [
              {
                id: 'satellite-layer',
                type: 'raster',
                source: 'satellite',
                paint: {
                  'raster-fade-duration': 0,
                  'raster-resampling': 'linear',
                },
                layout: { visibility: 'visible' },
              },
              {
                id: 'osm-layer',
                type: 'raster',
                source: 'osm',
                paint: {
                  'raster-fade-duration': 0,
                  'raster-resampling': 'linear',
                },
                layout: { visibility: 'none' },
              },
            ],
          },
    });

    mapRef.current = map;

    const observer = new ResizeObserver(() => {
      map.resize();
    });
    observer.observe(containerRef.current);

    // Saat peta digeser oleh pengguna, ambil koordinat titik tengah (Center Reticle)
    map.on('moveend', () => {
      if (isInternalMoveRef.current) {
        isInternalMoveRef.current = false;
        return;
      }
      const center = map.getCenter();
      onChangeRef.current(
        Number(center.lat.toFixed(7)),
        Number(center.lng.toFixed(7))
      );
    });

    // Klik di titik mana pun pada peta akan memindahkan sasaran ke titik tersebut
    map.on('click', (e) => {
      map.easeTo({
        center: [e.lngLat.lng, e.lngLat.lat],
        duration: 250,
      });
    });

    // Abaikan error missing tile 404 agar tidak memunculkan popup error ke UI
    map.on('error', (e) => {
      if (
        e.error?.message?.includes('404') ||
        (e as any).status === 404 ||
        e.error?.message?.includes('Ajax error')
      ) {
        return;
      }
    });

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronisasi ketika koordinat berubah dari luar (misal: hasil GPS averaging / input teks / nudge / paste)
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !validCoord) return;

    const current = map.getCenter();
    const diffLat = Math.abs(current.lat - lat!);
    const diffLng = Math.abs(current.lng - lng!);

    // Hanya pindahkan kamera jika selisih > ~0.3 meter
    if (diffLat > 0.000003 || diffLng > 0.000003) {
      isInternalMoveRef.current = true;
      map.easeTo({
        center: [lng!, lat!],
        zoom: Math.max(map.getZoom(), 18.5),
        duration: 350,
      });
    }
  }, [lat, lng, validCoord]);

  // Ganti mode peta: 2D / 3D / Satelit
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const isSat = mapViewMode === 'satellite';
    const applyMode = () => {
      map.resize();
      if (!isSat) {
        applyMapboxStandardConfig(map, {
          isDark: document.documentElement.classList.contains('dark'),
          show3d: mapViewMode === '3d',
        });
      }
      easeCameraForViewMode(map, mapViewMode);
    };

    if (MAPBOX_ACCESS_TOKEN) {
      const nextKey = isSat ? 'satellite' : 'standard';
      const targetStyle = isSat ? MAPBOX_SATELLITE_STYLE : MAPBOX_STANDARD_STYLE;
      if (activeStyleRef.current !== nextKey) {
        activeStyleRef.current = nextKey;
        map.once('style.load', applyMode);
        map.setStyle(targetStyle);
        return;
      }
      if (map.isStyleLoaded()) {
        applyMode();
      }
      return;
    }

    if (!map.isStyleLoaded()) return;
    if (map.getLayer('satellite-layer')) {
      map.setLayoutProperty('satellite-layer', 'visibility', isSat ? 'visible' : 'none');
    }
    if (map.getLayer('osm-layer')) {
      map.setLayoutProperty('osm-layer', 'visibility', !isSat ? 'visible' : 'none');
    }
    easeCameraForViewMode(map, mapViewMode);
  }, [mapViewMode]);

  // Geser mikro (Micro-Nudge ±2 meter)
  const handleNudge = (dLat: number, dLng: number) => {
    const baseLat = validCoord ? lat! : DEFAULT_BANDUNG[1];
    const baseLng = validCoord ? lng! : DEFAULT_BANDUNG[0];
    const nextLat = Number((baseLat + dLat).toFixed(7));
    const nextLng = Number((baseLng + dLng).toFixed(7));
    onChange(nextLat, nextLng);
  };

  React.useImperativeHandle(ref, () => ({
    nudge: handleNudge,
  }));

  return (
    <div className="flex flex-col gap-2 h-full">
      {/* Kanvas Peta dengan Target Crosshair di Tengah */}
      <div
        className={cn(
          'relative w-full rounded-lg border border-border overflow-hidden bg-(--ds-gray-100)',
          mapHeightClassName
        )}
      >
        <div ref={containerRef} className="h-full w-full" />

        {/* Center Crosshair / Pin Reticle Tetap di Tengah Layar */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          {/* Lingkaran estimasi radius akurasi */}
          <div
            className={cn(
              'rounded-full border transition-all duration-300 flex items-center justify-center',
              accuracy && accuracy <= 8
                ? 'size-12 border-(--ds-green-600)/70 bg-(--ds-green-500)/15'
                : accuracy && accuracy <= 20
                ? 'size-16 border-(--ds-amber-600)/70 bg-(--ds-amber-500)/15'
                : 'size-14 border-(--ds-blue-600)/70 bg-(--ds-blue-500)/15'
            )}
          />
          {/* Pin & Titik Sasaran */}
          <div className="absolute flex flex-col items-center -translate-y-3">
            <div
              className={cn(
                'px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold shadow-sm whitespace-nowrap mb-0.5 flex items-center gap-1',
                accuracy && accuracy <= 8
                  ? 'bg-emerald-600 text-white'
                  : accuracy && accuracy <= 20
                  ? 'bg-amber-600 text-white'
                  : 'bg-foreground text-background'
              )}
            >
              {accuracy !== null ? (
                <span>Akurasi ±{accuracy}m</span>
              ) : (
                <span>Titik Meter</span>
              )}
            </div>
            <div className="size-3.5 rounded-full border-2 border-white shadow-md bg-(--ds-blue-700)" />
            <div className="w-0.5 h-2 bg-white shadow-xs" />
          </div>
          {/* Titik pusat persis di koordinat */}
          <div className="absolute size-1.5 rounded-full bg-white ring-2 ring-(--ds-blue-700)" />
        </div>

        {/* Switcher Mode Peta: 2D / 3D / Satelit */}
        <MapViewModeSwitcher
          value={mapViewMode}
          onChange={setMapViewMode}
          className="absolute top-2.5 left-2.5 z-10"
        />

        {/* Tombol Zoom & Tengah di Kanan Atas */}
        <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1 rounded-md border border-border bg-card/95 p-1 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 200 })}
            className="size-7 rounded flex items-center justify-center text-foreground hover:bg-(--ds-gray-100) cursor-pointer"
            title="Perbesar Peta"
          >
            <Plus className="size-3.5" />
          </button>
          <div className="h-px w-full bg-border" />
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 200 })}
            className="size-7 rounded flex items-center justify-center text-foreground hover:bg-(--ds-gray-100) cursor-pointer"
            title="Perkecil Peta"
          >
            <Minus className="size-3.5" />
          </button>
          {onRecenterGps && (
            <>
              <div className="h-px w-full bg-border" />
              <button
                type="button"
                onClick={onRecenterGps}
                className="size-7 rounded flex items-center justify-center text-(--ds-blue-700) hover:bg-(--ds-blue-100) cursor-pointer"
                title="Pusatkan ke GPS Perangkat"
              >
                <Crosshair className="size-3.5" />
              </button>
            </>
          )}
          <div className="h-px w-full bg-border" />
          <button
            type="button"
            onClick={() => {
              isInternalMoveRef.current = true;
              mapRef.current?.easeTo({
                center: DEFAULT_BANDUNG,
                zoom: 18.5,
                duration: 350,
              });
              onChangeRef.current(DEFAULT_BANDUNG[1], DEFAULT_BANDUNG[0]);
              toast.info('Peta dipusatkan kembali ke Bandung (Jawa Barat)');
            }}
            className="size-7 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-(--ds-gray-100) cursor-pointer"
            title="Reset Peta ke Bandung"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>

        {/* Info Koordinat Aktif di Kiri Bawah */}
        <div className="pointer-events-none absolute bottom-2 left-2 z-10 hidden sm:flex items-center gap-1.5 rounded bg-black/75 px-2 py-0.5 text-[10px] font-mono text-white backdrop-blur-xs">
          <span>{validCoord ? `${lat?.toFixed(6)}, ${lng?.toFixed(6)}` : `${DEFAULT_BANDUNG[1]}, ${DEFAULT_BANDUNG[0]}`}</span>
        </div>
      </div>

      {/* Panel Kontrol Geser Mikro (±2m) */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-(--ds-gray-100) px-3 py-1.5 shrink-0">
        <div className="flex items-center gap-1.5 text-copy-12 text-muted-foreground">
          <span className="text-foreground font-medium">Geser Mikro (±2m):</span>
          <span className="hidden sm:inline text-[11px]">(Presisi Titik Meter)</span>
        </div>

        <div className="grid grid-cols-4 gap-1">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => handleNudge(0, -STEP_2M)}
            title="Geser Barat 2 meter"
            className="h-7 px-2.5 bg-card justify-center font-medium"
          >
            <ChevronLeft className="size-3.5" />
            <span>Barat</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => handleNudge(STEP_2M, 0)}
            title="Geser Utara 2 meter"
            className="h-7 px-2.5 bg-card justify-center font-medium"
          >
            <ChevronUp className="size-3.5" />
            <span>Utara</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => handleNudge(-STEP_2M, 0)}
            title="Geser Selatan 2 meter"
            className="h-7 px-2.5 bg-card justify-center font-medium"
          >
            <ChevronDown className="size-3.5" />
            <span>Selatan</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => handleNudge(0, STEP_2M)}
            title="Geser Timur 2 meter"
            className="h-7 px-2.5 bg-card justify-center font-medium"
          >
            <span>Timur</span>
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
});

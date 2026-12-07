## Error Type
Build Error

## Error Message
Module not found: Can't resolve 'mapbox-gl'

## Build Output
./apps/web/src/lib/mapbox.ts:1:1
Error: Module not found: Can't resolve 'mapbox-gl'
> 1 | import mapboxgl, {
    | ^^^^^^^^^^^^^^^^^
> 2 |   type Map as MapboxMap,
    | ^^^^^^^^^^^^^^^^^^^^^^^^
> 3 |   type StyleSpecification,
    | ^^^^^^^^^^^^^^^^^^^^^^^^^^
> 4 | } from "mapbox-gl"
    | ^^^^^^^^^^^^^^^^^^
  5 |
  6 | export type MapViewMode = "2d" | "3d" | "satellite"
  7 |

Import traces:
  Client Component Browser:
    ./apps/web/src/lib/mapbox.ts [Client Component Browser]
    ./apps/web/src/features/public/components/PemilihLokasiPeta.tsx [Client Component Browser]
    ./apps/web/src/features/public/components/PemilihLokasiPeta.tsx [Server Component]
    ./apps/web/src/features/public/index.ts [Server Component]
    ./apps/web/src/app/(public)/cek-tagihan/page.tsx [Server Component]

  Client Component SSR:
    ./apps/web/src/lib/mapbox.ts [Client Component SSR]
    ./apps/web/src/features/public/components/PemilihLokasiPeta.tsx [Client Component SSR]
    ./apps/web/src/features/public/components/PemilihLokasiPeta.tsx [Server Component]
    ./apps/web/src/features/public/index.ts [Server Component]
    ./apps/web/src/app/(public)/cek-tagihan/page.tsx [Server Component]

https://nextjs.org/docs/messages/module-not-found

Next.js version: 16.4.5 (Turbopack)

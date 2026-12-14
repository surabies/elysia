// Service Worker PWA PERUMDA Tirtawening Kota Bandung

// 1. DI LINGKUNGAN DEVELOPMENT / LOCALHOST:
// Matikan Service Worker secara mutlak, hapus seluruh cache, dan unregister diri sendiri
// agar tidak pernah mencegat request JS/HTML atau menyajikan file kadaluarsa.
if (
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1' ||
  self.location.hostname === '0.0.0.0'
) {
  self.addEventListener('install', () => {
    self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.claim())
    );
  });

  self.addEventListener('fetch', () => {
    return;
  });
} else {
  // 2. DI LINGKUNGAN PRODUCTION:
  const CACHE_NAME = 'tirtawening-pwa-v4';

  const STATIC_ASSETS = [
    '/offline',
    '/manifest.webmanifest',
    '/favicon/favicon.svg',
    '/favicon-32x32.png',
    '/apple-touch-icon.png',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/icon-maskable-192.png',
    '/icons/icon-maskable-512.png',
    '/logo.png',
  ];

  self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  self.addEventListener('install', (event) => {
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        await Promise.allSettled(
          STATIC_ASSETS.map((asset) => cache.add(asset))
        );
      })
    );
    self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
    );
    self.clients.claim();
  });

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);

    // Hanya tangani GET pada origin aplikasi sendiri
    if (request.method !== 'GET' || url.origin !== self.location.origin) {
      return;
    }

    // Jangan pernah intercept endpoint API, RSC flight payload, atau bundel internal Next.js
    if (
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/_next/') ||
      request.headers.get('RSC') === '1'
    ) {
      return;
    }

    // Navigasi HTML: Network-first dengan fallback cache halaman atau /offline
    if (request.mode === 'navigate') {
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const responseClone = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseClone);
              });
            }
            return response;
          })
          .catch(async () => {
            const cachedResponse = await caches.match(request);
            if (cachedResponse) {
              return cachedResponse;
            }
            const offlineFallback = await caches.match('/offline');
            if (offlineFallback) {
              return offlineFallback;
            }
            return new Response(
              'Koneksi internet terputus. Silakan periksa jaringan Anda.',
              {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              }
            );
          })
      );
      return;
    }

    // Aset Statis Same-Origin (Icon, Logo, Font lokal): Stale-While-Revalidate ringan
    if (request.destination === 'image' || request.destination === 'font') {
      event.respondWith(
        caches.match(request).then((cachedResponse) => {
          const networkFetch = fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                const responseClone = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => {
                  cache.put(request, responseClone);
                });
              }
              return networkResponse;
            })
            .catch(() => cachedResponse);

          return cachedResponse || networkFetch;
        })
      );
    }
  });
}

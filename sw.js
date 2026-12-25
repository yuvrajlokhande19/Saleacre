const CACHE_NAME = 'saleacre-static-v3.4.0';
const SHELL_ASSETS = [
  './',
  './index.html',
  './legal.html',
  './admin/',
  './admin/index.html',
  './404.html',
  './manifest.webmanifest',
  './assets/brand/saleacre-mark.webp',
  './assets/brand/saleacre-logo.webp',
  './src/config/app.config.js?v=3.1.0',
  './src/i18n/translations.js?v=3.1.0',
  './src/services/validation.service.js?v=3.1.0',
  './src/services/cache.service.js?v=3.1.0',
  './src/services/supabase.service.js?v=3.1.2',
  './src/services/property.service.js?v=3.4.0',
  './src/services/map.service.js?v=3.4.0',
  './src/services/search.service.js?v=3.1.0',
  './src/services/catalog.service.js?v=3.4.0',
  './src/services/landmarks.service.js?v=3.2.0',
  './src/services/logger.service.js?v=3.3.0',
  './src/services/layout3d.service.js?v=3.4.0',
  './src/services/three.service.js?v=3.1.0',
  './src/controllers/main.controller.js?v=3.4.0',
  './src/controllers/explore.controller.js?v=3.4.0',
  './src/controllers/map.controller.js?v=3.1.1',
  './src/controllers/sell.controller.js?v=3.4.0',
  './src/controllers/auth.controller.js?v=3.1.0',
  './src/controllers/admin.controller.js?v=3.4.0',
  './src/app.module.js?v=3.4.0'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.hostname.endsWith('.supabase.co')) return;

  event.respondWith(
    fetch(event.request)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && url.origin === self.location.origin) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkRes;
      })
      .catch(() => caches.match(event.request))
  );
});

const CACHE_NAME = 'saleacre-static-v2.0.2';
const SHELL_ASSETS = [
  './',
  './index.html',
  './404.html',
  './manifest.webmanifest',
  './assets/brand/saleacre-mark.webp',
  './assets/brand/saleacre-logo.webp',
  './src/config/app.config.js?v=2.0.1',
  './src/i18n/translations.js?v=2.0.1',
  './src/services/validation.service.js?v=2.0.1',
  './src/services/cache.service.js?v=2.0.1',
  './src/services/supabase.service.js?v=2.0.1',
  './src/services/property.service.js?v=2.0.1',
  './src/services/map.service.js?v=2.0.1',
  './src/services/three.service.js?v=2.0.1',
  './src/controllers/main.controller.js?v=2.0.1',
  './src/controllers/explore.controller.js?v=2.0.1',
  './src/controllers/map.controller.js?v=2.0.1',
  './src/controllers/sell.controller.js?v=2.0.1',
  './src/controllers/auth.controller.js?v=2.0.1',
  './src/controllers/admin.controller.js?v=2.0.1',
  './src/app.module.js?v=2.0.1'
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

  // Never intercept Supabase API / Edge Function tile-proxy / auth requests
  if (url.hostname.endsWith('.supabase.co')) return;

  // Network-first for HTML and app scripts so cache reloads always pick up fresh code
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

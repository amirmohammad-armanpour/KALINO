
'use strict';

// نسخه کش برنامه
const CACHE_NAME = 'kalino-pwa-v1';

// فایل‌های اصلی برنامه
const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// نصب Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(
          APP_FILES.map(file =>
            new Request(
              new URL(file, self.registration.scope).href,
              { cache: 'reload' }
            )
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

// فعال‌سازی و پاک‌سازی کش‌های قدیمی
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter(name =>
              name.startsWith('kalino-pwa-') &&
              name !== CACHE_NAME
            )
            .map(name => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// مدیریت درخواست‌ها
self.addEventListener('fetch', (event) => {
  const request = event.request;

  // فقط درخواست‌های GET
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // عدم مدیریت درخواست‌های خارجی
  if (url.origin !== self.location.origin) return;

  // محدود کردن عملکرد به پوشه برنامه
  if (!url.href.startsWith(self.registration.scope)) return;

  // مدیریت صفحات HTML
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME).then(cache => {
              cache.put(
                new URL('./index.html', self.registration.scope).href,
                copy
              );
            });
          }

          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);

          return (
            await cache.match(
              new URL('./index.html', self.registration.scope).href
            )
          ) || Response.error();
        })
    );

    return;
  }

  // مدیریت فایل‌های ثابت محلی
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(request).then((response) => {
          if (
            response &&
            response.ok &&
            response.type === 'basic'
          ) {
            const copy = response.clone();

            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, copy);
            });
          }

          return response;
        });
      })
  );
});

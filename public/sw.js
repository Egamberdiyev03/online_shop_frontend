/*
 * Angular service worker ustiga yupqa qobiq.
 * Sahifani na tarmoqdan, na keshdan ochib bo'lsa, bo'sh ekran o'rniga offline.html ko'rsatiladi.
 * Qolgan hamma narsa (kesh, yangilanish) ngsw-worker.js zimmasida.
 */
const OFFLINE_CACHE = 'offline-page-v1';
const OFFLINE_URL = new URL('offline.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE).then(cache => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
  );
});

// ngsw-worker.js dan oldin ro'yxatdan o'tishi shart: uning javobini shu yerda o'rab olamiz
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;

  const respondWith = event.respondWith.bind(event);
  const offlinePage = async fallback => (await caches.match(OFFLINE_URL)) || fallback || Response.error();

  event.respondWith = response =>
    respondWith(
      Promise.resolve(response).then(
        // Tarmoq ham, kesh ham bo'lmasa ngsw 504 qaytaradi
        res => (res.status === 504 ? offlinePage(res) : res),
        () => offlinePage()
      )
    );
});

importScripts('./ngsw-worker.js');

// Service Worker - מאפשר עבודה offline מלאה
// כל הקבצים נשמרים בקאש בביקור הראשון (כולל תמונות התמרורים)

// bump this when signs.js or the signs/ folder contents change
// כדי שהדפדפנים יראו את הנתונים החדשים במקום ה-cache הישן.
const CACHE_NAME = 'tamrurim-v4-publictransport';
const CORE_ASSETS = [
  './',
  './index.html',
  './signs.js',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

// התקנה - מטעין את כל הקבצים לקאש
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

// הפעלה - מנקה קאשים ישנים
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    ))
  );
  self.clients.claim();
});

// אסטרטגיה: קאש קודם, רשת אחרי
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // טפל רק בבקשות מאותו origin
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((networkResp) => {
        if (networkResp && networkResp.status === 200) {
          const respClone = networkResp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, respClone));
        }
        return networkResp;
      }).catch(() => cached);
    })
  );
});

// Çevrimdışı çalışma: önce önbellekten ver, arka planda ağdan tazele.
// Dosyaları değiştirince CACHE sürümünü artırmak eski önbelleği temizler.
const CACHE = 'tp-v2';
const ASSETS = ['./', 'index.html', 'style.css', 'app.js', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const network = fetch(request)
    .then(async (res) => {
      if (res.ok) {
        const copy = res.clone();
        await (await caches.open(CACHE)).put(request, copy);
      }
      return res;
    })
    .catch(() => null);
  event.waitUntil(network);

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) =>
      cached ||
      network.then((res) => res || (request.mode === 'navigate' ? caches.match('index.html') : Response.error())),
    ),
  );
});

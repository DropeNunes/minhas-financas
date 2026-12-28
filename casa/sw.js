// Mudou algum arquivo desta pasta ou o ../css/app.css? Aumente o número do CACHE para o iPhone baixar a versão nova.
const CACHE = 'gastos-casa-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'casa.js', '../css/app.css', '../icons/apple-touch-icon.png', '../icons/icon-192.png', '../icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('gastos-casa-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(e.request.mode === 'navigate' ? 'index.html' : e.request) || fetch(e.request);
  })());
});

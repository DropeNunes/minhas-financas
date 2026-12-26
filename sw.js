// Mantém o app abrindo sem internet. Só guarda os arquivos do app (nunca a resposta da API do GitHub).
const CACHE = 'minhas-financas-v7';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/ajustes.js', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
    const cached = await cache.match(key);
    const net = fetch(e.request).then((r) => { if (r.ok) cache.put(key, r.clone()); return r; });
    if (cached) { e.waitUntil(net.catch(() => {})); return cached; }
    return net;
  })());
});

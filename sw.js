// Mudou qualquer arquivo do app? Aumente o número do CACHE: é ele que faz o iPhone baixar a versão nova.
// Mantém o app abrindo sem internet. Só guarda os arquivos do app (nunca a resposta da API do GitHub).
const CACHE = 'minhas-financas-v23';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/ajustes.js', 'js/analise.js', 'js/avisos.js', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('minhas-financas-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith(new URL('casa/', self.registration.scope).pathname)) return; // outro app, com o próprio sw.js
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
    const cached = await cache.match(key);
    return cached || fetch(e.request);
  })());
});
// Notificações: mostra o que chegou e, no toque, abre a aba indicada.
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || 'Minhas Finanças', { body: m.body || '', icon: 'icons/icon-192.png', tag: 'resumo', data: { tab: m.tab } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const tab = e.notification.data?.tab;
  e.waitUntil((async () => {
    const casa = new URL('casa/', self.registration.scope).href;
    const c = (await self.clients.matchAll({ type: 'window' })).find((x) => !x.url.startsWith(casa));
    if (c) { await c.focus(); return c.postMessage({ tab }); }
    return self.clients.openWindow(tab ? `./?tab=${tab}` : './');
  })());
});

// Service worker do CallZinha: deixa o app instalável e abrir rápido.
// Estratégia: rede primeiro (você sempre recebe a versão nova quando está online); cache só como reserva.
// Só mexe em arquivos do próprio site: filtro de ruído, fontes e a sinalização passam direto, sem cache.
const CACHE = 'callzinha-v2';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('callzinha-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/ia/')) return;   // filtro forte (~12 MB): o próprio app guarda no cache dele
  if (url.pathname.includes('/analise/')) return;   // analisador de xadrez: tem o próprio sw.js, que guarda tudo para abrir sem internet
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./') : Response.error())))
  );
});

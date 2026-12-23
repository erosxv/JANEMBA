// Guarda o analisador inteiro neste aparelho, inclusive o Stockfish, para abrir e analisar sem internet.
// O nome da versão sai do conteúdo dos arquivos e é gravado pelo "npm run build:web": é ele que avisa os aparelhos de que há coisa nova.
const VERSAO = 'analise-xadrez-41321b7380';
const MOTOR = ['motor/stockfish-19-lite-single.js', 'motor/stockfish-19-lite-single.wasm'];
const ARQUIVOS = ['./', 'estilo.css', 'visual.css', 'app.js', 'visual.js', 'aberturas.js', 'banco.js', 'classifica.js', 'grafico.js', 'motor.js', 'pgn.js', 'regras.js', 'tabuleiro.js', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'motor/Copying.txt', 'motor/LEIA-ME.txt'];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const novo = await caches.open(VERSAO);
  await Promise.all([...ARQUIVOS, ...MOTOR].map(async (a) => {
    // o Stockfish é o arquivo grande: se já está guardado de uma versão anterior, não baixa de novo
    let r = MOTOR.includes(a) ? await caches.match(new URL(a, self.registration.scope).href) : null;
    if (!r) { r = await fetch(new Request(a, { cache: 'reload' })); if (!r.ok) throw new Error('Não baixou: ' + a); }
    await novo.put(a, r);
  }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('analise-xadrez-') && n !== VERSAO) await caches.delete(n);   // só mexe no que é do analisador
  await self.clients.claim();
})()));

// Primeiro o que está guardado; só vai à rede se faltar alguma coisa
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSAO);
    return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('./'))) || fetch(e.request);
  })());
});

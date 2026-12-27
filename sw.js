// Deixa o aplicativo abrir sem internet. A cada mudança em qualquer arquivo, troque o número em V:
// é isso que faz o celular baixar a versão nova.
const V = 'relatorio-v10', A = ['./', 'index.html', 'calc.js', 'xlsx.js', 'trava.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png', ...['barlow-latin-400', 'barlow-latin-600', 'barlow-condensed-latin-600', 'barlow-condensed-latin-700'].map(f => `fonts/${f}-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(A.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('relatorio-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});

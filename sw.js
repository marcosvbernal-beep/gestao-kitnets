/* Guarda o programa no celular para abrir sem o PC (só funciona em endereço https). Não guarda dados, só o código da tela. */
const CACHE = 'gk-shell-v1';
const ARQS = ['./', 'index.html', 'estilo.css', 'manifest.json', 'icone-192.png', 'icone-512.png',
  'js/merge.js', 'js/modelo.js', 'js/app.js', 'js/cobrancas.js', 'js/docs.js', 'js/contratos.js', 'js/contas.js', 'js/extras.js', 'js/mes.js', 'js/pix.js', 'js/financeiro.js', 'js/gestao.js', 'js/apk.js', 'js/busca.js', 'js/rotina.js', 'js/sync.js', 'js/pc.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // primeiro tenta a rede (para receber atualizações); se o PC não responder em 1s, usa a cópia guardada
  e.respondWith(new Promise(resolve => {
    let fim = false;
    const cache = () => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('index.html'));
    const t = setTimeout(() => { if (!fim) cache().then(x => { if (x && !fim) { fim = true; resolve(x); } }); }, 3000);
    fetch(r).then(resp => {
      if (fim) return; fim = true; clearTimeout(t);
      if (resp && resp.ok) { const c = resp.clone(); caches.open(CACHE).then(ca => ca.put(r, c)); }
      resolve(resp);
    }).catch(() => { if (fim) return; clearTimeout(t); cache().then(x => { fim = true; resolve(x || Response.error()); }); });
  }));
});

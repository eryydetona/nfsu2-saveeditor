// NFSU2 Save Editor — service worker
// Bump CACHE_NAME when you want to force-clear old caches on all clients.
const CACHE_NAME = 'nfsu2-save-editor-pt-br-garagem-31';

const PRECACHE = [
  './',
  './index.html',
  './css/style.css',
  './css/landing.css',
  './js/app.bundle.min.js',
  './js/plataformas.js',
  './js/idioma.js',
  './js/boas-vindas.js',
  './js/idiomas/ui-1.js',
  './js/idiomas/ui-2.js',
  './js/idiomas/ui-3.js',
  './js/idiomas/ui-4.js',
  './js/idiomas/guia-a.js',
  './js/idiomas/guia-b.js',
  './js/inicio.js',
  './js/mapa-lugares.js',
  './js/mapa.js',
  './assets/mapa-bayview.webp',
  './assets/chao-bayview.bin',
  './assets/jogo/mapa.png',
  './assets/modelo-pc.bin',
  './assets/modelos/ps2-eua.max',
  './assets/modelos/ps2-europa.max',
  './assets/modelos/gc-eua.gci',
  './assets/modelos/gc-alemanha.gci',
  './css/studio.css',
  './css/car-picker.css',
  './js/studio.js',
  './js/car-photos.js',
  './js/car-picker.js',
  './assets/garagem-bayview.webp',
  './assets/carros/106.webp',
  './assets/carros/206.webp',
  './assets/carros/240sx.webp',
  './assets/carros/3000gt.webp',
  './assets/carros/350z.webp',
  './assets/carros/a3.webp',
  './assets/carros/celica.webp',
  './assets/carros/civic.webp',
  './assets/carros/corolla.webp',
  './assets/carros/corsa.webp',
  './assets/carros/creditos.html',
  './assets/carros/eclipse.webp',
  './assets/carros/escalade.webp',
  './assets/carros/evo.webp',
  './assets/carros/focus.webp',
  './assets/carros/g35.webp',
  './assets/carros/golf.webp',
  './assets/carros/gto.webp',
  './assets/carros/h2.webp',
  './assets/carros/impreza.webp',
  './assets/carros/integra.webp',
  './assets/carros/is300.webp',
  './assets/carros/mustang.webp',
  './assets/carros/mx5.webp',
  './assets/carros/navigator.webp',
  './assets/carros/rsx.webp',
  './assets/carros/rx7.webp',
  './assets/carros/rx8.webp',
  './assets/carros/s2000.webp',
  './assets/carros/sentra.webp',
  './assets/carros/skyline.webp',
  './assets/carros/supra.webp',
  './assets/carros/tiburon.webp',
  './assets/carros/tt.webp',
  './assets/carros/wrx.webp',
  './assets/DEMO',
  './assets/JANE',
  './assets/favicon.svg',
  './assets/favicon-48.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  // allSettled: one missing file must not make the whole install fail
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(PRECACHE.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('nfsu2-save-editor-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

function putInCache(req, res) {
  if (res && res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  // Pages: network first (so deploys show up immediately), cache as offline fallback
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => putInCache(req, res))
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // Everything else (CSS, JS, images, demo saves): serve from cache, refresh in background
  e.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => putInCache(req, res)).catch(() => cached);
      return cached || network;
    })
  );
});

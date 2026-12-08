// Mesa KA — service worker: abre rápido e funciona sem internet (dados sempre da rede quando houver).
const VERSAO = 'mesa-ka-v7';
const SHELL = ['./', './index.html', './nuvem.js', './ponte.js', './modo-vendedor.js', './acesso.js', './manifest.webmanifest',
  './equipe/', './equipe/index.html', './equipe/app.js', './equipe/styles.css', './equipe/manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './vendor/supabase.js', './vendor/chart.umd.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.endsWith('supabase.co')) return;
  const mesmo = url.origin === location.origin;
  const cdn = /cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname);
  if (!mesmo && !cdn) return; // mapas, IBGE etc.: direto da rede
  e.respondWith(
    fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(VERSAO).then((c) => c.put(e.request, cp)); } return r; })
      .catch(() => caches.match(e.request).then((r) => r || (mesmo && e.request.mode === 'navigate' ? caches.match(url.pathname.includes('/equipe/') ? './equipe/index.html' : './index.html') : undefined)))
  );
});

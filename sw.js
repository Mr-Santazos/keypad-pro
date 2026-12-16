// Service worker: permite instalar la web y abrirla sin conexión.
// Primero intenta la red (para recibir siempre la última versión) y, si no hay,
// usa la copia guardada.
const CACHE = 'keypad-pro-v4';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './src/styles.css', './src/app.js', './src/keycodes.js', './src/profile.js', './src/store.js',
  './src/defaults.js', './src/serial.js', './src/serial-panel.js', './src/pcb.js', './src/install.js',
  './favicon.ico', './icons/favicon.svg', './icons/icon.svg', './icons/logo-dss.svg', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit ?? caches.match('./index.html'))),
  );
});

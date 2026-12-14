// Service worker: permite instalar el Cantoral y usarlo sin conexión (cuando se sirve por http(s)).
const CACHE = 'cantoral-v6';
const FILES = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/music.js', 'js/calendar.js', 'js/seed.js', 'js/db.js', 'js/docx.js', 'js/sync.js', 'js/app.js',
  'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// Red primero (para recibir actualizaciones de la app), caché como respaldo sin conexión.
// Siempre se pregunta al servidor si el archivo cambió (cache: 'no-cache'), para que una versión nueva se vea enseguida.
// Las peticiones de sincronización (GitHub/Supabase) no pasan por aquí: son de otro dominio.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const net = e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' });
  e.respondWith(net.then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
});

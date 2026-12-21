// Service worker: permite instalar el Cantoral y usarlo sin conexión (cuando se sirve por http(s)).
const CACHE =  "'cantoral-v$([int]// Service worker: permite instalar el Cantoral y usarlo sin conexión (cuando se sirve por http(s)).
const CACHE = 'cantoral-v26';
const FILES = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/music.js', 'js/calendar.js', 'js/seed.js', 'js/db.js', 'js/docx.js', 'js/pdftext.js', 'js/paste.js', 'js/sync.js', 'js/app.js',
  'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

// Red primero (para recibir enseguida las versiones nuevas) y la copia guardada como respaldo.
// Siempre se pregunta al servidor si el archivo cambió (cache: 'no-cache').
// Si la red falla o responde con error, se usa la copia guardada de ESE MISMO archivo.
// Nunca se entrega la página principal en lugar de un script o una hoja de estilos:
// eso hacía que la app arrancara incompleta («No se pudo abrir la base de datos»).
// Las peticiones de sincronización (GitHub/Supabase) no pasan por aquí: son de otro dominio.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  const fromCache = () => caches.match(req, { ignoreSearch: true }).then((r) => r || (isPage ? caches.match('index.html') : null));
  // También la página principal se pide fresca: así nunca se mezcla una página vieja con archivos nuevos.
  const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  e.respondWith(net
    .then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return r; }
      return fromCache().then((c) => c || r);
    })
    .catch(() => fromCache().then((c) => c || Response.error())));
});
.Groups[1].Value + 1)'" ;
const FILES = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/music.js', 'js/calendar.js', 'js/seed.js', 'js/db.js', 'js/docx.js', 'js/pdftext.js', 'js/paste.js', 'js/sync.js', 'js/app.js',
  'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

// Red primero (para recibir enseguida las versiones nuevas) y la copia guardada como respaldo.
// Siempre se pregunta al servidor si el archivo cambió (cache: 'no-cache').
// Si la red falla o responde con error, se usa la copia guardada de ESE MISMO archivo.
// Nunca se entrega la página principal en lugar de un script o una hoja de estilos:
// eso hacía que la app arrancara incompleta («No se pudo abrir la base de datos»).
// Las peticiones de sincronización (GitHub/Supabase) no pasan por aquí: son de otro dominio.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  const fromCache = () => caches.match(req, { ignoreSearch: true }).then((r) => r || (isPage ? caches.match('index.html') : null));
  // También la página principal se pide fresca: así nunca se mezcla una página vieja con archivos nuevos.
  const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  e.respondWith(net
    .then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return r; }
      return fromCache().then((c) => c || r);
    })
    .catch(() => fromCache().then((c) => c || Response.error())));
});

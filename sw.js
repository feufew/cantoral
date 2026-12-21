// Service worker: permite instalar el Cantoral y usarlo sin conexión (cuando se sirve por http(s)).
const CACHE = 'cantoral-v32';
const FILES = ['./', 'index.html', 'css/app.css', 'fonts/CascadiaMono.ttf', 'js/config.js', 'js/music.js', 'js/calendar.js', 'js/seed.js', 'js/db.js', 'js/docx.js', 'js/pdftext.js', 'js/paste.js', 'js/sync.js', 'js/app.js',
  'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
// Lector de PDF (versión fija, nunca cambia): se guarda la primera vez que se usa, para leer PDF sin internet.
const LIBS = 'cantoral-libs-v1';
const isLib = (u) => u.startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@');
// Con conexión lenta o inestable no se espera más de esto: se abre la copia guardada.
const WAIT_MS = 3500;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== LIBS).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

// Red primero (para recibir enseguida las versiones nuevas) y la copia guardada como respaldo.
// Siempre se pregunta al servidor si el archivo cambió (cache: 'no-cache').
// Si no hay red, la red falla, responde con error o tarda demasiado, se usa la copia guardada de ESE MISMO archivo
// (y si la red responde después, igual se guarda la versión nueva para la próxima vez).
// Nunca se entrega la página principal en lugar de un script o una hoja de estilos:
// eso hacía que la app arrancara incompleta («No se pudo abrir la base de datos»).
// Las peticiones de sincronización (GitHub/Supabase) no pasan por aquí: son de otro dominio.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (isLib(req.url)) {
    e.respondWith(caches.open(LIBS).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  const fromCache = () => caches.match(req, { ignoreSearch: true }).then((r) => r || (isPage ? caches.match('index.html') : null));
  // También la página principal se pide fresca: así nunca se mezcla una página vieja con archivos nuevos.
  const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
    .then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; });
  e.waitUntil(net.catch(() => {}));
  const viaNet = net.then((r) => (r.ok ? r : fromCache().then((c) => c || r)));
  const slow = new Promise((res) => setTimeout(res, WAIT_MS)).then(() => fromCache()).then((c) => c || viaNet);
  e.respondWith(Promise.race([viaNet, slow]).catch(() => fromCache().then((c) => c || Response.error())));
});

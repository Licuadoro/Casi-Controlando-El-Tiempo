const CACHE = 'casi-controlando-el-tiempo-v3';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './clock-chains.svg',
  './icon-192.png',
  './icon-512.png',
  './manifest.webmanifest'
];

// Si la red no responde en este tiempo (corte, bloqueo del ISP, Cloudflare caído),
// se sirve la copia guardada en vez de dejar la pantalla en blanco.
const NETWORK_TIMEOUT_MS = 3500;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Solo se guardan respuestas correctas del mismo origen (nunca errores 404/5xx).
function store(request, response) {
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

function fromCache(request) {
  return caches.match(request, { ignoreSearch: true }).then((hit) => {
    if (hit) return hit;
    return request.mode === 'navigate' ? caches.match('./index.html') : undefined;
  });
}

async function respond(event) {
  const request = event.request;
  const network = fetch(request).then((response) => store(request, response));
  // Deja que la petición termine en segundo plano para refrescar la copia aunque se agote el tiempo.
  event.waitUntil(network.catch(() => {}));

  const timer = new Promise((resolve) => setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS));
  let first = null;
  try {
    first = await Promise.race([network, timer]);
  } catch (err) {
    first = null; // sin conexión
  }

  // Respuesta sana de la red (no 5xx, que incluye los 52x de Cloudflare): se usa tal cual.
  if (first && first.status < 500) return first;

  const cached = await fromCache(request);
  if (cached) return cached;

  // Sin copia guardada: esperar a la red (o devolver el error 5xx recibido).
  return first || network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Las descargas grandes (instalador) van directas, sin pasar por la caché.
  if (/\.exe$/i.test(url.pathname)) return;
  event.respondWith(respond(event));
});

/**
 * Para que la app abra sin señal. Acá solo se lee lo que guardó la página
 * (lib/estado/sin-red.ts); lo que carga una persona nunca pasa por este archivo.
 */
const CAJA = "transfilstock-app";
const PACIENCIA = 3000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin) return;
  if (request.mode === "navigate") e.respondWith(pagina(request));
  else if (pathname.startsWith("/_next/static/")) e.respondWith(archivo(request));
});

/** Todas las rutas son la misma página: la de la red, y si no contesta a tiempo, la guardada. */
async function pagina(request) {
  const guardada = await caches.match("/", { cacheName: CAJA });
  const red = fetch(request);
  if (!guardada) return red;
  return Promise.race([red.catch(() => guardada), new Promise((ok) => setTimeout(ok, PACIENCIA, guardada))]);
}
/** El nombre de estos archivos cambia con su contenido: el guardado siempre sirve. */
const archivo = async (request) => (await caches.match(request, { cacheName: CAJA })) ?? fetch(request);

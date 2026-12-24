import { LECTOR_WASM } from "@/lib/lector-qr";

const CAJA = "transfilstock-app";
const DE_LA_APP = "/_next/static/";

/**
 * Deja la app lista para abrir sin señal. Se llama cuando ya se cargaron todas
 * las pantallas: guarda sus archivos, después la página que los usa, y al final
 * saca los de versiones anteriores.
 */
export async function prepararSinRed() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
    const caja = await caches.open(CAJA);
    const usados = new Set([LECTOR_WASM, ...performance.getEntriesByType("resource").map((r) => r.name)].map((u) => new URL(u, location.href).href).filter((u) => u.startsWith(location.origin + DE_LA_APP)));
    await Promise.all([...usados].map(async (u) => (await caja.match(u)) ?? caja.add(u)));
    await caja.add("/");
    for (const r of await caja.keys()) if (r.url.includes(DE_LA_APP) && !usados.has(r.url)) await caja.delete(r);
  } catch {
    // La app anda igual, pero va a necesitar señal para abrir.
  }
}

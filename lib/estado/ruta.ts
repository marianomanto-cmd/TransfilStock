import { useSyncExternalStore } from "react";

/**
 * La demo entera es una página: moverse entre pantallas solo cambia la
 * dirección, así que funciona igual con señal o sin ella.
 */
const AVISO = "cambio-de-ruta";

export interface Ruta {
  camino: string;
  /** los pedazos del camino: /oc/1042 es ["oc", "1042"] */
  partes: string[];
  consulta: URLSearchParams;
}

let ultima: { href: string; ruta: Ruta } | undefined;
function leer(): Ruta {
  const href = location.pathname + location.search;
  if (ultima?.href !== href)
    ultima = {
      href,
      ruta: { camino: location.pathname, partes: location.pathname.split("/").filter(Boolean).map(decodeURIComponent), consulta: new URLSearchParams(location.search) },
    };
  return ultima.ruta;
}
const SIN_RUTA: Ruta = { camino: "/", partes: [], consulta: new URLSearchParams() };
function suscribir(f: () => void) {
  addEventListener("popstate", f);
  addEventListener(AVISO, f);
  return () => {
    removeEventListener("popstate", f);
    removeEventListener(AVISO, f);
  };
}

export const useRuta = () => useSyncExternalStore(suscribir, leer, () => SIN_RUTA);

export function ir(href: string, { reemplazar = false } = {}) {
  if (href === location.pathname + location.search) return;
  const otraPantalla = href.split("?")[0] !== location.pathname;
  history[reemplazar ? "replaceState" : "pushState"](null, "", href);
  dispatchEvent(new Event(AVISO));
  if (otraPantalla) scrollTo(0, 0);
}

/** La misma pantalla con otro filtro. Un valor vacío saca el parámetro. */
export function conConsulta(cambios: Record<string, string | undefined | null>) {
  const q = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(cambios))
    if (v) q.set(k, v);
    else q.delete(k);
  const s = q.toString();
  return location.pathname + (s ? `?${s}` : "");
}
export const filtrar = (cambios: Record<string, string | undefined | null>) => ir(conConsulta(cambios), { reemplazar: true });
export function volver(sino = "/") {
  if (history.length > 1) history.back();
  else ir(sino, { reemplazar: true });
}

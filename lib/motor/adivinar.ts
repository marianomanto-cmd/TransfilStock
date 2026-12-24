import { type Catalogo, type Familia, type Tramo, type Valor, enBlanco, opciones, plano, problemaDelNumero } from "@/lib/catalogo";
import { SINONIMOS, palabras } from "./palabras";

export interface Conjetura {
  familia: Familia;
  valores: Valor[];
}

/** De una lista, el valor que más palabras del texto nombra. */
function deLista(s: Tramo, quedan: string[]) {
  let mejor: { clave: string; usa: string[] } | undefined;
  const lista = opciones(s).map(([clave, texto]) => ({ clave, pide: palabras(texto) }));
  // «carcasa 71», «talle 9»: lo que dicen todas no distingue a ninguna.
  const comunes = new Set(lista.length > 1 ? lista[0].pide.filter((w) => lista.every((o) => o.pide.includes(w))) : []);
  const dice = (q: string, w: string) => q === w || `m${q}` === w || (/^[a-z]\d+$/.test(q) && q.slice(1) === w) || (w.length > 4 && q.length > 3 && w.startsWith(q));
  for (const { clave, pide } of lista) {
    if (!clave) continue;
    const propias = pide.filter((w) => !comunes.has(w));
    const usa = propias.map((w) => quedan.find((q) => dice(q, w)));
    const entera = quedan.find((q) => q === plano(clave));
    // De un color o un baño alcanza con la primera palabra: «zinc» es zincado azul.
    const van = entera ? [entera] : usa.length && usa.every((x) => x != null) ? (usa as string[]) : usa[0] && propias[0].length > 4 ? [usa[0]] : null;
    if (van && (!mejor || van.length > mejor.usa.length)) mejor = { clave, usa: van };
  }
  return mejor;
}

/**
 * Qué podría ser algo que llegó con un nombre que la app no conoce: las familias
 * que más se le parecen, con las medidas que dice el papel ya puestas.
 */
export function adivinar(cat: Catalogo, texto: string, maximo = 4): Conjetura[] {
  const todas = palabras(texto);
  const letras = todas.filter((w) => !/\d/.test(w)).map((w) => w.replace(/[.,/-]+$/, ""));
  const r: (Conjetura & { puntos: number })[] = [];
  for (const familia of cat.familias.values()) {
    const nombre = palabras(familia.n);
    let puntos = 0;
    let dichas = 0;
    for (const w of letras) {
      const formas = [w, ...(SINONIMOS[w] ?? [])];
      const p = Math.max(...formas.map((x) => (nombre.includes(x) ? 3 : x.length > 2 && nombre.some((n) => n.startsWith(x)) ? 2 : 0)));
      if (p) dichas++;
      puntos += p;
    }
    if (puntos < 2) continue;
    const quedan = [...todas];
    const valores = enBlanco(familia);
    familia.s.forEach((s, i) => {
      if (s.o) {
        const x = deLista(s, quedan);
        if (!x) return;
        valores[i] = x.clave;
        puntos += 0.5;
        for (const u of x.usa) if (quedan.includes(u)) quedan.splice(quedan.indexOf(u), 1);
      } else if (s.t) {
        // Una referencia de fabricante es lo que queda con números: 6206-2RS.
        const cola = quedan.filter((w) => /\d/.test(w));
        if (!cola.length || !/\d/.test(String(s.x ?? ""))) return;
        valores[i] = cola.join("-").toUpperCase();
        for (const u of cola) quedan.splice(quedan.indexOf(u), 1);
      } else {
        const k = quedan.findIndex((w) => /^\d+(\.\d+)?$/.test(w) && !problemaDelNumero(s, Number(w)));
        if (k < 0) return;
        valores[i] = Number(quedan.splice(k, 1)[0]);
        puntos += 0.5;
      }
    });
    r.push({ familia, valores, puntos: puntos - (nombre.length - dichas) * 0.4 });
  }
  return r.sort((x, y) => y.puntos - x.puntos).slice(0, maximo).map(({ familia, valores }) => ({ familia, valores }));
}

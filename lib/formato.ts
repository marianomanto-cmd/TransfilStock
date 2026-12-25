import { UNIDADES } from "@/lib/catalogo";

/** Espacio que no se corta: el signo o la unidad no quedan solos en otro renglón. */
const _ = "\u00a0";
const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0, useGrouping: "always" });
const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2, useGrouping: "always" });
const dosDecimales = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
const menos = (t: string) => t.replace("-", "−");

export const numero = (n: number) => menos(decimal.format(n));
/** Los rollos y los tubos no tienen abreviatura. */
const breve = (n: number, unidad: string) => (unidad.length > 2 && UNIDADES[unidad] ? UNIDADES[unidad][Math.abs(n) === 1 ? 0 : 1] : unidad);
/** 24 u, 12,5 m, 3 rollos */
export const cantidad = (n: number, unidad: string) => `${numero(n)}${_}${breve(n, unidad)}`;
/** 24 unidades, 1 metro */
export const cantidadLarga = (n: number, unidad: string) => `${numero(n)} ${UNIDADES[unidad]?.[Math.abs(n) === 1 ? 0 : 1] ?? unidad}`;
export const conSigno = (n: number, unidad = "") => `${n > 0 ? "+" : ""}${numero(n)}${unidad && `${_}${breve(n, unidad)}`}`;

/** Importe en pesos, a partir de centavos. */
export const pesos = (centavos: number) => {
  const n = Math.round(centavos / 100);
  return `${n < 0 ? "−" : ""}$${_}${entero.format(Math.abs(n))}`;
};
/** Precio por unidad: con centavos solo si los tiene. */
export const precio = (centavos: number) => {
  const n = centavos / 100;
  const redondo = Math.abs(n - Math.round(n)) < 0.005 || Math.abs(n) >= 10_000;
  return `${n < 0 ? "−" : ""}$${_}${(redondo ? entero : dosDecimales).format(Math.abs(redondo ? Math.round(n) : n))}`;
};
/** El precio adentro de un campo, sin el signo: 1.250 o 1.250,50. */
export const precioEscrito = (centavos: number) => (centavos % 100 ? dosDecimales : entero).format(centavos / 100);
export const pesosConSigno = (centavos: number) => (centavos > 0 ? "+" : "") + pesos(centavos);
/** $ 12,4 M: para los ejes de un gráfico */
export const pesosCorto = (centavos: number) => {
  const n = centavos / 100;
  const a = Math.abs(n);
  const s = n < 0 ? "−" : "";
  if (a >= 1e6) return `${s}$${_}${decimal.format(Math.round(a / 1e5) / 10)}${_}M`;
  if (a >= 1e3) return `${s}$${_}${entero.format(a / 1e3)}${_}mil`;
  return `${s}$${_}${entero.format(a)}`;
};
export const dolares = (n: number) => `US$${_}${entero.format(n)}`;
export const porcentaje = (n: number) => `${numero(Math.round(n * 1000) / 10)}${_}%`;

export const plural = (n: number, uno: string, varios: string) => `${numero(n)} ${n === 1 ? uno : varios}`;
/** Lee un número escrito a mano: 1.200,50 o 1200.5 */
export function leerNumero(t: string): number | null {
  const s = t.trim().replace(/\s|\$/g, "");
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Lo que ayuda a crear una familia nueva sin salirse de la nomenclatura:
 * los mismos datos escritos siempre igual y un prefijo como los del rubro.
 */
import { type Armado, type Catalogo, type Familia, type Tramo, type Valor, armar, opciones, plano, problemaDelNumero, valoresIniciales } from "@/lib/catalogo";

export interface DatoComun {
  id: string;
  nombre: string;
  tramo: Tramo;
}
/** Los datos que ya usa el resto del catálogo, con su formato. */
export const DATOS_COMUNES: DatoComun[] = [
  { id: "rosca", nombre: "Rosca métrica", tramo: { l: "Rosca", o: "rosca", x: "M06" } },
  { id: "pulgadas", nombre: "Medida en pulgadas", tramo: { l: "Medida", o: "pulg", x: "0050" } },
  { id: "diametro", nombre: "Diámetro", tramo: { l: "Diámetro", p: 3, x: 25, u: "<Ø | mm" } },
  { id: "largo", nombre: "Largo", tramo: { l: "Largo", p: 3, x: 80, u: "mm", j: " × " } },
  { id: "ancho", nombre: "Ancho", tramo: { l: "Ancho", p: 3, x: 50, u: "mm" } },
  { id: "alto", nombre: "Alto", tramo: { l: "Alto", p: 3, x: 40, u: "mm", j: " × " } },
  { id: "espesor", nombre: "Espesor", tramo: { l: "Espesor", p: 2, x: 5, u: "<espesor | mm" } },
  { id: "marca", nombre: "Marca", tramo: { l: "Marca", o: "mele", x: "SIE" } },
  { id: "fabricante", nombre: "Código del fabricante", tramo: { l: "Código del fabricante", t: 1, x: "AB-120", j: " " } },
  { id: "potencia", nombre: "Potencia", tramo: { l: "Potencia", o: "hp", x: "0100" } },
  { id: "red", nombre: "Red eléctrica", tramo: { l: "Red eléctrica", o: "red", hb: 1 } },
  { id: "seccion", nombre: "Sección de cable", tramo: { l: "Sección", o: "secc", x: "0250" } },
  { id: "color", nombre: "Color", tramo: { l: "Color", o: "colcab", x: "NEG" } },
  { id: "envase", nombre: "Envase", tramo: { l: "Envase", o: "env", x: "004L" } },
  { id: "talle", nombre: "Talle", tramo: { l: "Talle", o: "talle", x: "M" } },
  { id: "terminacion", nombre: "Terminación", tramo: { l: "Terminación", o: "tZIN", ter: 1 } },
  { id: "material", nombre: "Material", tramo: { l: "Material", o: "mat", mat: 1 } },
];

const SIN_PESO = new Set(["de", "del", "la", "el", "los", "las", "con", "para", "por", "en", "a", "y", "o", "sin", "un", "una"]);
const letras = (t: string) => plano(t).toUpperCase().replace(/[^A-Z]/g, "");

/** Un prefijo libre, parecido a los que ya tiene el rubro. `pedidos`: los que esperan aprobación. */
export function prefijoSugerido(cat: Catalogo, nombre: string, rubroId: string, pedidos: string[] = []): string {
  const palabras = nombre.split(/\s+/).map(letras).filter((p) => p.length > 1 && !SIN_PESO.has(p.toLowerCase()));
  if (!palabras.length) return "";
  const [una, dos] = palabras;
  const consonantes = (p: string) => p[0] + p.slice(1).replace(/[AEIOU]/g, "");
  const familias = cat.rubro(rubroId)?.familias ?? [];
  const veces = new Map<string, number>();
  for (const f of familias) if (f.p.includes("-")) veces.set(f.p.split("-")[0], (veces.get(f.p.split("-")[0]) ?? 0) + 1);
  const [comun] = [...veces].sort((a, b) => b[1] - a[1])[0] ?? [];
  const delRubro = comun && veces.get(comun)! * 2 > familias.length ? comun : undefined;
  const cortos = [una.slice(0, 3), consonantes(una).slice(0, 3), dos && una[0] + dos.slice(0, 2), una.slice(0, 4), consonantes(una).slice(0, 4), dos && una.slice(0, 2) + dos.slice(0, 2)].filter((x): x is string => !!x && x.length > 1);
  const posibles = delRubro ? cortos.map((c) => `${delRubro}-${c}`) : [...cortos, ...(dos ? [`${una.slice(0, 3)}-${dos.slice(0, 3)}`] : [])];
  return posibles.find((p) => prefijoLibre(cat, p) && !pedidos.includes(p)) ?? "";
}
/** Un prefijo no puede ser el de otra familia ni el comienzo de otro. */
export const prefijoLibre = (cat: Catalogo, p: string) => ![...cat.familias.keys()].some((k) => k === p || k.startsWith(`${p}-`) || p.startsWith(`${k}-`));

/** Unos códigos de muestra, todos distintos, para mirar antes de aprobar. */
export function ejemplos(f: Familia, cuantos = 3): Armado[] {
  const base = valoresIniciales(f);
  const r: Armado[] = [];
  for (let n = 0; n < cuantos * 3 && r.length < cuantos; n++) {
    const valores = f.s.map((s, i): Valor => {
      if (!n) return base[i];
      if (s.o) {
        const lista = opciones(s);
        const desde = lista.findIndex((o) => o[0] === base[i]);
        // El material y la terminación habituales son los que más se ven.
        return (s.mat || s.ter || s.hb) && n < 2 ? base[i] : lista[(desde + n * (lista.length > 6 ? 2 : 1)) % lista.length][0];
      }
      if (s.t) return base[i];
      const x = Number(base[i]) || 1;
      return [x * (n + 1), x + 5 * n, x + n, x].find((v) => !problemaDelNumero(s, v)) ?? x;
    });
    const a = armar(f, valores);
    if (!a.falta && !r.some((y) => y.codigo === a.codigo)) r.push(a);
  }
  return r;
}

const FRACCION: Record<number, string> = { 10: "décimas de", 100: "centésimas de", 1000: "milésimas de" };
/** Cómo se escribe un dato en el código, dicho en palabras. */
export function comoSeEscribe(s: Tramo): string {
  if (s.o) {
    const lista = opciones(s);
    const habitual = lista[0]?.[0] === "" ? lista[0][1] : "";
    if (s.mat) return `Va adelante de todo, y solo si no es ${habitual}.`;
    return habitual ? `Una de ${lista.length} opciones. Si es ${habitual}, no se escribe.` : `Una de ${lista.length} opciones.`;
  }
  if (s.t) return "Tal como figura en la pieza.";
  const unidad = s.u?.startsWith("<") ? (s.u.split("|")[1] ?? "").trim() : (s.u ?? "");
  const m = s.m ?? 1;
  const x = Number(s.x) || 1;
  const dicho = `${String(x).replace(".", ",")}${unidad && ` ${unidad}`}`;
  return `${s.p} dígitos${unidad ? `, en ${FRACCION[m] ? `${FRACCION[m]} ` : ""}${unidad}` : ""}. ${dicho[0].toUpperCase() + dicho.slice(1)} se escribe ${(s.pre ?? "") + String(Math.round(x * m)).padStart(s.p ?? 0, "0")}.`;
}

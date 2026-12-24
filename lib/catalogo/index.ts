/**
 * Familias y códigos.
 *
 * Una familia es una plantilla: un prefijo y una lista de tramos. La misma
 * plantilla arma el código, escribe la descripción y sabe leer un código de
 * vuelta, así que nadie tipea ninguna de las dos cosas a mano.
 */
import catalogo from "./catalogo.json";

export type Grupo = "D" | "I";
/** q cantidad, b bolsa cerrada, s número de serie, l lote, e envase retornable, p préstamo */
export type Control = "q" | "b" | "s" | "l" | "e" | "p";
export type Opcion = [clave: string, texto: string];

export interface Tramo {
  /** nombre del dato */
  l: string;
  /** lista de valores: compartida (por nombre) o propia */
  o?: string | Opcion[];
  /** cantidad fija de dígitos, para los datos numéricos */
  p?: number;
  /** texto libre, como el código del fabricante */
  t?: 1;
  /** valor de ejemplo */
  x?: string | number;
  /** unidad con la que se escribe en la descripción */
  u?: string;
  /** por cuánto se multiplica antes de escribirlo en el código */
  m?: number;
  /** admite redondeo */
  rd?: 1;
  /** letra fija adelante del número */
  pre?: string;
  /** unión con el dato anterior en la descripción */
  j?: string;
  /** material: va adelante del código */
  mat?: 1;
  /** terminación: la habitual no se escribe */
  ter?: 1;
  /** el valor habitual no se nombra */
  mu?: 1;
  hb?: 1;
  /** texto que antecede al valor en la descripción */
  a?: string;
  /** se nombra solo, sin la familia adelante */
  so?: 1;
}

export interface Familia {
  p: string;
  n: string;
  s: Tramo[];
  /** unidad en la que se cuenta */
  u: string;
  c: Control;
  /** norma */
  no?: string;
  rubro: Rubro;
}

export interface Rubro {
  id: string;
  grupo: Grupo;
  nombre: string;
  detalle: string;
  familias: Familia[];
}

export type Valor = string | number;

export interface Armado {
  codigo: string;
  descripcion: string;
  /** `i` es el lugar del dato en la familia; la familia misma no tiene */
  tramos: { texto: string; dato: string; valor: string; i?: number }[];
  /** primer dato que falta o no entra en sus dígitos */
  falta: string | null;
}

export const LISTAS = catalogo.listas as unknown as Record<string, Opcion[]>;
export const CONTROLES = catalogo.control as Record<Control, string>;
export const UNIDADES: Record<string, [uno: string, varios: string]> = {
  u: ["unidad", "unidades"],
  m: ["metro", "metros"],
  kg: ["kilo", "kilos"],
  l: ["litro", "litros"],
  par: ["par", "pares"],
  "m²": ["m²", "m²"],
  rollo: ["rollo", "rollos"],
  tubo: ["tubo", "tubos"],
};
/** Lo que se mide y no se cuenta admite decimales. */
export const conDecimales = (unidad: string) => ["m", "kg", "l", "m²"].includes(unidad);

export const opciones = (s: Tramo): Opcion[] => (typeof s.o === "string" ? LISTAS[s.o] : (s.o ?? []));
export const inicial = (s: Tramo): Valor => s.x ?? (s.o ? (opciones(s)[0]?.[0] ?? "") : "");
export const valoresIniciales = (f: Familia) => f.s.map(inicial);
/** Para empezar de cero: solo viene puesto lo habitual. */
export const enBlanco = (f: Pick<Familia, "s">): Valor[] => f.s.map(() => "");

/** Por qué un número no entra en el código, o null si entra o todavía no se puso. */
export function problemaDelNumero(s: Tramo, v: Valor): string | null {
  if (s.o || s.t || v === "") return null;
  const n = Number(v);
  const m = s.m ?? 1;
  const u = s.u && !s.u.startsWith("<") ? ` ${s.u}` : "";
  const dicho = (x: number) => String(x).replace(".", ",") + u;
  if (!(n > 0)) return "Tiene que ser mayor que cero.";
  if (String(Math.round(n * m)).length > (s.p ?? 0)) return `Entra hasta ${dicho((10 ** (s.p ?? 0) - 1) / m)}.`;
  if (!s.rd && Math.abs(Math.round(n * m) - n * m) > 0.001) return `Se anota de a ${dicho(1 / m)}.`;
  return null;
}

export const plano = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Deja un texto libre como puede ir en un código: mayúsculas, números y guiones. */
const limpio = (t: string) =>
  plano(t)
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const PALABRAS: Record<string, string> = {
  COMB: "combinada",
  ELEC: "eléctrico",
  EXT: "exterior",
  LAT: "lateral",
  MAZ: "maza",
  STD: "estándar",
  TORQUIMETRO: "torquímetro",
};
const MEDIDAS: Record<string, string> = { ML: "ml", L: "l", K: "kg", KG: "kg", NM: "Nm", LPM: "l/min" };
/** Un dato libre, dicho como se lee: LLAVE-COMB es llave combinada, 400ML es 400 ml. Las referencias quedan como están. */
function legible(t: string) {
  const m = /^0*(\d+)(ML|KG|K|L|NM|LPM)$/.exec(t);
  if (m) return `${m[1]} ${MEDIDAS[m[2]]}`;
  const palabras = t.split("-");
  if (!palabras.some((p) => /^[A-Z]{4,}$/.test(p)) || palabras.some((p) => /\d/.test(p) && /[A-Z]/.test(p))) return PALABRAS[t] ?? t;
  return palabras.map((p) => PALABRAS[p] ?? (p.length > 3 ? p.toLowerCase() : p)).join(" ");
}

export function armar(f: Familia, valores: Valor[] = valoresIniciales(f)): Armado {
  let adelante = "";
  let descripcion = f.n;
  let falta: string | null = null;
  let previo = false;
  const codigo = [f.p];
  const tramos: Armado["tramos"] = [{ texto: f.p, dato: "Familia", valor: f.n }];
  const iMaterial = f.s.findIndex((s) => s.mat);
  const especial = iMaterial >= 0 ? String(valores[iMaterial] ?? "") : "";

  f.s.forEach((s, i) => {
    const v = valores[i] ?? "";
    if (s.mat) {
      if (v) {
        adelante = `${v}-`;
        const o = opciones(s).find((q) => q[0] === v);
        if (!o) falta ??= s.l;
        tramos.unshift({ texto: String(v), dato: s.l, valor: o?.[1] ?? String(v), i });
      }
      return;
    }
    // La terminación es del acero: el inoxidable, el bronce y el aluminio no llevan.
    if (s.ter && especial) return;

    let c = "";
    let d = "";
    if (s.o) {
      const lista = opciones(s);
      const elegida = lista.find((q) => q[0] === v);
      if (!elegida) falta ??= s.l;
      c = elegida ? elegida[0] : "?";
      d = !elegida ? "…" : s.mu && !c ? "" : (s.a ?? "") + (elegida[0] === elegida[1] ? legible(elegida[1]) : elegida[1]);
    } else if (s.t) {
      c = limpio(String(v)) || "?";
      d = c === "?" ? "…" : (s.a ?? "") + legible(c);
      if (c === "?") falta ??= s.l;
    } else {
      const n = typeof v === "number" ? v : parseFloat(v.replace(",", "."));
      const p = s.p ?? 0;
      if (!(n > 0)) {
        falta ??= s.l;
        c = "?";
        d = "…";
      } else {
        const m = s.m ?? 1;
        const k = Math.round(n * m);
        if (String(k).length > p || (!s.rd && Math.abs(k - n * m) > 0.001)) falta ??= s.l;
        c = (s.pre ?? "") + String(k).padStart(p, "0");
        d = String(n).replace(".", ",");
        if (s.u?.startsWith("<")) {
          const [a, b] = s.u.slice(1).split("|");
          d = a + d + (b ?? "");
        } else if (s.u) d += ` ${s.u}`;
        if (n === 1)
          d = d
            .replace(/(polo|agujero|diente|filo|salida|micra)s$/, "$1")
            .replace(/(conductor|canal)es$/, "$1");
      }
    }
    if (c) {
      codigo.push(c);
      tramos.push({ texto: c, dato: s.l, valor: d || opciones(s)[0]?.[1] || c, i });
    }
    if (!d) return;
    if (s.so) {
      descripcion = d[0].toUpperCase() + d.slice(1);
      return;
    }
    if (s.j && previo) {
      if (s.j === " × ") descripcion = descripcion.replace(/ mm$/, "");
      descripcion += s.j + d;
    } else {
      const coma = previo || s.ter;
      descripcion += (coma ? ", " : " ") + d;
    }
    previo = true;
  });

  if (especial) {
    const o = opciones(f.s[iMaterial]).find((q) => q[0] === especial);
    if (o) descripcion += `, ${o[1]}`;
  }
  return { codigo: adelante + codigo.join("-"), descripcion, tramos, falta };
}

/** Prueba tramo por tramo y vuelve atrás si lo que queda no cierra. */
function seguir(tramos: Tramo[], i: number, resto: string, especial: string): Valor[] | null {
  if (i === tramos.length) return resto ? null : [];
  const s = tramos[i];
  const con = (v: Valor, q: string) => {
    const cola = seguir(tramos, i + 1, q, especial);
    return cola && [v, ...cola];
  };
  if (s.mat) return con(especial, resto);
  if (s.o) {
    for (const [k] of [...opciones(s)].sort((a, b) => b[0].length - a[0].length)) {
      const r = k ? (`${resto}-`.startsWith(`-${k}-`) ? con(k, resto.slice(k.length + 1)) : null) : con("", resto);
      if (r) return r;
    }
    return null;
  }
  if (s.t) {
    if (resto[0] !== "-") return null;
    const partes = resto.slice(1).split("-");
    for (let n = partes.length; n; n--) {
      const r = con(partes.slice(0, n).join("-"), partes.length > n ? `-${partes.slice(n).join("-")}` : "");
      if (r) return r;
    }
    return null;
  }
  const m = new RegExp(`^-${s.pre ?? ""}(\\d{${s.p}})(?=-|$)`).exec(resto);
  return m && con(Number(m[1]) / (s.m ?? 1), resto.slice(m[0].length));
}

/** Lo que hace falta para sumar familias y valores a los de fábrica. */
interface FamiliaExtra {
  id: string;
  nombre: string;
  rubroId: string;
  unidad: string;
  control: Control;
  norma?: string;
  tramos: Tramo[];
}
interface ValorExtra {
  lista: string;
  clave: string;
  texto: string;
}

/** De qué lista sale un dato: una compartida o la propia de la familia. */
export const nombreLista = (f: Pick<Familia, "p">, s: Tramo) => (typeof s.o === "string" ? s.o : `${f.p}:${s.l}`);

export class Catalogo {
  readonly rubros: Rubro[];
  readonly familias = new Map<string, Familia>();
  private prefijos: string[];
  private textos = new Map<string, string>();

  constructor(
    familias: FamiliaExtra[] = [],
    valores: ValorExtra[] = [],
    rubros: { id: string; grupo: Grupo; nombre: string; detalle: string }[] = [],
  ) {
    const agregados = new Map<string, Opcion[]>();
    for (const v of valores) agregados.set(v.lista, [...(agregados.get(v.lista) ?? []), [v.clave, v.texto]]);
    const conValores = (f: Omit<Familia, "rubro">, rubro: Rubro): Familia => ({
      ...f,
      rubro,
      s: f.s.map((s) => {
        const mas = s.o && agregados.get(nombreLista(f, s));
        return mas ? { ...s, o: [...opciones(s), ...mas] } : s;
      }),
    });
    const base = catalogo.rubros as unknown as Rubro[];
    this.rubros = [...base, ...rubros.map((r) => ({ ...r, familias: [] as Familia[] }))].map((r) => {
      const rubro: Rubro = { ...r, familias: [] };
      rubro.familias = [
        ...r.familias,
        ...familias
          .filter((f) => f.rubroId === r.id)
          .map((f) => ({ p: f.id, n: f.nombre, s: f.tramos, u: f.unidad, c: f.control, no: f.norma })),
      ].map((f) => conValores(f, rubro));
      return rubro;
    });
    for (const r of this.rubros) for (const f of r.familias) this.familias.set(f.p, f);
    this.prefijos = [...this.familias.keys()].sort((a, b) => b.length - a.length);
  }

  familia(prefijo: string): Familia | undefined {
    return this.familias.get(prefijo);
  }
  rubro(id: string): Rubro | undefined {
    return this.rubros.find((r) => r.id === id);
  }

  /** Lee un código y devuelve su familia y sus datos, o null si no respeta ninguna plantilla. */
  leer(codigo: string): { familia: Familia; valores: Valor[] } | null {
    const c = codigo.trim().toUpperCase();
    const m = /^(I6|I|B|A)-(?=[A-Z])/.exec(c);
    const intentos: [string, string][] = m
      ? [
          [c.slice(m[0].length), m[1]],
          [c, ""],
        ]
      : [[c, ""]];
    for (const [cuerpo, especial] of intentos) {
      const p = this.prefijos.find((k) => cuerpo === k || cuerpo.startsWith(`${k}-`));
      if (!p) continue;
      const familia = this.familias.get(p)!;
      if (especial && !familia.s.some((s) => s.mat && opciones(s).some((o) => o[0] === especial))) continue;
      const valores = seguir(familia.s, 0, cuerpo.slice(p.length), especial);
      if (valores) return { familia, valores };
    }
    return null;
  }

  /** Busca familias por prefijo, nombre, norma o rubro. */
  buscar(consulta: string): Familia[] {
    const palabras = plano(consulta).split(/\s+/).filter(Boolean);
    if (!palabras.length) return [];
    const q = plano(consulta).trim();
    return [...this.familias.values()]
      .filter((f) => {
        const t = this.texto(f);
        return palabras.every((p) => t.includes(p) || t.includes(p.replace(/(es|s)$/, "")));
      })
      .sort((a, b) => puntaje(b, q) - puntaje(a, q));
  }
  private texto(f: Familia) {
    let t = this.textos.get(f.p);
    if (!t) {
      t = plano([f.p, f.n, f.no ?? "", f.rubro.nombre, armar(f).descripcion].join(" "));
      this.textos.set(f.p, t);
    }
    return t;
  }
}

const puntaje = (f: Familia, q: string) =>
  plano(f.p) === q ? 4 : plano(f.p).startsWith(q) ? 3 : plano(f.n).startsWith(q) ? 2 : plano(f.n).includes(q) ? 1 : 0;

/** Las familias de fábrica. */
export const CATALOGO = new Catalogo();

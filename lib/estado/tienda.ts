import { useMemo, useSyncExternalStore } from "react";
import { PERSONAS } from "@/lib/demo/maestros";
import { sembrar } from "@/lib/demo/semillas";
import { ahora, dia } from "@/lib/fechas";
import { type Args, Base, ErrorDeStock, type Nombre, type Resultado, ejecutar } from "@/lib/motor";
import { puede } from "@/lib/motor/permisos";
import type { Funcion, Nivel, Persona } from "@/lib/motor/tipos";

/**
 * El estado de la demo. Cada visitante tiene su copia: los datos inventados se
 * arman en el momento y en el navegador se guarda solo la lista de lo que hizo,
 * que se vuelve a pasar por el motor al abrir.
 */
const CLAVE = "transfilstock.demo";
const CLAVE_PERSONA = "transfilstock.persona";
/** Se sube cuando cambian los datos de arranque y lo guardado deja de servir. */
const VERSION = 1;

interface Hecha {
  id: string;
  nombre: Nombre;
  args: unknown;
  quien: string;
  fecha: string;
}
interface Guardado {
  version: number;
  /** el día con el que se armaron los datos */
  desde: string;
  hechas: Hecha[];
  /** pantallas y cosas que ya se miraron, para el recorrido */
  vistas: string[];
  /** se trabaja sin señal: se cayó la red o alguien tocó el botón */
  corte?: "red" | "boton";
  /** lo que se hizo sin señal y espera para subir */
  cola: string[];
}
const nuevo = (desde: string, vistas: string[] = []): Guardado => ({ version: VERSION, desde, hechas: [], vistas, cola: [] });

export interface Demo {
  estado: "inicial" | "cargando" | "lista";
  b: Base;
  /** fecha y hora de Argentina */
  hoy: string;
  desde: string;
  persona?: Persona;
  senal: boolean;
  /** lo que espera señal para subir */
  cola: number;
  vistas: ReadonlySet<string>;
  aviso?: string;
}

const VACIA = new Base();
const INICIAL: Demo = { estado: "inicial", b: VACIA, hoy: "2026-01-01T00:00", desde: "2026-01-01", senal: true, cola: 0, vistas: new Set() };

export class Tienda {
  private base = VACIA;
  private demo = INICIAL;
  private oyentes = new Set<() => void>();
  private guardado = nuevo("");

  suscribir = (f: () => void) => {
    this.oyentes.add(f);
    return () => void this.oyentes.delete(f);
  };
  leer = () => this.demo;

  private publicar(cambios: Partial<Demo> = {}) {
    this.demo = { ...this.demo, ...cambios };
    for (const f of this.oyentes) f();
  }
  /** Avisa que la base cambió. */
  private refrescar(cambios: Partial<Demo> = {}) {
    const { desde, corte, cola, vistas } = this.guardado;
    this.publicar({ b: this.base.vista(), hoy: ahora(), desde, senal: !corte, cola: cola.length, vistas: new Set(vistas), ...cambios });
  }

  /* ---------- abrir ---------- */

  private abierta = false;
  abrir = () => {
    if (this.abierta) return;
    this.abierta = true;
    const quien = lee(sessionStorage, CLAVE_PERSONA) ?? lee(localStorage, CLAVE_PERSONA);
    this.publicar({ estado: "cargando", persona: PERSONAS.find((x) => x.usuario && x.id === quien) });
    // Primero se dibuja la pantalla; los dos meses de datos se arman enseguida.
    setTimeout(() => this.armar(), 30);
    addEventListener("storage", (e) => {
      if (e.key === CLAVE) this.sincronizar();
    });
    // Si la pestaña quedó abierta de un día para el otro.
    setInterval(() => {
      if (this.demo.estado === "lista" && dia(ahora()) !== dia(this.demo.hoy)) this.refrescar();
    }, 60_000);
  };

  private armar() {
    const hoy = dia(ahora());
    const g = guardadoValido();
    let aviso: string | undefined;
    if (g && g.version !== VERSION && g.hechas.length) aviso = "La demo se actualizó y arrancó de nuevo con los datos de hoy.";
    // Sin nada cargado, los datos se corren para terminar siempre esta mañana.
    this.guardado = g && g.version === VERSION && (g.hechas.length || g.desde === hoy) ? g : nuevo(hoy, g?.version === VERSION ? g.vistas : []);
    const base = sembrar(this.guardado.desde);
    let perdidas = 0;
    for (const h of this.guardado.hechas) if (!repetir(base, h)) perdidas++;
    if (perdidas) aviso = `${perdidas === 1 ? "Una carga tuya" : `${perdidas} cargas tuyas`} no se pudo volver a armar y quedó afuera.`;
    this.base = base;
    this.guardar();
    this.refrescar({ estado: "lista", aviso, persona: this.demo.persona && base.personas.get(this.demo.persona.id) });
  }

  /** Suma lo que se haya cargado desde otra pestaña. */
  private sincronizar() {
    const g = guardadoValido();
    if (!g || g.version !== VERSION) return;
    const mias = this.guardado.hechas;
    const sigue = g.desde === this.guardado.desde && g.hechas.length >= mias.length && mias.every((h, i) => h.id === g.hechas[i].id);
    if (!sigue) this.base = sembrar(g.desde);
    for (const h of sigue ? g.hechas.slice(mias.length) : g.hechas) repetir(this.base, h);
    const igual = JSON.stringify(g) === JSON.stringify(this.guardado);
    this.guardado = g;
    if (!igual) this.refrescar();
  }
  private guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(this.guardado));
    } catch {
      // Sin lugar o en privado: la demo sigue, pero no se acuerda al cerrar.
    }
  }

  /* ---------- hacer ---------- */

  hacer<N extends Nombre>(nombre: N, args: Args<N>): Resultado<N> {
    const { persona, senal } = this.demo;
    if (!persona) throw new Error("Falta elegir con quién entrar");
    this.sincronizar();
    // Los datos de la mañana pueden ser de más tarde que este momento.
    const previa = this.base.operaciones.todas().at(-1)?.fecha ?? "";
    const reloj = ahora();
    const h: Hecha = { id: nuevoId(), nombre, args, quien: persona.id, fecha: reloj > previa ? reloj : previa };
    const r = ejecutar(this.base, nombre, args, { id: h.id, usuarioId: h.quien, fecha: h.fecha });
    this.guardado = { ...this.guardado, hechas: [...this.guardado.hechas, h], cola: senal ? this.guardado.cola : [...this.guardado.cola, h.id] };
    this.guardar();
    this.refrescar({ aviso: undefined });
    return r;
  }

  /** Qué pasaría si se hiciera: corre la operación, mira cómo queda y deja todo como estaba. */
  ensayar<N extends Nombre, R>(nombre: N, args: Args<N>, mirar: (b: Base, grupo: string) => R): R | undefined {
    const { persona, hoy } = this.demo;
    if (!persona) return;
    try {
      return this.base.ensayo(() => {
        ejecutar(this.base, nombre, args, { id: "ensayo", usuarioId: persona.id, fecha: hoy });
        return mirar(this.base, "ensayo");
      });
    } catch (e) {
      if (e instanceof ErrorDeStock) return;
      throw e;
    }
  }

  /** El número de la última operación, para poder deshacerla. */
  ultima = () => this.guardado.hechas.at(-1)?.id ?? "";

  /** Se corta la señal: lo que se haga queda guardado y espera. */
  cortar = (corte: "red" | "boton") => {
    if (this.guardado.corte) return;
    this.guardado = { ...this.guardado, corte };
    this.guardar();
    this.refrescar();
  };
  /** Por qué se está sin señal, si se está. */
  corte = () => this.guardado.corte;
  /** Vuelve la señal y sube lo que esperaba. El número único de cada carga evita que entre dos veces. */
  volverSenal = () => {
    const esperaban = this.guardado.hechas.filter((h) => this.guardado.cola.includes(h.id));
    const antes = this.base.movimientos.cantidad;
    for (const h of esperaban) repetir(this.base, h);
    if (this.base.movimientos.cantidad !== antes) throw new Error("Una carga entró dos veces");
    this.guardado = { ...this.guardado, corte: undefined, cola: [] };
    if (esperaban.length) this.anotarVista("subida");
    this.guardar();
    this.refrescar();
    return esperaban.length;
  };

  /* ---------- quién y qué ---------- */

  entrar = (id: string | undefined) => {
    for (const s of [sessionStorage, localStorage])
      try {
        if (id) s.setItem(CLAVE_PERSONA, id);
        else s.removeItem(CLAVE_PERSONA);
      } catch {}
    this.publicar({ persona: PERSONAS.find((x) => x.id === id) });
  };
  private anotarVista(v: string) {
    if (this.guardado.vistas.includes(v)) return false;
    this.guardado = { ...this.guardado, vistas: [...this.guardado.vistas, v] };
    this.guardar();
    return true;
  }
  vista = (v: string) => {
    if (this.demo.estado === "lista" && this.anotarVista(v)) this.refrescar();
  };
  callar = () => this.publicar({ aviso: undefined });

  /** Borra lo hecho y vuelve a los datos de hoy. */
  reiniciar = () => {
    this.guardado = nuevo(dia(ahora()));
    this.base = sembrar(this.guardado.desde);
    this.guardar();
    this.refrescar({ aviso: undefined });
  };
}

// Sin https no hay randomUUID.
const nuevoId = () => ("randomUUID" in crypto ? crypto.randomUUID() : `x${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`);
function lee(s: Storage, clave: string) {
  try {
    return s.getItem(clave);
  } catch {
    return null;
  }
}
function guardadoValido(): Guardado | null {
  try {
    const g = JSON.parse(lee(localStorage, CLAVE) ?? "null") as Guardado | null;
    return g && Array.isArray(g.hechas) && Array.isArray(g.vistas) && /^\d{4}-\d\d-\d\d$/.test(g.desde) ? { ...g, cola: g.cola ?? [] } : null;
  } catch {
    return null;
  }
}
function repetir(b: Base, h: Hecha) {
  try {
    ejecutar(b, h.nombre, h.args as never, { id: h.id, usuarioId: h.quien, fecha: h.fecha });
    return true;
  } catch {
    return false;
  }
}

export const tienda = new Tienda();
export const useDemo = () => useSyncExternalStore(tienda.suscribir, tienda.leer, () => INICIAL);

/** Lo que usa cualquier pantalla: la base, el día y qué puede hacer quien mira. */
export function useStock() {
  const demo = useDemo();
  const { b, hoy, desde, vistas } = demo;
  const yo = demo.persona ?? PERSONAS[0];
  return useMemo(() => ({ b, hoy, desde, vistas, yo, puedo: (f: Funcion, n: Nivel = "V") => puede(b, yo.rol, f, n) }), [b, hoy, desde, vistas, yo]);
}

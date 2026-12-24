/**
 * La base de la demo: tablas en memoria con las mismas garantías que va a dar
 * Postgres en la versión real. Una operación entra entera o no entra, y los
 * movimientos no se borran ni se pisan.
 */
import { CATALOGO, Catalogo } from "@/lib/catalogo";
import type * as T from "./tipos";

type Fila = { id: string };

export class Tabla<F extends Fila> {
  private filas = new Map<string, F>();
  private indices = new Map<keyof F, Map<unknown, Set<string>>>();

  constructor(
    private base: Base,
    campos: (keyof F)[] = [],
  ) {
    for (const c of campos) this.indices.set(c, new Map());
  }

  get(id: string | undefined | null): F | undefined {
    return id == null ? undefined : this.filas.get(id);
  }
  /** Como get, pero si no está es un error del programa. */
  de(id: string): F {
    const f = this.filas.get(id);
    if (!f) throw new Error(`No existe el registro ${id}`);
    return f;
  }
  get cantidad() {
    return this.filas.size;
  }
  todas(): F[] {
    return [...this.filas.values()];
  }
  /** Las filas que tienen ese valor en un campo con índice, en el orden en que entraron. */
  por(campo: keyof F, valor: unknown): F[] {
    const ids = this.indices.get(campo)?.get(valor);
    return ids ? [...ids].map((i) => this.filas.get(i)!) : [];
  }

  agregar(f: F): F {
    if (this.filas.has(f.id)) throw new Error(`El registro ${f.id} ya existe`);
    this.poner(f);
    this.base.anotar(() => this.quitar(f.id));
    return f;
  }
  cambiar(id: string, cambios: Partial<F>): F {
    const antes = this.de(id);
    const f = { ...antes, ...cambios };
    this.poner(f, antes);
    this.base.anotar(() => this.poner(antes, f));
    return f;
  }
  /** Solo para borradores: lo que ya se confirmó no se borra, se anula. */
  borrar(id: string) {
    const f = this.de(id);
    this.quitar(id);
    this.base.anotar(() => this.poner(f));
  }

  private poner(f: F, antes?: F) {
    this.filas.set(f.id, f);
    for (const [c, m] of this.indices) {
      if (antes && antes[c] === f[c]) continue;
      if (antes) m.get(antes[c])?.delete(f.id);
      let s = m.get(f[c]);
      if (!s) m.set(f[c], (s = new Set()));
      s.add(f.id);
    }
  }
  private quitar(id: string) {
    const f = this.filas.get(id);
    if (!f) return;
    this.filas.delete(id);
    for (const [c, m] of this.indices) m.get(f[c])?.delete(id);
  }
}

export class Base {
  private diario: (() => void)[] | null = null;
  /** sube con cada operación que se escribe */
  version = 0;

  personas = new Tabla<T.Persona>(this);
  permisos = new Tabla<T.Permiso>(this);
  proveedores = new Tabla<T.Proveedor>(this);
  ubicaciones = new Tabla<T.Ubicacion>(this, ["estante"]);
  sectores = new Tabla<T.Sector>(this);
  ocs = new Tabla<T.Oc>(this);
  listas = new Tabla<T.ListaMateriales>(this);

  articulos = new Tabla<T.Articulo>(this, ["codigo", "familia", "rubro"]);
  alias = new Tabla<T.Alias>(this, ["articuloId", "texto"]);
  existencias = new Tabla<T.Existencia>(this, ["articuloId", "ubicacionId"]);
  series = new Tabla<T.Serie>(this, ["articuloId"]);
  lotes = new Tabla<T.Lote>(this, ["articuloId"]);

  movimientos = new Tabla<T.Movimiento>(this, ["articuloId", "grupo", "renglonId", "origenId"]);
  ajustes = new Tabla<T.Ajuste>(this, ["movimientoId", "articuloId", "grupo"]);

  recepciones = new Tabla<T.Recepcion>(this, ["proveedorId", "notaId"]);
  renglonesRecepcion = new Tabla<T.RenglonRecepcion>(this, ["recepcionId", "articuloId"]);
  facturas = new Tabla<T.Factura>(this, ["proveedorId"]);
  renglonesFactura = new Tabla<T.RenglonFactura>(this, ["facturaId", "articuloId"]);
  cruces = new Tabla<T.Cruce>(this, ["renglonFacturaId", "renglonRecepcionId"]);
  notas = new Tabla<T.NotaPedido>(this, ["proveedorId"]);
  renglonesNota = new Tabla<T.RenglonNota>(this, ["notaId", "articuloId"]);
  reclamos = new Tabla<T.Reclamo>(this);

  vales = new Tabla<T.Vale>(this);
  renglonesVale = new Tabla<T.RenglonVale>(this, ["valeId", "articuloId"]);
  reservas = new Tabla<T.Reserva>(this, ["articuloId", "ocId"]);
  prestamos = new Tabla<T.Prestamo>(this, ["articuloId", "personaId"]);
  envases = new Tabla<T.EnvaseDevuelto>(this, ["articuloId"]);
  cotizaciones = new Tabla<T.Cotizacion>(this);

  conteos = new Tabla<T.Conteo>(this);
  renglonesConteo = new Tabla<T.RenglonConteo>(this, ["conteoId", "articuloId"]);
  bajas = new Tabla<T.Baja>(this, ["articuloId"]);
  solicitudes = new Tabla<T.Solicitud>(this);
  valoresNuevos = new Tabla<T.ValorNuevo>(this);
  familiasNuevas = new Tabla<T.FamiliaNueva>(this);
  rubrosNuevos = new Tabla<T.RubroNuevo>(this);
  cierres = new Tabla<T.Cierre>(this);

  planchas = new Tabla<T.Plancha>(this);
  ingresosChapa = new Tabla<T.IngresoChapa>(this);
  consumosChapa = new Tabla<T.ConsumoChapa>(this, ["ocId"]);

  operaciones = new Tabla<T.OperacionHecha>(this);
  private contadores = new Tabla<{ id: string; valor: number }>(this);

  /** Anota cómo se deshace una escritura, por si la operación falla a mitad de camino. */
  anotar(deshacer: () => void) {
    this.diario?.push(deshacer);
  }

  /** Corre algo entero o no lo corre: si falla, vuelve todo atrás. */
  transaccion<R>(fn: () => R): R {
    if (this.diario) return fn();
    const pasos: (() => void)[] = (this.diario = []);
    try {
      const r = fn();
      this.diario = null;
      this.version++;
      return r;
    } catch (e) {
      this.diario = null;
      for (let i = pasos.length - 1; i >= 0; i--) pasos[i]();
      throw e;
    }
  }

  /** Corre algo, mira cómo quedaría y lo vuelve atrás. */
  ensayo<R>(fn: () => R): R {
    const pasos: (() => void)[] = (this.diario = []);
    try {
      return fn();
    } finally {
      this.diario = null;
      for (let i = pasos.length - 1; i >= 0; i--) pasos[i]();
    }
  }

  siguiente(serie: string, desde = 1): number {
    const c = this.contadores.get(serie);
    if (!c) {
      this.contadores.agregar({ id: serie, valor: desde });
      return desde;
    }
    return this.contadores.cambiar(serie, { valor: c.valor + 1 }).valor;
  }
  /** Hace que el próximo número de una serie sea este. */
  numerar(serie: string, proximo: number) {
    if (this.contadores.get(serie)) this.contadores.cambiar(serie, { valor: proximo - 1 });
    else this.contadores.agregar({ id: serie, valor: proximo - 1 });
  }
  ultimo(serie: string): number {
    return this.contadores.get(serie)?.valor ?? 0;
  }
  /** Las mismas tablas con otra identidad, para que la pantalla note que algo cambió. */
  vista(): Base {
    return Object.assign(Object.create(Base.prototype), this);
  }
}

/** Un error que se le muestra a la persona: dice qué pasó y cómo seguir. */
export class ErrorDeStock extends Error {
  constructor(
    mensaje: string,
    readonly seguir?: { texto: string; ruta: string },
  ) {
    super(mensaje);
    this.name = "ErrorDeStock";
  }
}

const catalogos = new WeakMap<Tabla<T.FamiliaNueva>, { clave: string; catalogo: Catalogo }>();
/** El catálogo con las familias y los valores que se fueron aprobando. */
export function catalogoDe(b: Base): Catalogo {
  const clave = `${b.familiasNuevas.cantidad}.${b.valoresNuevos.cantidad}.${b.rubrosNuevos.cantidad}`;
  if (clave === "0.0.0") return CATALOGO;
  let c = catalogos.get(b.familiasNuevas);
  if (c?.clave !== clave)
    catalogos.set(b.familiasNuevas, (c = { clave, catalogo: new Catalogo(b.familiasNuevas.todas(), b.valoresNuevos.todas(), b.rubrosNuevos.todas()) }));
  return c.catalogo;
}

/** Cantidades con tres decimales, sin restos de coma flotante. */
export const r3 = (n: number) => Math.round(n * 1000) / 1000;

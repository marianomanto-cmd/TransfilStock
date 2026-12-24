import { type Base, ErrorDeStock, r3 } from "../base";
import { recalcular } from "../costos";
import { alcanza, exigir, nivelDe } from "../permisos";
import type { Articulo, Destino, Funcion, Movimiento, Nivel, Persona, TipoMovimiento } from "../tipos";
import { conDecimales } from "@/lib/catalogo";

/** Quién hace la operación, cuándo, y el número único que evita que entre dos veces. */
export interface Pedido {
  id: string;
  usuarioId: string;
  /** ISO, hora local */
  fecha: string;
}

export class Contexto {
  readonly grupo: string;
  readonly fecha: string;
  readonly usuario: Persona;
  motivo = "Ajuste de costo";
  private tocados = new Set<string>();
  private renglon = 0;

  constructor(
    readonly b: Base,
    p: Pedido,
  ) {
    this.grupo = p.id;
    this.fecha = p.fecha;
    this.usuario = b.personas.de(p.usuarioId);
  }

  exigir(f: Funcion, n: Nivel) {
    exigir(this.b, this.usuario.rol, f, n);
  }
  puede(f: Funcion, n: Nivel) {
    return alcanza(nivelDe(this.b, this.usuario.rol, f), n);
  }
  id(prefijo: string) {
    return `${prefijo}${this.b.siguiente(prefijo)}`;
  }

  /** Escribe un movimiento y actualiza existencia, serie y lote. */
  mover(m: {
    tipo: TipoMovimiento;
    articuloId: string;
    cantidad: number;
    ubicacionId: string;
    valorInicial?: number;
  } & Partial<Movimiento>): Movimiento {
    const { b } = this;
    const art = b.articulos.de(m.articuloId);
    const cantidad = r3(m.cantidad);
    if (!cantidad) throw new ErrorDeStock(`Falta la cantidad de ${art.codigo}.`);
    if (!conDecimales(art.unidad) && !Number.isInteger(cantidad))
      throw new ErrorDeStock(`${art.codigo} se cuenta por unidad entera: ${String(cantidad).replace(".", ",")} no va.`);
    const mov = b.movimientos.agregar({
      deInicial: 0,
      provisorio: false,
      valorInicial: 0,
      valor: 0,
      ...m,
      cantidad,
      id: `${this.grupo}.${++this.renglon}`,
      orden: b.siguiente("orden"),
      grupo: this.grupo,
      fecha: this.fecha,
      usuarioId: this.usuario.id,
    });
    if (m.tipo === "traslado") {
      this.existencia(m.articuloId, m.ubicacionId, -cantidad);
      this.existencia(m.articuloId, m.haciaId!, cantidad);
    } else this.existencia(m.articuloId, m.ubicacionId, cantidad);
    if (m.loteId && m.tipo !== "traslado") {
      const l = b.lotes.de(m.loteId);
      b.lotes.cambiar(l.id, { saldo: r3(l.saldo + cantidad) });
    }
    this.tocados.add(m.articuloId);
    return mov;
  }

  private existencia(articuloId: string, ubicacionId: string, cambio: number) {
    const { b } = this;
    if (!b.ubicaciones.get(ubicacionId)) throw new ErrorDeStock(`No existe la ubicación ${ubicacionId}.`);
    const id = `${articuloId}|${ubicacionId}`;
    const e = b.existencias.get(id);
    if (e) b.existencias.cambiar(id, { cantidad: r3(e.cantidad + cambio) });
    else b.existencias.agregar({ id, articuloId, ubicacionId, cantidad: cambio });
  }

  tocar(articuloId: string) {
    this.tocados.add(articuloId);
  }
  /** Rehace los costos de todo lo que se movió. */
  costear() {
    for (const id of this.tocados) if (this.b.articulos.de(id).control === "l") this.acomodarLotes(id);
    for (const id of this.tocados)
      recalcular(this.b, id, { grupo: this.grupo, fecha: this.fecha, motivo: this.motivo });
    this.tocados.clear();
  }

  /**
   * Lo que se entregó en rojo no tenía lote. Cuando entra material, se descuenta
   * del que vence primero, así los lotes siempre suman lo que hay.
   */
  private acomodarLotes(articuloId: string) {
    const lotes = this.b.lotes.por("articuloId", articuloId).sort((x, y) => x.vence.localeCompare(y.vence));
    if (!lotes.length) return;
    const hay = Math.max(0, r3(this.b.existencias.por("articuloId", articuloId).reduce((s, e) => s + e.cantidad, 0)));
    const saldo = new Map(lotes.map((l) => [l.id, Math.max(0, l.saldo)]));
    let sobra = r3([...saldo.values()].reduce((s, q) => s + q, 0) - hay);
    if (sobra < 0) saldo.set(lotes.at(-1)!.id, r3(saldo.get(lotes.at(-1)!.id)! - sobra));
    for (const l of lotes) {
      if (sobra <= 0) break;
      const q = Math.min(sobra, saldo.get(l.id)!);
      saldo.set(l.id, r3(saldo.get(l.id)! - q));
      sobra = r3(sobra - q);
    }
    for (const l of lotes) if (saldo.get(l.id) !== l.saldo) this.b.lotes.cambiar(l.id, { saldo: saldo.get(l.id)! });
  }

  /** El artículo vigente: si dos se unieron, sigue al que quedó. */
  articulo(id: string): Articulo {
    let a = this.b.articulos.get(id);
    while (a?.estado === "unido") a = this.b.articulos.get(a.unidoA);
    if (!a) throw new ErrorDeStock("Ese artículo no existe.", { texto: "Buscar en artículos", ruta: "/articulos" });
    return a;
  }

  destino(d: Destino): Destino {
    if (d.tipo === "oc") {
      const oc = this.b.ocs.get(d.id);
      if (!oc) throw new ErrorDeStock(`No existe la OC ${d.id}.`);
      if (oc.estado === "terminada")
        throw new ErrorDeStock(`La OC ${d.id} está terminada y no recibe más material. Elegí otra OC o un sector.`);
    } else if (d.tipo === "sector" ? !this.b.sectores.get(d.id) : !this.b.personas.get(d.id))
      throw new ErrorDeStock("Falta elegir a dónde va el material.");
    return d;
  }
}

/** Una operación: qué permiso pide y qué hace. */
export interface Operacion<A, R> {
  hacer: (c: Contexto, args: A) => R;
}
export const operacion = <A, R>(hacer: (c: Contexto, args: A) => R): Operacion<A, R> => ({ hacer });

export const mismoDestino = (a: Destino | undefined, b: Destino | undefined) =>
  !!a && !!b && a.tipo === b.tipo && a.id === b.id;

export function positiva(n: number, que: string) {
  if (!(n > 0)) throw new ErrorDeStock(`${que}: la cantidad tiene que ser mayor que cero.`);
  return r3(n);
}

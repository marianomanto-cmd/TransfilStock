import { ErrorDeStock, r3 } from "../base";
import { type LineaDelMes, equacion } from "../consultas";
import { dia, mes as mesDe, nombreMes, sumarMeses } from "@/lib/fechas";
import { cantidad as cant } from "@/lib/formato";
import type { Articulo, Destino, Funcion, Nivel, RenglonLista, Rol, Vale } from "../tipos";
import { operacion, positiva } from "./nucleo";

/* ---------- vales del taller ---------- */

export const pedirVale = operacion(
  (
    c,
    a: {
      destino: Destino;
      personaId: string;
      sector: string;
      para: Vale["para"];
      comentario?: string;
      renglones: { articuloId: string; cantidad: number }[];
    },
  ) => {
    c.exigir("entregas", "P");
    const { b } = c;
    const destino = c.destino(a.destino);
    if (!b.personas.get(a.personaId)) throw new ErrorDeStock("Falta decir quién retira.");
    const renglones = a.renglones.filter((r) => r.cantidad > 0);
    if (!renglones.length) throw new ErrorDeStock("El vale no tiene nada: agregá al menos un artículo.");
    const numero = String(b.siguiente("vale", 151)).padStart(4, "0");
    const id = `V${numero}`;
    b.vales.agregar({
      id,
      numero,
      destino,
      personaId: a.personaId,
      pedidoPor: c.usuario.id,
      sector: a.sector,
      fecha: c.fecha,
      para: a.para,
      comentario: a.comentario?.trim() || undefined,
      estado: "pedido",
    });
    for (const r of renglones) {
      const art = c.articulo(r.articuloId);
      if (esHerramienta(art)) throw new ErrorDeStock(`${art.codigo} es una herramienta: se pide prestada en el pañol, no va en un vale.`);
      if (art.rubro === "epp" && destino.tipo !== "persona")
        throw new ErrorDeStock(`${art.descripcion} se entrega a una persona. Pedilo en un vale aparte, a nombre de quien lo va a usar.`);
      b.renglonesVale.agregar({ id: c.id("RV"), valeId: id, articuloId: art.id, cantidad: positiva(r.cantidad, art.codigo), entregada: 0 });
    }
    return { valeId: id, numero };
  },
);

export const prepararVale = operacion((c, a: { valeId: string }) => {
  c.exigir("entregas", "O");
  const v = c.b.vales.de(a.valeId);
  if (v.estado === "pedido") c.b.vales.cambiar(v.id, { estado: "en preparación" });
  return { valeId: v.id };
});

export const anularVale = operacion((c, a: { valeId: string }) => {
  const v = c.b.vales.de(a.valeId);
  if (v.personaId !== c.usuario.id && v.pedidoPor !== c.usuario.id) c.exigir("entregas", "O");
  if (v.estado !== "pedido" && v.estado !== "en preparación") throw new ErrorDeStock(`El vale ${v.numero} está ${v.estado}: ya no se anula.`);
  c.b.vales.cambiar(v.id, { estado: "anulado" });
  return { valeId: v.id };
});

/* ---------- lista de materiales y reservas ---------- */

export const cargarLista = operacion((c, a: { ocId: string; renglones: RenglonLista[] }) => {
  c.exigir("listas", "O");
  const { b } = c;
  c.destino({ tipo: "oc", id: a.ocId });
  const juntos = new Map<string, number>();
  for (const r of a.renglones) if (r.cantidad > 0) juntos.set(c.articulo(r.articuloId).id, r3((juntos.get(r.articuloId) ?? 0) + r.cantidad));
  const lista = {
    ocId: a.ocId,
    renglones: [...juntos].map(([articuloId, cantidad]) => ({ articuloId, cantidad })),
    autorId: c.usuario.id,
    fecha: c.fecha,
  };
  if (!lista.renglones.length) throw new ErrorDeStock("La lista de materiales está vacía.");
  const id = `LM${a.ocId}`;
  if (b.listas.get(id)) b.listas.cambiar(id, lista);
  else b.listas.agregar({ id, ...lista });
  return { ocId: a.ocId, renglones: lista.renglones.length };
});

export const reservar = operacion((c, a: { ocId: string; renglones: { articuloId: string; cantidad: number }[] }) => {
  if (!c.puede("listas", "O")) c.exigir("entregas", "O");
  c.destino({ tipo: "oc", id: a.ocId });
  let n = 0;
  for (const r of a.renglones) {
    if (!(r.cantidad > 0)) continue;
    const art = c.articulo(r.articuloId);
    c.b.reservas.agregar({ id: c.id("RS"), articuloId: art.id, ocId: a.ocId, cantidad: r3(r.cantidad), entregada: 0, estado: "activa" });
    n++;
  }
  if (!n) throw new ErrorDeStock("No hay nada para reservar: lo que falta de la lista ya está reservado.");
  return { ocId: a.ocId, renglones: n };
});

export const liberarReserva = operacion((c, a: { reservaId: string }) => {
  if (!c.puede("listas", "O")) c.exigir("entregas", "O");
  const r = c.b.reservas.de(a.reservaId);
  if (r.estado !== "activa") throw new ErrorDeStock("Esa reserva ya no está activa.");
  c.b.reservas.cambiar(r.id, { estado: "liberada" });
  return { reservaId: r.id };
});

/* ---------- herramientas ---------- */

export const prestadas = (c: { b: import("../base").Base }, articuloId: string) =>
  c.b.prestamos.por("articuloId", articuloId).reduce((s, p) => s + (p.devuelto ? 0 : p.cantidad), 0);

/** Lo que se presta y vuelve: las herramientas, lleven o no número de serie. */
export const esHerramienta = (a: Pick<Articulo, "control" | "rubro">) => a.control === "p" || a.rubro === "herr";

export const prestar = operacion((c, a: { articuloId: string; personaId: string; cantidad: number; vence: string; serieId?: string; comentario?: string }) => {
  c.exigir("entregas", "O");
  const { b } = c;
  const art = c.articulo(a.articuloId);
  if (!esHerramienta(art)) throw new ErrorDeStock(`${art.codigo} no es una herramienta: se entrega y no vuelve.`, { texto: "Entregarlo", ruta: `/entregar?articulo=${art.id}` });
  if (!b.personas.get(a.personaId)) throw new ErrorDeStock("Falta decir a quién se le presta.");
  const cantidad = positiva(a.cantidad, art.codigo);
  const libres = r3(art.existencia - prestadas(c, art.id));
  if (cantidad > libres) {
    const quien = b.prestamos.por("articuloId", art.id).filter((p) => !p.devuelto).map((p) => b.personas.de(p.personaId).nombre);
    throw new ErrorDeStock(libres > 0 ? `Quedan ${cant(libres, art.unidad)} de ${art.codigo} en el pañol.` : `No queda ninguna en el pañol. La tiene ${quien.join(" y ")}.`);
  }
  if (art.control === "s") {
    const serie = b.series.get(a.serieId);
    if (cantidad !== 1 || serie?.articuloId !== art.id || serie.estado !== "stock") throw new ErrorDeStock(`Elegí qué unidad de ${art.codigo} se presta.`);
    if (b.prestamos.por("articuloId", art.id).some((p) => !p.devuelto && p.serieId === serie.id)) throw new ErrorDeStock(`La unidad ${serie.numero} ya está prestada.`);
  }
  if (dia(a.vence) < dia(c.fecha)) throw new ErrorDeStock("La fecha de devolución ya pasó.");
  const p = b.prestamos.agregar({ id: c.id("PR"), articuloId: art.id, serieId: a.serieId, personaId: a.personaId, cantidad, fecha: c.fecha, vence: a.vence, comentario: a.comentario?.trim() || undefined });
  return { prestamoId: p.id };
});

export const devolverPrestamo = operacion((c, a: { prestamoId: string }) => {
  c.exigir("entregas", "O");
  const p = c.b.prestamos.de(a.prestamoId);
  if (p.devuelto) throw new ErrorDeStock("Esa herramienta ya había vuelto.");
  c.b.prestamos.cambiar(p.id, { devuelto: c.fecha });
  return { prestamoId: p.id };
});

/* ---------- envases ---------- */

/** Tubos llenos en el pañol y los que están afuera y hay que devolver. */
export function envasesDe(c: { b: import("../base").Base }, articuloId: string) {
  const { b } = c;
  const entregados = b.movimientos
    .por("articuloId", articuloId)
    .filter((m) => (m.tipo === "entrega" || m.tipo === "devolucion") && !m.anuladoPor)
    .reduce((s, m) => s - m.cantidad, 0);
  const devueltos = b.envases.por("articuloId", articuloId).reduce((s, e) => s + e.cantidad, 0);
  return { llenos: b.articulos.de(articuloId).existencia, afuera: r3(entregados - devueltos) };
}

export const devolverEnvase = operacion((c, a: { articuloId: string; proveedorId: string; cantidad: number; remito: string }) => {
  c.exigir("ingresos", "O");
  const art = c.articulo(a.articuloId);
  if (art.control !== "e") throw new ErrorDeStock(`${art.codigo} no tiene envase para devolver.`);
  const cantidad = positiva(a.cantidad, art.codigo);
  const { afuera } = envasesDe(c, art.id);
  if (cantidad > afuera) throw new ErrorDeStock(afuera > 0 ? `Hay ${afuera} vacíos para devolver, no ${cantidad}.` : "No hay envases vacíos para devolver.");
  if (!a.remito.trim()) throw new ErrorDeStock("Falta el número de remito de devolución: es lo que evita que cobren el envase.");
  c.b.envases.agregar({ id: c.id("EN"), articuloId: art.id, proveedorId: a.proveedorId, cantidad, remito: a.remito.trim(), fecha: c.fecha, usuarioId: c.usuario.id });
  return { articuloId: art.id };
});

/* ---------- cierre de mes ---------- */

export const cerrarMes = operacion((c, a: { mes: string }) => {
  c.exigir("cierre", "A");
  const { b } = c;
  if (a.mes >= mesDe(c.fecha)) throw new ErrorDeStock(`${nombreMes(a.mes)} todavía no terminó.`);
  if (b.cierres.get(a.mes)) throw new ErrorDeStock(`${nombreMes(a.mes)} ya está cerrado.`);
  const ultimo = b.cierres.todas().at(-1)?.id;
  if (ultimo && a.mes !== sumarMeses(ultimo, 1)) throw new ErrorDeStock(`Antes hay que cerrar ${nombreMes(sumarMeses(ultimo, 1))}.`);
  const { rubros, total, diferencia } = equacion(b, a.mes);
  if (diferencia) throw new ErrorDeStock("La cuenta del mes no da: hay movimientos para revisar.");
  const guardar = ({ inicial, compras, consumos, ajustes, final }: LineaDelMes) => ({ inicial, compras, consumos, ajustes, final });
  b.cierres.agregar({
    id: a.mes,
    fecha: c.fecha,
    usuarioId: c.usuario.id,
    rubros: Object.fromEntries(rubros.map((r) => [r.rubro, guardar(r)])),
    total: guardar(total),
  });
  return { mes: a.mes };
});

/* ---------- permisos ---------- */

export const cambiarPermiso = operacion((c, a: { rol: Rol; funcion: Funcion; nivel: Nivel }) => {
  c.exigir("usuarios", "O");
  if (a.rol === c.usuario.rol && a.funcion === "usuarios") throw new ErrorDeStock("Nadie se cambia a sí mismo el permiso de usuarios: quedaría la app sin quien los administre.");
  c.b.permisos.cambiar(`${a.rol}.${a.funcion}`, { nivel: a.nivel });
  return a;
});

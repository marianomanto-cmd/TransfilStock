import { ErrorDeStock, r3 } from "../base";
import { diaCorto } from "@/lib/fechas";
import { cantidad as cant, precio as enPesos } from "@/lib/formato";
import type { Destino, NotaPedido, RenglonFactura, RenglonRecepcion, Tratamiento } from "../tipos";
import { type Contexto, operacion, positiva } from "./nucleo";
import { faltaLlegar } from "../consultas";
import { actualizarNota, actualizarRecepcion, reclamar, recordarNombre } from "./panol";

/* ---------- cruce de los tres comprobantes ---------- */

export const sinFacturar = (rr: RenglonRecepcion) => Math.max(0, r3(rr.cantidad - rr.devuelto - rr.facturado));
/** Dos precios son el mismo si no difieren ni en un centavo. */
export const otroPrecio = (a: number, b: number) => Math.abs(a - b) >= 1;

/** Renglones recibidos de un proveedor que todavía esperan factura. Primero los de la misma nota de pedido. */
export function esperanFactura(c: Pick<Contexto, "b">, proveedorId: string, articuloId: string, notaId?: string) {
  const { b } = c;
  return b.renglonesRecepcion
    .por("articuloId", articuloId)
    .map((rr) => ({ rr, rec: b.recepciones.de(rr.recepcionId) }))
    .filter(({ rr, rec }) => rec.proveedorId === proveedorId && rec.estado !== "anulada" && sinFacturar(rr) > 0)
    .sort((x, y) => Number(!!notaId && y.rec.notaId === notaId) - Number(!!notaId && x.rec.notaId === notaId) || x.rec.fecha.localeCompare(y.rec.fecha))
    .map((x) => x.rr);
}

function emparejar(c: Contexto, rf: RenglonFactura, rr: RenglonRecepcion, cantidad: number, precio: number) {
  const { b } = c;
  b.cruces.agregar({ id: c.id("CR"), renglonFacturaId: rf.id, renglonRecepcionId: rr.id, cantidad, precio });
  b.renglonesRecepcion.cambiar(rr.id, {
    facturado: r3(rr.facturado + cantidad),
    importeFacturado: rr.importeFacturado + Math.round(cantidad * precio),
  });
  const f = b.renglonesFactura.de(rf.id);
  b.renglonesFactura.cambiar(rf.id, { cruzada: r3(f.cruzada + cantidad) });
  actualizarRecepcion(c, rr.recepcionId);
  c.tocar(rr.articuloId);
}

/**
 * Empareja lo que coincide y deja marcado lo que no.
 * Con `aprobar` en "factura" o "nota" se resuelve la diferencia de precio con ese valor.
 */
export function cruzarRenglon(c: Contexto, renglonId: string, aprobar?: "factura" | "nota") {
  const { b } = c;
  const rf = b.renglonesFactura.de(renglonId);
  if (rf.tratamiento !== "stock" || !rf.articuloId) {
    if (rf.estado !== "coincide") b.renglonesFactura.cambiar(rf.id, { estado: "coincide" });
    return { reclamar: 0 };
  }
  const f = b.facturas.de(rf.facturaId);
  let falta = r3(rf.cantidad - rf.cruzada - rf.reclamada);
  let conOtroPrecio = 0;
  let diferencia = 0;
  let recibido = rf.cruzada;
  for (const rr of esperanFactura(c, f.proveedorId, rf.articuloId, f.notaId)) {
    if (falta <= 0) break;
    const q = Math.min(falta, sinFacturar(rr));
    falta = r3(falta - q);
    recibido = r3(recibido + q);
    // El precio se compara contra la nota de pedido. Sin nota no hay contra qué comparar.
    if (rr.origenPrecio === "nota" && otroPrecio(rr.precioProvisorio, rf.precio)) {
      if (!aprobar) {
        conOtroPrecio = r3(conOtroPrecio + q);
        continue;
      }
      if (aprobar === "nota") diferencia += Math.round(q * rf.precio) - Math.round(q * rr.precioProvisorio);
      emparejar(c, rf, rr, q, aprobar === "nota" ? rr.precioProvisorio : rf.precio);
    } else emparejar(c, rf, rr, q, rf.precio);
  }
  const motivo =
    conOtroPrecio > 0 ? (falta > 0 ? "precio y cantidad" : "precio") : falta > 0 && recibido > 0 ? "cantidad" : undefined;
  b.renglonesFactura.cambiar(rf.id, {
    estado: motivo ? "diferencia" : falta > 0 ? "sin recibir" : aprobar === "nota" ? "reclamado" : aprobar ? "aprobado" : rf.estado === "sin recibir" || rf.estado === "diferencia" ? "coincide" : rf.estado,
    motivo,
    ...(aprobar ? { resueltoPor: c.usuario.id } : null),
  });
  return { reclamar: diferencia };
}

/** Después de recibir: si la factura había llegado antes, se cruza ahora. */
export function cruzarPendientes(c: Contexto, proveedorId: string, articuloId: string) {
  const { b } = c;
  for (const rf of b.renglonesFactura.por("articuloId", articuloId)) {
    if (rf.estado !== "sin recibir" && rf.estado !== "diferencia") continue;
    if (b.facturas.de(rf.facturaId).proveedorId !== proveedorId) continue;
    cruzarRenglon(c, rf.id);
    actualizarFactura(c, rf.facturaId);
  }
}

export function actualizarFactura(c: Contexto, facturaId: string) {
  const rs = c.b.renglonesFactura.por("facturaId", facturaId);
  c.b.facturas.cambiar(facturaId, {
    estado: rs.some((r) => r.estado === "diferencia")
      ? "con diferencias"
      : rs.some((r) => r.estado === "sin recibir")
        ? "espera el material"
        : "cruzada",
  });
}

export interface RenglonACargar {
  texto: string;
  articuloId?: string;
  cantidad: number;
  /** centavos por unidad, en la moneda de la factura y sin IVA */
  precio: number;
  tratamiento: Tratamiento;
  ocId?: string;
}

export const cargarFactura = operacion(
  (
    c,
    a: {
      proveedorId: string;
      numero: string;
      fecha: string;
      moneda: "ARS" | "USD";
      cotizacion: number;
      notaId?: string;
      renglones: RenglonACargar[];
    },
  ) => {
    c.exigir("cruce", "O");
    const { b } = c;
    const prov = b.proveedores.get(a.proveedorId);
    if (!prov) throw new ErrorDeStock("Falta elegir el proveedor.");
    const numero = a.numero.trim();
    if (!numero) throw new ErrorDeStock("Falta el número de la factura.");
    const ya = b.facturas.por("proveedorId", prov.id).find((f) => f.numero === numero);
    if (ya)
      throw new ErrorDeStock(`La factura ${numero} de ${prov.nombre} ya se cargó el ${diaCorto(ya.cargada)}.`, {
        texto: "Ver la anterior",
        ruta: `/cruce/${ya.id}`,
      });
    const renglones = a.renglones.filter((r) => r.cantidad > 0);
    if (!renglones.length) throw new ErrorDeStock("La factura no tiene renglones.");
    const cotizacion = a.moneda === "USD" ? a.cotizacion : 1;
    if (!(cotizacion > 0)) throw new ErrorDeStock("Falta el tipo de cambio de la factura.");
    const f = b.facturas.agregar({
      id: c.id("FC"),
      numero,
      proveedorId: prov.id,
      fecha: a.fecha,
      cargada: c.fecha,
      moneda: a.moneda,
      cotizacion,
      notaId: a.notaId,
      estado: "espera el material",
    });
    c.motivo = `Factura ${numero}`;
    for (const r of renglones) {
      const cantidad = positiva(r.cantidad, r.texto);
      if (r.tratamiento === "stock" && !r.articuloId) throw new ErrorDeStock(`Falta elegir el artículo de «${r.texto}».`);
      if ((r.tratamiento === "directo" || r.tratamiento === "servicio") && !r.ocId)
        throw new ErrorDeStock(`«${r.texto}» no pasa por el pañol: falta decir a qué OC se carga.`);
      if (!(r.precio >= 0)) throw new ErrorDeStock(`Falta el precio de «${r.texto}».`);
      const rf = b.renglonesFactura.agregar({
        id: c.id("RF"),
        facturaId: f.id,
        texto: r.texto.trim(),
        articuloId: r.tratamiento === "stock" ? c.articulo(r.articuloId!).id : undefined,
        cantidad,
        precio: Math.round(r.precio * cotizacion),
        precioOrigen: a.moneda === "USD" ? r.precio : undefined,
        tratamiento: r.tratamiento,
        ocId: r.tratamiento === "stock" ? undefined : r.ocId,
        cruzada: 0,
        reclamada: 0,
        estado: "sin recibir",
      });
      if (rf.articuloId) recordarNombre(c, b.articulos.de(rf.articuloId), rf.texto, prov.id);
      cruzarRenglon(c, rf.id);
    }
    actualizarFactura(c, f.id);
    c.costear();
    return { facturaId: f.id, numero, estado: b.facturas.de(f.id).estado };
  },
);

export type Decision = "aprobar" | "reclamar precio" | "reclamar faltante" | "esperar";

export const resolverCruce = operacion((c, a: { decisiones: { renglonId: string; decision: Decision }[] }) => {
  const { b } = c;
  if (!a.decisiones.length) throw new ErrorDeStock("No hay diferencias para resolver.");
  const facturas = new Set<string>();
  for (const { renglonId, decision } of a.decisiones) {
    // Reclamar o esperar lo hace quien compra; cambiar un costo, no.
    c.exigir("cruce", decision === "aprobar" || decision === "reclamar precio" ? "A" : "O");
    const rf = b.renglonesFactura.de(renglonId);
    if (rf.estado !== "diferencia") throw new ErrorDeStock("Ese renglón ya estaba resuelto.", { texto: "Ver la factura", ruta: `/cruce/${rf.facturaId}` });
    const f = b.facturas.de(rf.facturaId);
    const art = b.articulos.de(rf.articuloId!);
    c.motivo = `Factura ${f.numero}`;
    if (decision === "aprobar" || decision === "reclamar precio") {
      const { reclamar: importe } = cruzarRenglon(c, rf.id, decision === "aprobar" ? "factura" : "nota");
      if (importe > 0) {
        const q = b.renglonesFactura.de(rf.id).cruzada;
        reclamar(c, "precio", f.proveedorId, art, q, importe, `Factura ${f.numero}: vino a ${enPesos(rf.precio)} y se había pactado ${enPesos(rf.precio - importe / q)}`, rf.id);
      }
    } else {
      const falta = r3(rf.cantidad - rf.reclamada - rf.cruzada - conRecepcion(c, rf));
      if (!(falta > 0)) throw new ErrorDeStock("En ese renglón no falta material: la diferencia es de precio.");
      if (decision === "reclamar faltante") {
        b.renglonesFactura.cambiar(rf.id, { reclamada: r3(rf.reclamada + falta) });
        reclamar(c, "faltante", f.proveedorId, art, falta, Math.round(falta * rf.precio), `Factura ${f.numero}: facturaron ${cant(rf.cantidad, art.unidad)} y llegaron ${cant(r3(rf.cantidad - falta), art.unidad)}`, rf.id);
      }
      const resto = b.renglonesFactura.de(rf.id);
      const conPrecio = rf.motivo === "precio y cantidad";
      b.renglonesFactura.cambiar(rf.id, {
        estado: conPrecio ? "diferencia" : decision === "esperar" ? "sin recibir" : "reclamado",
        motivo: conPrecio ? "precio" : undefined,
        resueltoPor: c.usuario.id,
        reclamada: resto.reclamada,
      });
    }
    facturas.add(f.id);
  }
  for (const id of facturas) actualizarFactura(c, id);
  c.costear();
  return { grupo: c.grupo, facturas: [...facturas] };
});

/** Lo que ya se recibió de ese renglón y espera que se resuelva el precio. */
function conRecepcion(c: Contexto, rf: RenglonFactura) {
  const f = c.b.facturas.de(rf.facturaId);
  const hay = esperanFactura(c, f.proveedorId, rf.articuloId!, f.notaId).reduce((s, rr) => s + sinFacturar(rr), 0);
  return Math.min(hay, r3(rf.cantidad - rf.cruzada - rf.reclamada));
}

export const resolverReclamo = operacion(
  (c, a: { reclamoId: string; resultado: "nota de crédito" | "se paga igual" | "lo mandan"; numero?: string }) => {
    c.exigir("cruce", a.resultado === "se paga igual" ? "A" : "O");
    const { b } = c;
    const re = b.reclamos.de(a.reclamoId);
    if (re.estado === "resuelto") throw new ErrorDeStock("Ese reclamo ya está resuelto.");
    const rf = b.renglonesFactura.get(re.renglonFacturaId);
    let respuesta = "";
    if (a.resultado === "nota de crédito") {
      if (!a.numero?.trim()) throw new ErrorDeStock("Falta el número de la nota de crédito.");
      respuesta = `Nota de crédito ${a.numero.trim()}`;
      // Lo que se acredita ya no se espera: sale de lo que está en camino.
      if (re.tipo === "faltante" && rf) {
        const rn = b.cruces
          .por("renglonFacturaId", rf.id)
          .map((x) => b.renglonesNota.get(b.renglonesRecepcion.de(x.renglonRecepcionId).renglonNotaId))
          .find((x) => x && faltaLlegar(x) > 0);
        if (rn) {
          b.renglonesNota.cambiar(rn.id, { cancelada: r3((rn.cancelada ?? 0) + Math.min(re.cantidad, faltaLlegar(rn))) });
          actualizarNota(c, rn.notaId);
        }
      }
    } else if (a.resultado === "lo mandan") {
      if (re.tipo !== "faltante" || !rf) throw new ErrorDeStock("Eso va solo para lo que faltó en una entrega.");
      b.renglonesFactura.cambiar(rf.id, { reclamada: r3(rf.reclamada - re.cantidad), estado: "sin recibir" });
      actualizarFactura(c, rf.facturaId);
      respuesta = "El proveedor manda lo que faltaba";
    } else {
      if (re.tipo !== "precio" || !rf) throw new ErrorDeStock("Eso va solo para una diferencia de precio.");
      c.motivo = `Factura ${b.facturas.de(rf.facturaId).numero}`;
      for (const x of b.cruces.por("renglonFacturaId", rf.id)) {
        if (x.anulado || !otroPrecio(x.precio, rf.precio)) continue;
        const rr = b.renglonesRecepcion.de(x.renglonRecepcionId);
        b.renglonesRecepcion.cambiar(rr.id, {
          importeFacturado: rr.importeFacturado - Math.round(x.cantidad * x.precio) + Math.round(x.cantidad * rf.precio),
        });
        b.cruces.cambiar(x.id, { precio: rf.precio });
        c.tocar(rr.articuloId);
      }
      b.renglonesFactura.cambiar(rf.id, { estado: "aprobado", resueltoPor: c.usuario.id });
      respuesta = "Se pagó el precio de la factura";
    }
    b.reclamos.cambiar(re.id, { estado: "resuelto", respuesta });
    c.costear();
    return { grupo: c.grupo, respuesta };
  },
);

/* ---------- notas de pedido ---------- */

export interface RenglonAPedir {
  articuloId: string;
  cantidad: number;
  /** centavos por unidad */
  precio: number;
}

export const crearNota = operacion(
  (c, a: { proveedorId: string; ocId?: string; comentario?: string; renglones: RenglonAPedir[] }) => {
    c.exigir("notas", "P");
    const { b } = c;
    if (!b.proveedores.get(a.proveedorId)) throw new ErrorDeStock("Falta elegir el proveedor.");
    const renglones = a.renglones.filter((r) => r.cantidad > 0);
    if (!renglones.length) throw new ErrorDeStock("La nota de pedido no tiene renglones.");
    const numero = String(b.siguiente("nota", 6961));
    const id = `NP${numero}`;
    b.notas.agregar({
      id,
      numero,
      proveedorId: a.proveedorId,
      fecha: c.fecha,
      estado: "borrador",
      pedidaPor: c.usuario.id,
      ocId: a.ocId,
      comentario: a.comentario?.trim() || undefined,
    });
    for (const r of renglones) {
      const art = c.articulo(r.articuloId);
      b.renglonesNota.agregar({ id: c.id("RN"), notaId: id, articuloId: art.id, cantidad: positiva(r.cantidad, art.codigo), precio: Math.round(r.precio), recibida: 0 });
    }
    return { notaId: id, numero };
  },
);

export const PASOS_NOTA = {
  borrador: "para aprobar",
  "para aprobar": "aprobada",
  aprobada: "enviada",
} as const;

export const avanzarNota = operacion((c, a: { notaId: string; a: NotaPedido["estado"] }) => {
  const { b } = c;
  const n = b.notas.de(a.notaId);
  if (a.a === "anulada") {
    c.exigir("notas", n.estado === "borrador" && n.pedidaPor === c.usuario.id ? "P" : "O");
    if (n.estado === "recibida" || n.estado === "recibida en parte") throw new ErrorDeStock(`De la N.P. ${n.numero} ya llegó material: no se puede anular.`);
    if (n.estado === "anulada") throw new ErrorDeStock(`La N.P. ${n.numero} ya estaba anulada.`);
  } else {
    if (PASOS_NOTA[n.estado as keyof typeof PASOS_NOTA] !== a.a) throw new ErrorDeStock(`La N.P. ${n.numero} está ${n.estado}.`);
    c.exigir("notas", a.a === "aprobada" ? "A" : "O");
    if (a.a === "aprobada" && n.pedidaPor === c.usuario.id) throw new ErrorDeStock("Quien arma una nota de pedido no aprueba la suya.");
    if (b.renglonesNota.por("notaId", n.id).some((r) => !(r.precio > 0))) throw new ErrorDeStock("Hay renglones sin precio. Completalos antes de seguir.");
  }
  b.notas.cambiar(n.id, { estado: a.a, ...(a.a === "aprobada" ? { aprobadaPor: c.usuario.id } : null) });
  return { notaId: n.id, numero: n.numero, estado: a.a };
});

/** Lo que falta no va a llegar: la nota se da por terminada y deja de contar como material en camino. */
export const cerrarNota = operacion((c, a: { notaId: string }) => {
  c.exigir("notas", "O");
  const { b } = c;
  const n = b.notas.de(a.notaId);
  if (n.estado !== "recibida en parte") throw new ErrorDeStock(`La N.P. ${n.numero} está ${n.estado}: no hay un resto para cerrar.`);
  for (const r of b.renglonesNota.por("notaId", n.id)) if (faltaLlegar(r)) b.renglonesNota.cambiar(r.id, { cancelada: r3((r.cancelada ?? 0) + faltaLlegar(r)) });
  actualizarNota(c, n.id);
  return { notaId: n.id };
});

/** Un borrador se puede rehacer entero: lo que no viene en la lista se saca. */
export const editarNota = operacion((c, a: { notaId: string; proveedorId?: string; ocId?: string; comentario?: string; renglones: (RenglonAPedir & { id?: string })[] }) => {
  const { b } = c;
  const n = b.notas.de(a.notaId);
  c.exigir("notas", n.pedidaPor === c.usuario.id ? "P" : "O");
  if (n.estado !== "borrador") throw new ErrorDeStock(`La N.P. ${n.numero} ya está ${n.estado}: no se cambia.`);
  const renglones = a.renglones.filter((r) => r.cantidad > 0);
  if (!renglones.length) throw new ErrorDeStock("La nota de pedido se queda sin renglones. Si no hace falta, anulala.");
  if (a.proveedorId && !b.proveedores.get(a.proveedorId)) throw new ErrorDeStock("Falta elegir el proveedor.");
  b.notas.cambiar(n.id, { proveedorId: a.proveedorId ?? n.proveedorId, ocId: a.ocId || undefined, comentario: a.comentario?.trim() || undefined });
  const quedan = new Set(renglones.map((r) => r.id));
  for (const r of b.renglonesNota.por("notaId", n.id)) if (!quedan.has(r.id)) b.renglonesNota.borrar(r.id);
  for (const r of renglones) {
    const cantidad = positiva(r.cantidad, c.articulo(r.articuloId).codigo);
    const precio = Math.round(r.precio);
    if (r.id) b.renglonesNota.cambiar(r.id, { cantidad, precio });
    else b.renglonesNota.agregar({ id: c.id("RN"), notaId: n.id, articuloId: r.articuloId, cantidad, precio, recibida: 0 });
  }
  return { notaId: n.id, numero: n.numero };
});

/* ---------- chapa: solo se cruza ---------- */

export const cruzarChapa = operacion((c, a: { ingresoId: string; factura: string; kilos: number; importe: number }) => {
  c.exigir("chapa", "O");
  const { b } = c;
  const x = b.ingresosChapa.de(a.ingresoId);
  if (!a.factura.trim()) throw new ErrorDeStock("Falta el número de la factura.");
  if (!(a.kilos > 0) || !(a.importe > 0)) throw new ErrorDeStock("Faltan los kilos y el importe que dice la factura.");
  b.ingresosChapa.cambiar(x.id, { factura: a.factura.trim(), kilosFacturados: a.kilos, importe: Math.round(a.importe) });
  return { ingresoId: x.id };
});

/** A qué le cambió el costo una operación: al stock, a cada OC y a cada sector. */
export function efecto(c: Pick<Contexto, "b">, grupo: string) {
  const { b } = c;
  let compras = 0;
  let stock = 0;
  const destinos = new Map<string, { destino?: Destino; importe: number }>();
  for (const x of b.ajustes.por("grupo", grupo)) {
    const m = b.movimientos.de(x.movimientoId);
    stock += x.importe;
    if (m.cantidad > 0) compras += m.tipo === "ingreso" ? x.importe : 0;
    if (m.tipo !== "entrega" && m.tipo !== "devolucion") continue;
    const k = m.destino ? `${m.destino.tipo}:${m.destino.id}` : "";
    const d = destinos.get(k) ?? { destino: m.destino, importe: 0 };
    d.importe -= x.importe;
    destinos.set(k, d);
  }
  return { compras, stock, destinos: [...destinos.values()].filter((d) => d.importe) };
}

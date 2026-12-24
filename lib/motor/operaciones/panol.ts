import { ErrorDeStock, r3 } from "../base";
import { plano } from "@/lib/catalogo";
import { dia, diaCorto, mismoDia } from "@/lib/fechas";
import { cantidad as cant } from "@/lib/formato";
import type { Articulo, Destino, Factura, Lote, Movimiento, TipoDocumento, TipoMovimiento, Vale } from "../tipos";
import { actualizarFactura, cruzarPendientes, cruzarRenglon } from "./compras";
import { faltaLlegar } from "../consultas";
import { esHerramienta, prestadas } from "./gestion";
import { type Contexto, mismoDestino, operacion, positiva } from "./nucleo";

/* ---------- inventario del primer día ---------- */

export const cargarInicial = operacion(
  (
    c,
    a: {
      articuloId: string;
      cantidad: number;
      /** centavos por unidad, de la última compra */
      precio: number;
      ubicacionId?: string;
      series?: string[];
      lotes?: { numero: string; vence: string; cantidad: number }[];
    },
  ) => {
    c.exigir("ingresos", "O");
    const art = c.articulo(a.articuloId);
    const ubicacionId = a.ubicacionId ?? art.ubicacionId;
    const base = { tipo: "inicial" as const, articuloId: art.id, ubicacionId, detalle: "Inventario del primer día" };
    if (a.series)
      for (const numero of a.series)
        c.mover({ ...base, cantidad: 1, serieId: nuevaSerie(c, art, numero, ubicacionId), valorInicial: Math.round(a.precio) });
    else if (a.lotes)
      for (const l of a.lotes)
        c.mover({
          ...base,
          cantidad: l.cantidad,
          loteId: lote(c, art, l.numero, l.vence),
          valorInicial: Math.round(a.precio * l.cantidad),
        });
    else c.mover({ ...base, cantidad: a.cantidad, valorInicial: Math.round(a.precio * a.cantidad) });
    c.costear();
    return { articuloId: art.id };
  },
);

function nuevaSerie(c: Contexto, art: Articulo, numero: string, ubicacionId: string) {
  const n = numero.trim().toUpperCase();
  if (!n) throw new ErrorDeStock(`Falta el número de serie de ${art.codigo}.`);
  const repetida = c.b.series.por("articuloId", art.id).find((s) => s.numero === n && s.estado !== "anulada");
  if (repetida) throw new ErrorDeStock(`La serie ${n} de ${art.codigo} ya está cargada.`, { texto: "Ver el artículo", ruta: `/articulos/${art.id}` });
  return c.b.series.agregar({
    id: `S-${String(c.b.siguiente("serie", 1001))}`,
    articuloId: art.id,
    numero: n,
    estado: "stock",
    ubicacionId,
    valor: 0,
  }).id;
}

function lote(c: Contexto, art: Articulo, numero: string, vence: string) {
  const n = numero.trim().toUpperCase();
  if (!n || !vence) throw new ErrorDeStock(`${art.codigo} se guarda por lote: falta el número o el vencimiento.`);
  const ya = c.b.lotes.por("articuloId", art.id).find((l) => l.numero === n);
  if (ya) return ya.id;
  return c.b.lotes.agregar({ id: c.id("L"), articuloId: art.id, numero: n, vence, saldo: 0 }).id;
}

/* ---------- ingreso ---------- */

export interface RenglonARecibir {
  /** cómo lo nombra el papel */
  texto: string;
  articuloId: string;
  segunPapel: number;
  cantidad: number;
  ubicacionId?: string;
  series?: string[];
  lote?: { numero: string; vence: string };
  /** centavos por unidad, si el papel es una factura */
  precio?: number;
  /** va directo a la máquina: se escriben juntos el ingreso y el egreso */
  entrega?: { destino: Destino; personaId: string; valeId?: string };
}

export interface ArgsRecibir {
  proveedorId: string;
  tipo: TipoDocumento;
  documento: string;
  fechaDocumento: string;
  notaId?: string;
  motivo?: string;
  renglones: RenglonARecibir[];
}

export const NOMBRE_DOCUMENTO: Record<TipoDocumento, string> = {
  remito: "Remito",
  factura: "Factura",
  interno: "Comprobante interno",
};

export const recibir = operacion((c, a: ArgsRecibir) => {
  c.exigir("ingresos", "O");
  const { b } = c;
  const prov = b.proveedores.get(a.proveedorId);
  if (!prov) throw new ErrorDeStock("Falta elegir el proveedor.");
  const renglones = a.renglones.filter((r) => r.cantidad > 0);
  if (!renglones.length) throw new ErrorDeStock("No hay ningún renglón con cantidad contada.");

  let documento = a.documento.trim();
  if (a.tipo === "interno") documento = `CI-${String(b.siguiente("interno", 41)).padStart(4, "0")}`;
  else {
    if (!documento) throw new ErrorDeStock("Falta el número del comprobante.");
    const ya = b.recepciones
      .por("proveedorId", prov.id)
      .find((r) => r.documento === documento && r.tipo === a.tipo && r.estado !== "anulada");
    if (ya)
      throw new ErrorDeStock(
        `${a.tipo === "remito" ? "El remito" : "La factura"} ${documento} de ${prov.nombre} ya se cargó el ${diaCorto(ya.fecha)}.`,
        { texto: "Ver la anterior", ruta: `/recepciones/${ya.id}` },
      );
  }

  const numero = String(b.siguiente("recepcion", 501));
  const rec = b.recepciones.agregar({
    id: `RC${numero}`,
    numero,
    proveedorId: prov.id,
    tipo: a.tipo,
    documento,
    fechaDocumento: a.fechaDocumento,
    fecha: c.fecha,
    usuarioId: c.usuario.id,
    notaId: a.notaId,
    motivo: a.motivo,
    estado: "confirmada",
  });

  let factura: Factura | undefined;
  if (a.tipo === "factura")
    factura = b.facturas.agregar({
      id: c.id("FC"),
      numero: documento,
      proveedorId: prov.id,
      fecha: a.fechaDocumento,
      cargada: c.fecha,
      moneda: "ARS",
      cotizacion: 1,
      notaId: a.notaId,
      estado: "espera el material",
    });

  const series: string[] = [];
  const nuevosNombres: string[] = [];
  const articulos = new Set<string>();
  const facturados: string[] = [];
  for (const r of renglones) {
    const art = c.articulo(r.articuloId);
    const cantidad = positiva(r.cantidad, art.codigo);
    const rn = a.notaId
      ? b.renglonesNota.por("notaId", a.notaId).find((x) => x.articuloId === art.id)
      : undefined;
    const [precio, origen] = rn
      ? ([rn.precio, "nota"] as const)
      : r.precio != null
        ? ([r.precio, "factura"] as const)
        : art.ultimoPrecio != null
          ? ([art.ultimoPrecio, "último"] as const)
          : ([0, "sin precio"] as const);
    const rr = b.renglonesRecepcion.agregar({
      id: c.id("RR"),
      recepcionId: rec.id,
      texto: r.texto.trim() || art.descripcion,
      articuloId: art.id,
      segunPapel: r.segunPapel,
      cantidad,
      precioProvisorio: precio,
      origenPrecio: origen,
      facturado: 0,
      importeFacturado: 0,
      renglonNotaId: rn?.id,
      devuelto: 0,
    });
    articulos.add(art.id);
    if (factura)
      facturados.push(
        b.renglonesFactura.agregar({
          id: c.id("RF"),
          facturaId: factura.id,
          texto: rr.texto,
          articuloId: art.id,
          cantidad: Math.max(r.segunPapel, cantidad),
          precio: r.precio ?? precio,
          tratamiento: "stock",
          cruzada: 0,
          reclamada: 0,
          estado: "sin recibir",
        }).id,
      );
    if (rn) b.renglonesNota.cambiar(rn.id, { recibida: r3(rn.recibida + cantidad) });

    const ubicacionId = r.ubicacionId ?? art.ubicacionId;
    const base = { tipo: "ingreso" as const, articuloId: art.id, ubicacionId, renglonId: rr.id };
    const propias: string[] = [];
    if (art.control === "s") {
      const numeros = (r.series ?? []).map((s) => s.trim()).filter(Boolean);
      if (numeros.length !== cantidad)
        throw new ErrorDeStock(
          `${art.codigo} lleva número de serie: faltan ${cantidad - numeros.length} de ${cantidad}. Están en la chapita del equipo.`,
        );
      for (const n of numeros) {
        const serieId = nuevaSerie(c, art, n, ubicacionId);
        propias.push(serieId);
        c.mover({ ...base, cantidad: 1, serieId });
      }
      series.push(...propias);
    } else if (art.control === "l") {
      const loteId = lote(c, art, r.lote?.numero ?? "", r.lote?.vence ?? "");
      c.mover({ ...base, cantidad, loteId });
    } else {
      c.mover({ ...base, cantidad });
    }
    if (recordarNombre(c, art, rr.texto, prov.id)) nuevosNombres.push(rr.texto);
    if (r.entrega) {
      const { personaId, valeId } = r.entrega;
      const destino = c.destino(r.entrega.destino);
      sacar(c, art, { cantidad, ubicacionId, series: propias.length ? propias : undefined }, { destino, personaId, valeId, detalle: "Entrega inmediata" });
      if (destino.tipo === "oc") consumirReserva(c, art.id, destino.id, cantidad);
      if (valeId) {
        anotarEnVale(c, valeId, art.id, cantidad);
        actualizarVale(c, b.vales.de(valeId));
      }
    }
  }
  if (a.notaId) actualizarNota(c, a.notaId);
  // Con factura en la mano se cruza ahora; con remito, puede que la factura haya llegado antes.
  if (factura) {
    for (const id of facturados) cruzarRenglon(c, id);
    actualizarFactura(c, factura.id);
  } else for (const id of articulos) cruzarPendientes(c, prov.id, id);
  actualizarRecepcion(c, rec.id);
  c.motivo = "Entró material que ya se había entregado";
  c.costear();
  return { recepcionId: rec.id, numero, documento, renglones: renglones.length, series, nuevosNombres };
});

/** Apareció el papel de algo que había entrado con comprobante interno. */
export const completarPapel = operacion((c, a: { recepcionId: string; documento: string; fechaDocumento: string }) => {
  c.exigir("ingresos", "O");
  const { b } = c;
  const r = b.recepciones.de(a.recepcionId);
  if (r.tipo !== "interno") throw new ErrorDeStock("Ese ingreso ya tiene su remito.");
  const documento = a.documento.trim();
  if (!documento) throw new ErrorDeStock("Falta el número del remito.");
  const ya = b.recepciones.por("proveedorId", r.proveedorId).find((x) => x.documento === documento && x.estado !== "anulada");
  if (ya) throw new ErrorDeStock(`El remito ${documento} ya se cargó el ${diaCorto(ya.fecha)}.`, { texto: "Ver el anterior", ruta: `/recepciones/${ya.id}` });
  b.recepciones.cambiar(r.id, { tipo: "remito", documento, fechaDocumento: a.fechaDocumento, motivo: `Entró como ${r.documento}` });
  return { recepcionId: r.id };
});

/** Aprende cómo llama un proveedor a un artículo. La próxima vez se reconoce solo. */
export function recordarNombre(c: Contexto, art: Articulo, texto: string, proveedorId?: string, origen?: string) {
  const { b } = c;
  const t = texto.trim();
  if (!t || plano(t) === plano(art.codigo) || plano(t) === plano(art.descripcion)) return false;
  const ya = b.alias.por("articuloId", art.id).some((x) => plano(x.texto) === plano(t) && x.proveedorId === proveedorId);
  if (ya) return false;
  b.alias.agregar({
    id: c.id("AL"),
    articuloId: art.id,
    texto: t,
    origen: origen ?? (proveedorId ? b.proveedores.de(proveedorId).nombre : "Pañol"),
    proveedorId,
  });
  return true;
}

export function reclamar(
  c: Contexto,
  tipo: "faltante" | "precio" | "devolución",
  proveedorId: string,
  art: Articulo,
  cantidad: number,
  importe: number,
  detalle: string,
  renglonFacturaId?: string,
) {
  return c.b.reclamos.agregar({
    id: c.id("RE"),
    tipo,
    proveedorId,
    articuloId: art.id,
    cantidad,
    importe,
    detalle,
    fecha: c.fecha,
    renglonFacturaId,
    estado: "pendiente",
  });
}

export function actualizarNota(c: Contexto, notaId: string) {
  const n = c.b.notas.de(notaId);
  if (n.estado !== "enviada" && n.estado !== "recibida en parte" && n.estado !== "recibida") return;
  const rs = c.b.renglonesNota.por("notaId", notaId);
  const estado = rs.every((r) => !faltaLlegar(r))
    ? "recibida"
    : rs.some((r) => r.recibida > 0)
      ? "recibida en parte"
      : "enviada";
  if (estado !== n.estado) c.b.notas.cambiar(notaId, { estado });
}

export function actualizarRecepcion(c: Contexto, recepcionId: string) {
  const r = c.b.recepciones.de(recepcionId);
  if (r.estado === "anulada") return;
  const rs = c.b.renglonesRecepcion.por("recepcionId", recepcionId);
  const estado = rs.every((x) => x.facturado >= r3(x.cantidad - x.devuelto))
    ? "facturada"
    : rs.some((x) => x.facturado > 0)
      ? "facturada en parte"
      : "confirmada";
  if (estado !== r.estado) c.b.recepciones.cambiar(recepcionId, { estado });
}

/* ---------- egreso ---------- */

export interface RenglonAEntregar {
  articuloId: string;
  cantidad: number;
  ubicacionId?: string;
  series?: string[];
  loteId?: string;
}

/** Reparte una salida entre unidades, lotes y ubicaciones, y escribe los movimientos. */
function sacar(
  c: Contexto,
  art: Articulo,
  r: Omit<RenglonAEntregar, "articuloId">,
  datos: Partial<Movimiento> & { tipo?: TipoMovimiento },
): Movimiento[] {
  const { b } = c;
  const total = positiva(r.cantidad, art.codigo);
  const base = { tipo: "entrega" as const, articuloId: art.id, ...datos };
  if (art.control === "s") {
    const ids = r.series ?? [];
    if (ids.length !== total)
      throw new ErrorDeStock(`${art.codigo} lleva número de serie: elegí ${total === 1 ? "cuál sale" : `las ${total} unidades que salen`}.`);
    return ids.map((serieId) => {
      const s = b.series.get(serieId);
      if (!s || s.articuloId !== art.id) throw new ErrorDeStock(`La serie ${serieId} no es de ${art.codigo}.`);
      if (s.estado !== "stock") throw new ErrorDeStock(`La serie ${s.numero} no está en el pañol: figura como ${s.estado}.`, { texto: "Ver el artículo", ruta: `/articulos/${art.id}` });
      const m = c.mover({ ...base, cantidad: -1, serieId, ubicacionId: s.ubicacionId! });
      b.series.cambiar(serieId, {
        estado: base.tipo === "entrega" ? "entregada" : base.tipo === "a_proveedor" ? "devuelta" : "baja",
        destino: base.destino,
        ubicacionId: undefined,
      });
      return m;
    });
  }
  // De qué lote sale: el que vence primero. Uno ya vencido, solo si no hay otro o si se lo elige.
  const hoy = dia(c.fecha);
  const vencido = (l: Lote) => Number(l.vence < hoy);
  const lotes =
    art.control === "l"
      ? b.lotes
          .por("articuloId", art.id)
          .filter((l) => l.saldo > 0 && (!r.loteId || l.id === r.loteId))
          .sort((x, y) => vencido(x) - vencido(y) || x.vence.localeCompare(y.vence))
          .map((l) => ({ id: l.id, saldo: l.saldo }))
      : null;
  // De qué lugar sale: el elegido, después el habitual y al final el que tenga.
  const preferida = r.ubicacionId ?? art.ubicacionId;
  const lugares = b.existencias
    .por("articuloId", art.id)
    .filter((e) => e.cantidad > 0)
    .sort((x, y) => Number(y.ubicacionId === preferida) - Number(x.ubicacionId === preferida) || y.cantidad - x.cantidad);
  const movs: Movimiento[] = [];
  let falta = total;
  const sale = (ubicacionId: string, cantidad: number) => {
    let q = cantidad;
    while (q > 0) {
      const l = lotes?.find((x) => x.saldo > 0);
      const parte = l ? Math.min(q, l.saldo) : q;
      if (l) l.saldo = r3(l.saldo - parte);
      movs.push(c.mover({ ...base, cantidad: -parte, ubicacionId, loteId: l?.id }));
      q = r3(q - parte);
    }
  };
  for (const e of lugares) {
    if (!falta) break;
    const q = Math.min(falta, e.cantidad);
    falta = r3(falta - q);
    sale(e.ubicacionId, q);
  }
  // No alcanza: se entrega igual y el saldo queda en rojo en su lugar habitual.
  if (falta > 0) sale(preferida, falta);
  return movs;
}

export interface ArgsEntregar {
  destino: Destino;
  personaId: string;
  valeId?: string;
  renglones: RenglonAEntregar[];
}

export const entregar = operacion((c, a: ArgsEntregar) => {
  c.exigir("entregas", "O");
  const { b } = c;
  const destino = c.destino(a.destino);
  if (!b.personas.get(a.personaId)) throw new ErrorDeStock("Falta decir quién retira.");
  const renglones = a.renglones.filter((r) => r.cantidad > 0);
  if (!renglones.length) throw new ErrorDeStock("No hay nada para entregar: agregá al menos un artículo.");
  const vale = a.valeId ? b.vales.de(a.valeId) : undefined;
  if (vale?.estado === "anulado" || vale?.estado === "entregado")
    throw new ErrorDeStock(`El vale ${vale.numero} ya está ${vale.estado}.`, { texto: "Ver el vale", ruta: `/vales/${vale.id}` });

  const enRojo: { articuloId: string; saldo: number }[] = [];
  for (const r of renglones) {
    const art = c.articulo(r.articuloId);
    if (esHerramienta(art))
      throw new ErrorDeStock(`${art.codigo} es una herramienta: no se entrega, se presta y vuelve.`, { texto: "Prestarla", ruta: `/prestamos?articulo=${art.id}` });
    if (art.rubro === "epp" && destino.tipo !== "persona")
      throw new ErrorDeStock(`${art.descripcion} se entrega a una persona, para que quede la constancia. Cambiá el destino.`);
    sacar(c, art, r, { destino, personaId: a.personaId, valeId: a.valeId });
    if (destino.tipo === "oc") consumirReserva(c, art.id, destino.id, r.cantidad);
    const queda = r3(b.existencias.por("articuloId", art.id).reduce((s, e) => s + e.cantidad, 0));
    if (queda < 0) enRojo.push({ articuloId: art.id, saldo: queda });
    if (vale) anotarEnVale(c, vale.id, art.id, r.cantidad);
  }
  if (vale) actualizarVale(c, vale);
  c.costear();
  return { grupo: c.grupo, renglones: renglones.length, enRojo };
});

function anotarEnVale(c: Contexto, valeId: string, articuloId: string, cantidad: number) {
  const { b } = c;
  let q = cantidad;
  for (const rv of b.renglonesVale.por("valeId", valeId)) {
    if (rv.articuloId !== articuloId || q <= 0) continue;
    const parte = Math.min(q, Math.max(0, r3(rv.cantidad - rv.entregada)));
    b.renglonesVale.cambiar(rv.id, { entregada: r3(rv.entregada + parte) });
    q = r3(q - parte);
  }
  if (q <= 0) return;
  // Se entregó algo que el vale no pedía: queda agregado al vale.
  const rv = b.renglonesVale.por("valeId", valeId).find((x) => x.articuloId === articuloId);
  if (rv) b.renglonesVale.cambiar(rv.id, { entregada: r3(rv.entregada + q) });
  else b.renglonesVale.agregar({ id: c.id("RV"), valeId, articuloId, cantidad: q, entregada: q });
}

export function actualizarVale(c: Contexto, vale: Vale) {
  const rs = c.b.renglonesVale.por("valeId", vale.id);
  const estado = rs.every((r) => r.entregada >= r.cantidad)
    ? "entregado"
    : rs.some((r) => r.entregada > 0)
      ? "entregado en parte"
      : "pedido";
  c.b.vales.cambiar(vale.id, { estado });
}

function consumirReserva(c: Contexto, articuloId: string, ocId: string, cantidad: number) {
  let q = cantidad;
  for (const r of c.b.reservas.por("articuloId", articuloId)) {
    if (r.ocId !== ocId || r.estado !== "activa" || q <= 0) continue;
    const parte = Math.min(q, r3(r.cantidad - r.entregada));
    const entregada = r3(r.entregada + parte);
    c.b.reservas.cambiar(r.id, { entregada, estado: entregada >= r.cantidad ? "cumplida" : "activa" });
    q = r3(q - parte);
  }
}

/* ---------- devolución del taller ---------- */

/** Lo entregado a un destino que todavía se puede devolver, de la entrega más nueva a la más vieja. */
export function entregasPendientes(c: Pick<Contexto, "b">, articuloId: string, destino: Destino) {
  const { b } = c;
  return b.movimientos
    .por("articuloId", articuloId)
    .filter((m) => m.tipo === "entrega" && !m.anuladoPor && mismoDestino(m.destino, destino))
    .map((m) => {
      const volvio = b.movimientos
        .por("origenId", m.id)
        .filter((x) => x.tipo === "devolucion" && !x.anuladoPor)
        .reduce((s, x) => s + x.cantidad, 0);
      return { m, queda: r3(-m.cantidad - volvio) };
    })
    .filter((x) => x.queda > 0)
    .sort((x, y) => y.m.orden - x.m.orden);
}

export const devolver = operacion(
  (
    c,
    a: {
      destino: Destino;
      personaId: string;
      renglones: { articuloId: string; cantidad: number; series?: string[]; ubicacionId?: string }[];
    },
  ) => {
    c.exigir("entregas", "O");
    const { b } = c;
    const renglones = a.renglones.filter((r) => r.cantidad > 0);
    if (!renglones.length) throw new ErrorDeStock("No hay nada para devolver: poné la cantidad de al menos un artículo.");
    for (const r of renglones) {
      const art = c.articulo(r.articuloId);
      const pendientes = entregasPendientes(c, art.id, a.destino);
      const total = r3(pendientes.reduce((s, x) => s + x.queda, 0));
      if (r.cantidad > total)
        throw new ErrorDeStock(`De ${art.codigo} se pueden devolver hasta ${cant(total, art.unidad)}: es lo que se entregó y no volvió.`);
      const base = {
        tipo: "devolucion" as const,
        articuloId: art.id,
        destino: a.destino,
        personaId: a.personaId,
        ubicacionId: r.ubicacionId ?? art.ubicacionId,
      };
      if (art.control === "s") {
        for (const serieId of r.series ?? []) {
          const x = pendientes.find((p) => p.m.serieId === serieId);
          if (!x) throw new ErrorDeStock(`Esa unidad de ${art.codigo} no figura entregada ahí.`);
          c.mover({ ...base, cantidad: 1, serieId, origenId: x.m.id });
          b.series.cambiar(serieId, { estado: "stock", destino: undefined, ubicacionId: base.ubicacionId });
        }
        if ((r.series ?? []).length !== r.cantidad) throw new ErrorDeStock(`Elegí qué unidades de ${art.codigo} vuelven.`);
        continue;
      }
      let q = r.cantidad;
      for (const { m, queda } of pendientes) {
        if (q <= 0) break;
        const parte = Math.min(q, queda);
        c.mover({ ...base, cantidad: parte, origenId: m.id, loteId: m.loteId });
        q = r3(q - parte);
      }
    }
    c.costear();
    return { grupo: c.grupo, renglones: renglones.length };
  },
);

/* ---------- traslado ---------- */

export const trasladar = operacion(
  (c, a: { articuloId: string; desdeId: string; haciaId: string; cantidad: number; series?: string[]; habitual?: boolean }) => {
    c.exigir("entregas", "O");
    const { b } = c;
    const art = c.articulo(a.articuloId);
    if (a.desdeId === a.haciaId) throw new ErrorDeStock("El lugar nuevo es el mismo que el actual.");
    if (!b.ubicaciones.get(a.haciaId)) throw new ErrorDeStock("Falta elegir el lugar nuevo.");
    const hay = b.existencias.get(`${art.id}|${a.desdeId}`)?.cantidad ?? 0;
    if (a.cantidad > hay) throw new ErrorDeStock(`En ${a.desdeId} hay ${cant(hay, art.unidad)} de ${art.codigo}.`);
    if (art.control === "s") {
      const ids = a.series ?? b.series.por("articuloId", art.id).filter((s) => s.estado === "stock" && s.ubicacionId === a.desdeId).slice(0, a.cantidad).map((s) => s.id);
      for (const serieId of ids) {
        c.mover({ tipo: "traslado", articuloId: art.id, cantidad: 1, ubicacionId: a.desdeId, haciaId: a.haciaId, serieId });
        b.series.cambiar(serieId, { ubicacionId: a.haciaId });
      }
    } else c.mover({ tipo: "traslado", articuloId: art.id, cantidad: positiva(a.cantidad, art.codigo), ubicacionId: a.desdeId, haciaId: a.haciaId });
    if (a.habitual) b.articulos.cambiar(art.id, { ubicacionId: a.haciaId });
    return { grupo: c.grupo };
  },
);

/* ---------- conteos ---------- */

export const abrirConteo = operacion((c, a: { motivo: string; renglones: { articuloId: string; ubicacionId: string }[] }) => {
  c.exigir("conteos", "O");
  if (!a.renglones.length) throw new ErrorDeStock("Ahí no hay nada para contar.");
  const numero = String(c.b.siguiente("conteo", 61));
  const id = `CO${numero}`;
  c.b.conteos.agregar({ id, numero, motivo: a.motivo, fecha: c.fecha, creadoPor: c.usuario.id, estado: "abierto" });
  const renglones = a.renglones.map(
    (r) =>
      c.b.renglonesConteo.agregar({
        id: c.id("RK"),
        conteoId: id,
        articuloId: c.articulo(r.articuloId).id,
        ubicacionId: r.ubicacionId,
        vuelta: 1,
        estado: "sin contar",
      }).id,
  );
  return { conteoId: id, numero, renglones };
});

export const cargarConteo = operacion((c, a: { conteoId: string; contado: Record<string, number> }) => {
  c.exigir("conteos", "O");
  const { b } = c;
  const k = b.conteos.de(a.conteoId);
  if (k.estado !== "abierto") throw new ErrorDeStock(`El conteo ${k.numero} ya se envió.`, { texto: "Ver el conteo", ruta: `/conteos/${k.id}` });
  for (const r of b.renglonesConteo.por("conteoId", k.id)) {
    const contado = a.contado[r.id];
    if (contado == null || (r.estado !== "sin contar" && r.estado !== "recontar")) continue;
    if (!(contado >= 0)) throw new ErrorDeStock("Lo contado no puede ser menor que cero.");
    // Lo prestado sigue siendo del pañol, pero no está en su lugar para contarlo.
    const afuera = b.articulos.de(r.articuloId).ubicacionId === r.ubicacionId ? prestadas(c, r.articuloId) : 0;
    const sistema = r3((b.existencias.get(`${r.articuloId}|${r.ubicacionId}`)?.cantidad ?? 0) - afuera);
    b.renglonesConteo.cambiar(r.id, {
      contado: r3(contado),
      sistema,
      estado: r3(contado) === sistema ? "coincide" : "contado",
    });
  }
  const rs = b.renglonesConteo.por("conteoId", k.id);
  const faltan = rs.filter((r) => r.estado === "sin contar" || r.estado === "recontar").length;
  const conDiferencia = rs.filter((r) => r.estado === "contado").length;
  if (faltan) throw new ErrorDeStock(faltan === 1 ? "Falta contar un renglón." : `Faltan contar ${faltan} renglones.`);
  b.conteos.cambiar(k.id, {
    estado: conDiferencia ? "para aprobar" : "aprobado",
    contadoPor: c.usuario.id,
    contadoEl: c.fecha,
  });
  return { conteoId: k.id, renglones: rs.length, conDiferencia };
});

export const resolverConteo = operacion((c, a: { conteoId: string; decisiones: Record<string, "ajustar" | "recontar" | "dejar"> }) => {
  c.exigir("conteos", "A");
  const { b } = c;
  const k = b.conteos.de(a.conteoId);
  if (k.estado !== "para aprobar") throw new ErrorDeStock(`El conteo ${k.numero} no está para aprobar.`);
  if (k.contadoPor === c.usuario.id) throw new ErrorDeStock("Quien contó no aprueba su propio conteo.");
  let ajustados = 0;
  let recontar = 0;
  for (const r of b.renglonesConteo.por("conteoId", k.id)) {
    if (r.estado !== "contado") continue;
    if (a.decisiones[r.id] === "recontar") {
      b.renglonesConteo.cambiar(r.id, { estado: "recontar", vuelta: r.vuelta + 1 });
      recontar++;
      continue;
    }
    if (a.decisiones[r.id] === "dejar") {
      b.renglonesConteo.cambiar(r.id, { estado: "sin ajustar" });
      continue;
    }
    const art = b.articulos.de(r.articuloId);
    const dif = r3(r.contado! - r.sistema!);
    const base = { tipo: "conteo" as const, articuloId: art.id, ubicacionId: r.ubicacionId, conteoId: k.id, detalle: `Conteo ${k.numero}` };
    if (art.control === "s")
      throw new ErrorDeStock(`${art.codigo} lleva número de serie: si falta una unidad se da de baja, y si sobra se recibe con su serie.`, { texto: "Ver el artículo", ruta: `/articulos/${art.id}` });
    if (art.control === "l") repartirEnLotes(c, art, dif, base);
    else c.mover({ ...base, cantidad: dif });
    b.renglonesConteo.cambiar(r.id, { estado: "ajustado" });
    ajustados++;
  }
  b.conteos.cambiar(k.id, recontar ? { estado: "abierto" } : { estado: "aprobado", aprobadoPor: c.usuario.id });
  c.costear();
  return { ajustados, recontar, grupo: c.grupo };
});

function repartirEnLotes(c: Contexto, art: Articulo, dif: number, base: Omit<Parameters<Contexto["mover"]>[0], "cantidad">) {
  const lotes = c.b.lotes.por("articuloId", art.id).sort((x, y) => x.vence.localeCompare(y.vence));
  if (dif > 0) {
    c.mover({ ...base, cantidad: dif, loteId: lotes.at(-1)?.id });
    return;
  }
  let q = -dif;
  for (const l of lotes) {
    const parte = Math.min(q, l.saldo);
    if (parte > 0) c.mover({ ...base, cantidad: -parte, loteId: l.id });
    q = r3(q - Math.max(0, parte));
  }
  if (q > 0) c.mover({ ...base, cantidad: -q });
}

/* ---------- bajas ---------- */

export const pedirBaja = operacion(
  (c, a: { articuloId: string; cantidad: number; ubicacionId?: string; serieId?: string; loteId?: string; motivo: string; detalle: string; conFoto: boolean }) => {
    c.exigir("conteos", "O");
    const art = c.articulo(a.articuloId);
    if (!a.motivo) throw new ErrorDeStock("Falta el motivo de la baja.");
    const cantidad = positiva(a.cantidad, art.codigo);
    if (cantidad > art.existencia) throw new ErrorDeStock(`De ${art.codigo} hay ${cant(art.existencia, art.unidad)}: no se puede dar de baja más que eso.`);
    if (art.control === "s" && (!a.serieId || c.b.series.get(a.serieId)?.estado !== "stock")) throw new ErrorDeStock(`Elegí qué unidad de ${art.codigo} se da de baja.`);
    const delLote = c.b.lotes.get(a.loteId);
    if (delLote && cantidad > delLote.saldo) throw new ErrorDeStock(`Del lote ${delLote.numero} quedan ${cant(delLote.saldo, art.unidad)}.`);
    const numero = String(c.b.siguiente("baja", 18));
    c.b.bajas.agregar({
      id: `BA${numero}`,
      numero,
      articuloId: art.id,
      serieId: a.serieId,
      loteId: a.loteId,
      ubicacionId: a.ubicacionId ?? art.ubicacionId,
      cantidad,
      motivo: a.motivo,
      detalle: a.detalle,
      conFoto: a.conFoto,
      fecha: c.fecha,
      pedidaPor: c.usuario.id,
      estado: "para aprobar",
    });
    return { bajaId: `BA${numero}`, numero };
  },
);

export const resolverBaja = operacion((c, a: { bajaId: string; aprobar: boolean }) => {
  c.exigir("conteos", "A");
  const x = c.b.bajas.de(a.bajaId);
  if (x.estado !== "para aprobar") throw new ErrorDeStock(`La baja ${x.numero} ya está ${x.estado}.`);
  if (x.pedidaPor === c.usuario.id) throw new ErrorDeStock("Quien carga una baja no aprueba la suya.");
  if (a.aprobar) {
    const art = c.articulo(x.articuloId);
    sacar(
      c,
      art,
      { cantidad: x.cantidad, ubicacionId: x.ubicacionId, loteId: x.loteId, series: x.serieId ? [x.serieId] : undefined },
      { tipo: "baja", bajaId: x.id, detalle: x.motivo },
    );
  }
  c.b.bajas.cambiar(x.id, { estado: a.aprobar ? "aprobada" : "rechazada", resueltaPor: c.usuario.id });
  c.costear();
  return { bajaId: x.id };
});

/* ---------- vuelve al proveedor ---------- */

export const devolverAProveedor = operacion((c, a: { renglonId: string; cantidad: number; series?: string[]; motivo: string }) => {
  c.exigir("ingresos", "O");
  const { b } = c;
  const rr = b.renglonesRecepcion.de(a.renglonId);
  const rec = b.recepciones.de(rr.recepcionId);
  const art = c.articulo(rr.articuloId);
  const cantidad = positiva(a.cantidad, art.codigo);
  if (cantidad > r3(rr.cantidad - rr.devuelto)) throw new ErrorDeStock(`De ese renglón se pueden devolver hasta ${cant(r3(rr.cantidad - rr.devuelto), art.unidad)}.`);
  if (cantidad > art.existencia) throw new ErrorDeStock(`En el pañol quedan ${cant(art.existencia, art.unidad)} de ${art.codigo}: el resto ya se usó.`);
  const loteId = b.movimientos.por("renglonId", rr.id).find((m) => m.loteId)?.loteId;
  sacar(c, art, { cantidad, series: a.series, loteId }, { tipo: "a_proveedor", renglonId: rr.id, detalle: a.motivo });
  b.renglonesRecepcion.cambiar(rr.id, { devuelto: r3(rr.devuelto + cantidad) });
  c.costear();
  const importe = -b.movimientos.por("grupo", c.grupo).reduce((s, m) => s + m.valor, 0);
  const re = reclamar(c, "devolución", rec.proveedorId, art, cantidad, importe, `${NOMBRE_DOCUMENTO[rec.tipo]} ${rec.documento}: ${a.motivo}`);
  return { grupo: c.grupo, reclamoId: re.id };
});

/* ---------- armado propio ---------- */

export const armar = operacion(
  (c, a: { articuloId: string; cantidad: number; series?: string[]; materiales: RenglonAEntregar[] }) => {
    c.exigir("entregas", "O");
    const art = c.articulo(a.articuloId);
    const cantidad = positiva(a.cantidad, art.codigo);
    const materiales = a.materiales.filter((m) => m.cantidad > 0);
    if (!materiales.length) throw new ErrorDeStock("Falta decir con qué materiales se armó.");
    for (const m of materiales) {
      const x = c.articulo(m.articuloId);
      if (x.id === art.id) throw new ErrorDeStock("Una pieza no se arma con ella misma.");
      if (m.cantidad > x.existencia) throw new ErrorDeStock(`No alcanza ${x.codigo}: hay ${cant(x.existencia, x.unidad)} y hacen falta ${cant(m.cantidad, x.unidad)}.`);
      sacar(c, x, m, { tipo: "armado_sale", detalle: `Armado de ${art.codigo}` });
    }
    const base = { tipo: "armado_entra" as const, articuloId: art.id, ubicacionId: art.ubicacionId, detalle: "Armado propio" };
    if (art.control === "s") {
      const desde = c.b.siguiente("armado", 208);
      for (let i = 0; i < cantidad; i++)
        c.mover({ ...base, cantidad: 1, serieId: nuevaSerie(c, art, a.series?.[i] || `P-${desde}${cantidad > 1 ? `-${i + 1}` : ""}`, art.ubicacionId) });
    } else c.mover({ ...base, cantidad });
    c.costear();
    return { grupo: c.grupo, articuloId: art.id };
  },
);

/* ---------- anulación ---------- */

const FUNCION_DE: Partial<Record<TipoMovimiento, "ingresos" | "entregas">> = {
  ingreso: "ingresos",
  a_proveedor: "ingresos",
  entrega: "entregas",
  devolucion: "entregas",
  traslado: "entregas",
  armado_sale: "entregas",
  armado_entra: "entregas",
};

/** Dice si alguien puede anular una carga, y si no, por qué. */
export function motivoParaNoAnular(c: Pick<Contexto, "b" | "fecha" | "usuario" | "puede">, grupo: string): string | null {
  const { b } = c;
  const movs = b.movimientos.por("grupo", grupo);
  if (!movs.length) return "No hay movimientos para anular.";
  if (movs.some((m) => m.anuladoPor)) return "Ese movimiento ya está anulado.";
  const f = FUNCION_DE[movs[0].tipo];
  if (!f) return movs[0].tipo === "conteo" ? "Un ajuste de conteo se corrige con otro conteo." : "Este movimiento no se anula.";
  const suyoYDeHoy = movs[0].usuarioId === c.usuario.id && mismoDia(movs[0].fecha, c.fecha);
  if (!(suyoYDeHoy && c.puede(f, "O")) && !c.puede(f, "A"))
    return "Lo anula quien lo cargó, en el mismo día. Después, Administración.";
  for (const m of movs) {
    if (m.tipo === "entrega" && b.movimientos.por("origenId", m.id).some((x) => !x.anuladoPor))
      return "De esta entrega ya volvió material: primero hay que anular la devolución.";
    if (m.tipo === "traslado" && (b.existencias.get(`${m.articuloId}|${m.haciaId}`)?.cantidad ?? 0) < m.cantidad)
      return "Lo que se trasladó ya no está en el lugar nuevo.";
    if (m.renglonId && m.tipo === "ingreso") {
      const rr = b.renglonesRecepcion.de(m.renglonId);
      if (rr.facturado > 0 && b.recepciones.de(rr.recepcionId).tipo !== "factura")
        return "Ya tiene la factura cruzada. Se corrige con una devolución al proveedor o con un conteo.";
      if (rr.devuelto > 0) return "Parte de ese ingreso ya volvió al proveedor.";
    }
  }
  // Lo que entró tiene que seguir en el pañol.
  const entraron = new Map<string, number>();
  for (const m of movs) if (m.tipo !== "traslado") entraron.set(m.articuloId, r3((entraron.get(m.articuloId) ?? 0) + m.cantidad));
  for (const [id, q] of entraron) {
    const art = b.articulos.de(id);
    if (q > 0 && r3(art.existencia - q) < 0) return `Ya se usó parte de ${art.codigo}: quedan ${cant(art.existencia, art.unidad)} de los ${cant(q, art.unidad)} que entraron.`;
  }
  for (const m of movs)
    if (
      m.serieId &&
      m.cantidad > 0 &&
      b.series.de(m.serieId).estado !== "stock" &&
      !movs.some((x) => x.serieId === m.serieId && x.cantidad < 0)
    )
      return `La unidad ${b.series.de(m.serieId).numero} ya no está en el pañol.`;
  return null;
}

export const anular = operacion((c, a: { grupo: string; motivo: string }) => {
  const { b } = c;
  const no = motivoParaNoAnular(c, a.grupo);
  if (no) throw new ErrorDeStock(no);
  const movs = b.movimientos.por("grupo", a.grupo);
  c.motivo = "Anulación";
  const vales = new Set<string>();
  const recepciones = new Set<string>();
  for (const m of [...movs].reverse()) {
    const x = c.mover(
      m.tipo === "traslado"
        ? { tipo: "traslado", articuloId: m.articuloId, cantidad: m.cantidad, ubicacionId: m.haciaId!, haciaId: m.ubicacionId, serieId: m.serieId, anulaA: m.id, detalle: a.motivo }
        : {
            ...m,
            tipo: "anulacion",
            cantidad: -m.cantidad,
            anulaA: m.id,
            detalle: a.motivo,
            origenId: undefined,
            renglonId: undefined,
            valor: -m.valor,
            valorInicial: -m.valor,
          },
    );
    b.movimientos.cambiar(m.id, { anuladoPor: x.id });
    if (m.serieId) {
      if (m.tipo === "traslado") b.series.cambiar(m.serieId, { ubicacionId: m.ubicacionId });
      else if (m.cantidad < 0) b.series.cambiar(m.serieId, { estado: "stock", ubicacionId: m.ubicacionId, destino: undefined });
      else if (m.tipo === "devolucion") b.series.cambiar(m.serieId, { estado: "entregada", ubicacionId: undefined, destino: m.destino });
      else b.series.cambiar(m.serieId, { estado: "anulada", ubicacionId: undefined });
    }
    if (m.valeId) {
      const rv = b.renglonesVale.por("valeId", m.valeId).find((r) => r.articuloId === m.articuloId);
      if (rv) b.renglonesVale.cambiar(rv.id, { entregada: Math.max(0, r3(rv.entregada + m.cantidad)) });
      vales.add(m.valeId);
    }
    if (m.renglonId && m.tipo === "ingreso") recepciones.add(b.renglonesRecepcion.de(m.renglonId).recepcionId);
    if (m.renglonId && m.tipo === "a_proveedor") {
      const rr = b.renglonesRecepcion.de(m.renglonId);
      b.renglonesRecepcion.cambiar(rr.id, { devuelto: r3(rr.devuelto + m.cantidad) });
      const re = b.reclamos.todas().findLast((r) => r.tipo === "devolución" && r.articuloId === m.articuloId && r.estado === "pendiente");
      if (re) b.reclamos.cambiar(re.id, { estado: "resuelto", respuesta: "Se anuló la devolución" });
    }
  }
  for (const id of vales) {
    const v = b.vales.de(id);
    if (v.estado !== "anulado") actualizarVale(c, v);
  }
  for (const id of recepciones) {
    const rec = b.recepciones.de(id);
    b.recepciones.cambiar(id, { estado: "anulada" });
    for (const rr of b.renglonesRecepcion.por("recepcionId", id)) {
      if (rr.renglonNotaId) {
        const rn = b.renglonesNota.de(rr.renglonNotaId);
        b.renglonesNota.cambiar(rn.id, { recibida: Math.max(0, r3(rn.recibida - rr.cantidad)) });
      }
      // La factura sigue existiendo en Administración: queda como facturado sin recibir.
      for (const x of b.cruces.por("renglonRecepcionId", rr.id)) {
        if (x.anulado) continue;
        b.cruces.cambiar(x.id, { anulado: true });
        const rf = b.renglonesFactura.de(x.renglonFacturaId);
        b.renglonesFactura.cambiar(rf.id, { cruzada: r3(rf.cruzada - x.cantidad), estado: "sin recibir", motivo: undefined });
        actualizarFactura(c, rf.facturaId);
      }
      b.renglonesRecepcion.cambiar(rr.id, { facturado: 0, importeFacturado: 0 });
    }
    if (rec.notaId) actualizarNota(c, rec.notaId);
  }
  c.costear();
  return { grupo: c.grupo, movimientos: movs.length };
});

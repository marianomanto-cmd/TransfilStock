/** Todo lo que se mira. Ninguna de estas funciones escribe. */
import { type Base, catalogoDe, r3 } from "./base";
import { leer as leerCodigo } from "./leer";
import { SINONIMOS, palabras } from "./palabras";
import { armar, plano } from "@/lib/catalogo";
import { dia, diaSemana, diasEntre, esHabil, mes as mesDe, mismoDia, sumarDias, sumarHabiles, sumarMeses } from "@/lib/fechas";
import type { Ajuste, Articulo, Conteo, Destino, Movimiento, NotaPedido, Oc, Recepcion, RenglonNota, TipoMovimiento, Ubicacion, Vale } from "./tipos";

export const anulado = (m: Movimiento) => !!(m.anuladoPor || m.anulaA);
const suma = <F>(filas: F[], de: (f: F) => number) => filas.reduce((s, f) => s + de(f), 0);

/* ---------- nombres ---------- */

export function nombreDestino(b: Base, d: Destino | undefined): string {
  if (!d) return "";
  if (d.tipo === "oc") return `OC ${d.id}${d.maquina ? `, ${d.maquina}` : ""}`;
  return (d.tipo === "sector" ? b.sectores.get(d.id)?.nombre : b.personas.get(d.id)?.nombre) ?? d.id;
}
/** El destino adentro de una frase: "para la OC 1043", "para Tableros". */
export const elDestino = (b: Base, d: Destino | undefined) => (d?.tipo === "oc" ? "la " : "") + nombreDestino(b, d);
export const NOMBRE_TIPO: Record<TipoMovimiento, string> = {
  inicial: "Inventario inicial",
  ingreso: "Ingreso",
  entrega: "Entrega",
  devolucion: "Devolución",
  traslado: "Traslado",
  conteo: "Ajuste por conteo",
  baja: "Baja",
  a_proveedor: "Vuelve al proveedor",
  armado_sale: "Usado en un armado",
  armado_entra: "Armado propio",
  anulacion: "Anulación",
};
export const papel = (r: Recepcion) =>
  r.tipo === "factura" ? `Factura ${r.documento}` : r.tipo === "remito" ? `Remito ${r.documento}` : `Interno ${r.documento}`;

export const NOMBRE_LUGAR = { cajon: "cajón", estante: "estante", rack: "rack", jaula: "jaula", piso: "piso" };
export function nombreUbicacion(b: Base, id: string) {
  const u = b.ubicaciones.get(id);
  if (!u) return id;
  if (u.tipo === "cajon") return `Estantería ${u.estante}, columna ${u.columna}, cajón ${u.nivel}`;
  if (u.tipo === "rack") return `Rack ${u.estante}, columna ${u.columna}, nivel ${u.nivel}`;
  if (u.tipo === "estante") return `Estantería ${u.estante}, módulo ${u.columna}, estante ${u.nivel}`;
  return `${u.tipo === "jaula" ? "Jaula" : "Piso"} ${u.estante}, lugar ${u.nivel}`;
}

/** Qué papel o destino respalda un movimiento. */
export function respaldo(b: Base, m: Movimiento): string {
  if (m.renglonId) return papel(b.recepciones.de(b.renglonesRecepcion.de(m.renglonId).recepcionId));
  if (m.tipo === "traslado") return `De ${m.ubicacionId} a ${m.haciaId}`;
  if (m.destino) return nombreDestino(b, m.destino);
  if (m.tipo === "armado_entra" && m.detalle === "Armado propio") {
    const n = b.movimientos.por("grupo", m.grupo).filter((x) => x.tipo === "armado_sale").length;
    return `Con ${n} ${n === 1 ? "material" : "materiales"}`;
  }
  return m.detalle ?? "";
}
export function rutaRespaldo(b: Base, m: Movimiento): string | undefined {
  if (m.renglonId) return `/recepciones/${b.renglonesRecepcion.de(m.renglonId).recepcionId}`;
  if (m.conteoId) return `/conteos/${m.conteoId}`;
  if (m.bajaId) return "/conteos?ver=bajas";
  if (m.valeId) return `/vales/${m.valeId}`;
  if (m.destino?.tipo === "oc") return `/oc/${m.destino.id}`;
}

/* ---------- artículo ---------- */

export const activos = (b: Base) => b.articulos.todas().filter((a) => a.estado !== "unido");
export const reservado = (b: Base, id: string, sinOc?: string) =>
  r3(suma(b.reservas.por("articuloId", id), (r) => (r.estado === "activa" && r.ocId !== sinOc ? r.cantidad - r.entregada : 0)));
export const prestado = (b: Base, id: string) => suma(b.prestamos.por("articuloId", id), (p) => (p.devuelto ? 0 : p.cantidad));
export const disponible = (b: Base, a: Articulo) => r3(a.existencia - reservado(b, a.id) - prestado(b, a.id));
/** Lo que se pidió y todavía se espera. */
export const faltaLlegar = (r: RenglonNota) => Math.max(0, r3(r.cantidad - r.recibida - (r.cancelada ?? 0)));
const ABIERTAS: NotaPedido["estado"][] = ["aprobada", "enviada", "recibida en parte"];
export const enCamino = (b: Base, id: string) =>
  r3(suma(b.renglonesNota.por("articuloId", id), (r) => (ABIERTAS.includes(b.notas.de(r.notaId).estado) ? faltaLlegar(r) : 0)));
export const valeVivo = (v: Vale) => v.estado !== "entregado" && v.estado !== "anulado";
/** Para cuándo hace falta, visto desde hoy: lo que ayer se pidió «para mañana» hoy es «para hoy». */
export function paraCuando(v: Pick<Vale, "fecha" | "para">, hoy: string) {
  if (mismoDia(v.fecha, hoy)) return `para ${v.para}`;
  let limite = dia(v.fecha);
  if (v.para === "mañana") limite = sumarHabiles(limite, 1);
  if (v.para === "esta semana") while (esHabil(sumarDias(limite, 1))) limite = sumarDias(limite, 1);
  return limite < dia(hoy) ? "atrasado" : limite === dia(hoy) ? "para hoy" : `para el ${diaSemana(limite)}`;
}
export const enVales = (b: Base, id: string) =>
  r3(suma(b.renglonesVale.por("articuloId", id), (r) => (valeVivo(b.vales.de(r.valeId)) ? Math.max(0, r.cantidad - r.entregada) : 0)));

export function cotizacion(b: Base, fecha: string): number {
  const m = mesDe(fecha);
  let r = 1;
  for (const c of b.cotizaciones.todas()) if (c.id <= m || r === 1) r = c.valor;
  return r;
}
/** El último precio en dólares, por la cotización de hoy. */
export function reposicion(b: Base, a: Articulo, hoy: string): number | null {
  if (a.ultimoPrecio == null || !a.ultimaCompra) return a.ultimoPrecio;
  return (a.ultimoPrecio / cotizacion(b, a.ultimaCompra)) * cotizacion(b, hoy);
}

export interface Suceso {
  id: string;
  fecha: string;
  grupo: string;
  m?: Movimiento;
  ajustes?: Ajuste[];
  cantidad: number;
  /** lo que cambió el valor del stock */
  importe: number;
  existencia: number;
  valor: number;
}
/** La vida de un artículo, con lo que quedaba después de cada paso. */
export function historial(b: Base, articuloId: string): Suceso[] {
  const pasos: { orden: number; m?: Movimiento; a?: Ajuste }[] = [
    ...b.movimientos.por("articuloId", articuloId).map((m) => ({ orden: m.orden, m })),
    ...b.ajustes.por("articuloId", articuloId).map((a) => ({ orden: a.orden, a })),
  ].sort((x, y) => x.orden - y.orden);
  const r: Suceso[] = [];
  let existencia = 0;
  let valor = 0;
  for (const { m, a } of pasos) {
    if (m) {
      const cantidad = m.tipo === "traslado" ? 0 : m.cantidad;
      existencia = r3(existencia + cantidad);
      valor += m.valorInicial;
      r.push({ id: m.id, fecha: m.fecha, grupo: m.grupo, m, cantidad, importe: m.valorInicial, existencia, valor });
    } else if (a) {
      valor += a.importe;
      const previo = r.at(-1);
      if (previo?.ajustes && previo.grupo === a.grupo) {
        previo.ajustes.push(a);
        previo.importe += a.importe;
        previo.valor = valor;
      } else r.push({ id: a.id, fecha: a.fecha, grupo: a.grupo, ajustes: [a], cantidad: 0, importe: a.importe, existencia, valor });
    }
  }
  return r;
}

/** De un grupo de ajustes: cuánto fue al stock y cuánto a cada destino. */
export function reparto(b: Base, ajustes: Ajuste[]) {
  const destinos = new Map<string, number>();
  let stock = 0;
  for (const a of ajustes) {
    stock += a.importe;
    const m = b.movimientos.de(a.movimientoId);
    if (m.tipo !== "entrega" && m.tipo !== "devolucion") continue;
    const n = nombreDestino(b, m.destino && { ...m.destino, maquina: undefined });
    destinos.set(n, (destinos.get(n) ?? 0) - a.importe);
  }
  return { stock, destinos: [...destinos].filter(([, v]) => v) };
}

/* ---------- buscador ---------- */

const textos = new WeakMap<Articulo, { alias: number; texto: string }>();
function textoDe(b: Base, a: Articulo) {
  const alias = b.alias.por("articuloId", a.id);
  let t = textos.get(a);
  if (!t || t.alias !== alias.length) {
    const f = catalogoDe(b).familia(a.familia);
    const partes = [a.codigo, a.codigo.replace(/-/g, " "), a.descripcion, f?.no ?? "", f?.rubro.nombre ?? "", ...alias.map((x) => x.texto)];
    t = { alias: alias.length, texto: ` ${palabras(partes.join(" ")).join(" ")} ` };
    textos.set(a, t);
  }
  return t.texto;
}

export function buscarArticulos(b: Base, consulta: string, lista = activos(b)): Articulo[] {
  const q = palabras(consulta);
  if (!q.length) return lista;
  const entera = plano(consulta).trim();
  const r: { a: Articulo; p: number }[] = [];
  for (const a of lista) {
    const t = textoDe(b, a);
    let p = 0;
    let todas = true;
    for (const w of q) {
      const formas = [w, ...(SINONIMOS[w] ?? [])];
      if (formas.some((f) => t.includes(` ${f} `))) p += 3;
      else if (formas.some((f) => t.includes(` ${f}`) || t.includes(` m${f} `))) p += 2;
      else if (w.length > 1 && formas.some((f) => t.includes(f))) p += 1;
      else {
        todas = false;
        break;
      }
    }
    if (!todas) continue;
    const c = plano(a.codigo);
    if (c === entera) p += 100;
    else if (c.startsWith(entera)) p += 20;
    if (b.alias.por("articuloId", a.id).some((x) => plano(x.texto) === entera)) p += 50;
    if (a.existencia > 0) p += 0.5;
    r.push({ a, p });
  }
  return r.sort((x, y) => y.p - x.p || x.a.codigo.localeCompare(y.a.codigo)).map((x) => x.a);
}

/**
 * Con qué artículo se corresponde el renglón de un papel.
 * Primero lo que ya se aprendió de ese proveedor; si no, lo que más se parece.
 */
export function reconocer(b: Base, texto: string, proveedorId?: string): { articulo?: Articulo; seguro: boolean; parecidos: Articulo[] } {
  const t = plano(texto).trim();
  const vigente = (id: string) => {
    const a = b.articulos.get(id);
    return a?.estado === "unido" ? b.articulos.get(a.unidoA) : a;
  };
  const alias = b.alias.todas().filter((x) => plano(x.texto) === t);
  const propio = alias.find((x) => x.proveedorId === proveedorId) ?? alias[0];
  if (propio) return { articulo: vigente(propio.articuloId), seguro: propio.proveedorId === proveedorId || alias.length === 1, parecidos: [] };
  const exacto = b.articulos.por("codigo", texto.trim().toUpperCase())[0];
  if (exacto) return { articulo: vigente(exacto.id), seguro: true, parecidos: [] };
  // Sin una coincidencia entera, se aflojan las palabras de a una desde el final.
  const q = palabras(texto);
  for (let n = q.length; n >= Math.min(2, q.length); n--) {
    const r = buscarArticulos(b, q.slice(0, n).join(" "));
    if (r.length) return { articulo: r.length === 1 && n === q.length ? r[0] : undefined, seguro: false, parecidos: r.slice(0, 5) };
  }
  return { seguro: false, parecidos: [] };
}

export interface Hallazgo {
  tipo: "articulo" | "oc" | "vale" | "ubicacion" | "serie" | "nota" | "recepcion" | "factura";
  id: string;
  titulo: string;
  detalle: string;
  ruta: string;
}
/** Interpreta un QR de la app, el código que tira un lector o lo que alguien escribió. */
export function abrirCodigo(b: Base, leido: string): Hallazgo | null {
  const t = decodeURIComponent(leido.trim()).replace(/^https?:\/\/[^/]+\/q\//i, "").toUpperCase();
  if (!t) return null;
  const oc = b.ocs.get(t.replace(/^OC[\s-]?/, ""));
  if (oc) return { tipo: "oc", id: oc.id, titulo: `OC ${oc.id}`, detalle: oc.trabajo, ruta: `/oc/${oc.id}` };
  const vale = b.vales.get(t) ?? b.vales.get(`V${t.replace(/^V(ALE)?[\s-]?/, "").padStart(4, "0")}`);
  if (vale && /^V/.test(t)) return { tipo: "vale", id: vale.id, titulo: `Vale ${vale.numero}`, detalle: nombreDestino(b, vale.destino), ruta: `/vales/${vale.id}` };
  const u = b.ubicaciones.get(t.replace(/^U-/, ""));
  if (u) return { tipo: "ubicacion", id: u.id, titulo: u.id, detalle: nombreUbicacion(b, u.id), ruta: `/estantes/${u.estante}?lugar=${u.id}` };
  const serie = b.series.get(t) ?? b.series.todas().find((s) => s.numero === t && s.estado !== "anulada");
  if (serie) {
    const a = b.articulos.de(serie.articuloId);
    return { tipo: "serie", id: serie.id, titulo: `${a.codigo}, serie ${serie.numero}`, detalle: a.descripcion, ruta: `/articulos/${a.id}?serie=${serie.id}` };
  }
  let a: Articulo | undefined = b.articulos.get(t) ?? b.articulos.por("codigo", t)[0];
  if (!a) {
    const alias = b.alias.todas().find((x) => plano(x.texto) === plano(leido.trim()));
    a = b.articulos.get(alias?.articuloId);
  }
  // Un código escrito a la vieja usanza se entiende igual: TOAC-M6-40.
  if (!a) {
    const c = leerCodigo(catalogoDe(b), t);
    if (c) a = b.articulos.por("codigo", armar(c.familia, c.valores).codigo)[0];
  }
  while (a?.estado === "unido") a = b.articulos.get(a.unidoA);
  return a ? { tipo: "articulo", id: a.id, titulo: a.codigo, detalle: a.descripcion, ruta: `/articulos/${a.id}` } : null;
}

export function buscarTodo(b: Base, consulta: string): Hallazgo[] {
  const q = plano(consulta).trim();
  if (!q) return [];
  const r: Hallazgo[] = [];
  const directo = abrirCodigo(b, consulta);
  if (directo) r.push(directo);
  for (const o of b.ocs.todas())
    if (plano(`oc ${o.id} ${o.trabajo} ${o.cliente}`).includes(q)) r.push({ tipo: "oc", id: o.id, titulo: `OC ${o.id}`, detalle: `${o.trabajo}, ${o.cliente}`, ruta: `/oc/${o.id}` });
  for (const v of b.vales.todas())
    if (valeVivo(v) && plano(`vale ${v.numero}`).includes(q)) r.push({ tipo: "vale", id: v.id, titulo: `Vale ${v.numero}`, detalle: nombreDestino(b, v.destino), ruta: `/vales/${v.id}` });
  for (const n of b.notas.todas())
    if (plano(`np n.p. ${n.numero}`).includes(q)) r.push({ tipo: "nota", id: n.id, titulo: `N.P. ${n.numero}`, detalle: b.proveedores.de(n.proveedorId).nombre, ruta: `/notas/${n.id}` });
  for (const x of b.recepciones.todas())
    if (x.documento.includes(q) || plano(b.proveedores.de(x.proveedorId).nombre).includes(q)) r.push({ tipo: "recepcion", id: x.id, titulo: papel(x), detalle: b.proveedores.de(x.proveedorId).nombre, ruta: `/recepciones/${x.id}` });
  const vistos = new Set(r.map((x) => x.tipo + x.id));
  const arts = buscarArticulos(b, consulta)
    .filter((a) => !vistos.has(`articulo${a.id}`))
    .slice(0, 12)
    .map((a): Hallazgo => ({ tipo: "articulo", id: a.id, titulo: a.codigo, detalle: a.descripcion, ruta: `/articulos/${a.id}` }));
  const otros = r.filter((x) => x.tipo !== "recepcion").slice(0, 6);
  return [...otros, ...arts, ...r.filter((x) => x.tipo === "recepcion").slice(-4).reverse()].slice(0, 18);
}

/* ---------- OC ---------- */

export interface ConsumoOc {
  articulo: Articulo;
  cantidad: number;
  importe: number;
  deInicial: number;
  provisorio: boolean;
}
export function consumoOc(b: Base, ocId: string, maquina?: string): ConsumoOc[] {
  const r = new Map<string, ConsumoOc>();
  for (const m of b.movimientos.todas()) {
    if (m.destino?.tipo !== "oc" || m.destino.id !== ocId || anulado(m)) continue;
    if (maquina && m.destino.maquina !== maquina) continue;
    const x = r.get(m.articuloId) ?? { articulo: b.articulos.de(m.articuloId), cantidad: 0, importe: 0, deInicial: 0, provisorio: false };
    x.cantidad = r3(x.cantidad - m.cantidad);
    x.importe -= m.valor;
    x.deInicial += m.cantidad < 0 ? m.deInicial : -m.deInicial;
    x.provisorio ||= m.provisorio;
    r.set(m.articuloId, x);
  }
  return [...r.values()].sort((x, y) => y.importe - x.importe);
}

export const PARTES = {
  materiales: "Materiales de pañol",
  manoObra: "Mano de obra",
  chapa: "Chapa",
  directas: "Compras directas",
  terceros: "Terceros",
} as const;
export type Parte = keyof typeof PARTES;
export interface RenglonCosto {
  detalle: string;
  respaldo: string;
  fecha: string;
  importe: number;
  ruta?: string;
}

/** Cada parte del costo, abierta hasta el papel o el movimiento que la originó. */
export function costoOc(b: Base, ocId: string) {
  const oc = b.ocs.de(ocId);
  const consumo = consumoOc(b, ocId);
  const partes: Record<Exclude<Parte, "materiales">, RenglonCosto[]> = { manoObra: [], chapa: [], directas: [], terceros: [] };
  for (const x of oc.externos) partes[x.parte].push(x);
  for (const x of b.consumosChapa.por("ocId", ocId))
    partes.chapa.push({ detalle: `${x.planchas} ${x.planchas === 1 ? "plancha" : "planchas"} de ${x.material} ${String(x.espesor).replace(".", ",")} mm`, respaldo: x.opi, fecha: x.fecha, importe: x.importe });
  for (const r of b.renglonesFactura.todas()) {
    if (r.ocId !== ocId || (r.tratamiento !== "directo" && r.tratamiento !== "servicio")) continue;
    const f = b.facturas.de(r.facturaId);
    partes[r.tratamiento === "directo" ? "directas" : "terceros"].push({
      detalle: r.texto,
      respaldo: `Factura ${f.numero}`,
      fecha: f.fecha,
      importe: Math.round(r.cantidad * r.precio),
      ruta: `/cruce/${f.id}`,
    });
  }
  const materiales = suma(consumo, (x) => x.importe);
  const totales: Record<Parte, number> = {
    materiales,
    manoObra: suma(partes.manoObra, (x) => x.importe),
    chapa: suma(partes.chapa, (x) => x.importe),
    directas: suma(partes.directas, (x) => x.importe),
    terceros: suma(partes.terceros, (x) => x.importe),
  };
  return {
    oc,
    consumo,
    partes,
    totales,
    total: suma(Object.values(totales), (x) => x),
    provisorio: suma(consumo, (x) => (x.provisorio ? x.importe : 0)),
    deInicial: suma(consumo, (x) => x.deInicial),
  };
}

export interface ContraLista {
  articulo: Articulo;
  previsto: number;
  entregado: number;
  reservado: number;
  /** lo que falta entregar y no está en el pañol */
  sinStock: number;
}
export function contraLista(b: Base, ocId: string): ContraLista[] {
  const lista = b.listas.get(`LM${ocId}`)?.renglones ?? [];
  const entregado = new Map(consumoOc(b, ocId).map((x) => [x.articulo.id, x.cantidad]));
  const ids = new Set([...lista.map((r) => r.articuloId), ...entregado.keys()]);
  return [...ids].map((id) => {
    const articulo = b.articulos.de(id);
    const previsto = lista.find((r) => r.articuloId === id)?.cantidad ?? 0;
    const e = entregado.get(id) ?? 0;
    const propio = r3(suma(b.reservas.por("articuloId", id), (r) => (r.estado === "activa" && r.ocId === ocId ? r.cantidad - r.entregada : 0)));
    const libre = Math.max(0, r3(articulo.existencia - reservado(b, id, ocId) - prestado(b, id)));
    return { articulo, previsto, entregado: e, reservado: propio, sinStock: Math.max(0, r3(previsto - e - libre)) };
  });
}

export interface Compra {
  id: string;
  fecha: string;
  cantidad: number;
  precio: number;
  detalle: string;
  ruta?: string;
  provisorio: boolean;
}
/** De qué compras sale el costo de una entrega: las que formaban lo que había ese día. */
export function comprasDetras(b: Base, m: Movimiento): Compra[] {
  const entradas = b.movimientos
    .por("articuloId", m.articuloId)
    .filter((x) => x.cantidad > 0 && !anulado(x) && x.orden < m.orden && (x.tipo === "inicial" || x.tipo === "ingreso" || x.tipo === "armado_entra") && (!m.serieId || x.serieId === m.serieId))
    .sort((x, y) => y.orden - x.orden);
  let falta = m.serieId ? 1 : r3(suma(b.movimientos.por("articuloId", m.articuloId), (x) => (x.orden < m.orden && x.tipo !== "traslado" ? x.cantidad : 0)));
  const r: Compra[] = [];
  for (const x of entradas) {
    if (falta <= 0 && r.length) break;
    falta = r3(falta - x.cantidad);
    const cruces = x.renglonId ? b.cruces.por("renglonRecepcionId", x.renglonId).filter((c) => !c.anulado) : [];
    const factura = cruces.length ? b.facturas.de(b.renglonesFactura.de(cruces[0].renglonFacturaId).facturaId) : undefined;
    r.push({
      id: x.id,
      fecha: x.fecha,
      cantidad: x.cantidad,
      precio: x.valor / x.cantidad,
      detalle: factura ? `Factura ${factura.numero}` : respaldo(b, x) || NOMBRE_TIPO[x.tipo],
      ruta: factura ? `/cruce/${factura.id}` : rutaRespaldo(b, x),
      provisorio: x.provisorio,
    });
  }
  return r;
}

/** Las unidades con número de serie que quedaron puestas en una OC. */
export const seriesDeOc = (b: Base, ocId: string) =>
  b.series.todas().filter((s) => s.estado === "entregada" && s.destino?.tipo === "oc" && s.destino.id === ocId);

/* ---------- reposición ---------- */

export interface AReponer {
  articulo: Articulo;
  existencia: number;
  reservado: number;
  enVales: number;
  enCamino: number;
  /** cómo quedaría si llega lo pedido y se entrega lo comprometido */
  proyectado: number;
  sugerido: number;
  motivo: string;
  urgente: boolean;
}
export function aReponer(b: Base): AReponer[] {
  const r: AReponer[] = [];
  for (const a of activos(b)) {
    if (a.control === "p" && !a.minimo) continue;
    const res = reservado(b, a.id);
    const vales = enVales(b, a.id);
    const camino = enCamino(b, a.id);
    // Lo pedido en un vale suele estar reservado para esa misma OC: se cuenta una sola vez.
    const comprometido = Math.max(res, vales);
    const proyectado = r3(a.existencia - comprometido + camino);
    if (proyectado >= a.minimo) continue;
    const falta = r3(a.minimo - proyectado);
    const bulto = a.presentacion?.contenido ?? 1;
    const sugerido = r3(Math.ceil(Math.max(a.pedir, falta) / bulto) * bulto);
    const urgente = a.existencia - comprometido < 0;
    r.push({
      articulo: a,
      existencia: a.existencia,
      reservado: res,
      enVales: vales,
      enCamino: camino,
      proyectado,
      sugerido,
      motivo: urgente ? (a.existencia < 0 ? "Saldo en rojo" : vales > a.existencia ? "Lo espera un vale" : "Lo espera una OC") : a.existencia === 0 ? "Sin existencia" : "Bajo el mínimo",
      urgente,
    });
  }
  return r.sort((x, y) => Number(y.urgente) - Number(x.urgente) || x.proyectado / (x.articulo.minimo || 1) - y.proyectado / (y.articulo.minimo || 1));
}

/** Vales con algo que hoy no se puede entregar. */
export function valesSinStock(b: Base) {
  return b.vales
    .todas()
    .filter(valeVivo)
    .map((v) => ({
      vale: v,
      faltan: b.renglonesVale.por("valeId", v.id).filter((r) => r.cantidad - r.entregada > Math.max(0, b.articulos.de(r.articuloId).existencia)),
    }))
    .filter((x) => x.faltan.length);
}

/* ---------- comprobantes ---------- */

export const sinFactura = (b: Base) => b.recepciones.todas().filter((r) => r.tipo !== "interno" && (r.estado === "confirmada" || r.estado === "facturada en parte"));
export const sinPapel = (b: Base) => b.recepciones.todas().filter((r) => r.tipo === "interno" && r.estado !== "anulada");
export const facturadoSinRecibir = (b: Base) => b.renglonesFactura.todas().filter((r) => r.estado === "sin recibir");
export const conDiferencias = (b: Base) => b.facturas.todas().filter((f) => f.estado === "con diferencias");
/** Las que esperan algo de quien mira: el faltante lo resuelve quien compra, el precio solo quien aprueba. */
export const paraResolver = (b: Base, aprueba: boolean) => conDiferencias(b).filter((f) => aprueba || b.renglonesFactura.por("facturaId", f.id).some((r) => r.estado === "diferencia" && r.motivo?.includes("cantidad")));

/** Lo pedido, lo recibido y lo facturado de un renglón, uno al lado del otro. */
export function tresVias(b: Base, facturaId: string) {
  const f = b.facturas.de(facturaId);
  return b.renglonesFactura.por("facturaId", facturaId).map((rf) => {
    const cruces = b.cruces.por("renglonFacturaId", rf.id).filter((x) => !x.anulado);
    const unidos = cruces.map((x) => b.renglonesRecepcion.de(x.renglonRecepcionId));
    const esperando = rf.articuloId
      ? b.renglonesRecepcion.por("articuloId", rf.articuloId).filter((rr) => {
          const rec = b.recepciones.de(rr.recepcionId);
          return rec.proveedorId === f.proveedorId && rec.estado !== "anulada" && r3(rr.cantidad - rr.devuelto - rr.facturado) > 0 && !unidos.includes(rr);
        })
      : [];
    const recibidos = [...unidos, ...(rf.estado === "diferencia" ? esperando : [])];
    const nota = recibidos.map((rr) => b.renglonesNota.get(rr.renglonNotaId)).find(Boolean);
    const recibido = rf.estado === "diferencia" ? Math.min(rf.cantidad, r3(suma(cruces, (x) => x.cantidad) + suma(esperando, (rr) => rr.cantidad - rr.devuelto - rr.facturado))) : r3(suma(cruces, (x) => x.cantidad));
    const precioPedido = nota?.precio ?? recibidos.find((rr) => rr.origenPrecio === "nota")?.precioProvisorio;
    return { rf, articulo: b.articulos.get(rf.articuloId), nota, recepciones: [...new Set(recibidos.map((rr) => rr.recepcionId))].map((id) => b.recepciones.de(id)), pedido: nota?.cantidad, recibido, precioPedido };
  });
}

/* ---------- valuación ---------- */

export type Clase = "inicial" | "compras" | "consumos" | "ajustes";
const CLASE: Record<TipoMovimiento, Clase> = {
  inicial: "inicial",
  ingreso: "compras",
  a_proveedor: "compras",
  entrega: "consumos",
  devolucion: "consumos",
  traslado: "ajustes",
  conteo: "ajustes",
  baja: "ajustes",
  armado_sale: "ajustes",
  armado_entra: "ajustes",
  anulacion: "ajustes",
};
export interface Asiento {
  fecha: string;
  articuloId: string;
  rubro: string;
  clase: Clase;
  importe: number;
}
/** Todo lo que cambió el valor del stock, con la fecha en que se supo. */
export function asientos(b: Base): Asiento[] {
  const rubro = (id: string) => b.articulos.de(id).rubro || "sin-clasificar";
  const clase = (m: Movimiento) => CLASE[(m.anulaA ? b.movimientos.de(m.anulaA) : m).tipo];
  const r: Asiento[] = [];
  for (const m of b.movimientos.todas()) if (m.valorInicial) r.push({ fecha: m.fecha, articuloId: m.articuloId, rubro: rubro(m.articuloId), clase: clase(m), importe: m.valorInicial });
  for (const a of b.ajustes.todas()) r.push({ fecha: a.fecha, articuloId: a.articuloId, rubro: rubro(a.articuloId), clase: clase(b.movimientos.de(a.movimientoId)), importe: a.importe });
  return r;
}

export interface LineaDelMes {
  rubro: string;
  inicial: number;
  compras: number;
  consumos: number;
  ajustes: number;
  final: number;
}
/** existencia inicial + compras − consumos ± ajustes = existencia final */
export function equacion(b: Base, mes: string) {
  const lineas = new Map<string, LineaDelMes>();
  const linea = (rubro: string) => {
    let l = lineas.get(rubro);
    if (!l) lineas.set(rubro, (l = { rubro, inicial: 0, compras: 0, consumos: 0, ajustes: 0, final: 0 }));
    return l;
  };
  const libro = asientos(b);
  for (const a of libro) {
    const m = mesDe(a.fecha);
    if (m > mes) continue;
    const l = linea(a.rubro);
    if (m < mes || a.clase === "inicial") l.inicial += a.importe;
    else if (a.clase === "consumos") l.consumos -= a.importe;
    else l[a.clase] += a.importe;
    l.final += a.importe;
  }
  const rubros = [...lineas.values()].sort((x, y) => y.final - x.final);
  const total = rubros.reduce(
    (t, l) => ({
      rubro: "",
      inicial: t.inicial + l.inicial,
      compras: t.compras + l.compras,
      consumos: t.consumos + l.consumos,
      ajustes: t.ajustes + l.ajustes,
      final: t.final + l.final,
    }),
    { rubro: "", inicial: 0, compras: 0, consumos: 0, ajustes: 0, final: 0 },
  );
  // Control: el libro entero tiene que dar lo mismo que el valor de cada artículo.
  const porArticulo = new Map<string, number>();
  for (const a of libro) porArticulo.set(a.articuloId, (porArticulo.get(a.articuloId) ?? 0) + a.importe);
  const diferencia = suma(b.articulos.todas(), (a) => Math.abs(a.valor - (porArticulo.get(a.id) ?? 0)));
  return { rubros, total, diferencia };
}

export interface ConsumoDelMes {
  id: string;
  nombre: string;
  /** solo si fue a una OC */
  ocId?: string;
  importe: number;
}
/** A dónde fue el consumo de un mes. Suma lo mismo que los consumos de la cuenta. */
export function consumoDelMes(b: Base, mes: string): ConsumoDelMes[] {
  const r = new Map<string, ConsumoDelMes>();
  const sumar = (m: Movimiento, fecha: string, importe: number) => {
    const x = m.anulaA ? b.movimientos.de(m.anulaA) : m;
    if (mesDe(fecha) !== mes || !importe || CLASE[x.tipo] !== "consumos") return;
    // Lo que se lleva una persona es gasto de su sector.
    const d = x.destino?.tipo === "persona" ? { tipo: "sector" as const, id: b.personas.de(x.destino.id).sector } : x.destino;
    const id = d ? `${d.tipo}.${d.id}` : "";
    const l = r.get(id) ?? { id, nombre: d ? nombreDestino(b, { tipo: d.tipo, id: d.id }) : "Sin destino", ocId: d?.tipo === "oc" ? d.id : undefined, importe: 0 };
    l.importe -= importe;
    r.set(id, l);
  };
  for (const m of b.movimientos.todas()) sumar(m, m.fecha, m.valorInicial);
  for (const a of b.ajustes.todas()) sumar(b.movimientos.de(a.movimientoId), a.fecha, a.importe);
  return [...r.values()].filter((x) => x.importe).sort((x, y) => y.importe - x.importe);
}

export function valorPorRubro(b: Base, hoy: string) {
  const r = new Map<string, { rubro: string; articulos: number; valor: number; provisorio: number; deInicial: number; reposicion: number }>();
  for (const a of activos(b)) {
    if (!a.existencia && !a.valor) continue;
    const k = a.rubro || "sin-clasificar";
    const x = r.get(k) ?? { rubro: k, articulos: 0, valor: 0, provisorio: 0, deInicial: 0, reposicion: 0 };
    x.articulos++;
    x.valor += a.valor;
    x.provisorio += a.provisorio;
    x.deInicial += a.deInicial;
    x.reposicion += Math.round((reposicion(b, a, hoy) ?? 0) * a.existencia);
    r.set(k, x);
  }
  return [...r.values()].sort((x, y) => y.valor - x.valor);
}

/** Valor del stock al final de cada fecha pedida, por grupo. */
export function evolucion(b: Base, fechas: string[]) {
  const grupo = new Map(b.articulos.todas().map((a) => [a.id, a.grupo]));
  const libro = asientos(b).sort((x, y) => x.fecha.localeCompare(y.fecha));
  let i = 0;
  let D = 0;
  let I = 0;
  return fechas.map((fecha) => {
    for (; i < libro.length && libro[i].fecha.slice(0, 10) <= fecha; i++)
      if (grupo.get(libro[i].articuloId) === "D") D += libro[i].importe;
      else I += libro[i].importe;
    return { fecha, D, I };
  });
}

export function mesesConDatos(b: Base, hoy: string) {
  const primero = b.movimientos.todas()[0]?.fecha;
  const r: string[] = [];
  for (let m = mesDe(primero ?? hoy); m <= mesDe(hoy); m = sumarMeses(m, 1)) r.push(m);
  return r;
}
export function mesParaCerrar(b: Base, hoy: string): string | undefined {
  const m = mesesConDatos(b, hoy).find((x) => !b.cierres.get(x));
  return m && m < mesDe(hoy) ? m : undefined;
}
/** Lo que conviene resolver antes de cerrar. No lo impide: lo que llegue después entra como ajuste. */
export function avisosDeCierre(b: Base, mes: string) {
  const delMes = (f: string) => mesDe(f) <= mes;
  return {
    sinFactura: sinFactura(b).filter((r) => delMes(r.fecha)),
    sinPapel: sinPapel(b).filter((r) => delMes(r.fecha)),
    diferencias: conDiferencias(b).filter((f) => delMes(f.fecha)),
    enRojo: activos(b).filter((a) => a.existencia < 0),
    conteos: b.conteos.todas().filter((k) => k.estado !== "aprobado" && delMes(k.fecha)),
  };
}

/* ---------- control ---------- */

export const enRojo = (b: Base) => activos(b).filter((a) => a.existencia < 0);
export const lotesPorVencer = (b: Base, hoy: string, dias = 45) =>
  b.lotes
    .todas()
    .filter((l) => l.saldo > 0 && diasEntre(hoy, l.vence) <= dias)
    .sort((x, y) => x.vence.localeCompare(y.vence));
export const prestamosVencidos = (b: Base, hoy: string) => b.prestamos.todas().filter((p) => !p.devuelto && p.vence < hoy.slice(0, 10));
export const ocsAbiertas = (b: Base): Oc[] => b.ocs.todas().filter((o) => o.estado === "abierta");

/** Qué parte de lo contado coincidió con el sistema, conteo por conteo. */
export function exactitud(b: Base) {
  return b.conteos
    .todas()
    .filter((k) => k.contadoEl)
    .map((k) => {
      const rs = b.renglonesConteo.por("conteoId", k.id).filter((r) => r.contado != null);
      return { conteo: k, contados: rs.length, bien: rs.filter((r) => r.contado === r.sistema).length };
    })
    .sort((x, y) => x.conteo.contadoEl!.localeCompare(y.conteo.contadoEl!));
}

/** Las partes en que se cuenta el pañol: una columna de cajones, un módulo de estantes, la jaula. */
export const parteDe = (u: Ubicacion) => `${u.estante}-${u.columna}`;
export const nombreParte = (u: Pick<Ubicacion, "estante" | "columna" | "tipo">) =>
  u.tipo === "jaula" ? `Jaula ${u.estante}` : u.tipo === "piso" ? `Piso ${u.estante}` : `${u.tipo === "rack" ? "Rack" : "Estantería"} ${u.estante}, ${u.tipo === "estante" ? "módulo" : "columna"} ${u.columna}`;

const porLugar = (b: Base) => (x: { articuloId: string; ubicacionId: string }, y: { articuloId: string; ubicacionId: string }) =>
  x.ubicacionId.localeCompare(y.ubicacionId, "es", { numeric: true }) || b.articulos.de(x.articuloId).codigo.localeCompare(b.articulos.de(y.articuloId).codigo);

/** Qué se cuenta en un lugar, en una parte o de un artículo: lo que hay y lo que debería haber. */
export function paraContar(b: Base, donde: { articulo?: string | null; lugar?: string | null; parte?: string | null }) {
  const r = new Map<string, { articuloId: string; ubicacionId: string }>();
  const sumar = (articuloId: string, ubicacionId: string) => r.set(`${articuloId}|${ubicacionId}`, { articuloId, ubicacionId });
  if (donde.articulo) {
    const a = b.articulos.get(donde.articulo);
    if (!a) return [];
    for (const e of b.existencias.por("articuloId", a.id)) if (e.cantidad) sumar(a.id, e.ubicacionId);
    if (!r.size) sumar(a.id, a.ubicacionId);
  } else {
    const va = (id: string) => {
      const u = b.ubicaciones.get(id);
      return !!u && (donde.lugar ? u.id === donde.lugar : parteDe(u) === donde.parte);
    };
    for (const a of activos(b)) if (va(a.ubicacionId)) sumar(a.id, a.ubicacionId);
    for (const e of b.existencias.todas()) if (e.cantidad && va(e.ubicacionId)) sumar(e.articuloId, e.ubicacionId);
  }
  return [...r.values()].sort(porLugar(b));
}

/** Todas las partes del pañol, con cuánto hay para contar y cuándo se contó por última vez. */
export function partesDelPanol(b: Base) {
  const partes = new Map<string, { id: string; estante: string; columna: number; nombre: string; articulos: number; ultimo?: string }>();
  for (const u of b.ubicaciones.todas()) if (!partes.has(parteDe(u))) partes.set(parteDe(u), { id: parteDe(u), estante: u.estante, columna: u.columna, nombre: nombreParte(u), articulos: 0 });
  const suma = (id: string, mapa: Map<string, number>) => {
    const u = b.ubicaciones.get(id);
    if (u) mapa.set(parteDe(u), (mapa.get(parteDe(u)) ?? 0) + 1);
  };
  const hay = new Map<string, number>();
  for (const a of activos(b)) suma(a.ubicacionId, hay);
  for (const [id, n] of hay) partes.get(id)!.articulos = n;
  for (const k of b.conteos.todas()) {
    if (!k.contadoEl) continue;
    const contados = new Map<string, number>();
    for (const r of b.renglonesConteo.por("conteoId", k.id)) suma(r.ubicacionId, contados);
    // Contar un artículo suelto no es haber contado la columna.
    for (const [id, n] of contados) {
      const p = partes.get(id)!;
      if (n * 2 > p.articulos && (p.ultimo ?? "") < k.contadoEl) p.ultimo = k.contadoEl;
    }
  }
  return [...partes.values()];
}

/** El conteo que ya tiene a este artículo y todavía no se resolvió. */
export function conteoEnCurso(b: Base, articuloId: string): Conteo | undefined {
  for (const r of b.renglonesConteo.por("articuloId", articuloId)) {
    const k = b.conteos.de(r.conteoId);
    if (k.estado !== "aprobado" && (k.estado === "abierto" ? r.estado === "recontar" || r.estado === "sin contar" : r.estado === "contado")) return k;
  }
}

/** Los lugares donde no hay nada ni se guarda nada de costumbre. */
export function lugaresLibres(b: Base) {
  const ocupados = new Set<string>();
  for (const a of activos(b)) ocupados.add(a.ubicacionId);
  for (const e of b.existencias.todas()) if (e.cantidad) ocupados.add(e.ubicacionId);
  return b.ubicaciones.todas().filter((u) => !ocupados.has(u.id));
}

/** Un cajón vacío cerca de lo que más se le parece: su familia, su rubro o lo que haya. */
export function lugarSugerido(b: Base, familia: string, rubro?: string): string {
  const libres = lugaresLibres(b);
  const vecinos = activos(b).filter((a) => a.familia === familia);
  const lista = vecinos.length ? vecinos : activos(b).filter((a) => a.rubro === rubro);
  const cuantos = new Map<string, number>();
  for (const a of lista) {
    const e = b.ubicaciones.de(a.ubicacionId).estante;
    cuantos.set(e, (cuantos.get(e) ?? 0) + 1);
  }
  const [estante] = [...cuantos].sort((x, y) => y[1] - x[1])[0] ?? [];
  return (libres.find((u) => u.estante === estante) ?? libres[0] ?? b.ubicaciones.todas()[0]).id;
}

import { type Base, catalogoDe } from "./base";
import {
  aReponer,
  conDiferencias,
  contraLista,
  enRojo,
  facturadoSinRecibir,
  lotesPorVencer,
  mesParaCerrar,
  nombreDestino,
  ocsAbiertas,
  papel,
  paraCuando,
  prestamosVencidos,
  sinFactura,
  sinPapel,
  valeVivo,
  valesSinStock,
} from "./consultas";
import { quienAprueba } from "./operaciones/articulos";
import type { Persona, Rol, Solicitud } from "./tipos";
import { diaCorto, hace, hora, nombreMes } from "@/lib/fechas";
import { cantidad, numero, plural } from "@/lib/formato";

export interface Pendiente {
  id: string;
  titulo: string;
  detalle: string;
  /** lo que dice el botón */
  accion: string;
  ruta: string;
  urgente?: boolean;
  icono: "vale" | "contar" | "recibir" | "papel" | "herramienta" | "vence" | "comprar" | "aprobar" | "factura" | "catalogo" | "lista" | "cierre";
}

const cuando = (f: string, hoy: string) => (hace(f, hoy) === "hoy" ? `hoy a las ${hora(f)}` : hace(f, hoy));
const nombre = (b: Base, id: string) => b.personas.get(id)?.nombre ?? id;

type Lista = (b: Base, hoy: string, yo: Persona) => Pendiente[];
/** Quien hace dos trabajos tiene una lista para cada uno. */
const LISTAS: Record<Rol, { id: string; nombre: string; titulo: string; de: Lista }[]> = {
  panol: [
    { id: "panol", nombre: "Pañol", titulo: "Para hoy en el pañol", de: panol },
    { id: "compras", nombre: "Compras", titulo: "Para hoy en compras", de: compras },
  ],
  taller: [
    { id: "taller", nombre: "Taller", titulo: "Para hoy en el taller", de: taller },
    { id: "ingenieria", nombre: "Ingeniería", titulo: "Para hoy en ingeniería", de: ingenieria },
  ],
  administracion: [{ id: "administracion", nombre: "Administración", titulo: "Para hoy", de: administracion }],
  direccion: [{ id: "direccion", nombre: "Dirección", titulo: "Para hoy", de: direccion }],
};
/** Lo que cada uno tiene para hacer hoy, en el orden en que conviene hacerlo. */
export const paraHoy = (b: Base, persona: Persona, hoy: string) =>
  LISTAS[persona.rol].map(({ de, ...x }) => ({ ...x, lista: de(b, hoy, persona).sort((x, y) => Number(y.urgente ?? false) - Number(x.urgente ?? false)) }));

const solicitudes = (b: Base, rol: Rol): Pendiente[] =>
  b.solicitudes
    .todas()
    .filter((s) => s.estado === "para aprobar" && quienAprueba(b, s) === rol)
    .map((s) => ({ id: s.id, icono: "catalogo", titulo: tituloSolicitud(b, s), detalle: `Lo pidió ${nombre(b, s.pedidaPor)}`, accion: "Resolver", ruta: `/solicitudes?ver=${s.id}` }));
export function tituloSolicitud(b: Base, s: Solicitud) {
  if (s.tipo === "familia") return `Familia nueva: ${s.familiaNueva!.id}, ${s.familiaNueva!.nombre}`;
  if (s.tipo === "rubro") return `Rubro nuevo: ${s.rubroNuevo!.nombre}`;
  if (s.tipo === "valor") return `Valor nuevo: ${s.valorNuevo!.texto} en ${catalogoDe(b).familia(s.familia!)?.n ?? s.familia}`;
  return `Sin clasificar: ${s.detalle}`;
}

const notasParaAprobar = (b: Base, hoy: string): Pendiente[] =>
  b.notas
    .todas()
    .filter((n) => n.estado === "para aprobar")
    .map((n) => ({ id: n.id, icono: "aprobar", titulo: `N.P. ${n.numero} a ${b.proveedores.de(n.proveedorId).nombre}`, detalle: `La armó ${nombre(b, n.pedidaPor)} ${cuando(n.fecha, hoy)}`, accion: "Aprobar", ruta: `/notas/${n.id}` }));

function panol(b: Base, hoy: string): Pendiente[] {
  const r: Pendiente[] = [];
  const faltan = new Map(valesSinStock(b).map((x) => [x.vale.id, x.faltan.length]));
  for (const v of b.vales.todas().filter(valeVivo)) {
    const n = b.renglonesVale.por("valeId", v.id).filter((x) => x.entregada < x.cantidad).length;
    const falta = faltan.get(v.id) ?? 0;
    // Si no hay nada de lo que piden, el vale está en la lista de compras.
    if (falta === n) continue;
    r.push({
      id: v.id,
      icono: "vale",
      titulo: `Vale ${v.numero} de ${v.sector}`,
      detalle: `${nombreDestino(b, v.destino)}. ${plural(n, "renglón", "renglones")}${falta ? `, ${falta} sin existencia` : ""}`,
      accion: v.estado === "en preparación" ? "Entregar" : "Preparar",
      ruta: `/vales/${v.id}`,
      urgente: true,
    });
  }
  for (const a of enRojo(b))
    r.push({ id: a.id, icono: "contar", titulo: a.descripcion, detalle: `${a.codigo}. El sistema dice ${cantidad(a.existencia, a.unidad)} y hay que contarlo`, accion: "Contar", ruta: `/contar?articulo=${a.id}`, urgente: true });
  for (const k of b.conteos.todas().filter((x) => x.estado === "abierto"))
    r.push({ id: k.id, icono: "contar", titulo: k.motivo, detalle: `Conteo ${k.numero}, sin terminar`, accion: "Contar", ruta: `/contar/${k.id}`, urgente: true });
  for (const n of b.notas.todas().filter((x) => x.estado === "enviada"))
    r.push({ id: n.id, icono: "recibir", titulo: b.proveedores.de(n.proveedorId).nombre, detalle: `Está por llegar la N.P. ${n.numero}, enviada ${hace(n.fecha, hoy)}`, accion: "Recibir", ruta: `/recibir?nota=${n.id}` });
  for (const x of sinPapel(b))
    r.push({ id: x.id, icono: "papel", titulo: papel(x), detalle: `${b.proveedores.de(x.proveedorId).nombre}. ${x.motivo ?? "Entró sin remito"}`, accion: "Completar", ruta: `/recepciones/${x.id}` });
  for (const p of prestamosVencidos(b, hoy))
    r.push({ id: p.id, icono: "herramienta", titulo: b.articulos.de(p.articuloId).descripcion, detalle: `Lo tiene ${nombre(b, p.personaId)} y volvía el ${diaCorto(p.vence)}`, accion: "Ver", ruta: "/prestamos" });
  for (const l of lotesPorVencer(b, hoy))
    r.push({
      id: l.id,
      icono: "vence",
      titulo: b.articulos.de(l.articuloId).descripcion,
      detalle: `El lote ${l.numero} ${l.vence < hoy ? "venció" : "vence"} ${hace(l.vence, hoy)}. Quedan ${cantidad(l.saldo, b.articulos.de(l.articuloId).unidad)}`,
      accion: "Ver",
      ruta: `/articulos/${l.articuloId}`,
    });
  return r;
}
function taller(b: Base, hoy: string, yo: Persona): Pendiente[] {
  const r: Pendiente[] = b.vales
    .todas()
    .filter(valeVivo)
    .map((v) => ({
      id: v.id,
      icono: "vale",
      titulo: `Vale ${v.numero} de ${v.sector}, ${v.estado}`,
      detalle: `${nombreDestino(b, v.destino)}. Pedido ${cuando(v.fecha, hoy)}, ${paraCuando(v, hoy)}`,
      accion: "Ver",
      ruta: `/vales/${v.id}`,
    }));
  for (const p of b.prestamos.todas().filter((x) => !x.devuelto && x.personaId === yo.id))
    r.push({ id: p.id, icono: "herramienta", titulo: b.articulos.de(p.articuloId).descripcion, detalle: `La tenés prestada. Vuelve el ${diaCorto(p.vence)}`, accion: "Ver", ruta: "/prestamos", urgente: p.vence < hoy.slice(0, 10) });
  return r;
}
function ingenieria(b: Base): Pendiente[] {
  const r = solicitudes(b, "taller");
  for (const o of ocsAbiertas(b)) {
    const lista = contraLista(b, o.id);
    if (!b.listas.get(`LM${o.id}`)) {
      r.push({ id: o.id, icono: "lista", titulo: `OC ${o.id} sin lista de materiales`, detalle: o.trabajo, accion: "Cargar", ruta: `/oc/${o.id}?ver=lista` });
      continue;
    }
    const falta = lista.filter((x) => x.sinStock > 0).length;
    if (lista.every((x) => !x.reservado && !x.entregado))
      r.push({ id: o.id, icono: "lista", titulo: `OC ${o.id} con la lista sin reservar`, detalle: `${o.trabajo}. ${plural(lista.length, "renglón", "renglones")}`, accion: "Reservar", ruta: `/oc/${o.id}?ver=lista`, urgente: true });
    else if (falta) r.push({ id: o.id, icono: "lista", titulo: `OC ${o.id}: el stock no alcanza`, detalle: `${falta === 1 ? "Falta" : "Faltan"} ${plural(falta, "artículo", "artículos")} para terminar la lista`, accion: "Ver", ruta: `/oc/${o.id}?ver=lista` });
  }
  return r;
}
function compras(b: Base): Pendiente[] {
  const r: Pendiente[] = [];
  for (const { vale, faltan } of valesSinStock(b))
    r.push({ id: vale.id, icono: "vale", titulo: `El vale ${vale.numero} espera material`, detalle: `${nombreDestino(b, vale.destino)}. Falta ${faltan.map((x) => b.articulos.de(x.articuloId).codigo).join(" y ")}`, accion: "Ver", ruta: `/vales/${vale.id}`, urgente: true });
  const reponer = aReponer(b);
  if (reponer.length) {
    const u = reponer.filter((x) => x.urgente).length;
    r.push({ id: "reponer", icono: "comprar", titulo: plural(reponer.length, "artículo para reponer", "artículos para reponer"), detalle: u ? `A ${numero(u)} ya ${u === 1 ? "lo" : "los"} espera una OC o un vale` : "Están bajo el mínimo", accion: "Pedir", ruta: "/reposicion", urgente: u > 0 });
  }
  for (const n of b.notas.todas()) {
    const a = b.proveedores.de(n.proveedorId).nombre;
    if (n.estado === "borrador") r.push({ id: n.id, icono: "comprar", titulo: `N.P. ${n.numero} a ${a}`, detalle: n.comentario ?? "Quedó en borrador", accion: "Terminar", ruta: `/notas/${n.id}` });
    if (n.estado === "aprobada") r.push({ id: n.id, icono: "comprar", titulo: `N.P. ${n.numero} a ${a}`, detalle: "Ya está aprobada y falta mandarla", accion: "Mandar", ruta: `/notas/${n.id}`, urgente: true });
  }
  // El precio lo resuelve Administración; lo que no llegó lo reclama quien compra.
  r.push(...facturasConDiferencia(b, "cantidad"));
  for (const x of b.reclamos.todas().filter((x) => x.estado === "pendiente"))
    r.push({ id: x.id, icono: "factura", titulo: `Reclamo a ${b.proveedores.de(x.proveedorId).nombre}`, detalle: x.detalle, accion: "Seguir", ruta: "/cruce?ver=reclamos" });
  for (const x of facturadoSinRecibir(b))
    r.push({ id: x.id, icono: "factura", titulo: "Facturado y sin recibir", detalle: `${cantidad(x.cantidad, b.articulos.get(x.articuloId)?.unidad ?? "u")} de ${x.texto}, de ${b.proveedores.de(b.facturas.de(x.facturaId).proveedorId).nombre}`, accion: "Ver", ruta: `/cruce/${x.facturaId}` });
  return r;
}
function administracion(b: Base, hoy: string): Pendiente[] {
  const r: Pendiente[] = facturasConDiferencia(b).map((x) => ({ ...x, urgente: true }));
  r.push(...notasParaAprobar(b, hoy));
  for (const k of b.conteos.todas().filter((x) => x.estado === "para aprobar")) {
    const n = b.renglonesConteo.por("conteoId", k.id).filter((x) => x.estado === "contado").length;
    r.push({ id: k.id, icono: "aprobar", titulo: `Conteo ${k.numero}: ${plural(n, "diferencia", "diferencias")}`, detalle: `${k.motivo}. Contó ${nombre(b, k.contadoPor!)}`, accion: "Revisar", ruta: `/conteos/${k.id}`, urgente: true });
  }
  for (const x of b.bajas.todas().filter((x) => x.estado === "para aprobar"))
    r.push({ id: x.id, icono: "aprobar", titulo: `Baja de ${cantidad(x.cantidad, b.articulos.de(x.articuloId).unidad)} de ${b.articulos.de(x.articuloId).codigo}`, detalle: `${x.motivo}: ${x.detalle.toLowerCase()}`, accion: "Revisar", ruta: "/conteos?ver=bajas" });
  const m = mesParaCerrar(b, hoy);
  if (m) r.push({ id: m, icono: "cierre", titulo: `Cerrar ${nombreMes(m)}`, detalle: "Es el mes más viejo que sigue abierto", accion: "Cerrar", ruta: "/cierre" });
  const sf = sinFactura(b);
  if (sf.length) r.push({ id: "sinfactura", icono: "factura", titulo: plural(sf.length, "remito espera la factura", "remitos esperan la factura"), detalle: "Su valor es provisorio hasta que llegue", accion: "Ver", ruta: "/recepciones?ver=sin-factura" });
  r.push(...solicitudes(b, "administracion"));
  for (const x of b.ingresosChapa.todas().filter((x) => !x.factura))
    r.push({ id: x.id, icono: "factura", titulo: `Chapa sin factura: remito ${x.remito}`, detalle: `${plural(x.cantidad, "plancha", "planchas")} de ${x.material}, ${cantidad(x.kilos, "kg")}`, accion: "Cruzar", ruta: "/chapa?ver=ingresos" });
  return r;
}
function direccion(b: Base, hoy: string): Pendiente[] {
  return [...notasParaAprobar(b, hoy), ...solicitudes(b, "direccion"), ...facturasConDiferencia(b).map((x) => ({ ...x, accion: "Ver" }))];
}

function facturasConDiferencia(b: Base, de = ""): Pendiente[] {
  return conDiferencias(b).flatMap((f) => {
    const rs = b.renglonesFactura.por("facturaId", f.id).filter((x) => x.estado === "diferencia" && x.motivo?.includes(de));
    if (!rs.length) return [];
    return {
      id: f.id,
      icono: "factura",
      titulo: `Factura de ${b.proveedores.de(f.proveedorId).nombre}`,
      detalle: `${plural(rs.length, "renglón no coincide", "renglones no coinciden")}: ${[...new Set(rs.map((x) => x.motivo))].join(" y ")}`,
      accion: "Resolver",
      ruta: `/cruce/${f.id}`,
    };
  });
}


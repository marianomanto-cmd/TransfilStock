import { mes, nombreMes } from "@/lib/fechas";
import { type Base, ErrorDeStock } from "./base";
import * as articulos from "./operaciones/articulos";
import * as compras from "./operaciones/compras";
import * as gestion from "./operaciones/gestion";
import { Contexto, type Operacion, type Pedido } from "./operaciones/nucleo";
import * as panol from "./operaciones/panol";

export const OPERACIONES = {
  cargarInicial: panol.cargarInicial,
  recibir: panol.recibir,
  completarPapel: panol.completarPapel,
  entregar: panol.entregar,
  devolver: panol.devolver,
  trasladar: panol.trasladar,
  abrirConteo: panol.abrirConteo,
  cargarConteo: panol.cargarConteo,
  resolverConteo: panol.resolverConteo,
  pedirBaja: panol.pedirBaja,
  resolverBaja: panol.resolverBaja,
  devolverAProveedor: panol.devolverAProveedor,
  armar: panol.armar,
  anular: panol.anular,
  cargarFactura: compras.cargarFactura,
  resolverCruce: compras.resolverCruce,
  resolverReclamo: compras.resolverReclamo,
  crearNota: compras.crearNota,
  editarNota: compras.editarNota,
  avanzarNota: compras.avanzarNota,
  cerrarNota: compras.cerrarNota,
  cruzarChapa: compras.cruzarChapa,
  crearArticulo: articulos.crearArticulo,
  solicitar: articulos.solicitar,
  resolverSolicitud: articulos.resolverSolicitud,
  unirArticulos: articulos.unirArticulos,
  ajustarArticulo: articulos.ajustarArticulo,
  agregarNombre: articulos.agregarNombre,
  pedirVale: gestion.pedirVale,
  prepararVale: gestion.prepararVale,
  anularVale: gestion.anularVale,
  cargarLista: gestion.cargarLista,
  reservar: gestion.reservar,
  liberarReserva: gestion.liberarReserva,
  prestar: gestion.prestar,
  devolverPrestamo: gestion.devolverPrestamo,
  devolverEnvase: gestion.devolverEnvase,
  cerrarMes: gestion.cerrarMes,
  cambiarPermiso: gestion.cambiarPermiso,
} as const;

export type Nombre = keyof typeof OPERACIONES;
type Partes<N extends Nombre> = (typeof OPERACIONES)[N] extends Operacion<infer A, infer R> ? { args: A; resultado: R } : never;
export type Args<N extends Nombre> = Partes<N>["args"];
export type Resultado<N extends Nombre> = Partes<N>["resultado"];

/**
 * La única puerta de entrada para escribir. Entra entera o no entra, revisa el
 * permiso de quien la pide y, si el celular la manda dos veces, cuenta una sola.
 */
export function ejecutar<N extends Nombre>(b: Base, nombre: N, args: Args<N>, pedido: Pedido): Resultado<N> {
  const ya = b.operaciones.get(pedido.id);
  if (ya) return ya.resultado as Resultado<N>;
  const op = OPERACIONES[nombre] as Operacion<Args<N>, Resultado<N>>;
  if (!op) throw new ErrorDeStock(`No existe la operación ${String(nombre)}.`);
  const cerrado = b.cierres.todas().at(-1)?.id;
  if (cerrado && mes(pedido.fecha) <= cerrado) throw new ErrorDeStock(`${nombreMes(mes(pedido.fecha))} está cerrado: lo que falte se carga con fecha de un mes abierto.`);
  return b.transaccion(() => {
    const resultado = op.hacer(new Contexto(b, pedido), args);
    b.operaciones.agregar({ id: pedido.id, nombre, usuarioId: pedido.usuarioId, fecha: pedido.fecha, resultado });
    return resultado;
  });
}

/** El contexto de quien mira, para preguntar si algo se puede antes de mostrar el botón. */
export const contexto = (b: Base, usuarioId: string, fecha: string) => new Contexto(b, { id: "consulta", usuarioId, fecha });

export { Base, ErrorDeStock } from "./base";
export type { Pedido } from "./operaciones/nucleo";

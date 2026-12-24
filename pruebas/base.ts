import { type Args, Base, type Nombre, type Resultado, ejecutar } from "@/lib/motor";
import { MATRIZ, ROLES } from "@/lib/motor/permisos";
import type { Funcion, Nivel } from "@/lib/motor/tipos";

/** Una base chica: una persona por rol, dos proveedores, dos OC y unos pocos lugares. */
export function baseDePrueba() {
  const b = new Base();
  ROLES.forEach((r, i) => {
    b.personas.agregar({ id: r.id, nombre: r.nombre, rol: r.id, sector: r.nombre, usuario: true });
    for (const f of Object.keys(MATRIZ) as Funcion[]) b.permisos.agregar({ id: `${r.id}.${f}`, rol: r.id, funcion: f, nivel: MATRIZ[f][i] as Nivel });
  });
  b.proveedores.agregar({ id: "P1", nombre: "Bulonera de prueba", detalle: "" });
  b.proveedores.agregar({ id: "P2", nombre: "Rodamientos de prueba", detalle: "" });
  b.sectores.agregar({ id: "armado", nombre: "Armado" });
  for (const [id, estado] of [["1042", "abierta"], ["1043", "abierta"], ["1038", "terminada"]] as const)
    b.ocs.agregar({ id, cliente: "Cliente", trabajo: "Transportador", maquinas: ["máquina 1", "máquina 2"], estado, fecha: "2026-11-02", entrega: "2027-01-15", importe: 1e9, externos: [] });
  for (const n of [1, 2, 3]) b.ubicaciones.agregar({ id: `A-01-${n}`, estante: "A", columna: 1, nivel: n, tipo: "cajon" });
  b.cotizaciones.agregar({ id: "2026-12", valor: 1500 });
  return b;
}

let n = 0;
/** Hace una operación como alguien, en una fecha. */
export function hacer<N extends Nombre>(b: Base, quien: string, nombre: N, args: Args<N>, fecha = "2026-12-10T09:00", id = `op${++n}`): Resultado<N> {
  return ejecutar(b, nombre, args, { id, usuarioId: quien, fecha });
}
export function articulo(b: Base, familia: string, valores: (string | number)[], ubicacionId = "A-01-1") {
  return hacer(b, "panol", "crearArticulo", { familia, valores, ubicacionId }, "2026-12-01T08:00").articuloId;
}
export const pesos = (n: number) => n * 100;

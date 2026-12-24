import { type Base, ErrorDeStock } from "./base";
import type { Funcion, Nivel, Rol } from "./tipos";

export const ROLES: { id: Rol; nombre: string; hace: string }[] = [
  { id: "panol", nombre: "Pañol", hace: "Recibe, guarda, entrega y cuenta." },
  { id: "taller", nombre: "Taller", hace: "Pide material para la máquina que está armando." },
  { id: "ingenieria", nombre: "Ingeniería", hace: "Aprueba códigos y carga las listas de materiales." },
  { id: "compras", nombre: "Compras", hace: "Repone lo que falta y sigue las notas de pedido." },
  { id: "administracion", nombre: "Administración", hace: "Cruza facturas, aprueba conteos y cierra el mes." },
  { id: "direccion", nombre: "Dirección", hace: "Mira cuánto vale el stock y cuánto cuesta cada OC." },
];
export const NOMBRE_ROL = Object.fromEntries(ROLES.map((r) => [r.id, r.nombre])) as Record<Rol, string>;

export const FUNCIONES: { id: Funcion; nombre: string }[] = [
  { id: "ingresos", nombre: "Ingresos y recepciones" },
  { id: "entregas", nombre: "Entregas, vales y devoluciones" },
  { id: "conteos", nombre: "Conteos, bajas y ajustes" },
  { id: "articulos", nombre: "Artículos" },
  { id: "familias", nombre: "Familias y listas" },
  { id: "listas", nombre: "Listas de materiales" },
  { id: "notas", nombre: "Notas de pedido" },
  { id: "cruce", nombre: "Cruce con facturas" },
  { id: "chapa", nombre: "Chapa" },
  { id: "consumo", nombre: "Consumo por OC, en cantidades" },
  { id: "precios", nombre: "Precios de compra y valor del stock" },
  { id: "costo", nombre: "Costo por OC, en pesos" },
  { id: "cierre", nombre: "Cierre de mes" },
  { id: "importe", nombre: "Importe de la OC del cliente" },
  { id: "usuarios", nombre: "Usuarios y permisos" },
];

export const NIVELES: { id: Nivel; nombre: string; hace: string }[] = [
  { id: "-", nombre: "No ve", hace: "La pantalla no aparece." },
  { id: "V", nombre: "Ve", hace: "Solo lectura." },
  { id: "P", nombre: "Pide", hace: "Carga un pedido que otro resuelve." },
  { id: "O", nombre: "Opera", hace: "Carga y confirma." },
  { id: "A", nombre: "Aprueba", hace: "Además, decide sobre lo que cargan otros." },
];
export const NOMBRE_NIVEL = Object.fromEntries(NIVELES.map((n) => [n.id, n.nombre])) as Record<Nivel, string>;

/** Punto de partida. Una letra por rol, en el orden de ROLES. */
export const MATRIZ: Record<Funcion, string> = {
  ingresos: "O-VOAV",
  entregas: "OPPVAV",
  conteos: "O-VVAV",
  articulos: "OVAOAV",
  familias: "P-APAA",
  listas: "VVOVVV",
  notas: "P-POAA",
  cruce: "---OAV",
  chapa: "VVVVOV",
  consumo: "VVVVVV",
  precios: "---VVV",
  costo: "----VV",
  cierre: "----AV",
  importe: "----VV",
  usuarios: "----VO",
};

const ORDEN: Nivel[] = ["-", "V", "P", "O", "A"];
export const alcanza = (tiene: Nivel, hace_falta: Nivel) => ORDEN.indexOf(tiene) >= ORDEN.indexOf(hace_falta);

export const nivelDe = (b: Base, rol: Rol, f: Funcion): Nivel => b.permisos.get(`${rol}.${f}`)?.nivel ?? "-";
export const puede = (b: Base, rol: Rol, f: Funcion, n: Nivel = "V") => alcanza(nivelDe(b, rol, f), n);

/** Quiénes pueden hacer algo, para decirlo en el error. */
export function quienes(b: Base, f: Funcion, n: Nivel) {
  const r = ROLES.filter((x) => puede(b, x.id, f, n)).map((x) => x.nombre);
  return r.length > 1 ? `${r.slice(0, -1).join(", ")} o ${r.at(-1)}` : (r[0] ?? "nadie");
}

export function exigir(b: Base, rol: Rol, f: Funcion, n: Nivel) {
  if (puede(b, rol, f, n)) return;
  throw new ErrorDeStock(`${NOMBRE_ROL[rol]} no tiene permiso para esto. Lo puede hacer ${quienes(b, f, n)}.`);
}

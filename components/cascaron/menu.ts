import {
  ArrowLeftRight, Boxes, Building2, CalendarCheck, ClipboardCheck, ClipboardList, Coins, FileCheck2, House, Inbox, Layers, LibraryBig, type LucideIcon, Map as Mapa, Package, PackageCheck, PackageMinus,
  PackagePlus, PackageSearch, QrCode, Route, ScrollText, ShieldCheck, ShoppingCart, Undo2, Wrench,
} from "lucide-react";
import type { Base } from "@/lib/motor";
import { quienAprueba } from "@/lib/motor/operaciones/articulos";
import { conDiferencias, valeVivo } from "@/lib/motor/consultas";
import { NOMBRE_ROL, puede } from "@/lib/motor/permisos";
import type { Funcion, Nivel, Persona, Rol } from "@/lib/motor/tipos";

export interface Item {
  ruta: string;
  nombre: string;
  Icono: LucideIcon;
  /** quién la ve */
  si?: [Funcion, Nivel?];
  /** cuántas cosas esperan ahí */
  cuantos?: (b: Base, yo: Persona) => number;
}
export const MENU: { grupo: string; items: Item[] }[] = [
  {
    grupo: "Pañol",
    items: [
      { ruta: "/entregar", nombre: "Entregar", Icono: PackageMinus, si: ["entregas", "O"] },
      { ruta: "/recibir", nombre: "Recibir", Icono: PackagePlus, si: ["ingresos", "O"] },
      { ruta: "/devolver", nombre: "Devolver", Icono: Undo2, si: ["entregas", "O"] },
      { ruta: "/contar", nombre: "Contar", Icono: ClipboardCheck, si: ["conteos", "O"], cuantos: (b) => b.conteos.todas().filter((k) => k.estado === "abierto").length },
      { ruta: "/vales", nombre: "Vales", Icono: ClipboardList, si: ["entregas"], cuantos: (b) => b.vales.todas().filter(valeVivo).length },
      { ruta: "/prestamos", nombre: "Préstamos y envases", Icono: Wrench, si: ["entregas"] },
    ],
  },
  {
    grupo: "Catálogo",
    items: [
      { ruta: "/articulos", nombre: "Artículos", Icono: Package, si: ["articulos"] },
      { ruta: "/estantes", nombre: "Estanterías", Icono: Mapa, si: ["articulos"] },
      { ruta: "/familias", nombre: "Familias", Icono: LibraryBig, si: ["articulos"] },
      { ruta: "/solicitudes", nombre: "Solicitudes", Icono: Inbox, si: ["articulos", "P"], cuantos: (b, yo) => b.solicitudes.todas().filter((s) => s.estado === "para aprobar" && quienAprueba(s.grupo, s.tipo) === NOMBRE_ROL[yo.rol]).length },
      { ruta: "/etiquetas", nombre: "Etiquetas", Icono: QrCode, si: ["articulos", "O"] },
    ],
  },
  {
    grupo: "Compras",
    items: [
      { ruta: "/reposicion", nombre: "A reponer", Icono: ShoppingCart, si: ["notas", "P"] },
      { ruta: "/notas", nombre: "Notas de pedido", Icono: ScrollText, si: ["notas", "P"], cuantos: (b, yo) => (puede(b, yo.rol, "notas", "A") ? b.notas.todas().filter((n) => n.estado === "para aprobar").length : 0) },
      { ruta: "/recepciones", nombre: "Recepciones", Icono: PackageCheck, si: ["ingresos"] },
      { ruta: "/cruce", nombre: "Facturas", Icono: FileCheck2, si: ["cruce", "O"], cuantos: (b) => conDiferencias(b).length },
    ],
  },
  {
    grupo: "Control y costos",
    items: [
      { ruta: "/oc", nombre: "Órdenes de compra", Icono: Building2, si: ["consumo"] },
      { ruta: "/valuacion", nombre: "Valor del stock", Icono: Coins, si: ["precios"] },
      { ruta: "/movimientos", nombre: "Movimientos", Icono: ArrowLeftRight, si: ["entregas"] },
      { ruta: "/conteos", nombre: "Conteos y bajas", Icono: PackageSearch, si: ["conteos"], cuantos: (b, yo) => (puede(b, yo.rol, "conteos", "A") ? b.conteos.todas().filter((k) => k.estado === "para aprobar").length + b.bajas.todas().filter((x) => x.estado === "para aprobar").length : 0) },
      { ruta: "/cierre", nombre: "Cierre de mes", Icono: CalendarCheck, si: ["cierre"] },
      { ruta: "/chapa", nombre: "Chapa", Icono: Layers, si: ["chapa"] },
      { ruta: "/permisos", nombre: "Permisos", Icono: ShieldCheck, si: ["usuarios"] },
    ],
  },
];
export const INICIO: Item = { ruta: "/", nombre: "Inicio", Icono: House };
export const RECORRIDO: Item = { ruta: "/recorrido", nombre: "Qué probar", Icono: Route };
const PEDIR: Item = { ruta: "/vales/nuevo", nombre: "Pedir", Icono: Boxes };

const TODOS = [INICIO, ...MENU.flatMap((g) => g.items), RECORRIDO];
const de = (ruta: string) => TODOS.find((i) => i.ruta === ruta)!;
/** Los dos accesos de cada puesto en la barra de abajo del celular. */
export const PESTANAS: Record<Rol, [Item, Item]> = {
  panol: [de("/entregar"), de("/recibir")],
  taller: [PEDIR, de("/vales")],
  ingenieria: [de("/articulos"), { ...de("/oc"), nombre: "OC" }],
  compras: [de("/reposicion"), { ...de("/notas"), nombre: "Notas" }],
  administracion: [de("/cruce"), { ...de("/conteos"), nombre: "Conteos" }],
  direccion: [{ ...de("/valuacion"), nombre: "Valor" }, { ...de("/oc"), nombre: "OC" }],
};
export const activo = (item: Item, camino: string) => (item.ruta === "/" ? camino === "/" : camino === item.ruta || camino.startsWith(`${item.ruta}/`));

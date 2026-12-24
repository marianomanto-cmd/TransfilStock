import { type ComponentType, lazy } from "react";
import { abrirLectorQr } from "@/lib/lector-qr";

type P = ComponentType<{ id?: string }>;
type Carga = () => Promise<{ default: P }>;

/** Cada pantalla baja aparte; una vez abierta la app se traen todas, para seguir sin señal. */
const CARGAS: Record<string, Carga> = {
  "": () => import("./inicio"),
  entregar: () => import("./entregar"),
  recibir: () => import("./recibir"),
  vales: () => import("./vales"),
  "vales/nuevo": () => import("./vale-nuevo"),
  "vales/:id": () => import("./vale"),
  devolver: () => import("./devolver"),
  contar: () => import("./contar"),
  "contar/:id": () => import("./contar"),
  prestamos: () => import("./prestamos"),
  escanear: () => import("./escanear"),
  "q/:id": () => import("./q"),
  articulos: () => import("./articulos"),
  "articulos/nuevo": () => import("./articulo-nuevo"),
  "articulos/:id": () => import("./articulo"),
  reposicion: () => import("./reposicion"),
  notas: () => import("./notas"),
  "notas/nueva": () => import("./nota-nueva"),
  "notas/:id": () => import("./nota"),
  recepciones: () => import("./recepciones"),
  "recepciones/:id": () => import("./recepcion"),
  cruce: () => import("./cruce"),
  "cruce/nueva": () => import("./factura-nueva"),
  "cruce/:id": () => import("./factura"),
  oc: () => import("./ocs"),
  "oc/:id": () => import("./oc"),
  valuacion: () => import("./valuacion"),
  movimientos: () => import("./movimientos"),
  conteos: () => import("./conteos"),
  "conteos/:id": () => import("./conteo"),
  cierre: () => import("./cierre"),
  chapa: () => import("./chapa"),
  permisos: () => import("./permisos"),
  recorrido: () => import("./recorrido"),
  solicitudes: () => import("./solicitudes"),
  etiquetas: () => import("./etiquetas"),
  familias: () => import("./familias"),
  "familias/nueva": () => import("./familia-nueva"),
  "familias/:id": () => import("./familia"),
  estantes: () => import("./estantes"),
  "estantes/:id": () => import("./estantes"),
};
export const PANTALLAS: Record<string, P | undefined> = Object.fromEntries(Object.entries(CARGAS).map(([k, c]) => [k, lazy(c)]));

/** /oc es "oc"; /oc/1042 es "oc/:id" si existe; /vales/nuevo es "vales/nuevo". */
export function cualPantalla([una = "", dos, tres]: string[]) {
  if (tres) return "no existe";
  if (!dos) return una;
  return `${una}/${dos}` in PANTALLAS ? `${una}/${dos}` : `${una}/:id`;
}
/** Trae todas las pantallas cuando el equipo está libre, y avisa cuando terminó. */
export function precargar() {
  const ocioso = globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 400));
  return new Promise<void>((listo) => ocioso(() => void Promise.allSettled([...Object.values(CARGAS), abrirLectorQr].map((c) => c())).then(() => listo())));
}

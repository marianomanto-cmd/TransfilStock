import { type ComponentType, lazy } from "react";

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
};
export const PANTALLAS: Record<string, P | undefined> = Object.fromEntries(Object.entries(CARGAS).map(([k, c]) => [k, lazy(c)]));

/** /oc es "oc"; /oc/1042 es "oc/:id" si existe; /vales/nuevo es "vales/nuevo". */
export function cualPantalla([una = "", dos, tres]: string[]) {
  if (tres) return "no existe";
  if (!dos) return una;
  return `${una}/${dos}` in PANTALLAS ? `${una}/${dos}` : `${una}/:id`;
}
export function precargar() {
  const ocioso = globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 400));
  ocioso(() => Object.values(CARGAS).forEach((c) => void c().catch(() => {})));
}

import { Estado, type Tono } from "@/components/ui/basicos";
import type { Base } from "@/lib/motor";
import type { RenglonVale, Vale } from "@/lib/motor/tipos";

const TONO: Record<Vale["estado"], Tono> = { pedido: "activo", "en preparación": "aviso", "entregado en parte": "aviso", entregado: "ok", anulado: "neutro" };
const TEXTO: Record<Vale["estado"], string> = { pedido: "Pedido", "en preparación": "En preparación", "entregado en parte": "Entregado en parte", entregado: "Entregado", anulado: "Anulado" };
export const EstadoVale = ({ v }: { v: Vale }) => <Estado tono={TONO[v.estado]}>{TEXTO[v.estado]}</Estado>;

/** Lo que falta entregar de un vale, y cuánto de eso hay hoy en el pañol. */
export function pendienteDe(b: Base, r: RenglonVale) {
  const falta = Math.max(0, r.cantidad - r.entregada);
  return { falta, hay: Math.min(falta, Math.max(0, b.articulos.de(r.articuloId).existencia)) };
}

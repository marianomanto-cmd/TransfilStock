import { Estado, type Tono } from "@/components/ui/basicos";
import type { Factura, Recepcion, Reclamo, RenglonFactura } from "@/lib/motor/tipos";

export function EstadoRecepcion({ r }: { r: Recepcion }) {
  const [tono, texto]: [Tono, string] =
    r.estado === "anulada"
      ? ["neutro", "Anulada"]
      : r.tipo === "interno"
        ? ["aviso", "Falta el remito"]
        : r.estado === "confirmada"
          ? ["aviso", "Espera la factura"]
          : r.estado === "facturada en parte"
            ? ["aviso", "Facturada en parte"]
            : ["ok", "Facturada"];
  return <Estado tono={tono}>{texto}</Estado>;
}

const FACTURA: Record<Factura["estado"], [Tono, string]> = { "con diferencias": ["mal", "Con diferencias"], "espera el material": ["aviso", "Espera el material"], cruzada: ["ok", "Cruzada"] };
export const EstadoFactura = ({ f }: { f: Factura }) => <Estado tono={FACTURA[f.estado][0]}>{FACTURA[f.estado][1]}</Estado>;

export const NOMBRE_TRATAMIENTO: Record<RenglonFactura["tratamiento"], string> = { stock: "Para el stock", directo: "Compra directa", servicio: "Servicio de un tercero", chapa: "Chapa, la lleva Producción" };
export const NOMBRE_RECLAMO: Record<Reclamo["tipo"], string> = { faltante: "Faltó material", precio: "Precio distinto al pactado", devolución: "Se devolvió" };

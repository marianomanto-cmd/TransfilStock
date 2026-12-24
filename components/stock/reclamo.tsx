import { useState } from "react";
import { Aviso } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, Opciones } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { cantidad as cant, pesos } from "@/lib/formato";
import type { Reclamo } from "@/lib/motor/tipos";
import { NOMBRE_RECLAMO } from "./comprobantes";
import { Ficha } from "./articulo";

type Resultado = "nota de crédito" | "se paga igual" | "lo mandan";

/** Cómo terminó un reclamo: contestó el proveedor. */
export function ResolverReclamo({ r, onCerrar }: { r: Reclamo; onCerrar: () => void }) {
  const { b, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const [resultado, setResultado] = useState<Resultado>("nota de crédito");
  const [numero, setNumero] = useState("");
  const a = b.articulos.de(r.articuloId);
  const p = b.proveedores.de(r.proveedorId);
  const opciones: { id: Resultado; nombre: string; detalle: string }[] = [
    { id: "nota de crédito", nombre: "Hizo una nota de crédito", detalle: `Descuentan ${puedo("precios") ? pesos(r.importe) : "ese importe"} y el costo queda como está` },
    ...(r.tipo === "faltante" ? [{ id: "lo mandan" as const, nombre: "Lo manda", detalle: "Se espera en otra entrega y se cruza solo cuando llegue" }] : []),
    ...(r.tipo === "precio" && puedo("cruce", "A") ? [{ id: "se paga igual" as const, nombre: "Se paga igual", detalle: "El costo pasa a ser el de la factura" }] : []),
  ];
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo={`Qué contestó ${p.nombre}`}
      detalle={`${NOMBRE_RECLAMO[r.tipo]}. ${r.detalle}.`}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton tono="principal" disabled={resultado === "nota de crédito" && !numero.trim()} onClick={() => hacer("resolverReclamo", { reclamoId: r.id, resultado, numero }, { bien: "Reclamo resuelto", detalle: (x) => x.respuesta }) && onCerrar()}>
            Guardar
          </Boton>
        </>
      }
    >
      <div className="grid gap-5">
        <Ficha a={a} ruta={false} extra={<p className="text-sm text-piedra">{cant(r.cantidad, a.unidad)}</p>} />
        <Opciones nombre="Respuesta" valor={resultado} onCambio={setResultado} opciones={opciones} className="grid" />
        {resultado === "nota de crédito" && <Campo nombre="Número de la nota de crédito">{(id) => <Entrada id={id} value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="0003-00000312" />}</Campo>}
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

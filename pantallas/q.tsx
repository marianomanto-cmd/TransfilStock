import { useEffect } from "react";
import { Hallado, accionesDe } from "@/components/stock/hallazgo";
import { Panel, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { ir } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { abrirCodigo } from "@/lib/motor/consultas";

/** A donde llega quien escanea una etiqueta con la cámara del teléfono. */
export default function Codigo({ id = "" }: { id?: string }) {
  const { b, puedo } = useStock();
  const h = abrirCodigo(b, id);
  const una = h && accionesDe(b, puedo, h);
  // Si hay una sola cosa para hacer, se hace.
  const directo = una?.length === 1 ? una[0].ruta : undefined;
  useEffect(() => {
    if (directo) ir(directo, { reemplazar: true });
  }, [directo]);
  if (directo) return null;
  return (
    <>
      <Titulo>{h ? "Escaneaste esto" : "Etiqueta desconocida"}</Titulo>
      <Panel className="max-w-xl">{h ? <Hallado h={h} /> : <Vacio titulo={`No hay nada con el código «${id}»`} accion={<BotonEnlace href="/escanear">Escanear otra</BotonEnlace>} />}</Panel>
    </>
  );
}

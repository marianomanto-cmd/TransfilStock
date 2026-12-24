import { ScanLine } from "lucide-react";
import { useState } from "react";
import { muestrasDe } from "@/components/stock/elegir";
import { Lectura, type Muestra } from "@/components/stock/escaner";
import { Hallado } from "@/components/stock/hallazgo";
import { Panel, Titulo } from "@/components/ui/basicos";
import { Hoja } from "@/components/ui/hoja";
import { useStock } from "@/lib/estado/tienda";
import { type Hallazgo, abrirCodigo, nombreDestino, nombreUbicacion, ocsAbiertas, valeVivo } from "@/lib/motor/consultas";
import { sonar } from "@/lib/sonido";

/** Un solo lugar para escanear cualquier cosa: la app sabe qué es y ofrece lo que corresponde. */
export default function Escanear() {
  const { b } = useStock();
  const [hallado, setHallado] = useState<Hallazgo | null>(null);
  const [nada, setNada] = useState("");
  const oc = ocsAbiertas(b).find((o) => o.id === "1042") ?? ocsAbiertas(b)[0];
  const vale = b.vales.todas().filter(valeVivo).at(-1);
  const serie = b.series.todas().find((s) => s.estado === "stock");
  const muestras: Muestra[] = [
    ...muestrasDe(b, ["TOAC-M06-040"]),
    { id: oc.id, titulo: `OC ${oc.id}`, detalle: `${oc.trabajo}. Va en la carpeta de la OC` },
    ...(vale ? [{ id: vale.id, titulo: `Vale ${vale.numero}`, detalle: nombreDestino(b, vale.destino) }] : []),
    { id: "B-04-1", titulo: "B-04-1", detalle: nombreUbicacion(b, "B-04-1") },
    ...(serie ? [{ id: serie.id, titulo: serie.numero, detalle: `Chapita de ${b.articulos.de(serie.articuloId).descripcion}` }] : []),
    ...muestrasDe(b, ["EPP-GUA-NIT-09"]),
  ];
  const leer = (t: string) => {
    const h = abrirCodigo(b, t);
    setNada(h ? "" : t);
    if (h) setHallado(h);
    else sonar("mal");
  };
  return (
    <>
      <Titulo detalle="Una etiqueta de artículo, la chapita de un motor, un cajón, un vale o la carpeta de una OC.">Escanear</Titulo>
      <Panel className="max-w-xl">
        <Lectura
          alLeer={leer}
          muestras={muestras}
          aviso={
            nada && (
              <p role="alert" className="flex items-center gap-2 text-[15px] text-rojo">
                <ScanLine size={18} aria-hidden /> No hay nada con el código «{nada}».
              </p>
            )
          }
        />
      </Panel>
      <Hoja abierta={!!hallado} onCerrar={() => setHallado(null)} titulo="Es esto">
        {hallado && <Hallado h={hallado} />}
      </Hoja>
    </>
  );
}

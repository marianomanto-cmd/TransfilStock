import { PackageMinus } from "lucide-react";
import { useState } from "react";
import { BuscarArticulo, ElegirDestino, ElegirPersona, muestrasDe } from "@/components/stock/elegir";
import { Confirmar, type Linea, Pie, RenglonEntrega, lineaDe } from "@/components/stock/renglon-entrega";
import { Aviso, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { plural } from "@/lib/formato";
import { elDestino } from "@/lib/motor/consultas";
import { esHerramienta } from "@/lib/motor/operaciones/gestion";
import { quienes } from "@/lib/motor/permisos";
import type { Articulo, Destino, Serie } from "@/lib/motor/tipos";

export const MUESTRAS_MOSTRADOR = ["ABS-COR-115-10-AC", "TOAC-M06-040", "EPP-GUA-NIT-09", "TUH-M08", "PRE-200-48", "SOL-GAS-MEZ-010"];

export default function Entregar() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const { hacer, fallo, limpiar } = useHacer();
  const [lineas, setLineas] = useState<Linea[]>(() => {
    const a = b.articulos.get(consulta.get("articulo"));
    return a && !esHerramienta(a) ? [lineaDe(a, 1)] : [];
  });
  const [destino, setDestino] = useState<Destino | null>(() => {
    const oc = b.ocs.get(consulta.get("oc"));
    return oc ? { tipo: "oc", id: oc.id, maquina: oc.maquinas.length === 1 ? oc.maquinas[0] : undefined } : null;
  });
  const [persona, setPersona] = useState("");
  const [herramienta, setHerramienta] = useState<Articulo>();
  if (!puedo("entregas", "O")) return <SinPermiso quien={quienes(b, "entregas", "O")} />;

  const sumar = ({ articulo: a, serie }: { articulo: Articulo; serie?: Serie }) => {
    limpiar();
    if (esHerramienta(a)) return setHerramienta(a);
    setHerramienta(undefined);
    setLineas((ls) => {
      const ya = ls.find((l) => l.articuloId === a.id);
      if (!ya) return [lineaDe(a, 1, serie?.estado === "stock" ? [serie.id] : []), ...ls];
      // Escanear dos veces lo mismo suma uno.
      const series = serie && serie.estado === "stock" && !ya.series.includes(serie.id) ? [...ya.series, serie.id] : ya.series;
      return ls.map((l) => (l === ya ? lineaDe(a, (l.cantidad ?? 0) + 1, series) : l));
    });
  };
  const epp = lineas.map((l) => b.articulos.de(l.articuloId)).filter((a) => a.rubro === "epp");
  const listos = lineas.filter((l) => (l.cantidad ?? 0) > 0);
  const elegirDestino = (d: Destino | null) => {
    setDestino(d);
    limpiar();
    if (d?.tipo === "persona" && d.id) setPersona(d.id);
    if (d?.tipo === "sector" && !persona) setPersona(b.personas.todas().find((p) => p.sector === b.sectores.get(d.id)?.nombre)?.id ?? "");
  };
  const confirmar = () => {
    if (!destino) return;
    const r = hacer(
      "entregar",
      { destino, personaId: persona, renglones: listos.map((l) => ({ articuloId: l.articuloId, cantidad: l.cantidad!, series: l.series.length ? l.series : undefined })) },
      {
        bien: `Entregado: ${plural(listos.length, "renglón", "renglones")} para ${elDestino(b, destino)}`,
        detalle: (x) => (x.enRojo.length ? `${x.enRojo.map((e) => b.articulos.de(e.articuloId).codigo).join(", ")} quedó en rojo y pasó a la lista para contar.` : undefined),
        deshacer: "Entrega cargada por error",
      },
    );
    if (!r) return;
    setLineas([]);
    setDestino(null);
    setPersona("");
    scrollTo(0, 0);
  };
  const sinCantidad = lineas.find((l) => !l.cantidad);
  const falta = !lineas.length ? "Agregá qué sale" : sinCantidad ? `Falta la cantidad de ${b.articulos.de(sinCantidad.articuloId).codigo}` : !destino?.id ? "Elegí a dónde va" : !persona ? "Elegí quién retira" : "";
  return (
    <>
      <Titulo detalle="Para lo que se retira en el mostrador, sin vale.">Entregar</Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Panel titulo="Qué sale" pegado>
          <div className="border-b border-linea p-4 md:px-5">
            <BuscarArticulo onElegir={sumar} muestras={muestrasDe(b, MUESTRAS_MOSTRADOR)} yaEsta={(a) => lineas.some((l) => l.articuloId === a.id)} />
            {herramienta && (
              <Aviso className="mt-3" titulo={`${herramienta.descripcion} se presta, no se entrega`} accion={{ texto: "Prestarla", ruta: `/prestamos?articulo=${herramienta.id}` }}>
                Las herramientas vuelven al pañol, así que no se cargan como consumo.
              </Aviso>
            )}
          </div>
          {lineas.length ? (
            <ul className="divide-y divide-linea">
              {lineas.map((l) => (
                <RenglonEntrega key={l.articuloId} linea={l} destino={destino} onCambio={(n) => setLineas(lineas.map((x) => (x === l ? n : x)))} onSacar={() => setLineas(lineas.filter((x) => x !== l))} />
              ))}
            </ul>
          ) : (
            <Vacio Icono={PackageMinus} titulo="Todavía no agregaste nada">
              Escaneá la etiqueta del cajón o buscalo por el nombre. Escanear dos veces lo mismo suma otro.
            </Vacio>
          )}
        </Panel>
        <div className="grid gap-5">
          <Panel titulo="A dónde va">
            <ElegirDestino valor={destino} onCambio={elegirDestino} tipoInicial={epp.length ? "persona" : "oc"} />
            {!!epp.length && destino && destino.tipo !== "persona" && (
              <Aviso tono="aviso" className="mt-4" titulo="La protección personal se entrega a una persona">
                Así queda la constancia de quién la recibió.
                {persona && (
                  <button type="button" onClick={() => elegirDestino({ tipo: "persona", id: persona })} className="mt-1 block font-semibold underline underline-offset-3">
                    Cargarla a {b.personas.de(persona).nombre}
                  </button>
                )}
              </Aviso>
            )}
            <div className="mt-5">
              <ElegirPersona valor={persona} onCambio={setPersona} />
            </div>
          </Panel>
          {fallo && (
            <Aviso tono="mal" accion={fallo.seguir}>
              {fallo.mensaje}
            </Aviso>
          )}
          <Pie>
            <Confirmar falta={falta} onClick={confirmar}>
              Entregar {plural(listos.length, "renglón", "renglones")}
            </Confirmar>
          </Pie>
        </div>
      </div>
    </>
  );
}

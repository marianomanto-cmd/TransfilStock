import { Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { ElegirDestino, ElegirPersona, articuloDe } from "@/components/stock/elegir";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Busqueda, Paso } from "@/components/ui/campos";
import { useHacer } from "@/lib/estado/hacer";
import { useLector } from "@/lib/estado/lector";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { hace } from "@/lib/fechas";
import { cantidad as cant, plural } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { buscarArticulos, elDestino } from "@/lib/motor/consultas";
import { esHerramienta } from "@/lib/motor/operaciones/gestion";
import { entregasPendientes } from "@/lib/motor/operaciones/panol";
import { quienes } from "@/lib/motor/permisos";
import type { Destino } from "@/lib/motor/tipos";
import { sonar } from "@/lib/sonido";

/** Lo que salió para ese destino y todavía podría volver. */
function devolvibles(b: Base, d: Destino) {
  const ids = new Set(b.movimientos.todas().flatMap((m) => (m.tipo === "entrega" && !m.anuladoPor && m.destino?.tipo === d.tipo && m.destino.id === d.id ? m.articuloId : [])));
  return [...ids]
    .map((id) => {
      const pendientes = entregasPendientes({ b }, id, d);
      return { articulo: b.articulos.de(id), queda: pendientes.reduce((s, x) => s + x.queda, 0), series: pendientes.flatMap((x) => x.m.serieId ?? []), ultima: pendientes[0]?.m.fecha ?? "" };
    })
    .filter((x) => x.queda > 0 && !esHerramienta(x.articulo))
    .sort((x, y) => y.ultima.localeCompare(x.ultima));
}

export default function Devolver() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const { hacer, fallo, limpiar } = useHacer();
  const [destino, setDestino] = useState<Destino | null>(() => (b.ocs.get(consulta.get("oc")) ? { tipo: "oc", id: consulta.get("oc")! } : null));
  const [persona, setPersona] = useState("");
  const [vuelve, setVuelve] = useState<Record<string, number | null>>({});
  const [series, setSeries] = useState<Record<string, string[]>>({});
  const [q, setQ] = useState("");
  const clave = destino?.id ? `${destino.tipo} ${destino.id}` : "";
  const lista = useMemo(() => (clave ? devolvibles(b, { tipo: clave.split(" ")[0] as Destino["tipo"], id: clave.slice(clave.indexOf(" ") + 1) }) : []), [b, clave]);
  // Con un lector de mano, cada lectura suma uno.
  useLector(
    clave
      ? (t) => {
          const e = articuloDe(b, t);
          const x = lista.find((l) => l.articulo.id === e?.articulo.id);
          sonar(x ? "leido" : "mal");
          if (!x) return;
          if (e?.serie && x.series.includes(e.serie.id)) setSeries((s) => ({ ...s, [x.articulo.id]: [...new Set([...(s[x.articulo.id] ?? []), e.serie!.id])] }));
          else setVuelve((v) => ({ ...v, [x.articulo.id]: Math.min(x.queda, (v[x.articulo.id] ?? 0) + 1) }));
        }
      : null,
  );
  if (!puedo("entregas", "O")) return <SinPermiso quien={quienes(b, "entregas", "O")} />;
  const cuanto = (id: string, control: string) => (control === "s" ? (series[id]?.length ?? 0) : (vuelve[id] ?? 0));
  const renglones = lista.map((x) => ({ articuloId: x.articulo.id, cantidad: cuanto(x.articulo.id, x.articulo.control), series: series[x.articulo.id] })).filter((r) => r.cantidad > 0);
  const vaciar = () => {
    setVuelve({});
    setSeries({});
    setQ("");
    limpiar();
  };
  const visibles = q.trim() ? buscarArticulos(b, q, lista.map((x) => x.articulo)).map((a) => lista.find((x) => x.articulo === a)!) : lista;
  const falta = !clave ? "Elegí de dónde vuelve" : !renglones.length ? "Poné cuánto vuelve" : !persona ? "Elegí quién lo trae" : "";
  const confirmar = () => {
    const d = { ...destino!, maquina: undefined };
    if (
      hacer(
        "devolver",
        { destino: d, personaId: persona, renglones },
        { bien: `Volvió al pañol: ${plural(renglones.length, "renglón", "renglones")}`, detalle: `Se descontó del consumo de ${elDestino(b, d)}, con el mismo costo con que salió.`, deshacer: "Devolución cargada por error" },
      )
    ) {
      vaciar();
      setDestino(null);
      setPersona("");
      scrollTo(0, 0);
    }
  };
  return (
    <>
      <Titulo detalle="Lo que sobró de una máquina vuelve al cajón y deja de contar en su costo.">Devolver</Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <Panel titulo="De dónde vuelve">
          <ElegirDestino
            valor={destino}
            onCambio={(d) => {
              setDestino(d && { ...d, maquina: undefined });
              vaciar();
            }}
            conMaquina={false}
          />
        </Panel>
        <div className="grid gap-5">
          <Panel titulo={clave ? `Lo que salió para ${elDestino(b, { ...destino!, maquina: undefined })}` : "Lo que salió"} pegado>
            {lista.length > 6 && (
              <div className="border-b border-linea p-4 md:px-5">
                <Busqueda valor={q} onCambio={setQ} placeholder="Buscar en lo que salió" />
              </div>
            )}
            {lista.length ? (
              <ul className="relative max-h-[70vh] divide-y divide-linea overflow-y-auto max-md:max-h-none">
                {visibles.map(({ articulo: a, queda, ultima, series: propias }) => {
                  const n = cuanto(a.id, a.control);
                  return (
                    <li key={a.id} className={cn("px-4 py-3.5 transition-colors md:px-5", n > 0 && "bg-verde-claro/45")}>
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5">
                        <Ficha
                          a={a}
                          ruta={false}
                          className="min-w-0 flex-1 basis-52"
                          extra={
                            <p className="mt-0.5 text-sm text-piedra">
                              Salieron {cant(queda, a.unidad)}, la última vez {hace(ultima, hoy)}
                            </p>
                          }
                        />
                        {a.control !== "s" && <Paso nombre={a.descripcion} valor={vuelve[a.id] ?? 0} max={queda} unidad={a.unidad} onCambio={(x) => setVuelve({ ...vuelve, [a.id]: x })} />}
                      </div>
                      {a.control === "s" && (
                        <div className="mt-2 flex flex-wrap gap-2 md:pl-14">
                          {propias.map((s) => {
                            const si = series[a.id]?.includes(s) ?? false;
                            return (
                              <button key={s} type="button" aria-pressed={si} onClick={() => setSeries({ ...series, [a.id]: si ? series[a.id].filter((y) => y !== s) : [...(series[a.id] ?? []), s] })} className={cn("min-h-11 rounded-lg border px-3 font-mono text-[15px]", si ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-hoja hover:bg-fondo")}>
                                {b.series.de(s).numero}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
                {!visibles.length && <li className="px-5 py-6 text-[15px] text-piedra">Eso no salió para ahí.</li>}
              </ul>
            ) : (
              <Vacio Icono={Undo2} titulo={clave ? "No hay nada para devolver" : "Elegí de dónde vuelve"}>
                {clave ? "Ahí no se entregó nada, o ya volvió todo." : "Aparece solo lo que se entregó y todavía no volvió."}
              </Vacio>
            )}
          </Panel>
          {!!renglones.length && (
            <Panel>
              <ElegirPersona nombre="Quién lo trae" valor={persona} onCambio={setPersona} />
            </Panel>
          )}
          {fallo && (
            <Aviso tono="mal" accion={fallo.seguir}>
              {fallo.mensaje}
            </Aviso>
          )}
          <Pie>
            <Confirmar falta={falta} onClick={confirmar}>
              Devolver {plural(renglones.length, "renglón", "renglones")}
            </Confirmar>
          </Pie>
        </div>
      </div>
    </>
  );
}

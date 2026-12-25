import { ListChecks, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Existencia, Ficha } from "@/components/stock/articulo";
import { BuscarArticulo, ElegirDestino, ElegirPersona, muestrasDe } from "@/components/stock/elegir";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Estado, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Area, Campo, Opciones, Paso } from "@/components/ui/campos";
import { useHacer } from "@/lib/estado/hacer";
import { ir, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cantidad as cant, plural } from "@/lib/formato";
import { contraLista, elDestino, enCamino, valeVivo } from "@/lib/motor/consultas";
import { esHerramienta } from "@/lib/motor/operaciones/gestion";
import { quienes } from "@/lib/motor/permisos";
import type { Articulo, Destino, Vale } from "@/lib/motor/tipos";

type Pedido = { articuloId: string; cantidad: number | null };

export default function ValeNuevo() {
  const { b, yo, puedo } = useStock();
  const { consulta } = useRuta();
  const { hacer, fallo, limpiar } = useHacer();
  const [destino, setDestino] = useState<Destino | null>(() => {
    const oc = b.ocs.get(consulta.get("oc"));
    return oc ? { tipo: "oc", id: oc.id, maquina: oc.maquinas.length === 1 ? oc.maquinas[0] : undefined } : null;
  });
  const [lineas, setLineas] = useState<Pedido[]>([]);
  const [persona, setPersona] = useState(yo.id);
  const [para, setPara] = useState<Vale["para"]>("hoy");
  const [comentario, setComentario] = useState("");
  const [herramienta, setHerramienta] = useState<Articulo>();
  const ocId = destino?.tipo === "oc" ? destino.id : "";
  // Lo de la lista que no se entregó ni está pedido en otro vale.
  const deLista = useMemo(() => {
    if (!ocId) return [];
    const pedido = new Map<string, number>();
    for (const v of b.vales.todas())
      if (valeVivo(v) && v.destino.tipo === "oc" && v.destino.id === ocId)
        for (const r of b.renglonesVale.por("valeId", v.id)) pedido.set(r.articuloId, (pedido.get(r.articuloId) ?? 0) + Math.max(0, r.cantidad - r.entregada));
    return contraLista(b, ocId)
      .map((x) => ({ articulo: x.articulo, falta: x.previsto - x.entregado - (pedido.get(x.articulo.id) ?? 0) }))
      .filter((x) => x.falta > 0);
  }, [b, ocId]);
  if (!puedo("entregas", "P")) return <SinPermiso quien={quienes(b, "entregas", "P")} />;

  const sumar = (a: Articulo, n: number) => {
    limpiar();
    setHerramienta(esHerramienta(a) ? a : undefined);
    if (!esHerramienta(a) && !lineas.some((l) => l.articuloId === a.id)) setLineas([...lineas, { articuloId: a.id, cantidad: n }]);
  };
  const listos = lineas.filter((l) => (l.cantidad ?? 0) > 0);
  const quedan = deLista.filter((x) => !lineas.some((l) => l.articuloId === x.articulo.id));
  const falta = !destino?.id ? "Elegí para qué es" : !listos.length ? "Agregá qué necesitás" : !persona ? "Elegí quién lo pide" : "";
  const pedir = () =>
    hacer(
      "pedirVale",
      { destino: destino!, personaId: persona, sector: b.personas.de(persona).sector, para, comentario, renglones: listos.map((l) => ({ articuloId: l.articuloId, cantidad: l.cantidad! })) },
      { bien: (r) => `Vale ${r.numero} pedido`, detalle: "Al pañol ya le apareció.", ruta: (r) => `/vales/${r.valeId}` },
    );
  return (
    <>
      <Titulo atras={{ a: "/vales", texto: "Vales" }} detalle="El pañol lo junta y te espera listo. Lo que no haya le queda entre lo que hay que comprar.">
        Pedir material
      </Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <Panel titulo="Para qué es">
            <ElegirDestino
              valor={destino}
              onCambio={(d) => {
                setDestino(d);
                limpiar();
              }}
            />
          </Panel>
          {!!quedan.length && (
            <Panel
              titulo={`Falta entregar de la lista de la OC ${ocId}`}
              pegado
              accion={
                <Boton tam="sm" Icono={ListChecks} onClick={() => setLineas([...lineas, ...quedan.map((x) => ({ articuloId: x.articulo.id, cantidad: x.falta }))])}>
                  Agregar todo
                </Boton>
              }
            >
              <ul className="divide-y divide-linea">
                {quedan.map(({ articulo: a, falta: n }) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 md:px-5">
                    <Ficha a={a} ruta={false} lado={38} />
                    <Boton tam="sm" onClick={() => sumar(a, n)} aria-label={`Agregar ${cant(n, a.unidad)} de ${a.codigo}`}>
                      {cant(n, a.unidad)}
                    </Boton>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className="grid gap-5">
          <Panel titulo="Qué necesitás" pegado>
            <div className="border-b border-linea p-4 md:px-5">
              <BuscarArticulo onElegir={({ articulo }) => sumar(articulo, 1)} muestras={muestrasDe(b, ["TOAC-M06-040", "ROD-6205-2RS", "PRE-200-48", "QS-0025-06"])} yaEsta={(a) => lineas.some((l) => l.articuloId === a.id)} />
              {herramienta && (
                <Aviso className="mt-3" titulo={`${herramienta.descripcion} se pide prestada`}>
                  Las herramientas no van en un vale: se retiran en el pañol y vuelven.
                </Aviso>
              )}
            </div>
            {lineas.length ? (
              <ul className="divide-y divide-linea">
                {lineas.map((l) => {
                  const a = b.articulos.de(l.articuloId);
                  const camino = enCamino(b, a.id);
                  return (
                    <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5 px-4 py-3.5 md:px-5">
                      <Ficha
                        a={a}
                        ruta={false}
                        className="min-w-0 flex-1 basis-52"
                        extra={
                          <p className="mt-0.5 text-sm">
                            {a.existencia > 0 ? (
                              <>
                                Hay <Existencia a={a} />
                              </>
                            ) : (
                              <Estado tono="aviso">{camino ? "No hay, viene en camino" : "No hay"}</Estado>
                            )}
                          </p>
                        }
                      />
                      <div className="flex items-start gap-1">
                        <Paso nombre={a.descripcion} valor={l.cantidad} unidad={a.unidad} presentacion={a.presentacion} onCambio={(cantidad) => setLineas(lineas.map((x) => (x === l ? { ...x, cantidad } : x)))} />
                        <Boton tono="suave" Icono={Trash2} aria-label={`Sacar ${a.codigo}`} className="size-11 text-piedra" onClick={() => setLineas(lineas.filter((x) => x !== l))} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Vacio titulo="Todavía no agregaste nada">{ocId && deLista.length ? "Podés partir de lo que falta entregar de la lista." : "Buscalo por el nombre o escaneá una etiqueta."}</Vacio>
            )}
          </Panel>
          <Panel>
            <div className="grid gap-5">
              <div>
                <p className="mb-2 text-[15px] font-medium">Para cuándo</p>
                <Opciones nombre="Para cuándo" valor={para} onCambio={setPara} opciones={[{ id: "hoy", nombre: "Hoy" }, { id: "mañana", nombre: "Mañana" }, { id: "esta semana", nombre: "Esta semana" }]} />
              </div>
              <ElegirPersona nombre="Quién lo pide" valor={persona} onCambio={setPersona} />
              <Campo nombre="Algo que el pañol tenga que saber">{(id) => <Area id={id} rows={2} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Opcional" />}</Campo>
            </div>
          </Panel>
          {fallo && (
            <Aviso tono="mal" accion={fallo.seguir}>
              {fallo.mensaje}
            </Aviso>
          )}
          <Pie>
            <Confirmar falta={falta} onClick={pedir}>
              Pedir {plural(listos.length, "renglón", "renglones")} para {destino ? elDestino(b, { ...destino, maquina: undefined }) : ""}
            </Confirmar>
          </Pie>
          {puedo("entregas", "O") && (
            <p className="text-center text-[15px] text-piedra">
              ¿Ya lo están esperando en el mostrador?{" "}
              <button type="button" onClick={() => ir("/entregar")} className="font-medium text-tinta underline underline-offset-3">
                Entregalo directo
              </button>
            </p>
          )}
        </div>
      </div>
    </>
  );
}

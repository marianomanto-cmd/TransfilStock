import { Hammer, PackageCheck } from "lucide-react";
import { useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { renglonPara } from "@/components/stock/nota";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Estado, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Casilla, Paso } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { cantidad as cant, pesos, plural } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { type AReponer, aReponer, valeVivo } from "@/lib/motor/consultas";
import { NOMBRE_ROL, quienes } from "@/lib/motor/permisos";

/** En qué borrador está ya, para no pedirlo dos veces. */
const enBorrador = (b: Base, articuloId: string) =>
  b.renglonesNota
    .por("articuloId", articuloId)
    .map((r) => ({ r, n: b.notas.de(r.notaId) }))
    .find((x) => x.n.estado === "borrador" || x.n.estado === "para aprobar");

export default function Reposicion() {
  const { b, hoy, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const filas = aReponer(b);
  const [cantidades, setCantidades] = useState<Record<string, number | null>>({});
  const [tildados, setTildados] = useState<Record<string, boolean>>({});
  if (!puedo("notas", "P")) return <SinPermiso quien={quienes(b, "notas", "P")} />;
  const conPrecios = puedo("precios");
  const propios = filas.filter((x) => !x.articulo.proveedorId);
  const comprar = filas.filter((x) => x.articulo.proveedorId);
  const va = (x: AReponer) => tildados[x.articulo.id] ?? !enBorrador(b, x.articulo.id);
  const cuanto = (x: AReponer) => (x.articulo.id in cantidades ? cantidades[x.articulo.id] : x.sugerido);
  const renglon = (x: AReponer) => renglonPara(b, x.articulo.id, hoy, cuanto(x) ?? 0);
  const proveedores = [...new Set(comprar.map((x) => x.articulo.proveedorId!))];
  const notas = proveedores
    .map((id) => ({ proveedor: b.proveedores.de(id), renglones: comprar.filter((x) => x.articulo.proveedorId === id && va(x) && cuanto(x)).map(renglon) }))
    .filter((n) => n.renglones.length);
  const importe = (rs: { cantidad: number | null; precio: number }[]) => rs.reduce((s, r) => s + (r.cantidad ?? 0) * r.precio, 0);
  const armar = () => {
    for (const n of notas) {
      const ultima = n === notas.at(-1);
      const r = hacer(
        "crearNota",
        { proveedorId: n.proveedor.id, renglones: n.renglones.map((x) => ({ articuloId: x.articuloId, cantidad: x.cantidad!, precio: x.precio })) },
        ultima
          ? {
              bien: (x) => (notas.length === 1 ? `N.P. ${x.numero} en borrador` : `${notas.length} notas de pedido en borrador`),
              detalle: puedo("notas", "O") ? "Revisalas y mandalas a aprobar." : `${NOMBRE_ROL.panol} las revisa y las manda a aprobar.`,
              ruta: (x) => (notas.length === 1 ? `/notas/${x.notaId}` : "/notas"),
            }
          : {},
      );
      if (!r) return;
    }
  };
  return (
    <>
      <Titulo detalle="Lo que va a faltar, contando lo que ya está reservado, lo que piden los vales y lo que viene en camino." acciones={<BotonEnlace href="/notas/nueva">Pedir otra cosa</BotonEnlace>}>
        A reponer
      </Titulo>
      {!filas.length ? (
        <Panel>
          <Vacio Icono={PackageCheck} titulo="No falta nada" accion={<BotonEnlace href="/notas">Ver las notas de pedido</BotonEnlace>}>
            Todo está por encima de su mínimo o ya viene en camino.
          </Vacio>
        </Panel>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid min-w-0 gap-5">
            {proveedores.map((id) => {
              const suyos = comprar.filter((x) => x.articulo.proveedorId === id);
              return (
                <Panel key={id} titulo={b.proveedores.de(id).nombre} accion={<span className="text-sm text-piedra">{b.proveedores.de(id).detalle}</span>} pegado>
                  <ul className="divide-y divide-linea">
                    {suyos.map((x) => {
                      const a = x.articulo;
                      const ya = enBorrador(b, a.id);
                      return (
                        <li key={a.id} className={cn("grid grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:px-5", !va(x) && "bg-fondo/50")}>
                          <div className="flex min-w-0 items-start gap-3">
                            <Casilla marcada={va(x)} onCambio={(si) => setTildados({ ...tildados, [a.id]: si })} aria-label={`Pedir ${a.codigo}`} className="mt-2.5" />
                            <Ficha a={a} />
                          </div>
                          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 md:flex-nowrap">
                            <Paso nombre={a.descripcion} valor={cuanto(x)} unidad={a.unidad} presentacion={a.presentacion} onCambio={(n) => setCantidades({ ...cantidades, [a.id]: n })} />
                            {conPrecios && <span className="mt-2.5 text-right font-medium tabular-nums md:min-w-24">{pesos(importe([renglon(x)]))}</span>}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] md:col-span-2 md:pl-9">
                            <Estado tono={x.urgente ? "mal" : "aviso"}>{x.motivo}</Estado>
                            <PorQue x={x} />
                            {ya && (
                              <Enlace href={`/notas/${ya.n.id}`} className="font-medium underline underline-offset-3">
                                Ya está en la N.P. {ya.n.numero}, {ya.n.estado}
                              </Enlace>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              );
            })}
            {!!propios.length && (
              <Panel titulo="Se arma en el taller" pegado>
                <ul className="divide-y divide-linea">
                  {propios.map((x) => (
                    <li key={x.articulo.id} className="grid gap-2.5 px-4 py-4 md:px-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <Ficha a={x.articulo} />
                        <span className="flex items-center gap-2 font-medium">
                          <Hammer size={17} className="text-piedra" aria-hidden /> Armar {cant(x.sugerido, x.articulo.unidad)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px]">
                        <Estado tono={x.urgente ? "mal" : "aviso"}>{x.motivo}</Estado>
                        <PorQue x={x} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
          <div className="grid min-w-0 gap-5 lg:sticky lg:top-22">
            <Panel titulo="Se arma una nota por proveedor">
              {notas.length ? (
                <ul className="divide-y divide-linea">
                  {notas.map((n) => (
                    <li key={n.proveedor.id} className="flex items-baseline justify-between gap-3 py-2.5 text-[15px] first:pt-0">
                      <span>
                        {n.proveedor.nombre}
                        <span className="block text-sm text-piedra">{plural(n.renglones.length, "renglón", "renglones")}</span>
                      </span>
                      {conPrecios && <span className="font-medium whitespace-nowrap tabular-nums">{pesos(importe(n.renglones))}</span>}
                    </li>
                  ))}
                  {conPrecios && notas.length > 1 && (
                    <li className="flex items-baseline justify-between gap-3 pt-3">
                      <span className="text-piedra">Total sin IVA</span>
                      <span className="text-lg font-semibold tabular-nums">{pesos(notas.reduce((s, n) => s + importe(n.renglones), 0))}</span>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="text-[15px] text-piedra">Tildá qué se pide.</p>
              )}
              {conPrecios && <p className="mt-3 text-sm text-piedra">El importe es el último precio pagado, al dólar de hoy.</p>}
            </Panel>
            {fallo && (
              <Aviso tono="mal" accion={fallo.seguir}>
                {fallo.mensaje}
              </Aviso>
            )}
            <Pie>
              <Confirmar falta={notas.length ? "" : "Tildá qué se pide"} onClick={armar}>
                {notas.length === 1 ? "Armar la nota de pedido" : `Armar ${notas.length} notas de pedido`}
              </Confirmar>
            </Pie>
          </div>
        </div>
      )}
    </>
  );
}

/** La cuenta que hizo la app, dicha en palabras y con a quién preguntarle. */
function PorQue({ x }: { x: AReponer }) {
  const { b } = useStock();
  const a = x.articulo;
  const vales = b.renglonesVale
    .por("articuloId", a.id)
    .filter((r) => r.cantidad > r.entregada && valeVivo(b.vales.de(r.valeId)))
    .map((r) => ({ id: r.valeId, texto: `el vale ${b.vales.de(r.valeId).numero}`, n: r.cantidad - r.entregada, ruta: `/vales/${r.valeId}` }));
  const ocs = b.reservas
    .por("articuloId", a.id)
    .filter((r) => r.estado === "activa" && r.cantidad > r.entregada)
    .map((r) => ({ id: r.id, texto: `la OC ${r.ocId}`, n: r.cantidad - r.entregada, ruta: `/oc/${r.ocId}` }));
  const esperan = vales.length && x.enVales >= x.reservado ? vales : ocs;
  return (
    <span className="text-piedra">
      {x.existencia > 0 ? `Hay ${cant(x.existencia, a.unidad)}` : x.existencia < 0 ? `Figura ${cant(x.existencia, a.unidad)}` : "No hay"}
      {esperan.map((e, i) => (
        <span key={e.id}>
          {i ? (i === esperan.length - 1 ? " y " : ", ") : ", "}
          <Enlace href={e.ruta} className="text-tinta underline underline-offset-3">
            {e.texto}
          </Enlace>{" "}
          {i ? "" : "necesita "}
          {cant(e.n, a.unidad)}
        </span>
      ))}
      {x.enCamino > 0 && `, vienen ${cant(x.enCamino, a.unidad)}`}
      {a.minimo > 0 && ` y el mínimo es ${cant(a.minimo, a.unidad)}`}.
    </span>
  );
}

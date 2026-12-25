import { PackageCheck } from "lucide-react";
import { useState } from "react";
import { BotonAnular } from "@/components/stock/anular";
import { Ficha } from "@/components/stock/articulo";
import { BuscarArticulo, ElegirPersona, muestraDe } from "@/components/stock/elegir";
import { Confirmar, type Linea, Pie, RenglonEntrega, lineaDe } from "@/components/stock/renglon-entrega";
import { EstadoVale, pendienteDe } from "@/components/stock/vale";
import { Aviso, Cantidad, Estado, Panel, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Casilla } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto, hace, hora, mismoDia } from "@/lib/fechas";
import { cantidad as cant, plural } from "@/lib/formato";
import { elDestino, enCamino, nombreDestino, paraCuando, valeVivo } from "@/lib/motor/consultas";
import { esHerramienta } from "@/lib/motor/operaciones/gestion";
import type { Vale } from "@/lib/motor/tipos";

export default function DetalleVale({ id }: { id?: string }) {
  const { b, hoy, yo, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const v = b.vales.get(id);
  if (!v) return <NoEsta />;
  const cuando = mismoDia(v.fecha, hoy) ? `hoy a las ${hora(v.fecha)}` : hace(v.fecha, hoy);
  const plazo = paraCuando(v, hoy);
  const propio = v.personaId === yo.id || v.pedidoPor === yo.id || puedo("entregas", "O");
  return (
    <>
      <Titulo
        atras={{ a: "/vales", texto: "Vales" }}
        detalle={
          <>
            {v.destino.tipo === "oc" ? (
              <Enlace href={`/oc/${v.destino.id}`} className="font-medium text-tinta underline underline-offset-3">
                {nombreDestino(b, v.destino)}
              </Enlace>
            ) : (
              <span className="font-medium text-tinta">{nombreDestino(b, v.destino)}</span>
            )}
            . Lo pidió {b.personas.de(v.personaId).nombre}, de {v.sector}, {cuando}
            {valeVivo(v) && (plazo === "atrasado" ? " y está atrasado" : `, ${plazo}`)}.{v.comentario && <span className="mt-1 block">«{v.comentario}»</span>}
          </>
        }
        acciones={
          <>
            <EstadoVale v={v} />
            {propio && (v.estado === "pedido" || v.estado === "en preparación") && (
              <Boton tam="sm" tono="suave" onClick={() => hacer("anularVale", { valeId: v.id }, { bien: `El vale ${v.numero} quedó anulado` })}>
                Anular el vale
              </Boton>
            )}
          </>
        }
      >
        Vale {v.numero}
      </Titulo>
      {fallo && (
        <Aviso tono="mal" className="mb-5" accion={fallo.seguir}>
          {fallo.mensaje}
        </Aviso>
      )}
      {valeVivo(v) && puedo("entregas", "O") ? <Preparar key={b.renglonesVale.por("valeId", v.id).reduce((s, r) => s + r.entregada, 0)} v={v} /> : <Renglones v={v} />}
      <Entregas v={v} />
    </>
  );
}
function NoEsta() {
  return (
    <Panel>
      <Vacio titulo="Ese vale no existe" accion={<BotonEnlace href="/vales">Ver los vales</BotonEnlace>} />
    </Panel>
  );
}

/** El pañol junta las cosas en el orden en que están guardadas y las tilda. */
function Preparar({ v }: { v: Vale }) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const [lineas, setLineas] = useState<Linea[]>(() =>
    b.renglonesVale
      .por("valeId", v.id)
      .flatMap((r) => {
        const { falta, hay } = pendienteDe(b, r);
        return falta ? [lineaDe(b.articulos.de(r.articuloId), hay)] : [];
      })
      .sort((x, y) => b.articulos.de(x.articuloId).ubicacionId.localeCompare(b.articulos.de(y.articuloId).ubicacionId, "es", { numeric: true })),
  );
  const [juntos, setJuntos] = useState<string[]>([]);
  const [persona, setPersona] = useState(v.personaId);
  const pedido = new Map(b.renglonesVale.por("valeId", v.id).map((r) => [r.articuloId, r]));
  const hayAlgo = (l: Linea) => b.articulos.de(l.articuloId).existencia > 0 || !!l.cantidad;
  const con = lineas.filter(hayAlgo);
  const sin = lineas.filter((l) => !hayAlgo(l));
  const salen = lineas.filter((l) => (l.cantidad ?? 0) > 0);
  const cambiar = (n: Linea) => setLineas(lineas.map((x) => (x.articuloId === n.articuloId ? n : x)));
  const tildar = (articuloId: string, si: boolean) => {
    if (si && !juntos.length && v.estado === "pedido") hacer("prepararVale", { valeId: v.id });
    // Si las unidades que hay son justo las que piden, no hay nada para elegir.
    const a = b.articulos.de(articuloId);
    const r = pedido.get(articuloId);
    const unidades = a.control === "s" ? b.series.por("articuloId", a.id).filter((s) => s.estado === "stock") : [];
    if (si && r && unidades.length && unidades.length <= r.cantidad - r.entregada) setLineas((ls) => ls.map((l) => (l.articuloId === a.id && !l.series.length ? lineaDe(a, null, unidades.map((s) => s.id)) : l)));
    setJuntos(si ? [...juntos, articuloId] : juntos.filter((x) => x !== articuloId));
  };
  const sinElegir = con.filter((l) => b.articulos.de(l.articuloId).control === "s" && !l.series.length);
  const serie = sinElegir.find((l) => juntos.includes(l.articuloId)) ?? sinElegir[0];
  const falta = serie && (con.length === 1 || juntos.includes(serie.articuloId)) ? "Elegí qué unidad sale" : !salen.length ? "No hay nada para entregar" : !persona ? "Elegí quién retira" : "";
  const entregar = () =>
    hacer(
      "entregar",
      { destino: v.destino, personaId: persona, valeId: v.id, renglones: salen.map((l) => ({ articuloId: l.articuloId, cantidad: l.cantidad!, series: l.series.length ? l.series : undefined })) },
      {
        bien: `Vale ${v.numero}: ${plural(salen.length, "renglón entregado", "renglones entregados")}`,
        detalle: (r) => (r.enRojo.length ? `${r.enRojo.map((e) => b.articulos.de(e.articuloId).codigo).join(", ")} quedó en rojo y pasó a la lista para contar.` : `Quedó cargado a ${elDestino(b, v.destino)}.`),
        deshacer: "Entrega cargada por error",
      },
    );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel
        titulo="Para juntar"
        pegado
        accion={
          !!con.length && (
            <span className="text-sm text-piedra tabular-nums">
              {juntos.length} de {con.length}
            </span>
          )
        }
      >
        <ul className="divide-y divide-linea">
          {con.map((l) => {
            const r = pedido.get(l.articuloId);
            const si = juntos.includes(l.articuloId);
            return (
              <RenglonEntrega
                key={l.articuloId}
                linea={l}
                destino={v.destino}
                onCambio={cambiar}
                className={si ? "bg-verde-claro/45" : undefined}
                pedido={r ? `Pidieron ${cant(r.cantidad, b.articulos.de(l.articuloId).unidad)}${r.entregada ? `, ya se llevaron ${cant(r.entregada, b.articulos.de(l.articuloId).unidad)}` : ""}` : "No estaba en el vale"}
                antes={<Casilla marcada={si} onCambio={(x) => tildar(l.articuloId, x)} aria-label={`${b.articulos.de(l.articuloId).codigo}, ya lo junté`} className="mt-2.5" />}
                onSacar={r ? undefined : () => setLineas(lineas.filter((x) => x !== l))}
              />
            );
          })}
          {!con.length && <li className="px-5 py-6 text-[15px] text-piedra">De lo que piden no hay nada en el pañol.</li>}
        </ul>
        {!!sin.length && (
          <div className="border-t border-linea bg-ambar-claro/40 px-4 py-4 md:px-5">
            <p className="mb-3 text-[15px] font-medium text-ambar">{sin.length === 1 ? "De esto no hay. El vale queda abierto hasta que llegue." : "De estos no hay. El vale queda abierto hasta que lleguen."}</p>
            <ul className="grid gap-3">
              {sin.map((l) => {
                const a = b.articulos.de(l.articuloId);
                const r = pedido.get(a.id)!;
                const camino = enCamino(b, a.id);
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3">
                    <Ficha a={a} />
                    <span className="text-[15px]">
                      Piden {cant(r.cantidad - r.entregada, a.unidad)}
                      {camino ? (
                        <span className="block text-sm text-piedra">{cant(camino, a.unidad)} en camino</span>
                      ) : (
                        <span className="block text-sm text-piedra">
                          Todavía no se pidió.{" "}
                          <Enlace href={`/notas/nueva?articulo=${a.id}${v.destino.tipo === "oc" ? `&oc=${v.destino.id}` : ""}`} className="font-medium text-tinta underline underline-offset-3">
                            Pedirlo
                          </Enlace>
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="border-t border-linea px-4 py-4 md:px-5">
          <p className="mb-2 text-[15px] font-medium">¿Se llevan algo más?</p>
          <BuscarArticulo
            muestras={con.map((l) => muestraDe(b.articulos.de(l.articuloId)))}
            titulo="Escanear lo que vas juntando"
            placeholder="Buscar o escanear"
            yaEsta={(a) => lineas.some((l) => l.articuloId === a.id)}
            onElegir={({ articulo: a, serie }) => {
              const ya = lineas.find((l) => l.articuloId === a.id);
              if (ya) {
                if (serie && !ya.series.includes(serie.id)) cambiar(lineaDe(a, null, [...ya.series, serie.id]));
                tildar(a.id, true);
              } else if (!esHerramienta(a)) setLineas([...lineas, lineaDe(a, 1, serie?.estado === "stock" ? [serie.id] : [])]);
            }}
          />
          <p className="mt-2 text-sm text-piedra">Si escaneás la etiqueta de algo que está en el vale, se tilda solo.</p>
        </div>
      </Panel>
      <div className="grid gap-5">
        <Panel titulo="Quién se lo lleva">
          <ElegirPersona valor={persona} onCambio={setPersona} />
          <p className="mt-3 text-[15px] text-piedra">El consumo queda cargado a {elDestino(b, v.destino)}.</p>
        </Panel>
        {fallo && (
          <Aviso tono="mal" accion={fallo.seguir}>
            {fallo.mensaje}
          </Aviso>
        )}
        <Pie>
          <Confirmar falta={falta} onClick={entregar}>
            Entregar {plural(salen.length, "renglón", "renglones")}
          </Confirmar>
        </Pie>
      </div>
    </div>
  );
}

/** Para quien solo mira: qué se pidió y qué ya salió. */
function Renglones({ v }: { v: Vale }) {
  const { b } = useStock();
  return (
    <Panel titulo="Lo que se pidió" pegado>
      <ul className="divide-y divide-linea">
        {b.renglonesVale.por("valeId", v.id).map((r) => {
          const a = b.articulos.de(r.articuloId);
          const { falta, hay } = pendienteDe(b, r);
          const camino = enCamino(b, a.id);
          return (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3.5 md:px-5">
              <Ficha a={a} />
              <div className="flex items-center gap-4 text-[15px]">
                <span>
                  <Cantidad n={r.cantidad} u={a.unidad} className="font-semibold" />
                  {!!r.entregada && falta > 0 && <span className="block text-sm text-piedra">Salieron {cant(r.entregada, a.unidad)}</span>}
                </span>
                {v.estado === "anulado" ? null : !falta ? (
                  <Estado tono="ok">Entregado</Estado>
                ) : hay >= falta ? (
                  <Estado tono="activo">Hay, falta entregarlo</Estado>
                ) : camino ? (
                  <Estado tono="aviso">En camino</Estado>
                ) : (
                  <Estado tono="aviso">No hay</Estado>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Entregas({ v }: { v: Vale }) {
  const { b, hoy } = useStock();
  const grupos = new Map<string, ReturnType<typeof b.movimientos.todas>>();
  for (const m of b.movimientos.todas()) if (m.valeId === v.id && m.tipo === "entrega") grupos.set(m.grupo, [...(grupos.get(m.grupo) ?? []), m]);
  if (!grupos.size) return null;
  return (
    <Panel titulo="Lo que ya salió" pegado className="mt-5">
      <ul className="divide-y divide-linea">
        {[...grupos].reverse().map(([grupo, ms]) => {
          const anulada = ms.some((m) => m.anuladoPor);
          return (
            <li key={grupo} className="flex items-start gap-3.5 px-4 py-4 md:px-5">
              <PackageCheck size={20} className="mt-0.5 hidden shrink-0 text-verde sm:block" aria-hidden />
              <div className={cn("min-w-0 flex-1 text-[15px]", anulada && "text-piedra line-through")}>
                <p className="font-medium">
                  {mismoDia(ms[0].fecha, hoy) ? "Hoy" : diaCorto(ms[0].fecha)} a las {hora(ms[0].fecha)}
                </p>
                <p className="text-piedra">
                  Entregó {b.personas.de(ms[0].usuarioId).nombre} a {b.personas.get(ms[0].personaId)?.nombre}
                </p>
                <ul className="mt-1.5 grid gap-1">
                  {ms.map((m) => {
                    const a = b.articulos.de(m.articuloId);
                    return (
                      <li key={m.id}>
                        {cant(-m.cantidad, a.unidad)} de {a.descripcion}
                        {m.serieId && `, serie ${b.series.de(m.serieId).numero}`}
                      </li>
                    );
                  })}
                </ul>
              </div>
              {anulada ? <Estado>Anulada</Estado> : <BotonAnular grupo={grupo} que="esta entrega" />}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

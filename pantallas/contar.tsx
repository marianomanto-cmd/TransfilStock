import { ClipboardCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { PlanillaDeConteo, type PorContar } from "@/components/stock/conteo";
import { BuscarArticulo, muestrasDe } from "@/components/stock/elegir";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { ESTANTES } from "@/lib/demo/maestros";
import { useBorrador } from "@/lib/estado/borrador";
import { useHacer } from "@/lib/estado/hacer";
import { ir, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto, fechaCorta, hace } from "@/lib/fechas";
import { plural } from "@/lib/formato";
import { conteoEnCurso, enRojo, nombreUbicacion, paraContar, partesDelPanol, prestado } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";

export default function Contar({ id }: { id?: string }) {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const [articulo, lugar, parte] = ["articulo", "lugar", "parte"].map((k) => consulta.get(k));
  if (!puedo("conteos", "O")) return <SinPermiso quien={quienes(b, "conteos", "O")} />;
  if (id) return <Seguir key={id} id={id} />;
  if (articulo || lugar || parte) return <Ahora key={`${articulo} ${lugar} ${parte}`} donde={{ articulo, lugar, parte }} />;
  return <Elegir />;
}

const resumen = (conDiferencia: number, renglones: number) =>
  conDiferencia ? `${conDiferencia === 1 ? "Un renglón no coincide y queda" : `${conDiferencia} renglones no coinciden y quedan`} para que Administración lo${conDiferencia === 1 ? "" : "s"} apruebe.` : renglones === 1 ? "Coincide con el sistema." : `Los ${renglones} renglones coinciden con el sistema.`;

const faltan = (n: number) => (n === 1 ? "Falta un renglón" : `Faltan ${n} renglones`);

/** Un conteo que se empieza y se termina en el momento. */
function Ahora({ donde }: { donde: { articulo: string | null; lugar: string | null; parte: string | null } }) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const lista = useMemo(() => paraContar(b, donde), [b, donde]);
  const [contado, setContado, borrar] = useBorrador<Record<string, number | null>>(`contar.${donde.articulo ?? donde.lugar ?? donde.parte}`, {});
  const a = b.articulos.get(donde.articulo);
  const parte = partesDelPanol(b).find((p) => p.id === donde.parte);
  const nombre = a ? a.descripcion : donde.lugar ? nombreUbicacion(b, donde.lugar) : (parte?.nombre ?? "Contar");
  const enCurso = a && conteoEnCurso(b, a.id);
  const renglones: PorContar[] = lista.map((r) => {
    const afuera = prestado(b, r.articuloId);
    return { ...r, clave: `${r.articuloId}|${r.ubicacionId}`, nota: afuera ? `Hay ${plural(afuera, "prestada", "prestadas")}: contá solo lo que está acá` : undefined };
  });
  const listos = renglones.filter((r) => contado[r.clave] != null).length;
  const enviar = () => {
    const k = hacer("abrirConteo", { motivo: a ? `Artículo suelto: ${a.codigo}` : nombre, renglones: lista });
    if (!k) return;
    const r = hacer("cargarConteo", { conteoId: k.conteoId, contado: Object.fromEntries(renglones.map((x, i) => [k.renglones[i], contado[x.clave]!])) }, { bien: `Conteo ${k.numero} enviado`, detalle: (x) => resumen(x.conDiferencia, x.renglones) });
    if (!r) return;
    borrar();
    ir(r.conDiferencia ? `/conteos/${k.conteoId}` : "/contar");
  };
  return (
    <>
      <Titulo atras={{ a: "/contar", texto: "Contar" }} detalle="Poné lo que hay, aunque no te cierre. Lo que dice el sistema no se muestra a propósito.">
        {nombre}
      </Titulo>
      {enCurso ? (
        <Aviso tono="aviso" titulo="Ya se contó" accion={{ texto: `Ver el conteo ${enCurso.numero}`, ruta: enCurso.estado === "abierto" ? `/contar/${enCurso.id}` : `/conteos/${enCurso.id}` }}>
          {enCurso.estado === "abierto" ? "Está en un conteo sin terminar." : "La diferencia espera que Administración la apruebe."}
        </Aviso>
      ) : !lista.length ? (
        <Panel>
          <Vacio titulo="Ahí no hay nada para contar" accion={<BotonEnlace href="/contar">Elegir otra parte</BotonEnlace>} />
        </Panel>
      ) : (
        <div className="max-w-4xl">
          <Panel pegado titulo={plural(lista.length, "renglón", "renglones")} accion={<span className="text-sm text-piedra tabular-nums">{listos === lista.length ? "Todo contado" : `${listos} de ${lista.length}`}</span>}>
            <PlanillaDeConteo renglones={renglones} contado={contado} onCambio={setContado} />
          </Panel>
          {fallo && (
            <Aviso tono="mal" className="mt-5" accion={fallo.seguir}>
              {fallo.mensaje}
            </Aviso>
          )}
          <Pie className="md:mt-5">
            <Confirmar falta={listos < lista.length ? (lista.length === 1 ? "Poné cuánto hay" : faltan(lista.length - listos)) : ""} onClick={enviar}>
              Enviar el conteo
            </Confirmar>
          </Pie>
        </div>
      )}
    </>
  );
}

/** Un conteo que Administración pidió hacer de nuevo. */
function Seguir({ id }: { id: string }) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const [contado, setContado, borrar] = useBorrador<Record<string, number | null>>(`contar.${id}`, {});
  const k = b.conteos.get(id);
  if (!k)
    return (
      <Panel>
        <Vacio titulo="Ese conteo no existe" accion={<BotonEnlace href="/contar">Contar otra cosa</BotonEnlace>} />
      </Panel>
    );
  const pendientes = b.renglonesConteo.por("conteoId", id).filter((r) => r.estado === "sin contar" || r.estado === "recontar");
  if (k.estado !== "abierto")
    return (
      <Panel>
        <Vacio Icono={ClipboardCheck} titulo={`El conteo ${k.numero} ya se envió`} accion={<BotonEnlace href={`/conteos/${id}`}>Ver el conteo</BotonEnlace>} />
      </Panel>
    );
  const listos = pendientes.filter((r) => contado[r.id] != null).length;
  return (
    <>
      <Titulo atras={{ a: "/contar", texto: "Contar" }} detalle={`Conteo ${k.numero}. ${pendientes.some((r) => r.vuelta > 1) ? "Administración pidió contar de nuevo lo que no coincidía." : "Poné lo que hay, aunque no te cierre."}`}>
        {k.motivo}
      </Titulo>
      <div className="max-w-4xl">
        <Panel pegado titulo={plural(pendientes.length, "renglón", "renglones")} accion={<span className="text-sm text-piedra tabular-nums">{`${listos} de ${pendientes.length}`}</span>}>
          <PlanillaDeConteo renglones={pendientes.map((r) => ({ ...r, clave: r.id, nota: r.vuelta > 1 ? `Vuelta ${r.vuelta}` : undefined }))} contado={contado} onCambio={setContado} />
        </Panel>
        {fallo && (
          <Aviso tono="mal" className="mt-5" accion={fallo.seguir}>
            {fallo.mensaje}
          </Aviso>
        )}
        <Pie className="md:mt-5">
          <Confirmar
            falta={listos < pendientes.length ? (pendientes.length === 1 ? "Poné cuánto hay" : faltan(pendientes.length - listos)) : ""}
            onClick={() => {
              if (hacer("cargarConteo", { conteoId: id, contado: Object.fromEntries(pendientes.map((r) => [r.id, contado[r.id]!])) }, { bien: `Conteo ${k.numero} enviado`, detalle: (x) => resumen(x.conDiferencia, x.renglones), ruta: `/conteos/${id}` })) borrar();
            }}
          >
            Enviar el conteo
          </Confirmar>
        </Pie>
      </div>
    </>
  );
}

function Elegir() {
  const { b, hoy } = useStock();
  const partes = useMemo(() => partesDelPanol(b).filter((p) => p.articulos), [b]);
  const toca = partes.reduce((x, y) => ((y.ultimo ?? "") < (x.ultimo ?? "") ? y : x));
  const abiertos = b.conteos.todas().filter((k) => k.estado === "abierto");
  const rojos = enRojo(b);
  const [estante, setEstante] = useState(toca.estante);
  const visible = partes.filter((p) => p.estante === estante);
  return (
    <>
      <Titulo detalle="Se cuenta una parte por semana, y todo lo que quedó en rojo el mismo día. Quien cuenta no ve el número del sistema.">Contar</Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-linea bg-hoja px-4 py-5 md:px-5">
          <div className="min-w-0">
            <p className="text-[15px] text-piedra">Esta semana toca</p>
            <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.01em]">{toca.nombre}</h2>
            <p className="mt-1 text-[15px] text-piedra">
              {plural(toca.articulos, "artículo", "artículos")}. {toca.ultimo ? `Se contó ${hace(toca.ultimo, hoy)}.` : "Todavía no se contó nunca."}
            </p>
          </div>
          <BotonEnlace href={`/contar?parte=${toca.id}`} tono="principal" tam="lg" className="max-sm:w-full">
            Empezar a contar
          </BotonEnlace>
        </section>
        <div className="grid gap-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {!!abiertos.length && (
            <Panel titulo="Para contar de nuevo" pegado>
              <ul className="divide-y divide-linea">
                {abiertos.map((k) => (
                  <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
                    <span className="min-w-0">
                      <span className="block font-medium">{k.motivo}</span>
                      <span className="text-[15px] text-piedra">
                        Conteo {k.numero}, del {diaCorto(k.fecha)}
                      </span>
                    </span>
                    <BotonEnlace href={`/contar/${k.id}`}>Contar</BotonEnlace>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel titulo="Quedaron en rojo" pegado>
            {rojos.length ? (
              <ul className="divide-y divide-linea">
                {rojos.map((a) => {
                  const k = conteoEnCurso(b, a.id);
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
                      <Ficha a={a} ruta={false} />
                      {k ? (
                        <BotonEnlace href={`/conteos/${k.id}`} tono="suave" className="text-piedra">
                          Ya se contó
                        </BotonEnlace>
                      ) : (
                        <BotonEnlace href={`/contar?articulo=${a.id}`}>Contar</BotonEnlace>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-4 text-[15px] text-piedra md:px-5">Ningún saldo está en rojo.</p>
            )}
          </Panel>
          <Panel titulo="Un artículo solo">
            <BuscarArticulo muestras={muestrasDe(b, ["ARG-10", "EPP-GUA-NIT-09", "ROD-6205-2RS", "TUH-M08"])} onElegir={({ articulo }) => ir(`/contar?articulo=${articulo.id}`)} placeholder="Buscar o escanear" />
          </Panel>
        </div>
        <Panel titulo="Otra parte del pañol">
          <div role="tablist" aria-label="Estantería" className="grid grid-cols-6 gap-1.5 lg:grid-cols-12">
            {ESTANTES.map((e) => (
              <button key={e.id} type="button" role="tab" aria-selected={e.id === estante} aria-label={`${e.id}: ${e.guarda}`} onClick={() => setEstante(e.id)} className={cn("h-11 rounded-lg border font-mono text-lg font-semibold transition-colors", e.id === estante ? "border-tinta bg-tinta text-white" : "border-linea-fuerte hover:bg-fondo")}>
                {e.id}
              </button>
            ))}
          </div>
          <p className="mt-4 mb-2 font-medium">{ESTANTES.find((e) => e.id === estante)!.guarda}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {visible.map((p) => (
              <li key={p.id}>
                <BotonEnlace href={`/contar?parte=${p.id}`} className="h-auto w-full justify-between py-2.5 text-left whitespace-normal">
                  <span className="text-[15px]">
                    {p.nombre.includes(", ") ? cap(p.nombre.split(", ")[1]) : p.nombre}
                    <span className="block text-sm font-normal text-piedra">{plural(p.articulos, "artículo", "artículos")}</span>
                  </span>
                  <span className={cn("text-sm font-normal", p.ultimo ? "text-piedra" : "text-ambar")}>{p.ultimo ? `Se contó el ${fechaCorta(p.ultimo)}` : "Sin contar"}</span>
                </BotonEnlace>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

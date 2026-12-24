import { PackagePlus, Printer } from "lucide-react";
import { useMemo } from "react";
import { EstadoArticulo, Existencia, Ficha } from "@/components/stock/articulo";
import { Pared, Plano, avisoDe, porLugar } from "@/components/stock/cajonera";
import { accionesDe } from "@/components/stock/hallazgo";
import { Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Busqueda } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { ESTANTES } from "@/lib/demo/maestros";
import { filtrar, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { hace } from "@/lib/fechas";
import { plural } from "@/lib/formato";
import { buscarArticulos, nombreUbicacion, parteDe, partesDelPanol } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";

export default function Estantes({ id }: { id?: string }) {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const q = consulta.get("q") ?? "";
  const hay = useMemo(() => porLugar(b), [b]);
  const coinciden = useMemo(() => {
    if (!q.trim()) return undefined;
    const hallados = new Set(buscarArticulos(b, q));
    return new Set([...hay].filter(([, l]) => l.some((a) => hallados.has(a))).map(([u]) => u));
  }, [b, q, hay]);
  if (!puedo("articulos")) return <SinPermiso quien={quienes(b, "articulos", "V")} />;
  const estante = ESTANTES.find((e) => e.id === id?.toUpperCase());
  if (id && !estante)
    return (
      <Panel>
        <Vacio titulo={`No hay una estantería ${id}`} accion={<BotonEnlace href="/estantes">Ver todas</BotonEnlace>} />
      </Panel>
    );
  const con = (e: string) => (q ? `/estantes/${e}?q=${encodeURIComponent(q)}` : `/estantes/${e}`);
  const buscador = <Busqueda valor={q} onCambio={(v) => filtrar({ q: v })} placeholder="En qué cajón está: allen 6, ruleman, guante" className="max-w-xl" />;
  if (!estante)
    return (
      <>
        <Titulo detalle="El pañol visto de frente. Cada cuadradito es un cajón o un lugar.">Estanterías</Titulo>
        <div className="mb-5">{buscador}</div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {ESTANTES.map((e) => {
            const lugares = b.ubicaciones.por("estante", e.id);
            const n = coinciden ? lugares.filter((u) => coinciden.has(u.id)).length : 0;
            const libres = lugares.filter((u) => !hay.has(u.id)).length;
            const rojos = lugares.filter((u) => avisoDe(hay.get(u.id)) === "rojo").length;
            const bajos = lugares.filter((u) => avisoDe(hay.get(u.id)) === "bajo").length;
            return (
              <li key={e.id} className={cn(coinciden && !n && "opacity-45")}>
                <Enlace href={con(e.id)} className="block rounded-xl border border-linea bg-hoja p-4 transition-colors hover:border-linea-fuerte">
                  <span className="mb-3 flex items-baseline gap-2.5">
                    <span className="font-mono text-2xl leading-none font-semibold">{e.id}</span>
                    <span className="min-w-0 leading-snug font-medium">{e.guarda}</span>
                  </span>
                  <Plano lugares={lugares} columnas={e.columnas} hay={hay} coinciden={coinciden} />
                  <span className="mt-3 block text-sm text-piedra">
                    {coinciden ? (n ? plural(n, "lugar coincide", "lugares coinciden") : "Nada coincide") : `${plural(lugares.length - libres, "lugar ocupado", "lugares ocupados")}, ${plural(libres, "libre", "libres")}`}
                    {!coinciden && bajos > 0 && <span className="font-medium text-ambar">. {bajos} bajo el mínimo</span>}
                    {!coinciden && rojos > 0 && <span className="font-medium text-rojo">. {rojos} en rojo</span>}
                  </span>
                </Enlace>
              </li>
            );
          })}
        </ul>
      </>
    );
  const lugares = b.ubicaciones.por("estante", estante.id);
  const elegido = consulta.get("lugar") ?? undefined;
  return (
    <>
      <Titulo atras={{ a: q ? `/estantes?q=${encodeURIComponent(q)}` : "/estantes", texto: "Todas las estanterías" }} detalle={estante.guarda}>
        {estante.tipo === "rack" ? "Rack" : estante.tipo === "jaula" ? "Jaula" : estante.tipo === "piso" ? "Piso" : "Estantería"} {estante.id}
      </Titulo>
      <div className="mb-4 grid gap-3">
        {buscador}
        <nav aria-label="Otras estanterías" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:px-0">
          {ESTANTES.map((e) => (
            <Enlace key={e.id} href={con(e.id)} reemplazar title={e.guarda} aria-current={e.id === estante.id ? "page" : undefined} className={cn("grid size-10 shrink-0 place-items-center rounded-lg border font-mono font-semibold", e.id === estante.id ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-hoja hover:bg-fondo")}>
              {e.id}
            </Enlace>
          ))}
        </nav>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Pared lugares={lugares} columnas={estante.columnas} hay={hay} coinciden={coinciden} elegido={elegido} onElegir={(u) => filtrar({ lugar: u === elegido ? undefined : u })} />
        {elegido && b.ubicaciones.get(elegido) ? (
          <Lugar id={elegido} hay={hay} />
        ) : (
          <Panel>
            <p className="text-[15px] text-piedra">Tocá {estante.tipo === "cajon" ? "un cajón" : "un lugar"} para ver qué guarda y cuánto queda.</p>
            <ul className="mt-3 grid gap-2 text-sm text-piedra">
              <li className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#d99a14]" aria-hidden /> Queda menos que el mínimo
              </li>
              <li className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-rojo" aria-hidden /> Salió más de lo que figuraba
              </li>
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}

function Lugar({ id, hay }: { id: string; hay: ReturnType<typeof porLugar> }) {
  const { b, hoy, puedo } = useStock();
  const lista = hay.get(id) ?? [];
  const u = b.ubicaciones.de(id);
  const parte = partesDelPanol(b).find((p) => p.id === parteDe(u));
  const acciones = accionesDe(b, puedo, { tipo: "ubicacion", id, titulo: id, detalle: "", ruta: "" }).filter((x) => x.ruta);
  const una = lista.length === 1 ? lista[0] : undefined;
  return (
    <Panel titulo={<span className="font-mono text-lg">{id}</span>} accion={<span className="text-sm text-piedra">{nombreUbicacion(b, id)}</span>}>
      {lista.length ? (
        <ul className="grid gap-4">
          {lista.map((a) => (
            <li key={a.id}>
              <Ficha a={a} />
              <p className="mt-2 flex items-center gap-3">
                <Existencia a={a} className="text-xl" /> <EstadoArticulo a={a} />
              </p>
              {a.ubicacionId !== id && <p className="mt-1 text-sm text-piedra">Está de paso: se guarda en {a.ubicacionId}.</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[15px]">Está libre.</p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {una && puedo("entregas", "O") && accionesDe(b, puedo, { tipo: "articulo", id: una.id, titulo: "", detalle: "", ruta: "" }).filter((x) => x.ruta.startsWith("/entregar") || x.ruta.startsWith("/prestamos")).map((x) => (
          <BotonEnlace key={x.ruta} href={x.ruta} Icono={x.Icono} tono="principal">
            {x.texto}
          </BotonEnlace>
        ))}
        {acciones.map((x) => (
          <BotonEnlace key={x.ruta} href={x.ruta} Icono={x.Icono}>
            {x.texto}
          </BotonEnlace>
        ))}
        {!lista.length && puedo("articulos", "O") && (
          <BotonEnlace href={`/articulos/nuevo?lugar=${id}`} Icono={PackagePlus}>
            Crear un artículo acá
          </BotonEnlace>
        )}
        {puedo("articulos", "O") && (
          <BotonEnlace href={`/etiquetas?lugares=${id}`} Icono={Printer} tono="suave">
            Etiqueta del lugar
          </BotonEnlace>
        )}
      </div>
      {parte?.ultimo && !!lista.length && <p className="mt-4 text-sm text-piedra">Esta columna se contó {hace(parte.ultimo, hoy)}.</p>}
    </Panel>
  );
}

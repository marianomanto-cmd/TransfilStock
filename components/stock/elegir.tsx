import { type ReactNode, useDeferredValue, useMemo, useState } from "react";
import { Busqueda, Campo, Opciones, Selector } from "@/components/ui/campos";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto } from "@/lib/fechas";
import type { Base } from "@/lib/motor";
import { ESTANTES } from "@/lib/demo/maestros";
import { abrirCodigo, activos, buscarArticulos, lugaresLibres, ocsAbiertas } from "@/lib/motor/consultas";
import type { Articulo, Destino, Serie } from "@/lib/motor/tipos";
import { Existencia, Ficha } from "./articulo";
import { BotonEscanear, type Muestra } from "./escaner";

/** El artículo de una etiqueta, un código escrito o el número de serie de una chapita. */
export function articuloDe(b: Base, leido: string): { articulo: Articulo; serie?: Serie } | null {
  const h = abrirCodigo(b, leido);
  if (h?.tipo === "articulo") return { articulo: b.articulos.de(h.id) };
  if (h?.tipo === "serie") {
    const serie = b.series.de(h.id);
    return { articulo: b.articulos.de(serie.articuloId), serie };
  }
  return null;
}
export const muestraDe = (a: Articulo): Muestra => ({ id: a.id, titulo: a.codigo, detalle: a.descripcion });
/** Algunas etiquetas para tocar en la demo, a partir de sus códigos. */
export const muestrasDe = (b: Base, codigos: string[]) => codigos.flatMap((c) => b.articulos.por("codigo", c)[0] ?? []).map(muestraDe);

interface Eleccion {
  articulo: Articulo;
  serie?: Serie;
}
/** Encontrar un artículo escribiendo, con la cámara o con un lector de mano. */
export function BuscarArticulo({ onElegir, muestras, entre, placeholder = "Buscar por nombre, código o medida", titulo = "Escanear un artículo", yaEsta, nada, autoFocus }: { onElegir: (e: Eleccion) => void; muestras: Muestra[]; /** solo estos */ entre?: Articulo[]; placeholder?: string; titulo?: string; yaEsta?: (a: Articulo) => boolean; /** qué ofrecer si no aparece */ nada?: (texto: string) => ReactNode; autoFocus?: boolean }) {
  const { b } = useStock();
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<string>();
  const q = useDeferredValue(texto);
  const hallados = useMemo(() => (q.trim() ? buscarArticulos(b, q, entre) : []), [b, q, entre]);
  const elegir = (e: Eleccion) => {
    setTexto("");
    setAviso(undefined);
    onElegir(e);
  };
  const leer = (t: string) => {
    const e = articuloDe(b, t);
    if (!e || (entre && !entre.includes(e.articulo))) {
      setAviso(e ? `${e.articulo.codigo} no va acá.` : `No hay ningún artículo con «${t}».`);
      return false;
    }
    elegir(e);
    return true;
  };
  return (
    <div>
      <div className="flex gap-2">
        <Busqueda
          valor={texto}
          onCambio={setTexto}
          placeholder={placeholder}
          className="min-w-0 flex-1"
          autoFocus={autoFocus}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const exacto = articuloDe(b, texto);
            const lista = buscarArticulos(b, texto, entre);
            if (exacto) elegir(exacto);
            else if (texto.trim() && lista.length) elegir({ articulo: lista[0] });
          }}
        />
        <BotonEscanear alLeer={leer} muestras={muestras} titulo={titulo} compacto aviso={aviso && <p className="text-[15px] text-rojo">{aviso}</p>} />
      </div>
      {q.trim() && (
        <div className="mt-2 overflow-hidden rounded-xl border border-linea bg-hoja">
          {hallados.length ? (
            <ul className="divide-y divide-linea">
              {hallados.slice(0, 8).map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => elegir({ articulo: a })} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-fondo">
                    <Ficha a={a} ruta={false} />
                    <span className="shrink-0 text-right text-[15px]">
                      <Existencia a={a} />
                      {yaEsta?.(a) && <span className="block text-sm text-piedra">Ya está</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-4 text-[15px] text-piedra">{nada?.(q) ?? `Nada coincide con «${q}». Probá con menos palabras o con la medida.`}</div>
          )}
          {hallados.length > 8 && <p className="border-t border-linea px-4 py-2 text-sm text-piedra">Hay {hallados.length - 8} más. Agregá una medida para achicar la lista.</p>}
        </div>
      )}
    </div>
  );
}

/** Van al final de la lista: casi siempre retira alguien del taller. */
const OFICINA = ["Pañol", "Administración", "Dirección"];
export function ElegirPersona({ valor, onCambio, nombre = "Quién retira", ayuda }: { valor: string; onCambio: (id: string) => void; nombre?: string; ayuda?: string }) {
  const { b } = useStock();
  const personas = b.personas.todas();
  const sectores = [...new Set(personas.map((p) => p.sector))].sort((x, y) => Number(OFICINA.includes(x)) - Number(OFICINA.includes(y)));
  return (
    <Campo nombre={nombre} ayuda={ayuda}>
      {(id) => (
        <Selector id={id} value={valor} onChange={(e) => onCambio(e.target.value)}>
          <option value="" disabled>
            Elegir una persona
          </option>
          {sectores.map((s) => (
            <optgroup key={s} label={s}>
              {personas
                .filter((p) => p.sector === s)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
            </optgroup>
          ))}
        </Selector>
      )}
    </Campo>
  );
}

const TIPOS = { oc: "Una OC", sector: "Un sector", persona: "Una persona" } as const;
/** A qué se carga el consumo: una OC y su máquina, un sector del taller o una persona. */
export function ElegirDestino({ valor, onCambio, tipos = ["oc", "sector", "persona"], tipoInicial = "oc", conMaquina = true }: { valor: Destino | null; onCambio: (d: Destino | null) => void; tipos?: Destino["tipo"][]; tipoInicial?: Destino["tipo"]; conMaquina?: boolean }) {
  const { b } = useStock();
  const [tipo, setTipo] = useState<Destino["tipo"]>(valor?.tipo ?? tipoInicial);
  // Con la OC elegida, las demás se esconden: lo que sigue queda a mano.
  const [todas, setTodas] = useState(false);
  const visible = valor?.tipo ?? tipo;
  const oc = visible === "oc" ? b.ocs.get(valor?.id) : undefined;
  return (
    <div className="@container grid gap-4">
      {tipos.length > 1 && (
        <Opciones
          nombre="A dónde va"
          valor={visible}
          opciones={tipos.map((t) => ({ id: t, nombre: TIPOS[t] }))}
          onCambio={(t) => {
            setTipo(t);
            onCambio(null);
          }}
        />
      )}
      {visible === "oc" && (
        <ul className={cn("grid gap-2", (!oc || todas) && "@lg:grid-cols-2")}>
          {(oc && !todas ? [oc] : ocsAbiertas(b)).map((o) => {
            const elegida = o.id === valor?.id;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  aria-pressed={elegida}
                  onClick={() => {
                    setTodas(elegida && !todas);
                    if (!elegida) onCambio({ tipo: "oc", id: o.id, maquina: o.maquinas.length === 1 ? o.maquinas[0] : undefined });
                  }}
                  className={cn("h-full w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors", elegida ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-hoja hover:bg-fondo")}
                >
                  <span className="font-semibold">OC {o.id}</span>
                  <span className={cn("mt-0.5 block text-sm leading-snug", elegida ? "text-white/80" : "text-piedra")}>
                    {o.trabajo}. {o.cliente}, sale el {diaCorto(o.entrega)}
                  </span>
                </button>
              </li>
            );
          })}
          {oc && !todas && (
            <li>
              <button type="button" onClick={() => setTodas(true)} className="h-9 text-[15px] text-piedra underline underline-offset-3 hover:text-tinta">
                Elegir otra OC
              </button>
            </li>
          )}
        </ul>
      )}
      {oc && conMaquina && oc.maquinas.length > 1 && (
        <div>
          <p className="mb-2 text-[15px] font-medium">Para cuál máquina</p>
          <Opciones nombre="Máquina" valor={valor?.maquina ?? ""} opciones={[...oc.maquinas.map((m) => ({ id: m, nombre: m })), { id: "", nombre: "Para todas" }]} onCambio={(m) => onCambio({ tipo: "oc", id: oc.id, maquina: m || undefined })} />
        </div>
      )}
      {visible === "sector" && <Opciones nombre="Sector" valor={valor?.id} opciones={b.sectores.todas().map((s) => ({ id: s.id, nombre: s.nombre }))} onCambio={(id) => onCambio({ tipo: "sector", id })} />}
      {visible === "persona" && <ElegirPersona nombre="Para quién" valor={valor?.id ?? ""} onCambio={(id) => onCambio({ tipo: "persona", id })} />}
    </div>
  );
}

/** Los números de serie que hay para entregar, para marcar cuáles salen. */
export function ElegirSeries({ articulo, valor, onCambio, estado = "stock", entre }: { articulo: Articulo; valor: string[]; onCambio: (ids: string[]) => void; estado?: Serie["estado"]; entre?: (s: Serie) => boolean }) {
  const { b } = useStock();
  const series = b.series.por("articuloId", articulo.id).filter((s) => s.estado === estado && (!entre || entre(s)));
  if (!series.length) return <p className="text-sm text-piedra">No hay ninguno con número de serie para elegir.</p>;
  return (
    <div role="group" aria-label={`Series de ${articulo.codigo}`} className="flex flex-wrap gap-2">
      {series.map((s) => {
        const si = valor.includes(s.id);
        return (
          <button key={s.id} type="button" aria-pressed={si} onClick={() => onCambio(si ? valor.filter((x) => x !== s.id) : [...valor, s.id])} className={cn("min-h-11 rounded-lg border px-3 py-1.5 text-left transition-colors", si ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-hoja hover:bg-fondo")}>
            <span className="block font-mono text-[15px]">{s.numero}</span>
            {s.ubicacionId && <span className={cn("block text-[13px]", si ? "text-white/75" : "text-piedra")}>Está en {s.ubicacionId}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** En qué estantería y en qué cajón se guarda. */
export function ElegirLugar({ valor, onCambio, nombre = "Dónde se guarda" }: { valor: string; onCambio: (id: string) => void; nombre?: string }) {
  const { b } = useStock();
  const letra = b.ubicaciones.get(valor)?.estante ?? "A";
  const { libres, guarda } = useMemo(() => ({ libres: new Set(lugaresLibres(b).map((u) => u.id)), guarda: new Map(activos(b).map((a) => [a.ubicacionId, a.codigo])) }), [b]);
  const lugares = b.ubicaciones.por("estante", letra);
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-medium">{nombre}</legend>
      <div className="grid gap-2 min-[420px]:grid-cols-[1.2fr_1fr]">
        <Selector aria-label="Estantería" value={letra} onChange={(e) => onCambio((b.ubicaciones.por("estante", e.target.value).find((u) => libres.has(u.id)) ?? b.ubicaciones.por("estante", e.target.value)[0]).id)}>
          {ESTANTES.map((e) => (
            <option key={e.id} value={e.id}>
              {e.id}: {e.guarda.toLowerCase()}
            </option>
          ))}
        </Selector>
        <Selector aria-label="Lugar" value={valor} onChange={(e) => onCambio(e.target.value)}>
          {lugares.map((u) => (
            <option key={u.id} value={u.id}>
              {u.id}
              {libres.has(u.id) ? ", libre" : guarda.has(u.id) ? `, con ${guarda.get(u.id)}` : ", ocupado"}
            </option>
          ))}
        </Selector>
      </div>
    </fieldset>
  );
}

import { Figura } from "./figura";
import { cn } from "@/lib/estilo";
import { cantidad as cant } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { activos } from "@/lib/motor/consultas";
import type { Articulo, Ubicacion } from "@/lib/motor/tipos";

/** Qué hay en cada lugar: lo que se guarda ahí y lo que quedó de paso. */
export function porLugar(b: Base): Map<string, Articulo[]> {
  const r = new Map<string, Articulo[]>();
  const poner = (id: string, a: Articulo) => {
    const l = r.get(id);
    if (!l) r.set(id, [a]);
    else if (!l.includes(a)) l.push(a);
  };
  for (const a of activos(b)) poner(a.ubicacionId, a);
  for (const e of b.existencias.todas()) {
    const a = e.cantidad ? b.articulos.de(e.articuloId) : undefined;
    if (a && a.estado !== "unido") poner(e.ubicacionId, a);
  }
  return r;
}
export type Aviso = "rojo" | "bajo" | undefined;
export const avisoDe = (lista: Articulo[] = []): Aviso => (lista.some((a) => a.existencia < 0) ? "rojo" : lista.some((a) => a.minimo > 0 && a.existencia <= a.minimo) ? "bajo" : undefined);

/** El plano chico de una estantería: un cuadradito por lugar. */
export function Plano({ lugares, columnas, hay, coinciden }: { lugares: Ubicacion[]; columnas: number; hay: Map<string, Articulo[]>; coinciden?: Set<string> }) {
  const niveles = lugares.length / columnas;
  return (
    <div className="cajonera grid h-28 grid-flow-col gap-[3px] rounded-lg p-1.5" style={{ gridTemplateRows: `repeat(${niveles}, minmax(0, 1fr))`, gridAutoColumns: "minmax(0, 1fr)" }} aria-hidden>
      {lugares.map((u) => {
        const lista = hay.get(u.id);
        const aviso = avisoDe(lista);
        const si = coinciden?.has(u.id);
        return <span key={u.id} className={cn("rounded-[2px]", coinciden ? (si ? "bg-naranja" : lista ? "bg-white/25" : "bg-white/10") : aviso === "rojo" ? "bg-[#e2574c]" : aviso === "bajo" ? "bg-[#f0b429]" : lista ? "bg-[#ece6e0]" : "bg-white/15")} />;
      })}
    </div>
  );
}

/** La estantería de frente. Cada cajón muestra qué guarda y cuánto queda. */
export function Pared({ lugares, columnas, hay, coinciden, elegido, onElegir }: { lugares: Ubicacion[]; columnas: number; hay: Map<string, Articulo[]>; coinciden?: Set<string>; elegido?: string; onElegir: (id: string) => void }) {
  const niveles = lugares.length / columnas;
  return (
    <div className="cajonera p-1.5 md:p-2.5">
      <div className="grid grid-flow-col gap-1 md:gap-1.5" style={{ gridTemplateRows: `repeat(${niveles}, auto)`, gridAutoColumns: "minmax(0, 1fr)" }}>
        {lugares.map((u) => {
          const lista = hay.get(u.id) ?? [];
          const a = lista[0];
          const aviso = avisoDe(lista);
          const apagado = coinciden && !coinciden.has(u.id);
          return (
            <button
              key={u.id}
              type="button"
              id={u.id}
              aria-pressed={u.id === elegido}
              aria-label={`${u.id}: ${a ? lista.map((x) => `${x.descripcion}, ${cant(x.existencia, x.unidad)}`).join("; ") : "libre"}`}
              onClick={() => onElegir(u.id)}
              className={cn(
                "@container relative flex min-h-12 items-center justify-center md:min-h-23",
                a ? "cajon cajon-abre" : "rounded-[5px] border border-dashed border-white/25 text-white/45 hover:border-white/60 hover:text-white",
                u.id === elegido && "z-2 outline-3 outline-offset-1 outline-naranja",
                apagado && "opacity-30",
              )}
            >
              {a ? (
                <span className="flex w-full min-w-0 flex-col items-center gap-1 p-1 @[84px]:px-1.5 @[170px]:flex-row @[170px]:gap-3 @[170px]:px-3">
                  <Figura familia={a.familia} rubro={a.rubro} lado={30} />
                  <span className="etiqueta hidden w-full min-w-0 px-1.5 py-1 text-left leading-tight @[84px]:block">
                    <span className="block font-mono text-[11px] font-medium tracking-[-0.05em] break-words @[170px]:text-[13px]">{a.codigo}</span>
                    <span className="mt-0.5 hidden text-[12px] text-piedra @[250px]:block">{a.descripcion}</span>
                    <span className="mt-0.5 flex justify-between text-[11.5px] text-piedra">
                      <span className={cn("tabular-nums", a.existencia < 0 && "font-semibold text-rojo")}>{cant(a.existencia, a.unidad)}</span>
                      {lista.length > 1 && <span>+{lista.length - 1}</span>}
                    </span>
                  </span>
                </span>
              ) : (
                <span className="font-mono text-[11px] tracking-[-0.05em]">
                  <span className="hidden @[84px]:inline">{u.id}</span>
                </span>
              )}
              {aviso && <span className={cn("absolute top-1 right-1 size-2.5 rounded-full ring-2 ring-[#f6f2ee]", aviso === "rojo" ? "bg-rojo" : "bg-[#d99a14]")} aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

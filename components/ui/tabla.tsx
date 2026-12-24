import { ArrowDown, ArrowUp, Download } from "lucide-react";
import { type MouseEvent, type ReactNode, useState } from "react";
import { bajarPlanilla } from "@/lib/csv";
import { ir } from "@/lib/estado/ruta";
import { cn } from "@/lib/estilo";
import { numero } from "@/lib/formato";
import { Boton } from "./boton";
import { Enlace } from "./enlace";

type Valor = string | number | null | undefined;
export interface Columna<F> {
  titulo: string;
  celda: (f: F) => ReactNode;
  /** con esto se puede ordenar y sale en la planilla */
  valor?: (f: F) => Valor;
  /** cómo sale en la planilla, si no es igual al valor */
  planilla?: (f: F) => Valor;
  /** no se muestra: solo sale en la planilla */
  soloPlanilla?: boolean;
  /** solo en la tarjeta del celular */
  soloMovil?: boolean;
  numero?: boolean;
  className?: string;
  /** en el celular cada fila es una tarjeta: dónde va este dato */
  movil?: "titulo" | "detalle" | "extremo" | "dato" | "pie" | "no";
  /** nada en el celular si el dato no dice nada */
  siHay?: (f: F) => boolean;
}

const TANDA = 60;

export function Tabla<F extends object>({ filas, columnas: todas, clave, ruta, orden: inicial, planilla, vacio, pie, className }: { filas: F[]; columnas: Columna<F>[]; clave: (f: F) => string; ruta?: (f: F) => string | undefined; /** columna y sentido con que arranca */ orden?: [titulo: string, sentido: 1 | -1]; /** nombre del archivo para bajar */ planilla?: string; vacio?: ReactNode; pie?: ReactNode; className?: string }) {
  const [orden, setOrden] = useState(inicial);
  const [hasta, setHasta] = useState(TANDA);
  const columnas = todas.filter((c) => !c.soloPlanilla && !c.soloMovil);
  const enTarjeta = todas.filter((c) => !c.soloPlanilla);
  const por = orden && columnas.find((c) => c.titulo === orden[0]);
  const ordenadas = por?.valor ? [...filas].sort((x, y) => comparar(por.valor!(x), por.valor!(y)) * orden![1]) : filas;
  const visibles = ordenadas.slice(0, hasta);
  if (!filas.length) return <>{vacio}</>;
  const abrir = (f: F) => (e: MouseEvent) => {
    const r = ruta?.(f);
    if (r && !(e.target as Element).closest("a,button,input,label,select") && !getSelection()?.toString()) ir(r);
  };
  const en = (d: Columna<F>["movil"]) => enTarjeta.filter((c) => (c.movil ?? "dato") === d);
  return (
    <div className={className}>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-[15px]">
          <thead>
            <tr className="border-b border-linea text-sm text-piedra">
              {columnas.map((c) => {
                const activa = orden?.[0] === c.titulo;
                return (
                  <th key={c.titulo} scope="col" aria-sort={activa ? (orden![1] > 0 ? "ascending" : "descending") : undefined} className={cn("h-10 px-3 font-medium whitespace-nowrap first:pl-5 last:pr-5", c.numero && "text-right")}>
                    {c.valor ? (
                      <button type="button" onClick={() => setOrden([c.titulo, activa ? (orden![1] === 1 ? -1 : 1) : c.numero ? -1 : 1])} className={cn("inline-flex items-center gap-1 rounded hover:text-tinta", activa && "text-tinta")}>
                        {c.titulo}
                        {activa && (orden![1] > 0 ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />)}
                      </button>
                    ) : (
                      c.titulo
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibles.map((f) => (
              <tr key={clave(f)} onClick={abrir(f)} className={cn("border-b border-linea last:border-0", ruta?.(f) && "cursor-pointer hover:bg-fondo/70")}>
                {columnas.map((c) => (
                  <td key={c.titulo} className={cn("px-3 py-2.5 align-middle first:pl-5 last:pr-5", c.numero && "text-right whitespace-nowrap tabular-nums", c.className)}>
                    {c.celda(f)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {pie && <tfoot className="border-t-2 border-linea-fuerte font-semibold tabular-nums">{pie}</tfoot>}
        </table>
      </div>
      <ul className="divide-y divide-linea md:hidden">
        {visibles.map((f) => {
          const van = (d: Columna<F>["movil"]) => en(d).filter((c) => !c.siHay || c.siHay(f));
          const datos = van("dato");
          return (
            <li key={clave(f)} onClick={abrir(f)} className={cn("px-4 py-3.5", ruta?.(f) && "cursor-pointer active:bg-fondo")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">{en("titulo").map((c) => <div key={c.titulo}>{c.celda(f)}</div>)}</div>
                <div className="shrink-0 text-right">{van("extremo").map((c) => <div key={c.titulo}>{c.celda(f)}</div>)}</div>
              </div>
              {van("detalle").map((c) => <div key={c.titulo} className="mt-1 text-[15px] text-piedra">{c.celda(f)}</div>)}
              {!!datos.length && (
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                  {datos.map((c) => (
                    <div key={c.titulo} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
                      <dt className="text-piedra">{c.titulo}</dt>
                      <dd className="ml-auto text-right tabular-nums">{c.celda(f)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {van("pie").map((c) => <div key={c.titulo} className="mt-3">{c.celda(f)}</div>)}
            </li>
          );
        })}
      </ul>
      {(ordenadas.length > hasta || planilla) && (
        <div className="no-imprimir flex flex-wrap items-center justify-between gap-2 border-t border-linea px-4 py-2.5 md:px-5">
          <p className="text-sm text-piedra">
            {ordenadas.length > hasta ? `${numero(hasta)} de ${numero(ordenadas.length)}` : `${numero(ordenadas.length)} en total`}
            {ordenadas.length > hasta && (
              <button type="button" onClick={() => setHasta(hasta + TANDA * 3)} className="ml-3 font-medium text-tinta underline underline-offset-3">
                Mostrar más
              </button>
            )}
          </p>
          {planilla && (
            <Boton tam="sm" tono="suave" Icono={Download} onClick={() => { const cs = todas.filter((c) => !c.soloMovil && (c.planilla || c.valor)); bajarPlanilla(planilla, cs.map((c) => c.titulo), ordenadas.map((f) => cs.map((c) => (c.planilla ?? c.valor)!(f)))); }}>
              Bajar planilla
            </Boton>
          )}
        </div>
      )}
    </div>
  );
}

function comparar(a: Valor, b: Valor) {
  if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1;
  return typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "es", { numeric: true });
}

/** El enlace que lleva al detalle desde la primera columna. */
export function Principal({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Enlace href={href} className={cn("font-medium underline-offset-3 hover:underline", className)}>
      {children}
    </Enlace>
  );
}

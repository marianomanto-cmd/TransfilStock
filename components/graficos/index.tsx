import { type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useId, useState } from "react";
import { cn } from "@/lib/estilo";
import { porcentaje } from "@/lib/formato";
import { Enlace } from "@/components/ui/enlace";

/** Colores por concepto, siempre los mismos. Verificados para daltonismo y contraste. */
export const COLOR = { naranja: "#d9702a", azul: "#1f6f9a", oro: "#af8a12", violeta: "#7a4fa0", verde: "#2c8c6a" } as const;

export interface Parte {
  id: string;
  nombre: string;
  valor: number;
  color: string;
}
/** Cómo se reparte un total. La lista de abajo es la referencia y también la tabla. */
export function BarraApilada({ partes, texto, elegida, onElegir }: { partes: Parte[]; texto: (n: number) => string; elegida?: string; onElegir?: (id: string) => void }) {
  const total = partes.reduce((s, p) => s + Math.max(0, p.valor), 0) || 1;
  const [encima, setEncima] = useState<string>();
  return (
    <div>
      <div className="flex h-6 gap-0.5" aria-hidden>
        {partes
          .filter((p) => p.valor > 0)
          .map((p) => (
            <div
              key={p.id}
              title={`${p.nombre}: ${texto(p.valor)}`}
              onPointerEnter={() => setEncima(p.id)}
              onPointerLeave={() => setEncima(undefined)}
              onClick={() => onElegir?.(p.id)}
              style={{ flexGrow: p.valor, background: p.color }}
              className={cn("min-w-1 basis-0 transition-opacity first:rounded-l last:rounded-r", onElegir && "cursor-pointer", encima && encima !== p.id && "opacity-35")}
            />
          ))}
      </div>
      <ul className="mt-3">
        {partes.map((p) => {
          const fila = (
            <>
              <span className="size-3 shrink-0 rounded-[3px]" style={{ background: p.color }} aria-hidden />
              <span className="min-w-0 flex-1 text-left">{p.nombre}</span>
              <span className="font-medium tabular-nums">{texto(p.valor)}</span>
              <span className="w-16 text-right text-sm text-piedra tabular-nums">{porcentaje(Math.max(0, p.valor) / total)}</span>
            </>
          );
          const clase = "flex w-full items-center gap-3 rounded-md px-2 py-2 text-[15px]";
          return (
            <li key={p.id} onPointerEnter={() => setEncima(p.id)} onPointerLeave={() => setEncima(undefined)}>
              {onElegir ? (
                <button type="button" aria-pressed={p.id === elegida} onClick={() => onElegir(p.id)} className={cn(clase, "hover:bg-fondo", p.id === elegida && "bg-fondo")}>
                  {fila}
                </button>
              ) : (
                <div className={clase}>{fila}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface Barra {
  id: string;
  nombre: ReactNode;
  valor: number;
  /** la parte rayada: provisoria, sin factura */
  parcial?: number;
  ruta?: string;
  ayuda?: string;
}
/** Una medida contra la más grande. La parte rayada es la que todavía puede cambiar. */
export function BarraFina({ valor, parcial = 0, tope, className }: { valor: number; parcial?: number; tope: number; className?: string }) {
  const raya = useId();
  const pct = (n: number) => `${(Math.max(0, n) / (tope || 1)) * 100}%`;
  return (
    <svg className={cn("block h-2.5 w-full", className)} aria-hidden>
      <defs>
        <pattern id={raya} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#fff" />
          <rect width="3.5" height="6" fill={COLOR.naranja} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" rx="3" fill="#eeebe8" />
      <rect width={pct(valor)} height="100%" rx="3" fill={COLOR.naranja} />
      {parcial > 0 && <rect x={pct(valor - parcial)} width={pct(parcial)} height="100%" rx="3" fill={`url(#${raya})`} stroke={COLOR.naranja} strokeWidth="1" />}
    </svg>
  );
}
/** Un ranking: una sola medida, un solo color, ordenado. */
export function Barras({ barras, texto, max, className }: { barras: Barra[]; texto: (n: number) => string; max?: number; className?: string }) {
  const tope = max ?? Math.max(1, ...barras.map((x) => x.valor));
  return (
    <ul className={cn("grid gap-0.5", className)}>
      {barras.map((x) => {
        const adentro = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-[15px]">
              <span className="min-w-0 truncate">{x.nombre}</span>
              <span className="shrink-0 font-medium tabular-nums">{texto(x.valor)}</span>
            </span>
            <BarraFina valor={x.valor} parcial={x.parcial} tope={tope} className="mt-1.5" />
          </>
        );
        return (
          <li key={x.id}>
            {x.ruta ? (
              <Enlace href={x.ruta} title={x.ayuda} className="block rounded-md px-2 py-2 hover:bg-fondo">
                {adentro}
              </Enlace>
            ) : (
              <div title={x.ayuda} className="px-2 py-2">
                {adentro}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export interface Serie {
  id: string;
  nombre: string;
  color: string;
  valores: number[];
}
/** Un valor en el tiempo, apilado por grupo. Con el puntero o las flechas se lee cada fecha. */
export function Area({ fechas, series, texto, corto, etiqueta, alto = 220 }: { fechas: string[]; series: Serie[]; texto: (n: number) => string; corto: (n: number) => string; etiqueta: (f: string) => string; alto?: number }) {
  const [i, setI] = useState<number>();
  // Se dibuja al ancho que tiene: en el celular los números se leen igual que en la compu.
  const [ANCHO, setAncho] = useState(720);
  const medir = useCallback((el: SVGSVGElement | null) => {
    if (!el) return;
    const o = new ResizeObserver(([x]) => x.contentRect.width && setAncho(Math.round(x.contentRect.width)));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const B = { izq: 64, der: 12, arr: 12, aba: 26 };
  const n = fechas.length;
  const totales = fechas.map((_, k) => series.reduce((s, x) => s + x.valores[k], 0));
  const tope = linda(Math.max(...totales, 1));
  const x = (k: number) => B.izq + (k / Math.max(1, n - 1)) * (ANCHO - B.izq - B.der);
  const y = (v: number) => alto - B.aba - (v / tope) * (alto - B.arr - B.aba);
  const capas = series.map((s, j) => {
    const base = fechas.map((_, k) => series.slice(0, j).reduce((a, z) => a + z.valores[k], 0));
    const arriba = base.map((v, k) => v + s.valores[k]);
    const ida = arriba.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join("");
    const vuelta = base.map((_, k) => `L${x(n - 1 - k).toFixed(1)} ${y(base[n - 1 - k]).toFixed(1)}`).join("");
    return { s, linea: ida, area: `${ida}${vuelta}Z`, arriba };
  });
  const mover = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * ANCHO;
    setI(Math.max(0, Math.min(n - 1, Math.round(((px - B.izq) / (ANCHO - B.izq - B.der)) * (n - 1)))));
  };
  const tecla = (e: KeyboardEvent) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setI(Math.max(0, Math.min(n - 1, (i ?? n - 1) + d)));
  };
  const cada = Math.ceil(n / Math.max(2, Math.min(7, Math.floor(ANCHO / 95))));
  const k = i ?? n - 1;
  return (
    <figure className="m-0">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-[15px]">
        <span className="text-piedra">{i == null ? "Hoy" : etiqueta(fechas[k])}</span>
        <span className="flex flex-wrap gap-x-5 gap-y-1">
          {series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-2">
              <span className="size-3 rounded-[3px]" style={{ background: s.color }} aria-hidden />
              {s.nombre} <span className="font-medium tabular-nums">{texto(s.valores[k])}</span>
            </span>
          ))}
        </span>
      </figcaption>
      <svg ref={medir} viewBox={`0 0 ${ANCHO} ${alto}`} height={alto} className="block w-full touch-pan-y rounded-md text-[13px]" role="img" aria-label={`Valor entre ${etiqueta(fechas[0])} y ${etiqueta(fechas[n - 1])}`} tabIndex={0} onPointerMove={mover} onPointerLeave={() => setI(undefined)} onKeyDown={tecla} onBlur={() => setI(undefined)}>
        {[0, 0.5, 1].map((p) => (
          <g key={p}>
            <line x1={B.izq} x2={ANCHO - B.der} y1={y(tope * p)} y2={y(tope * p)} stroke="#e7e5e4" />
            <text x={B.izq - 8} y={y(tope * p) + 4} textAnchor="end" fill="#69625c">
              {corto(tope * p)}
            </text>
          </g>
        ))}
        {capas.map(({ s, area, linea }) => (
          <g key={s.id}>
            <path d={area} fill={s.color} fillOpacity="0.16" />
            <path d={linea} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />
          </g>
        ))}
        {fechas.map((f, j) =>
          j % cada === 0 || j === n - 1 ? (
            j !== n - 1 && n - 1 - j < cada * 0.6 ? null : (
              <text key={f} x={x(j)} y={alto - 7} textAnchor={j === 0 ? "start" : j === n - 1 ? "end" : "middle"} fill="#69625c">
                {etiqueta(f)}
              </text>
            )
          ) : null,
        )}
        {i != null && (
          <g>
            <line x1={x(i)} x2={x(i)} y1={B.arr} y2={alto - B.aba} stroke="#1c1917" strokeWidth="1" />
            {capas.map(({ s, arriba }) => (
              <circle key={s.id} cx={x(i)} cy={y(arriba[i])} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
    </figure>
  );
}
/** El próximo número redondo hacia arriba. */
function linda(v: number) {
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * p >= v) ?? 10) * p;
}

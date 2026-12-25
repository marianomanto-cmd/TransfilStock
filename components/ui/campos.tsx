import { Check, ChevronDown, Minus, Plus, Search, X } from "lucide-react";
import { type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes, useId, useState } from "react";
import { cn } from "@/lib/estilo";
import { conDecimales } from "@/lib/catalogo";
import { leerNumero, numero, precioEscrito } from "@/lib/formato";
import type { Presentacion } from "@/lib/motor/tipos";

const caja = "w-full rounded-lg border border-linea-fuerte bg-hoja text-base text-tinta placeholder:text-tenue hover:border-[#b3aca6] focus:border-tinta focus:ring-1 focus:ring-tinta focus:outline-none disabled:bg-fondo disabled:text-piedra";

export function Campo({ nombre, ayuda, error, children, className }: { nombre: ReactNode; ayuda?: ReactNode; error?: ReactNode; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">
        {nombre}
      </label>
      {children(id)}
      {error ? <p className="mt-1.5 text-sm text-rojo">{error}</p> : ayuda ? <p className="mt-1.5 text-sm text-piedra">{ayuda}</p> : null}
    </div>
  );
}

export function Entrada({ className, ref, ...p }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input ref={ref} className={cn(caja, "h-11 px-3", className)} {...p} />;
}
/** Un precio en pesos, sin IVA. Adentro se guarda en centavos. */
export function EntradaPrecio({ valor, onCambio, moneda = "$", className, ...p }: { valor: number; onCambio: (centavos: number) => void; moneda?: string; className?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-piedra" aria-hidden>
        {moneda}
      </span>
      <input
        inputMode="decimal"
        autoComplete="off"
        value={texto ?? (valor ? precioEscrito(valor) : "")}
        placeholder="0"
        onFocus={(e) => e.target.select()}
        onBlur={() => setTexto(null)}
        onChange={(e) => {
          setTexto(e.target.value);
          onCambio(Math.max(0, Math.round((leerNumero(e.target.value) ?? 0) * 100)));
        }}
        className={cn(caja, "h-11 pr-3 text-right tabular-nums", moneda.length > 1 ? "pl-12" : "pl-8")}
        {...p}
      />
    </div>
  );
}
export function Area({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={cn(caja, "px-3 py-2.5", className)} {...p} />;
}
export function Selector({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn("relative", className)}>
      <select className={cn(caja, "h-11 appearance-none truncate pr-9 pl-3")} {...p}>
        {children}
      </select>
      <ChevronDown size={17} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-piedra" aria-hidden />
    </div>
  );
}

export function Busqueda({ valor, onCambio, placeholder, className, ...p }: { valor: string; onCambio: (v: string) => void; placeholder: string; className?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <div className={cn("relative", className)}>
      <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-piedra" aria-hidden />
      <input type="search" aria-label={placeholder} value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} className={cn(caja, "h-11 pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden")} {...p} />
      {valor && (
        <button type="button" onClick={() => onCambio("")} aria-label="Borrar la búsqueda" className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-piedra hover:bg-fondo hover:text-tinta">
          <X size={17} aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Casilla({ marcada, onCambio, children, className, ...p }: { marcada: boolean; onCambio: (v: boolean) => void; children?: ReactNode; className?: string; disabled?: boolean; "aria-label"?: string }) {
  return (
    <label className={cn("inline-flex cursor-pointer items-start gap-3 has-disabled:cursor-default has-disabled:opacity-45", className)}>
      <input type="checkbox" className="peer sr-only" checked={marcada} onChange={(e) => onCambio(e.target.checked)} {...p} />
      <span className="grid size-6 shrink-0 place-items-center rounded-md border-2 border-linea-fuerte bg-hoja text-transparent transition-colors peer-checked:border-tinta peer-checked:bg-tinta peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tinta">
        <Check size={16} strokeWidth={3} aria-hidden />
      </span>
      {children && <span className="min-w-0 pt-px">{children}</span>}
    </label>
  );
}

const FLECHAS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
/** Elegir una entre pocas. Con el teclado se entra al grupo con Tab y se cambia con las flechas. */
export function Opciones<V extends string>({ valor, onCambio, opciones, nombre, className }: { valor: V | undefined; onCambio: (v: V) => void; opciones: { id: V; nombre: ReactNode; detalle?: ReactNode }[]; nombre: string; className?: string }) {
  const elegida = opciones.findIndex((o) => o.id === valor);
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!(e.key in FLECHAS)) return;
    e.preventDefault();
    const i = (Math.max(elegida, FLECHAS[e.key] < 0 ? 0 : -1) + FLECHAS[e.key] + opciones.length) % opciones.length;
    onCambio(opciones[i].id);
    (e.currentTarget.children[i] as HTMLElement).focus();
  };
  return (
    <div role="radiogroup" aria-label={nombre} onKeyDown={tecla} className={cn("flex flex-wrap gap-2", className)}>
      {opciones.map((o, i) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === valor}
          tabIndex={i === Math.max(0, elegida) ? 0 : -1}
          onClick={() => onCambio(o.id)}
          className={cn("min-h-11 rounded-lg border px-3.5 py-2 text-left text-[15px] transition-colors", o.id === valor ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-hoja hover:bg-fondo")}
        >
          <span className="font-medium">{o.nombre}</span>
          {o.detalle && <span className={cn("block text-sm", o.id === valor ? "text-white/75" : "text-piedra")}>{o.detalle}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Para cargar una cantidad con el pulgar. Se puede escribir, sumar de a uno o
 * de a una presentación entera (caja, rollo, balde).
 */
export function Paso({ valor, onCambio, unidad, max, presentacion, grande, nombre, vacio }: { valor: number | null; onCambio: (n: number | null) => void; unidad: string; max?: number; presentacion?: Presentacion; grande?: boolean; nombre: string; /** qué mostrar cuando todavía no se cargó */ vacio?: string }) {
  const [texto, setTexto] = useState<string | null>(null);
  const decimales = conDecimales(unidad);
  const poner = (n: number) => {
    setTexto(null);
    onCambio(Math.max(0, max == null ? n : Math.min(max, n)));
  };
  const escribir = (t: string) => {
    setTexto(t);
    const n = leerNumero(t);
    onCambio(n == null || n < 0 ? null : decimales ? n : Math.floor(n));
  };
  const lado = grande ? "size-14" : "size-11";
  const n = valor ?? 0;
  return (
    <div className="inline-flex flex-col items-stretch gap-1.5">
      <div className={cn("inline-flex items-stretch overflow-hidden rounded-xl border border-linea-fuerte bg-hoja focus-within:border-tinta focus-within:ring-1 focus-within:ring-tinta")}>
        <button type="button" aria-label={`Restar a ${nombre}`} disabled={n <= 0} onClick={() => poner(Math.max(0, n - 1))} className={cn("grid place-items-center hover:bg-fondo disabled:text-linea-fuerte", lado)}>
          <Minus size={20} aria-hidden />
        </button>
        <label className={cn("flex flex-1 cursor-text items-center justify-center gap-1 border-x border-linea px-2", grande ? "min-w-28" : "min-w-20")}>
          <span className="sr-only">Cantidad de {nombre}</span>
          <input
            inputMode={decimales ? "decimal" : "numeric"}
            autoComplete="off"
            value={texto ?? (valor == null ? "" : numero(valor).replace("−", "-"))}
            placeholder={vacio ?? "0"}
            onChange={(e) => escribir(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => setTexto(null)}
            style={{ width: `${Math.max(1, (texto ?? (valor == null ? (vacio ?? "0") : numero(valor))).length) + 0.6}ch` }}
            className={cn("max-w-28 bg-transparent text-right font-semibold tabular-nums outline-none placeholder:text-tenue", grande ? "text-2xl" : "text-lg")}
          />
          <span className="text-sm text-piedra">{unidad}</span>
        </label>
        <button type="button" aria-label={`Sumar a ${nombre}`} disabled={max != null && n >= max} onClick={() => poner(n + 1)} className={cn("grid place-items-center hover:bg-fondo disabled:text-linea-fuerte", lado)}>
          <Plus size={20} aria-hidden />
        </button>
      </div>
      {presentacion && (max == null || n + presentacion.contenido <= max) && (
        <button type="button" onClick={() => poner(n + presentacion.contenido)} className="h-8 rounded-md text-sm font-medium text-naranja-texto hover:bg-naranja-claro">
          + 1 {presentacion.nombre} de {numero(presentacion.contenido)}
        </button>
      )}
    </div>
  );
}

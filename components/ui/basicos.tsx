import { ArrowLeft, CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/estilo";
import { conConsulta } from "@/lib/estado/ruta";
import { cantidad as conUnidad } from "@/lib/formato";
import { BotonEnlace } from "./boton";
import { Enlace } from "./enlace";

export type Tono = "ok" | "aviso" | "mal" | "activo" | "neutro";
const FONDO: Record<Tono, string> = {
  ok: "bg-verde-claro text-verde",
  aviso: "bg-ambar-claro text-ambar",
  mal: "bg-rojo-claro text-rojo",
  activo: "bg-naranja-claro text-naranja-texto",
  neutro: "bg-tinta/[0.06] text-[#4a443f]",
};

export function Estado({ tono = "neutro", children, className }: { tono?: Tono; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex h-6 items-center whitespace-nowrap rounded-md px-2 text-[13px] font-medium", FONDO[tono], className)}>{children}</span>;
}

/** El código se puede cortar en los guiones, nunca en el medio de un dato. */
export function Codigo({ children, className }: { children: string; className?: string }) {
  const partes = children.split("-");
  return (
    <span className={cn("font-mono text-[0.94em] font-medium tracking-[-0.03em]", className)}>
      {partes.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <>
              -<wbr />
            </>
          )}
          {p}
        </Fragment>
      ))}
    </span>
  );
}

export function Cantidad({ n, u, className }: { n: number; u: string; className?: string }) {
  return <span className={cn("whitespace-nowrap tabular-nums", n < 0 && "font-semibold text-rojo", className)}>{conUnidad(n, u)}</span>;
}

/** El encabezado de cada pantalla. `atras` aparece en el celular y en los detalles. */
export function Titulo({ children, detalle, atras, acciones, antes }: { children: ReactNode; detalle?: ReactNode; atras?: { a: string; texto: string }; acciones?: ReactNode; antes?: ReactNode }) {
  return (
    <header className="mb-5 md:mb-6">
      {atras && (
        <Enlace href={atras.a} className="-ml-1 mb-2 inline-flex h-8 items-center gap-1.5 rounded-md px-1 text-sm text-piedra hover:text-tinta">
          <ArrowLeft size={16} aria-hidden /> {atras.texto}
        </Enlace>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-start gap-4">
          {antes}
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-semibold tracking-[-0.02em] md:text-[28px]">{children}</h1>
            {detalle && <div className="mt-1.5 max-w-[68ch] text-[15px] leading-relaxed text-piedra">{detalle}</div>}
          </div>
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
    </header>
  );
}

export function Panel({ titulo, accion, children, className, pegado }: { titulo?: ReactNode; accion?: ReactNode; children: ReactNode; className?: string; /** sin margen interno, para listas y tablas */ pegado?: boolean }) {
  return (
    <section className={cn("min-w-0 rounded-xl border border-linea bg-hoja", className)}>
      {(titulo || accion) && (
        <div className={cn("flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 md:px-5", pegado && "border-b border-linea")}>
          <h2 className="text-base font-semibold">{titulo}</h2>
          {accion}
        </div>
      )}
      <div className={cn(!pegado && "px-4 pb-4 md:px-5 md:pb-5", !pegado && !titulo && !accion && "pt-4 md:pt-5")}>{children}</div>
    </section>
  );
}

export function Vacio({ Icono, titulo, children, accion }: { Icono?: LucideIcon; titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icono && <Icono size={30} strokeWidth={1.6} className="mb-3 text-piedra" aria-hidden />}
      <p className="font-medium">{titulo}</p>
      {children && <p className="mt-1 max-w-[46ch] text-[15px] text-piedra">{children}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

const ICONO_AVISO = { ok: CircleCheck, aviso: TriangleAlert, mal: CircleAlert, activo: Info, neutro: Info };
export function Aviso({ tono = "neutro", titulo, children, accion, className }: { tono?: Tono; titulo?: ReactNode; children?: ReactNode; accion?: { texto: string; ruta: string }; className?: string }) {
  const Icono = ICONO_AVISO[tono];
  return (
    <div role={tono === "mal" ? "alert" : undefined} className={cn("flex gap-3 rounded-xl px-4 py-3 text-[15px] leading-relaxed", FONDO[tono], className)}>
      <Icono size={19} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className={cn(titulo && "mt-0.5")}>{children}</div>}
        {accion && (
          <Enlace href={accion.ruta} className="mt-1 inline-block font-semibold underline underline-offset-3">
            {accion.texto}
          </Enlace>
        )}
      </div>
    </div>
  );
}

/** Un dato con su nombre. */
export function Dato({ nombre, children, className }: { nombre: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-sm text-piedra">{nombre}</dt>
      <dd className="mt-0.5 text-[15px] font-medium">{children}</dd>
    </div>
  );
}

/** Vistas de una misma pantalla. Viven en la dirección, así se pueden compartir. */
export function Pestanas({ opciones, actual, campo = "ver", defecto = opciones[0]?.id }: { opciones: { id: string; nombre: string; cuantos?: number }[]; actual: string; campo?: string; /** la que se abre sin decir nada en la dirección */ defecto?: string }) {
  const barra = useRef<HTMLElement>(null);
  // En el celular la elegida puede haber quedado fuera de la vista.
  useEffect(() => {
    const a = barra.current?.querySelector<HTMLElement>("[aria-current]");
    if (a && barra.current) barra.current.scrollLeft = a.offsetLeft - (barra.current.clientWidth - a.offsetWidth) / 2;
  }, [actual]);
  return (
    <nav ref={barra} className="relative -mx-4 mb-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      {opciones.map((o) => (
        <Enlace
          key={o.id}
          reemplazar
          href={conConsulta({ [campo]: o.id === defecto ? undefined : o.id })}
          aria-current={o.id === actual ? "page" : undefined}
          className={cn(
            "inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[15px] font-medium transition-colors",
            o.id === actual ? "bg-tinta text-white" : "text-piedra hover:bg-tinta/[0.06] hover:text-tinta",
          )}
        >
          {o.nombre}
          {!!o.cuantos && <span className={cn("rounded px-1.5 text-[13px] tabular-nums", o.id === actual ? "bg-white/20" : "bg-tinta/[0.08]")}>{o.cuantos}</span>}
        </Enlace>
      ))}
    </nav>
  );
}

export function SinPermiso({ quien }: { quien: string }) {
  return (
    <Panel>
      <Vacio titulo="Esta pantalla no es para tu puesto" accion={<BotonEnlace href="/">Volver al inicio</BotonEnlace>}>
        La ve {quien}. En la demo podés cambiar de puesto desde tu nombre, arriba.
      </Vacio>
    </Panel>
  );
}

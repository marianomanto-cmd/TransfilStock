import { MapPin, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Boton } from "@/components/ui/boton";
import { Paso } from "@/components/ui/campos";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { hace } from "@/lib/fechas";
import { cantidad as cant } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { reservado } from "@/lib/motor/consultas";
import type { Articulo, Destino } from "@/lib/motor/tipos";
import { Ficha } from "./articulo";
import { ElegirSeries } from "./elegir";

export interface Linea {
  articuloId: string;
  cantidad: number | null;
  series: string[];
}
export const lineaDe = (a: Articulo, cantidad: number | null = null, series: string[] = []): Linea => ({ articuloId: a.id, cantidad: a.control === "s" ? series.length : cantidad, series });

/** Dónde ir a buscarlo. */
export function Lugar({ b, a, className }: { b: Base; a: Articulo; className?: string }) {
  const lugares = b.existencias.por("articuloId", a.id).filter((e) => e.cantidad > 0);
  const textos = lugares.length > 1 ? lugares.map((e) => `${e.ubicacionId} (${cant(e.cantidad, a.unidad)})`) : [a.ubicacionId];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[15px]", className)}>
      <MapPin size={16} className="shrink-0 text-piedra" aria-hidden />
      <span className="sr-only">Está en</span>
      <span className="font-mono font-medium tracking-[-0.03em]">{textos.join(", ")}</span>
    </span>
  );
}

/** Un renglón que sale: dónde está, cuánto se lleva y qué conviene saber antes. */
export function RenglonEntrega({ linea, onCambio, onSacar, destino, pedido, antes, className }: { linea: Linea; onCambio: (l: Linea) => void; onSacar?: () => void; destino?: Destino | null; /** lo que dice el vale */ pedido?: string; antes?: ReactNode; className?: string }) {
  const { b, hoy } = useStock();
  const a = b.articulos.de(linea.articuloId);
  const n = linea.cantidad ?? 0;
  const queda = a.existencia - n;
  const ajeno = reservado(b, a.id, destino?.tipo === "oc" ? destino.id : undefined);
  const lote = a.control === "l" ? b.lotes.por("articuloId", a.id).filter((l) => l.saldo > 0).sort((x, y) => Number(x.vence < hoy.slice(0, 10)) - Number(y.vence < hoy.slice(0, 10)) || x.vence.localeCompare(y.vence))[0] : undefined;
  return (
    <li className={cn("px-4 py-4 transition-colors md:px-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
          {antes}
          <Ficha a={a} ruta={false} />
        </div>
        <div className="flex items-start gap-1.5">
          {a.control === "s" ? <span className={cn("flex h-11 items-center px-2", n ? "text-lg font-semibold" : "text-[15px] text-naranja-texto")}>{n ? cant(n, a.unidad) : "Elegí cuál sale"}</span> : <Paso nombre={a.descripcion} valor={linea.cantidad} unidad={a.unidad} presentacion={a.presentacion} onCambio={(cantidad) => onCambio({ ...linea, cantidad })} />}
          {onSacar && <Boton tono="suave" Icono={Trash2} aria-label={`Sacar ${a.codigo}`} onClick={onSacar} className="size-11 text-piedra" />}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] md:pl-14">
        <Lugar b={b} a={a} />
        <span className="text-piedra">Hay {cant(a.existencia, a.unidad)}</span>
        {pedido && <span className="text-piedra">{pedido}</span>}
        {lote && (
          <span className={lote.vence < hoy.slice(0, 10) ? "text-rojo" : "text-piedra"}>
            Lote {lote.numero}, {lote.vence < hoy.slice(0, 10) ? "venció" : "vence"} {hace(lote.vence, hoy)}
          </span>
        )}
      </div>
      {a.control === "s" && (
        <div className="mt-3 md:pl-14">
          <ElegirSeries articulo={a} valor={linea.series} onCambio={(series) => onCambio({ ...linea, series, cantidad: series.length })} />
        </div>
      )}
      {n > 0 && queda < 0 ? (
        <p className="mt-2 text-[15px] text-rojo md:pl-14">El saldo queda en {cant(queda, a.unidad)}. Se entrega igual y pasa a la lista para contar hoy.</p>
      ) : n > 0 && queda < ajeno ? (
        <p className="mt-2 text-[15px] text-ambar md:pl-14">
          Hay {cant(ajeno, a.unidad)} reservados para {ocsQueReservan(b, a, destino)}.
        </p>
      ) : null}
    </li>
  );
}
function ocsQueReservan(b: Base, a: Articulo, destino?: Destino | null) {
  const ocs = [...new Set(b.reservas.por("articuloId", a.id).filter((r) => r.estado === "activa" && r.cantidad > r.entregada && r.ocId !== destino?.id).map((r) => r.ocId))];
  return ocs.length === 1 ? `la OC ${ocs[0]}` : `las OC ${ocs.slice(0, -1).join(", ")} y ${ocs.at(-1)}`;
}

/** Confirma lo que se cargó. Si falta algo, lo dice en vez de apagarse sin explicar. */
export function Confirmar({ falta, onClick, children, className }: { falta?: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <Boton tono={falta ? "suave" : "principal"} tam="lg" disabled={!!falta} onClick={onClick} className={cn("w-full", falta && "bg-tinta/[0.07] text-piedra disabled:opacity-100", className)}>
      {falta || children}
    </Boton>
  );
}

/** El botón que confirma, siempre a mano: abajo de todo en el celular. */
export function Pie({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-5 border-t border-linea bg-hoja px-4 pt-3 pb-5 md:static md:mx-0 md:mt-0 md:border-0 md:bg-transparent md:p-0", className)}>{children}</div>;
}

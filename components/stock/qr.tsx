import { useMemo } from "react";
import { cn } from "@/lib/estilo";
import { direccionQr, trazoQr } from "@/lib/qr";
import { Codigo } from "@/components/ui/basicos";

export function Qr({ id, lado = 96, className }: { id: string; lado?: number; className?: string }) {
  const { d, lado: n } = useMemo(() => trazoQr(direccionQr(id)), [id]);
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={lado} height={lado} shapeRendering="crispEdges" role="img" aria-label={`QR de ${id}`} className={cn("shrink-0 bg-white", className)}>
      <path d={d} fill="#000" />
    </svg>
  );
}

/** La etiqueta que va pegada en el cajón, en la bolsa o en el estante. */
export function Etiqueta({ id, titulo, detalle, pie, lado = 84, className }: { id: string; titulo: string; detalle: string; pie?: string; lado?: number; className?: string }) {
  return (
    <div className={cn("etiqueta flex items-center gap-2 overflow-hidden p-1.5 text-left text-black", className)}>
      <Qr id={id} lado={lado} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-tight font-bold break-words">
          <Codigo className="font-bold">{titulo}</Codigo>
        </p>
        <p className="mt-1 line-clamp-3 text-[11px] leading-snug">{detalle}</p>
        {pie && <p className="mt-1 text-[11px] font-semibold">{pie}</p>}
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import { Cantidad, Codigo, Estado } from "@/components/ui/basicos";
import { Enlace } from "@/components/ui/enlace";
import { cn } from "@/lib/estilo";
import type { Articulo } from "@/lib/motor/tipos";
import { Frente } from "./figura";

/** Un artículo en una lista: dibujo, código y qué es. */
export function Ficha({ a, ruta, extra, className, lado = 44 }: { a: Articulo; /** false para que no lleve al detalle */ ruta?: string | false; extra?: ReactNode; className?: string; lado?: number }) {
  const codigo = <Codigo className="text-[15px]">{a.codigo}</Codigo>;
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Frente familia={a.familia} rubro={a.rubro} lado={lado} />
      <div className="min-w-0">
        {ruta === false ? (
          codigo
        ) : (
          <Enlace href={ruta ?? `/articulos/${a.id}`} className="underline-offset-3 hover:underline">
            {codigo}
          </Enlace>
        )}
        <p className="text-sm leading-snug text-piedra">{a.descripcion}</p>
        {extra}
      </div>
    </div>
  );
}

/** Cuánto hay, con el color que corresponde. */
export function Existencia({ a, className }: { a: Articulo; className?: string }) {
  const bajo = a.minimo > 0 && a.existencia <= a.minimo;
  return <Cantidad n={a.existencia} u={a.unidad} className={cn("font-semibold", a.existencia >= 0 && bajo && "text-ambar", className)} />;
}

export function EstadoArticulo({ a }: { a: Articulo }) {
  if (a.estado === "unido") return <Estado>Unido a otro</Estado>;
  if (a.existencia < 0) return <Estado tono="mal">En rojo</Estado>;
  if (a.estado === "provisorio") return <Estado tono="activo">Código provisorio</Estado>;
  if (a.existencia === 0) return <Estado>Sin existencia</Estado>;
  if (a.minimo > 0 && a.existencia <= a.minimo) return <Estado tono="aviso">Bajo el mínimo</Estado>;
  return <Estado tono="ok">Hay</Estado>;
}

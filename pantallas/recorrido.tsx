import { Check, CircleCheckBig, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Reiniciar } from "@/components/cascaron/reiniciar";
import { Panel, Titulo } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { PERSONAS } from "@/lib/demo/maestros";
import { PRUEBAS, type Prueba } from "@/lib/demo/recorrido";
import { ir } from "@/lib/estado/ruta";
import { tienda, useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { NOMBRE_ROL, ROLES } from "@/lib/motor/permisos";
import type { Rol } from "@/lib/motor/tipos";

const persona = (rol: Rol) => PERSONAS.find((p) => p.usuario && p.rol === rol)!;

export default function Recorrido() {
  const { b, yo, vistas } = useStock();
  const [reiniciar, setReiniciar] = useState(false);
  const hechas = new Set(PRUEBAS.filter((p) => p.hecha(b, vistas as Set<string>)).map((p) => p.id));
  const enOrden = ROLES.flatMap((r) => PRUEBAS.filter((p) => p.rol === r.id));
  const sigue = enOrden.find((p) => !hechas.has(p.id))?.id;
  const llevar = (p: Prueba) => {
    if (yo.rol !== p.rol) {
      tienda.entrar(persona(p.rol).id);
      toast(`Ahora estás como ${NOMBRE_ROL[p.rol]}`, { description: `Sos ${persona(p.rol).nombre}. Se cambia desde tu nombre, arriba.` });
    }
    ir(p.ruta(b));
  };
  return (
    <>
      <Titulo
        detalle="Cosas para hacer con la app, cada una desde el puesto que le toca. Las que ya hiciste se marcan solas."
        acciones={
          <Boton Icono={RotateCcw} onClick={() => setReiniciar(true)}>
            Empezar de nuevo
          </Boton>
        }
      >
        Qué probar
      </Titulo>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        <div className="grid gap-5">
          {ROLES.map((r) => (
            <Panel
              key={r.id}
              pegado
              titulo={
                <>
                  {r.nombre} <span className="font-normal text-piedra max-sm:block max-sm:text-[15px] sm:ml-1.5">{r.hace}</span>
                </>
              }
            >
              <ul className="divide-y divide-linea">
                {PRUEBAS.filter((p) => p.rol === r.id).map((p) => {
                  const hecha = hechas.has(p.id);
                  return (
                    <li key={p.id} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 gap-y-3 px-4 py-4 sm:grid-cols-[1.75rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-4 md:px-5">
                      <span className={cn("grid size-7 place-items-center self-start rounded-full border-2", hecha ? "border-verde bg-verde text-white" : "border-linea-fuerte text-transparent")}>
                        <Check size={16} strokeWidth={3} aria-hidden />
                        <span className="sr-only">{hecha ? "Hecha" : "Sin hacer"}</span>
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-medium">{p.titulo}</h3>
                        <p className="mt-0.5 text-[15px] leading-relaxed">{p.hacer}</p>
                        <p className="mt-0.5 text-[15px] leading-relaxed text-piedra">{p.muestra}</p>
                      </div>
                      <Boton tono={p.id === sigue ? "principal" : "normal"} className="max-sm:col-start-2 max-sm:justify-self-start" onClick={() => llevar(p)} aria-label={`Llevame a «${p.titulo}»`}>
                        {hecha ? "Volver a verla" : "Llevame"}
                      </Boton>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ))}
        </div>
        <div className="grid gap-5 max-lg:order-first lg:sticky lg:top-22">
          <Panel>
            <p className="flex items-baseline justify-between">
              <span className="font-semibold">{hechas.size === PRUEBAS.length ? "Ya probaste todo" : "Llevás"}</span>
              <span className="tabular-nums">
                <span className="text-xl font-semibold">{hechas.size}</span> <span className="text-piedra">de {PRUEBAS.length}</span>
              </span>
            </p>
            <span className="mt-3 flex gap-1" aria-hidden>
              {enOrden.map((p) => (
                <span key={p.id} className={cn("h-2 flex-1 rounded-sm", hechas.has(p.id) ? "bg-naranja" : "bg-tinta/10")} />
              ))}
            </span>
          </Panel>
          <Panel titulo="Cómo es la demo">
            <ul className="grid gap-3 text-[15px] leading-relaxed">
              {[
                "Todo es inventado: artículos, precios, personas, clientes y proveedores.",
                "Lo que cargues queda en este navegador. Nadie más lo ve, y no toca ninguna otra app.",
                "La lectura de remitos y facturas está simulada. En la app real la hace una IA y la revisa una persona.",
              ].map((x) => (
                <li key={x} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2.5">
                  <CircleCheckBig size={18} className="mt-1 text-piedra" aria-hidden />
                  {x}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      <Reiniciar abierta={reiniciar} onCerrar={() => setReiniciar(false)} />
    </>
  );
}

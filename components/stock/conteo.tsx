import { Scale } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, Paso } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { cantidad as cant, leerNumero } from "@/lib/formato";
import type { Articulo } from "@/lib/motor/tipos";
import { Ficha } from "./articulo";

export interface PorContar {
  /** con qué se guarda lo contado */
  clave: string;
  articuloId: string;
  ubicacionId: string;
  nota?: ReactNode;
}

/** La planilla del conteo, a ciegas: no muestra en ningún lado lo que dice el sistema. */
export function PlanillaDeConteo({ renglones, contado, onCambio }: { renglones: PorContar[]; contado: Record<string, number | null>; onCambio: (c: Record<string, number | null>) => void }) {
  const { b } = useStock();
  const [pesando, setPesando] = useState<PorContar>();
  const poner = (clave: string, n: number | null) => onCambio({ ...contado, [clave]: n });
  return (
    <>
      <ul className="divide-y divide-linea">
        {renglones.map((r) => {
          const a = b.articulos.de(r.articuloId);
          const n = contado[r.clave] ?? null;
          return (
            <li key={r.clave} className={cn("flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-4 transition-colors md:px-5", n != null && "bg-verde-claro/45")}>
              <div className="flex min-w-0 flex-1 basis-72 flex-col gap-2 md:flex-row md:items-center md:gap-5">
                <span className="w-[5.5rem] shrink-0 font-mono text-lg font-semibold tracking-[-0.03em]">{r.ubicacionId}</span>
                <Ficha a={a} ruta={false} extra={r.nota && <p className="mt-0.5 text-sm text-naranja-texto">{r.nota}</p>} />
              </div>
              <div className="flex flex-wrap items-start gap-1">
                <Paso nombre={a.descripcion} valor={n} onCambio={(x) => poner(r.clave, x)} unidad={a.unidad} presentacion={a.presentacion} vacio="?" />
                {n == null && (
                  <Boton tono="suave" className="h-11 px-2.5 text-[15px] text-piedra" onClick={() => poner(r.clave, 0)}>
                    No hay
                  </Boton>
                )}
                {a.control === "b" && <Boton tono="suave" Icono={Scale} aria-label={`Contar ${a.codigo} por peso`} title="Contar por peso" className="size-11 text-piedra" onClick={() => setPesando(r)} />}
              </div>
            </li>
          );
        })}
      </ul>
      {pesando && <PorPeso a={b.articulos.de(pesando.articuloId)} onCerrar={() => setPesando(undefined)} onUsar={(n) => poner(pesando.clave, n)} />}
    </>
  );
}

/** Los bulones chicos se cuentan más rápido con la balanza. */
function PorPeso({ a, onUsar, onCerrar }: { a: Articulo; onUsar: (n: number) => void; onCerrar: () => void }) {
  const [diez, setDiez] = useState("");
  const [todo, setTodo] = useState("");
  const uno = (leerNumero(diez) ?? 0) / 10;
  const n = uno > 0 ? Math.round((leerNumero(todo) ?? 0) / uno) : 0;
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Contar por peso"
      detalle={a.descripcion}
      pie={
        <Boton
          tono="principal"
          disabled={!n}
          onClick={() => {
            onUsar(n);
            onCerrar();
          }}
        >
          {n ? `Usar ${cant(n, a.unidad)}` : "Faltan los pesos"}
        </Boton>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Campo nombre="Diez unidades" ayuda="En gramos">
          {(id) => <Entrada id={id} inputMode="decimal" value={diez} onChange={(e) => setDiez(e.target.value)} placeholder="98" autoFocus />}
        </Campo>
        <Campo nombre="Todo junto" ayuda="En gramos, sin la caja">
          {(id) => <Entrada id={id} inputMode="decimal" value={todo} onChange={(e) => setTodo(e.target.value)} placeholder="1.764" />}
        </Campo>
      </div>
    </Hoja>
  );
}

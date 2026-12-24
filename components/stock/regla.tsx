import { useState } from "react";
import { Codigo } from "@/components/ui/basicos";
import { type Familia, type Tramo, opciones } from "@/lib/catalogo";
import { comoSeEscribe, ejemplos } from "@/lib/motor/proponer";

/** Los valores de una lista, con las letras que van al código. */
function Valores({ s }: { s: Tramo }) {
  const [todos, setTodos] = useState(false);
  const lista = opciones(s);
  const corta = lista.length > 10 && !todos ? lista.slice(0, 8) : lista;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {corta.map(([clave, texto]) => (
        <span key={clave} className="inline-flex items-baseline gap-1.5 rounded-md bg-fondo px-2 py-1 text-sm">
          {clave ? <span className="font-mono text-[13px] font-medium tracking-[-0.03em]">{clave}</span> : <span className="text-[13px] text-piedra">sin letras</span>}
          {texto !== clave && <span className="text-piedra">{texto}</span>}
        </span>
      ))}
      {corta.length < lista.length && (
        <button type="button" onClick={() => setTodos(true)} className="rounded-md px-2 py-1 text-sm underline underline-offset-3">
          Ver las {lista.length}
        </button>
      )}
    </div>
  );
}

/** Cómo se arma el código de una familia, dato por dato. */
export function Regla({ f }: { f: Familia }) {
  return (
    <ol className="divide-y divide-linea">
      <li className="px-4 py-3.5 md:px-5">
        <p className="flex flex-wrap items-baseline gap-x-3 text-[15px]">
          <Codigo className="font-semibold">{f.p}</Codigo> <span className="text-piedra">El prefijo dice que es {f.n.toLowerCase()}.</span>
        </p>
      </li>
      {f.s.map((s) => (
        <li key={s.l} className="px-4 py-3.5 md:px-5">
          <p className="text-[15px]">
            <span className="font-medium">{s.l}.</span> <span className="text-piedra">{comoSeEscribe(s)}</span>
          </p>
          {s.o && <Valores s={s} />}
        </li>
      ))}
    </ol>
  );
}

/** Tres códigos de muestra: es lo que hay que mirar antes de aprobar. */
export function Muestras({ f }: { f: Familia }) {
  const lista = ejemplos(f);
  if (!lista.length) return null;
  return (
    <ul className="grid gap-3">
      {lista.map((a) => (
        <li key={a.codigo} className="etiqueta px-3 py-2">
          <Codigo className="text-base">{a.codigo}</Codigo>
          <p className="text-sm text-piedra">{a.descripcion}</p>
        </li>
      ))}
    </ul>
  );
}

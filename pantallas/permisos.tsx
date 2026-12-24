import { ChevronDown } from "lucide-react";
import { Aviso, Panel, Pestanas, SinPermiso, Titulo } from "@/components/ui/basicos";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { FUNCIONES, NIVELES, NOMBRE_NIVEL, NOMBRE_ROL, ROLES, nivelDe, quienes } from "@/lib/motor/permisos";
import type { Nivel, Rol } from "@/lib/motor/tipos";

/** Cuanto más puede, más oscuro. */
const TONO: Record<Nivel, string> = {
  "-": "text-piedra",
  V: "bg-tinta/[0.05]",
  P: "bg-naranja/15",
  O: "bg-naranja/35",
  A: "bg-naranja/75 font-semibold",
};

function Celda({ rol, f, cambia, className }: { rol: Rol; f: (typeof FUNCIONES)[number]; cambia: boolean; className?: string }) {
  const { b, yo } = useStock();
  const { hacer } = useHacer();
  const nivel = nivelDe(b, rol, f.id);
  const suyo = rol === yo.rol && f.id === "usuarios";
  const caja = cn("flex h-10 w-full items-center rounded-md px-2.5 text-[15px]", TONO[nivel], className);
  if (!cambia || suyo)
    return (
      <span className={caja} title={suyo && cambia ? "Nadie se cambia a sí mismo este permiso" : undefined}>
        {NOMBRE_NIVEL[nivel]}
      </span>
    );
  const cambiar = (a: Nivel) => hacer("cambiarPermiso", { rol, funcion: f.id, nivel: a }, { bien: `Cambió el permiso de ${NOMBRE_ROL[rol]}`, detalle: `${f.nombre}: de «${NOMBRE_NIVEL[nivel]}» a «${NOMBRE_NIVEL[a]}».` });
  return (
    <span className="group relative block">
      <select aria-label={`${f.nombre}, ${NOMBRE_ROL[rol]}`} value={nivel} onChange={(e) => cambiar(e.target.value as Nivel)} className={cn(caja, "cursor-pointer appearance-none pr-7 hover:ring-1 hover:ring-linea-fuerte")}>
        {NIVELES.map((n) => (
          <option key={n.id} value={n.id} className="bg-hoja font-normal text-tinta">
            {n.nombre}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 opacity-45 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-60 pointer-fine:group-hover:opacity-60" aria-hidden />
    </span>
  );
}

export default function Permisos() {
  const { b, yo, puedo } = useStock();
  const { consulta } = useRuta();
  if (!puedo("usuarios")) return <SinPermiso quien={quienes(b, "usuarios", "V")} />;
  const cambia = puedo("usuarios", "O");
  const rol = ROLES.find((r) => r.id === consulta.get("rol"))?.id ?? ROLES[0].id;
  const personas = b.personas.todas().filter((p) => p.usuario);
  return (
    <>
      <Titulo detalle="Qué puede hacer cada puesto. Los precios y los costos se ven solo donde corresponde. Se cambia tocando un nivel, y vale en el momento.">Permisos</Titulo>
      {!cambia && (
        <Aviso tono="activo" className="mb-5">
          Los cambia {quienes(b, "usuarios", "O")}. Vos podés verlos.
        </Aviso>
      )}
      <div className="md:hidden">
        <Pestanas campo="rol" actual={rol} opciones={ROLES} />
        <Panel pegado>
          <ul className="divide-y divide-linea">
            {FUNCIONES.map((f) => (
              <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-3 px-4 py-2.5">
                <span className="text-[15px] leading-snug">{f.nombre}</span>
                <Celda rol={rol} f={f} cambia={cambia} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel pegado className="overflow-x-auto max-md:hidden">
        <table className="w-full min-w-[56rem] table-fixed text-[15px]">
          <thead>
            <tr className="border-b border-linea text-left text-sm text-piedra">
              <th scope="col" className="w-60 py-3 pl-5 font-medium">
                Qué
              </th>
              {ROLES.map((r) => (
                <th key={r.id} scope="col" className={cn("px-1 py-3 pl-3.5 font-medium", r.id === yo.rol && "text-tinta")}>
                  {r.nombre}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FUNCIONES.map((f) => (
              <tr key={f.id} className="border-b border-linea last:border-0">
                <th scope="row" className="py-1.5 pr-3 pl-5 text-left leading-snug font-normal">
                  {f.nombre}
                </th>
                {ROLES.map((r) => (
                  <td key={r.id} className="px-1 py-1 last:pr-3">
                    <Celda rol={r.id} f={f} cambia={cambia} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <div className="mt-5 grid items-start gap-5 md:grid-cols-2">
        <Panel titulo="Qué quiere decir cada nivel">
          <dl className="grid gap-2">
            {NIVELES.map((n) => (
              <div key={n.id} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 text-[15px]">
                <dt className={cn("flex h-8 items-center rounded-md px-2.5", TONO[n.id])}>{n.nombre}</dt>
                <dd className="text-piedra">{n.hace}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel titulo="Quién tiene cada puesto" pegado>
          <ul className="divide-y divide-linea">
            {personas.map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-[15px] md:px-5">
                <span>{p.nombre}</span>
                <span className="text-piedra">{NOMBRE_ROL[p.rol]}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-linea px-4 py-3 text-sm leading-relaxed text-piedra md:px-5">En la app real cada persona entra con su cuenta de Google de la empresa, y acá se le da el puesto. En la demo se cambia desde tu nombre, arriba.</p>
        </Panel>
      </div>
    </>
  );
}

import { PackageSearch, Plus } from "lucide-react";
import { useMemo } from "react";
import { EstadoArticulo, Existencia, Ficha } from "@/components/stock/articulo";
import { Panel, Pestanas, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Busqueda, Selector } from "@/components/ui/campos";
import { Tabla } from "@/components/ui/tabla";
import { UNIDADES } from "@/lib/catalogo";
import { filtrar, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { numero, pesos, plural, precio } from "@/lib/formato";
import { catalogoDe } from "@/lib/motor/base";
import { activos, buscarArticulos } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Articulo } from "@/lib/motor/tipos";

const VISTAS: { id: string; nombre: string; es: (a: Articulo) => boolean; contar?: boolean }[] = [
  { id: "todos", nombre: "Todos", es: () => true },
  { id: "hay", nombre: "Con existencia", es: (a) => a.existencia > 0 },
  { id: "bajos", nombre: "Bajo el mínimo", es: (a) => a.minimo > 0 && a.existencia <= a.minimo, contar: true },
  { id: "rojo", nombre: "En rojo", es: (a) => a.existencia < 0, contar: true },
  { id: "sin", nombre: "Sin existencia", es: (a) => a.existencia === 0 },
  { id: "provisorios", nombre: "Código provisorio", es: (a) => a.estado === "provisorio", contar: true },
];

export default function Articulos() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const q = consulta.get("q") ?? "";
  const ver = consulta.get("ver") ?? "todos";
  const rubro = consulta.get("rubro") ?? "";
  const familia = consulta.get("familia") ?? "";
  const cat = catalogoDe(b);
  const lista = useMemo(() => {
    const base = activos(b).filter((a) => (!rubro || (rubro === "D" || rubro === "I" ? a.grupo === rubro : a.rubro === rubro)) && (!familia || a.familia === familia));
    return q.trim() ? buscarArticulos(b, q, base) : base;
  }, [b, q, rubro, familia]);
  if (!puedo("articulos")) return <SinPermiso quien={quienes(b, "articulos", "V")} />;
  const vista = VISTAS.find((v) => v.id === ver) ?? VISTAS[0];
  const filas = lista.filter(vista.es);
  const precios = puedo("precios");
  const crea = puedo("articulos", "O");
  const usados = cat.rubros.filter((r) => activos(b).some((a) => a.rubro === r.id));
  const f = familia ? cat.familia(familia) : undefined;
  return (
    <>
      <Titulo
        detalle="Se buscan por el código, por el nombre o como los llama cada proveedor."
        acciones={
          crea && (
            <BotonEnlace href="/articulos/nuevo" tono="principal" Icono={Plus}>
              Crear un artículo
            </BotonEnlace>
          )
        }
      >
        Artículos
      </Titulo>
      <div className="mb-4 grid gap-2 md:grid-cols-[minmax(0,1fr)_20rem]">
        <Busqueda valor={q} onCambio={(v) => filtrar({ q: v })} placeholder="Buscar: allen 6x40, rulemán 6205, guante" />
        <Selector aria-label="Rubro" value={rubro} onChange={(e) => filtrar({ rubro: e.target.value, familia: undefined })}>
          <option value="">Todos los rubros</option>
          {(["D", "I"] as const).map((g) => (
            <optgroup key={g} label={g === "D" ? "Van en la máquina" : "Se gastan trabajando"}>
              <option value={g}>{g === "D" ? "Todos los directos" : "Todos los indirectos"}</option>
              {usados
                .filter((r) => r.grupo === g)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
            </optgroup>
          ))}
        </Selector>
      </div>
      <Pestanas actual={vista.id} opciones={VISTAS.map((v) => ({ id: v.id, nombre: v.nombre, cuantos: v.contar ? lista.filter(v.es).length : undefined }))} />
      {f && (
        <p className="mb-3 text-[15px] text-piedra">
          Solo {f.n}.{" "}
          <button type="button" onClick={() => filtrar({ familia: undefined })} className="font-medium text-tinta underline underline-offset-3">
            Ver todas las familias
          </button>
        </p>
      )}
      <Panel pegado>
        <Tabla
          key={`${ver}${rubro}${familia}${q ? "q" : ""}`}
          filas={filas}
          clave={(a) => a.id}
          ruta={(a) => `/articulos/${a.id}`}
          orden={q ? undefined : ["Artículo", 1]}
          planilla="articulos"
          vacio={
            <Vacio Icono={PackageSearch} titulo={q ? `Nada coincide con «${q}»` : "No hay ninguno así"} accion={crea && q ? <BotonEnlace href="/articulos/nuevo">Crear un artículo</BotonEnlace> : undefined}>
              {q ? "Probá con menos palabras, con la medida o con el código." : vista.id === "rojo" ? "Ningún artículo tiene el saldo en rojo." : "Probá con otro filtro."}
            </Vacio>
          }
          columnas={[
            { titulo: "Artículo", movil: "titulo", valor: (a) => a.codigo, celda: (a) => <Ficha a={a} /> },
            { titulo: "Descripción", soloPlanilla: true, valor: (a) => a.descripcion, celda: () => null },
            { titulo: "Rubro", soloPlanilla: true, valor: (a) => cat.rubro(a.rubro)?.nombre ?? "Sin clasificar", celda: () => null },
            { titulo: "Estado", movil: "detalle", siHay: (a) => a.existencia < 0 || a.estado === "provisorio" || (a.minimo > 0 && a.existencia <= a.minimo), celda: (a) => <EstadoArticulo a={a} /> },
            { titulo: "Existencia", movil: "extremo", numero: true, valor: (a) => a.existencia, celda: (a) => <Existencia a={a} /> },
            { titulo: "Unidad", soloPlanilla: true, valor: (a) => UNIDADES[a.unidad][1], celda: () => null },
            { titulo: "Lugar", movil: "extremo", valor: (a) => a.ubicacionId, celda: (a) => <span className="font-mono text-[0.92em] tracking-[-0.03em] whitespace-nowrap text-piedra md:text-[1em] md:text-tinta">{a.ubicacionId}</span> },
            ...(precios
              ? [
                  { titulo: "Promedio", movil: "no" as const, numero: true, valor: (a: Articulo) => a.promedio, planilla: (a: Articulo) => a.promedio && a.promedio / 100, celda: (a: Articulo) => (a.promedio == null ? <span className="text-piedra">Sin precio</span> : precio(a.promedio)) },
                  { titulo: "Valor", movil: "no" as const, numero: true, valor: (a: Articulo) => a.valor, planilla: (a: Articulo) => a.valor / 100, celda: (a: Articulo) => pesos(a.valor) },
                ]
              : []),
          ]}
        />
      </Panel>
      <p className="mt-3 text-sm text-piedra">
        Hay {plural(activos(b).length, "artículo cargado", "artículos cargados")}. El catálogo ya trae {numero(cat.familias.size)} familias para crear los que falten.
      </p>
    </>
  );
}

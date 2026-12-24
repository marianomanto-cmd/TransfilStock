import { Printer, Tags, Trash2 } from "lucide-react";
import { useState } from "react";
import { BuscarArticulo, muestraDe } from "@/components/stock/elegir";
import { Etiqueta } from "@/components/stock/qr";
import { Aviso, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Opciones, Paso, Selector } from "@/components/ui/campos";
import { ESTANTES } from "@/lib/demo/maestros";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { plural } from "@/lib/formato";
import { activos, nombreUbicacion } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";

const TAMANOS = {
  chica: { nombre: "Chica, para la bolsa", ancho: 60, alto: 28, qr: 72, columnas: 3, filas: 9 },
  mediana: { nombre: "Mediana, para el cajón", ancho: 90, alto: 36, qr: 96, columnas: 2, filas: 7 },
  grande: { nombre: "Grande, para el estante", ancho: 90, alto: 65, qr: 168, columnas: 2, filas: 4 },
} as const;
type Tamano = keyof typeof TAMANOS;
interface Renglon {
  id: string;
  cuantas: number;
}

export default function Etiquetas() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const [lista, setLista] = useState<Renglon[]>(() => {
    const ids = `${consulta.get("articulos") ?? ""},${consulta.get("lugares") ?? ""}`.split(",").filter((x) => b.articulos.get(x) || b.ubicaciones.get(x));
    return [...new Set(ids)].map((id) => ({ id, cuantas: 1 }));
  });
  const [tamano, setTamano] = useState<Tamano>("mediana");
  const [parte, setParte] = useState("");
  if (!puedo("articulos", "O")) return <SinPermiso quien={quienes(b, "articulos", "O")} />;
  const t = TAMANOS[tamano];
  const dato = (id: string) => {
    const a = b.articulos.get(id);
    return a ? { titulo: a.codigo, detalle: a.descripcion, pie: a.ubicacionId } : { titulo: id, detalle: nombreUbicacion(b, id), pie: undefined };
  };
  const todas = lista.flatMap((r) => Array<string>(r.cuantas).fill(r.id));
  const porHoja = t.columnas * t.filas;
  const hojas = Array.from({ length: Math.ceil(todas.length / porHoja) }, (_, i) => todas.slice(i * porHoja, (i + 1) * porHoja));
  const sumar = (ids: string[]) => setLista((l) => [...l, ...ids.filter((id) => !l.some((r) => r.id === id)).map((id) => ({ id, cuantas: 1 }))]);
  const columnas = [...new Set(b.ubicaciones.todas().map((u) => u.id.slice(0, 4)))];
  return (
    <>
      <div className="no-imprimir">
        <Titulo
          detalle="El QR lleva un número interno, así que la etiqueta sirve aunque cambie el código. El código va escrito al lado, por si se ensucia."
          acciones={
            <Boton tono="principal" Icono={Printer} disabled={!todas.length} onClick={() => print()}>
              Imprimir {todas.length > 0 && plural(todas.length, "etiqueta", "etiquetas")}
            </Boton>
          }
        >
          Etiquetas
        </Titulo>
        <div className="mb-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Panel titulo="Qué imprimir" pegado>
            <div className="border-b border-linea p-4 md:px-5">
              <BuscarArticulo onElegir={(e) => sumar([e.articulo.id])} muestras={activos(b).slice(0, 3).map(muestraDe)} placeholder="Agregar un artículo" yaEsta={(a) => lista.some((r) => r.id === a.id)} />
            </div>
            {lista.length ? (
              <ul className="max-h-[28rem] divide-y divide-linea overflow-y-auto">
                {lista.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:px-5">
                    <span className="min-w-48 flex-1">
                      <span className="block font-mono text-[15px] font-medium tracking-[-0.03em]">{dato(r.id).titulo}</span>
                      <span className="block text-sm text-piedra">{dato(r.id).detalle}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Paso nombre={`etiquetas de ${dato(r.id).titulo}`} valor={r.cuantas} onCambio={(n) => setLista(lista.map((x) => (x.id === r.id ? { ...x, cuantas: Math.max(1, n ?? 1) } : x)))} unidad="" max={200} />
                      <Boton tono="suave" Icono={Trash2} aria-label={`Sacar ${dato(r.id).titulo}`} onClick={() => setLista(lista.filter((x) => x.id !== r.id))} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio Icono={Tags} titulo="Elegí qué etiquetas hacen falta">
                Buscá un artículo o traé una columna entera del pañol.
              </Vacio>
            )}
          </Panel>
          <div className="grid gap-5">
            <Panel titulo="Tamaño">
              <Opciones nombre="Tamaño" valor={tamano} onCambio={setTamano} opciones={Object.entries(TAMANOS).map(([id, x]) => ({ id: id as Tamano, nombre: x.nombre, detalle: `${x.ancho} × ${x.alto} mm, ${x.columnas * x.filas} por hoja` }))} className="grid" />
            </Panel>
            <Panel titulo="Una columna entera">
              <div className="grid gap-2">
                <Selector aria-label="Columna" value={parte} onChange={(e) => setParte(e.target.value)}>
                  <option value="" disabled>
                    Elegir la columna
                  </option>
                  {ESTANTES.map((e) => (
                    <optgroup key={e.id} label={`${e.id}: ${e.guarda}`}>
                      {columnas
                        .filter((c) => c[0] === e.id)
                        .map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </Selector>
                <div className="flex flex-wrap gap-2">
                  <Boton disabled={!parte} onClick={() => sumar(activos(b).filter((a) => a.ubicacionId.startsWith(parte)).map((a) => a.id))}>
                    Sus artículos
                  </Boton>
                  <Boton disabled={!parte} onClick={() => sumar(b.ubicaciones.todas().filter((u) => u.id.startsWith(parte)).map((u) => u.id))}>
                    Sus lugares
                  </Boton>
                </div>
              </div>
            </Panel>
          </div>
        </div>
        {!!todas.length && (
          <Aviso className="mb-4">
            {plural(hojas.length, "hoja A4", "hojas A4")}. Se imprime en papel autoadhesivo o común, sin agrandar ni achicar.
          </Aviso>
        )}
      </div>
      <div className="grid gap-6 overflow-x-auto [zoom:.44] sm:[zoom:.85] xl:[zoom:1] print:block print:overflow-visible print:[zoom:1]">
        {hojas.map((h, i) => (
          <div key={i} className="grid content-start justify-start gap-[2mm] rounded-lg border border-linea bg-white p-[4mm] print:break-after-page print:rounded-none print:border-0 print:p-0 print:last:break-after-auto" style={{ gridTemplateColumns: `repeat(${t.columnas}, ${t.ancho}mm)`, gridAutoRows: `${t.alto}mm`, width: "fit-content" }}>
            {h.map((id, k) => (
              <Etiqueta key={k} id={id} {...dato(id)} lado={t.qr} className={tamano === "grande" ? "[&_p:first-child]:text-lg [&_p]:text-sm" : tamano === "mediana" ? "[&_p:first-child]:text-[15px] [&_p]:text-xs" : undefined} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

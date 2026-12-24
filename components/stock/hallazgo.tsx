import { Boxes, ClipboardCheck, Eye, Map as Mapa, PackageMinus, PackagePlus, Wrench, type LucideIcon } from "lucide-react";
import { BotonEnlace } from "@/components/ui/boton";
import { Dato, Estado } from "@/components/ui/basicos";
import { useStock } from "@/lib/estado/tienda";
import { plural } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { type Hallazgo, nombreUbicacion, paraContar } from "@/lib/motor/consultas";
import { esHerramienta } from "@/lib/motor/operaciones/gestion";
import type { Funcion, Nivel } from "@/lib/motor/tipos";
import { Existencia, Ficha } from "./articulo";
import { EstadoVale } from "./vale";

interface Accion {
  texto: string;
  ruta: string;
  Icono: LucideIcon;
}
/** Qué se puede hacer con lo que se escaneó, según el puesto. La primera es la de todos los días. */
export function accionesDe(b: Base, puedo: (f: Funcion, n?: Nivel) => boolean, h: Hallazgo): Accion[] {
  const ver = (texto: string, ruta = h.ruta): Accion => ({ texto, ruta, Icono: Eye });
  const r: (Accion | false)[] = [];
  if (h.tipo === "articulo" || h.tipo === "serie") {
    const a = b.articulos.de(h.tipo === "serie" ? b.series.de(h.id).articuloId : h.id);
    r.push(ver("Ver la ficha"));
    if (esHerramienta(a)) r.push(puedo("entregas", "O") && { texto: "Prestar", ruta: `/prestamos?articulo=${a.id}`, Icono: Wrench });
    else r.push(puedo("entregas", "O") && { texto: "Entregar", ruta: `/entregar?articulo=${a.id}`, Icono: PackageMinus });
    r.push(puedo("conteos", "O") && { texto: "Contar", ruta: `/contar?articulo=${a.id}`, Icono: ClipboardCheck });
  } else if (h.tipo === "oc") {
    const abierta = b.ocs.de(h.id).estado === "abierta";
    r.push(abierta && puedo("entregas", "O") && { texto: "Entregar para esta OC", ruta: `/entregar?oc=${h.id}`, Icono: PackageMinus });
    r.push(abierta && !puedo("entregas", "O") && puedo("entregas", "P") && { texto: "Pedir material", ruta: `/vales/nuevo?oc=${h.id}`, Icono: Boxes });
    r.push(ver("Ver la OC"));
  } else if (h.tipo === "ubicacion") {
    r.push(puedo("conteos", "O") && !!paraContar(b, { lugar: h.id }).length && { texto: "Contar lo que hay", ruta: `/contar?lugar=${h.id}`, Icono: ClipboardCheck });
    r.push({ texto: "Ver la estantería", ruta: h.ruta, Icono: Mapa });
  } else if (h.tipo === "nota") {
    r.push(["enviada", "recibida en parte"].includes(b.notas.de(h.id).estado) && puedo("ingresos", "O") && { texto: "Recibir", ruta: `/recibir?nota=${h.id}`, Icono: PackagePlus });
    r.push(ver("Ver la nota de pedido"));
  } else r.push(ver(h.tipo === "vale" ? "Abrir el vale" : h.tipo === "recepcion" ? "Ver la recepción" : "Ver la factura"));
  return r.filter((x) => !!x);
}

/** Lo que dice la app cuando reconoce un código. */
export function Hallado({ h, onIr }: { h: Hallazgo; onIr?: () => void }) {
  const { b, puedo } = useStock();
  const acciones = accionesDe(b, puedo, h);
  const serie = h.tipo === "serie" ? b.series.de(h.id) : undefined;
  const a = h.tipo === "articulo" ? b.articulos.de(h.id) : serie && b.articulos.de(serie.articuloId);
  const lugar = h.tipo === "ubicacion" ? paraContar(b, { lugar: h.id }) : [];
  return (
    <div className="grid gap-5">
      {a ? (
        <div className="grid gap-4">
          <Ficha a={a} ruta={false} lado={64} />
          <dl className="grid grid-cols-2 gap-4">
            <Dato nombre="Hay">
              <Existencia a={a} />
            </Dato>
            <Dato nombre="Se guarda en">{nombreUbicacion(b, a.ubicacionId)}</Dato>
            {serie && (
              <Dato nombre={`Serie ${serie.numero}`}>
                {serie.estado === "stock" ? <Estado tono="ok">En el pañol</Estado> : <Estado>{serie.estado === "entregada" ? "Entregada" : serie.estado === "baja" ? "Dada de baja" : "Ya no está"}</Estado>}
              </Dato>
            )}
          </dl>
        </div>
      ) : (
        <div>
          <p className="flex flex-wrap items-center gap-3 text-xl font-semibold">
            {h.titulo} {h.tipo === "vale" && <EstadoVale v={b.vales.de(h.id)} />}
          </p>
          <p className="mt-0.5 text-[15px] text-piedra">{h.detalle}</p>
          {h.tipo === "ubicacion" &&
            (lugar.length ? (
              <ul className="mt-4 grid gap-3" aria-label={plural(lugar.length, "artículo", "artículos")}>
                {lugar.map((x) => (
                  <li key={x.articuloId}>
                    <Ficha a={b.articulos.de(x.articuloId)} ruta={false} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[15px]">No se guarda nada acá.</p>
            ))}
        </div>
      )}
      <div className="grid gap-2" onClick={onIr}>
        {acciones.map((x, i) => (
          <BotonEnlace key={x.ruta} href={x.ruta} Icono={x.Icono} tono={i === 0 ? "principal" : "normal"} tam="lg" className="w-full">
            {x.texto}
          </BotonEnlace>
        ))}
      </div>
    </div>
  );
}

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Estado, Panel, type Tono } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Area, Campo, EntradaPrecio, Paso, Selector } from "@/components/ui/campos";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { cantidad as cant, pesos, plural, precio } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { ocsAbiertas, reposicion } from "@/lib/motor/consultas";
import { NOMBRE_ROL } from "@/lib/motor/permisos";
import type { NotaPedido } from "@/lib/motor/tipos";
import { Ficha } from "./articulo";
import { BuscarArticulo, muestraDe } from "./elegir";
import { Confirmar, Pie } from "./renglon-entrega";

const TONO: Record<NotaPedido["estado"], Tono> = { borrador: "neutro", "para aprobar": "activo", aprobada: "aviso", enviada: "aviso", "recibida en parte": "aviso", recibida: "ok", anulada: "neutro" };
export const EstadoNota = ({ n }: { n: NotaPedido }) => (
  <Estado tono={TONO[n.estado]}>
    <span className="first-letter:uppercase">{n.estado}</span>
  </Estado>
);
export const totalNota = (b: Base, notaId: string) => b.renglonesNota.por("notaId", notaId).reduce((s, r) => s + (r.cantidad - (r.cancelada ?? 0)) * r.precio, 0);

const PASOS = ["borrador", "para aprobar", "aprobada", "enviada", "recibida"] as const;
const NOMBRE_PASO = ["Se arma", "Se aprueba", "Se manda", "Se espera", "Llegó"];
/** Por dónde va una nota de pedido. */
export function Camino({ n }: { n: NotaPedido }) {
  if (n.estado === "anulada") return null;
  const va = n.estado === "recibida en parte" ? 3 : PASOS.indexOf(n.estado);
  return (
    <ol className="grid grid-cols-5 gap-1.5" aria-label="Por dónde va">
      {NOMBRE_PASO.map((t, i) => {
        const hecho = i < va || n.estado === "recibida";
        const actual = i === va && !hecho;
        return (
          <li key={t} aria-current={actual ? "step" : undefined} className={cn("border-t-[3px] pt-2 text-[13px] leading-tight sm:text-sm", hecho ? "border-tinta text-tinta" : actual ? "border-naranja font-semibold text-tinta" : "border-linea text-piedra")}>
            {t}
          </li>
        );
      })}
    </ol>
  );
}

export interface RenglonEditable {
  id?: string;
  articuloId: string;
  cantidad: number | null;
  precio: number;
}
export interface NotaEditable {
  proveedorId: string;
  ocId: string;
  comentario: string;
  renglones: RenglonEditable[];
}
/** Un renglón nuevo, con lo que se suele pedir y el último precio al dólar de hoy. */
export function renglonPara(b: Base, articuloId: string, hoy: string, cantidad?: number): RenglonEditable {
  const a = b.articulos.de(articuloId);
  return { articuloId, cantidad: cantidad ?? (a.pedir || a.presentacion?.contenido || 1), precio: Math.round(reposicion(b, a, hoy) ?? 0) };
}

/** Armar o corregir una nota de pedido. */
export function EditorNota({ inicial, texto, onGuardar }: { inicial: NotaEditable; texto: string; onGuardar: (n: NotaEditable) => void }) {
  const { b, hoy, puedo } = useStock();
  const [n, setN] = useState(inicial);
  const conPrecios = puedo("precios");
  const poner = (c: Partial<NotaEditable>) => setN({ ...n, ...c });
  const cambiar = (i: number, c: Partial<RenglonEditable>) => poner({ renglones: n.renglones.map((r, k) => (k === i ? { ...r, ...c } : r)) });
  const total = n.renglones.reduce((s, r) => s + (r.cantidad ?? 0) * r.precio, 0);
  const suyos = b.articulos.todas().filter((a) => a.proveedorId === n.proveedorId && a.estado === "activo");
  const falta = !n.proveedorId ? "Elegí el proveedor" : !n.renglones.length ? "Agregá qué se pide" : n.renglones.some((r) => !r.cantidad) ? "Falta una cantidad" : "";
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel titulo="Qué se pide" accion={!!n.renglones.length && <span className="text-sm text-piedra">{plural(n.renglones.length, "renglón", "renglones")}</span>} pegado>
        <ul className="divide-y divide-linea">
          {n.renglones.map((r, i) => {
            const a = b.articulos.de(r.articuloId);
            return (
              <li key={r.articuloId} className="grid gap-3 px-4 py-4 md:px-5">
                <div className="flex items-start justify-between gap-3">
                  <Ficha a={a} ruta={false} extra={<p className="text-sm text-piedra">Hay {cant(a.existencia, a.unidad)}</p>} />
                  <Boton tono="suave" Icono={Trash2} aria-label={`Sacar ${a.codigo}`} onClick={() => poner({ renglones: n.renglones.filter((_, k) => k !== i) })} className="text-piedra" />
                </div>
                <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 md:pl-14">
                  <Paso nombre={a.descripcion} valor={r.cantidad} unidad={a.unidad} presentacion={a.presentacion} onCambio={(cantidad) => cambiar(i, { cantidad })} />
                  {conPrecios && (
                    <div className="flex items-center gap-3">
                      <EntradaPrecio aria-label={`Precio por ${a.unidad} de ${a.codigo}`} valor={r.precio} onCambio={(precio) => cambiar(i, { precio })} className="w-36" />
                      <span className="min-w-24 text-right font-medium tabular-nums">{pesos((r.cantidad ?? 0) * r.precio)}</span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
          <li className="px-4 py-4 md:px-5">
            <BuscarArticulo
              onElegir={(e) => !n.renglones.some((r) => r.articuloId === e.articulo.id) && poner({ renglones: [...n.renglones, renglonPara(b, e.articulo.id, hoy)] })}
              muestras={(suyos.length ? suyos : b.articulos.todas()).slice(0, 3).map(muestraDe)}
              placeholder="Agregar un artículo"
              yaEsta={(a) => n.renglones.some((r) => r.articuloId === a.id)}
            />
          </li>
        </ul>
      </Panel>
      <div className="grid min-w-0 gap-5 lg:sticky lg:top-22">
        <Panel titulo="A quién y para qué">
          <div className="grid gap-4">
            <Campo nombre="Proveedor">
              {(id) => (
                <Selector id={id} value={n.proveedorId} onChange={(e) => poner({ proveedorId: e.target.value })}>
                  <option value="" disabled>
                    Elegir el proveedor
                  </option>
                  {b.proveedores.todas().map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </Selector>
              )}
            </Campo>
            <Campo nombre="Para una OC" ayuda="Solo si se compra especialmente para esa">
              {(id) => (
                <Selector id={id} value={n.ocId} onChange={(e) => poner({ ocId: e.target.value })}>
                  <option value="">Para el stock</option>
                  {ocsAbiertas(b).map((o) => (
                    <option key={o.id} value={o.id}>
                      OC {o.id}, {o.trabajo}
                    </option>
                  ))}
                </Selector>
              )}
            </Campo>
            <Campo nombre="Comentario">{(id) => <Area id={id} rows={2} value={n.comentario} onChange={(e) => poner({ comentario: e.target.value })} placeholder="Lo necesitamos antes del viernes" />}</Campo>
            {conPrecios && (
              <p className="flex items-baseline justify-between border-t border-linea pt-3">
                <span className="text-piedra">Total sin IVA</span>
                <span className="text-xl font-semibold tabular-nums">{pesos(total)}</span>
              </p>
            )}
            {!conPrecios && <p className="text-sm text-piedra">Los precios los completa {NOMBRE_ROL.panol}.</p>}
          </div>
        </Panel>
        <Pie>
          <Confirmar falta={falta} onClick={() => onGuardar(n)}>
            {texto}
          </Confirmar>
        </Pie>
      </div>
    </div>
  );
}
export const conPrecio = (r: { precio: number }) => (r.precio ? precio(r.precio) : "Sin precio");

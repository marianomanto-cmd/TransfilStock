import { Package, Trash2, Wrench } from "lucide-react";
import { useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { BuscarArticulo, muestraDe } from "@/components/stock/elegir";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Casilla, Entrada, EntradaPrecio, Opciones, Paso, Selector } from "@/components/ui/campos";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { dia, fechaCorta } from "@/lib/fechas";
import { pesos, plural } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { cotizacion, ocsAbiertas, papel, reposicion, sinFactura } from "@/lib/motor/consultas";
import { sinFacturar } from "@/lib/motor/operaciones/compras";
import { quienes } from "@/lib/motor/permisos";
import type { Tratamiento } from "@/lib/motor/tipos";

interface Linea {
  clave: string;
  recepcionId?: string;
  texto: string;
  articuloId?: string;
  cantidad: number | null;
  /** centavos por unidad, en la moneda de la factura */
  precio: number;
  tratamiento: Tratamiento;
  ocId: string;
}
const deRecepcion = (b: Base, recepcionId: string, cambio: number): Linea[] =>
  b.renglonesRecepcion
    .por("recepcionId", recepcionId)
    .filter((rr) => sinFacturar(rr) > 0)
    .map((rr) => ({ clave: rr.id, recepcionId, texto: rr.texto, articuloId: rr.articuloId, cantidad: sinFacturar(rr), precio: Math.round(rr.precioProvisorio / cambio), tratamiento: "stock", ocId: "" }));
/** Un número que le podría tocar a la próxima factura de ese proveedor. */
function proximo(b: Base, proveedorId: string) {
  const ultima = b.facturas.por("proveedorId", proveedorId).map((f) => f.numero).sort().at(-1);
  if (!ultima) return "";
  const [punto, n] = ultima.split("-");
  return `${punto}-${String(Number(n) + 3).padStart(n.length, "0")}`;
}

export default function FacturaNueva() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const { hacer, fallo, limpiar } = useHacer();
  const esperan = (proveedorId: string) => sinFactura(b).filter((r) => r.proveedorId === proveedorId);
  const abrir = (proveedorId: string) => {
    const primera = esperan(proveedorId)[0];
    return { proveedorId, numero: proximo(b, proveedorId), lineas: primera ? deRecepcion(b, primera.id, 1) : [] };
  };
  const [f, setF] = useState(() => ({ ...abrir(b.proveedores.get(consulta.get("proveedor"))?.id ?? ""), fecha: dia(hoy), moneda: "ARS" as "ARS" | "USD", cotizacion: cotizacion(b, hoy) }));
  const [cuantas, setCuantas] = useState(0);
  if (!puedo("cruce", "O")) return <SinPermiso quien={quienes(b, "cruce", "O")} />;
  const poner = (c: Partial<typeof f>) => {
    limpiar();
    setF({ ...f, ...c });
  };
  const cambiar = (clave: string, c: Partial<Linea>) => poner({ lineas: f.lineas.map((l) => (l.clave === clave ? { ...l, ...c } : l)) });
  const cambio = f.moneda === "USD" ? f.cotizacion : 1;
  const sumar = (l: Omit<Linea, "clave">) => {
    setCuantas(cuantas + 1);
    poner({ lineas: [...f.lineas, { ...l, clave: `n${cuantas}` }] });
  };
  const remitos = f.proveedorId ? esperan(f.proveedorId) : [];
  const neto = f.lineas.reduce((s, l) => s + (l.cantidad ?? 0) * l.precio, 0);
  const falta = !f.proveedorId
    ? "Elegí el proveedor"
    : !f.numero.trim()
      ? "Falta el número"
      : !f.lineas.length
        ? "Agregá los renglones"
        : f.lineas.some((l) => !l.cantidad || !l.precio)
          ? "Falta una cantidad o un precio"
          : f.lineas.some((l) => l.tratamiento !== "stock" && (!l.ocId || !l.texto.trim()))
            ? "Falta decir para qué OC es"
            : "";
  const suyos = b.articulos.todas().filter((a) => a.proveedorId === f.proveedorId && a.estado === "activo");
  const guardar = (
    <Confirmar
      falta={falta}
      onClick={() =>
        hacer(
          "cargarFactura",
          {
            proveedorId: f.proveedorId,
            numero: f.numero,
            fecha: f.fecha,
            moneda: f.moneda,
            cotizacion: cambio,
            renglones: f.lineas.map((l) => ({ texto: l.texto, articuloId: l.articuloId, cantidad: l.cantidad!, precio: l.precio, tratamiento: l.tratamiento, ocId: l.ocId || undefined })),
          },
          { bien: (r) => (r.estado === "cruzada" ? "Coincide todo: se aprobó sola" : r.estado === "con diferencias" ? "Hay algo que no coincide" : "Queda esperando el material"), ruta: (r) => `/cruce/${r.facturaId}` },
        )
      }
    >
      Cruzar la factura
    </Confirmar>
  );
  return (
    <>
      <Titulo atras={{ a: "/cruce", texto: "Facturas" }} detalle="En la versión real las facturas llegan solas desde Administración, donde ya se cargan hoy. Acá se puede inventar una para ver cómo se cruza.">
        Cargar una factura
      </Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5 lg:order-2 lg:sticky lg:top-22">
          <Panel titulo="Encabezado">
            <div className="grid gap-4">
              <Campo nombre="Proveedor">
                {(id) => (
                  <Selector id={id} value={f.proveedorId} onChange={(e) => poner({ ...abrir(e.target.value), moneda: "ARS" })}>
                    <option value="" disabled>
                      Elegir el proveedor
                    </option>
                    {b.proveedores.todas().map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                        {esperan(p.id).length ? `, ${plural(esperan(p.id).length, "remito espera", "remitos esperan")}` : ""}
                      </option>
                    ))}
                  </Selector>
                )}
              </Campo>
              <div className="grid gap-4 sm:max-lg:grid-cols-2">
                <Campo nombre="Número">{(id) => <Entrada id={id} value={f.numero} onChange={(e) => poner({ numero: e.target.value })} />}</Campo>
                <Campo nombre="Fecha">{(id) => <Entrada id={id} type="date" max={dia(hoy)} value={f.fecha} onChange={(e) => poner({ fecha: e.target.value })} />}</Campo>
              </div>
              <Opciones
                nombre="Moneda"
                valor={f.moneda}
                onCambio={(moneda) => moneda !== f.moneda && poner({ moneda, lineas: f.lineas.map((l) => ({ ...l, precio: Math.round(moneda === "USD" ? l.precio / f.cotizacion : l.precio * f.cotizacion) })) })}
                opciones={[
                  { id: "ARS", nombre: "En pesos" },
                  { id: "USD", nombre: "En dólares" },
                ]}
              />
              {f.moneda === "USD" && <Campo nombre="Tipo de cambio de la factura">{(id) => <EntradaPrecio id={id} valor={f.cotizacion * 100} onCambio={(c) => poner({ cotizacion: c / 100 })} />}</Campo>}
              <p className="flex items-baseline justify-between border-t border-linea pt-3">
                <span className="text-piedra">Neto, sin IVA</span>
                <span className="text-xl font-semibold tabular-nums">{pesos(neto * cambio)}</span>
              </p>
            </div>
          </Panel>
          {fallo && (
            <Aviso tono="mal" accion={fallo.seguir}>
              {fallo.mensaje}
            </Aviso>
          )}
          <Pie className="max-lg:hidden">
            {guardar}
          </Pie>
        </div>
        <div className="grid min-w-0 gap-5">
          {!f.proveedorId ? (
            <Panel>
              <Vacio titulo="Elegí de qué proveedor es">La app trae los remitos de ese proveedor que todavía esperan su factura.</Vacio>
            </Panel>
          ) : (
            <>
              {!!remitos.length && (
                <Panel titulo="Qué remitos factura">
                  <ul className="grid gap-3">
                    {remitos.map((r) => (
                      <li key={r.id}>
                        <Casilla marcada={f.lineas.some((l) => l.recepcionId === r.id)} onCambio={(si) => poner({ lineas: si ? [...f.lineas, ...deRecepcion(b, r.id, cambio)] : f.lineas.filter((l) => l.recepcionId !== r.id) })}>
                          <span className="font-medium">{papel(r)}</span>, {fechaCorta(r.fecha)}
                        </Casilla>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
              <Panel titulo="Renglones" accion={!!f.lineas.length && <span className="text-sm text-piedra">Cambiá un precio o una cantidad para ver cómo salta la diferencia</span>} pegado>
                <ul className="divide-y divide-linea">
                  {f.lineas.map((l) => {
                    const a = b.articulos.get(l.articuloId);
                    return (
                      <li key={l.clave} className="grid gap-3 px-4 py-4 md:px-5">
                        <div className="flex items-start justify-between gap-3">
                          {a ? (
                            <Ficha a={a} ruta={false} extra={l.texto !== a.descripcion && <p className="text-sm text-piedra">En la factura: {l.texto}</p>} />
                          ) : (
                            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                              <Campo nombre={l.tratamiento === "servicio" ? "Qué servicio es" : "Qué se compró"}>{(id) => <Entrada id={id} value={l.texto} onChange={(e) => cambiar(l.clave, { texto: e.target.value })} placeholder={l.tratamiento === "servicio" ? "Zincado de soportes" : "Vidrio templado a medida"} />}</Campo>
                              <Campo nombre="Para qué OC">
                                {(id) => (
                                  <Selector id={id} value={l.ocId} onChange={(e) => cambiar(l.clave, { ocId: e.target.value })}>
                                    <option value="" disabled>
                                      Elegir la OC
                                    </option>
                                    {ocsAbiertas(b).map((o) => (
                                      <option key={o.id} value={o.id}>
                                        OC {o.id}, {o.trabajo}
                                      </option>
                                    ))}
                                  </Selector>
                                )}
                              </Campo>
                            </div>
                          )}
                          <Boton tono="suave" Icono={Trash2} aria-label={`Sacar ${a?.codigo ?? "el renglón"}`} onClick={() => poner({ lineas: f.lineas.filter((x) => x.clave !== l.clave) })} className="text-piedra" />
                        </div>
                        <div className="flex flex-wrap items-start gap-x-5 gap-y-3 md:pl-14">
                          <Paso nombre={a?.descripcion ?? "el renglón"} valor={l.cantidad} unidad={a?.unidad ?? "u"} onCambio={(cantidad) => cambiar(l.clave, { cantidad })} />
                          <div className="flex items-center gap-3">
                            <EntradaPrecio aria-label={`Precio de ${a?.codigo ?? "el renglón"}`} moneda={f.moneda === "USD" ? "US$" : "$"} valor={l.precio} onCambio={(precio) => cambiar(l.clave, { precio })} className="w-36" />
                            <span className="min-w-24 text-right font-medium tabular-nums">{pesos((l.cantidad ?? 0) * l.precio * cambio)}</span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                  <li className="grid gap-3 px-4 py-4 md:px-5">
                    <BuscarArticulo
                      placeholder="Agregar un material"
                      muestras={(suyos.length ? suyos : b.articulos.todas()).slice(0, 3).map(muestraDe)}
                      yaEsta={(a) => f.lineas.some((l) => l.articuloId === a.id)}
                      onElegir={(e) => !f.lineas.some((l) => l.articuloId === e.articulo.id) && sumar({ texto: e.articulo.descripcion, articuloId: e.articulo.id, cantidad: e.articulo.pedir || 1, precio: Math.round((reposicion(b, e.articulo, hoy) ?? 0) / cambio), tratamiento: "stock", ocId: "" })}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-1 text-[15px] text-piedra">O algo que no pasa por el pañol:</span>
                      <Boton tam="sm" Icono={Package} onClick={() => sumar({ texto: "", cantidad: 1, precio: 0, tratamiento: "directo", ocId: "" })}>
                        Compra directa
                      </Boton>
                      <Boton tam="sm" Icono={Wrench} onClick={() => sumar({ texto: "", cantidad: 1, precio: 0, tratamiento: "servicio", ocId: "" })}>
                        Servicio
                      </Boton>
                    </div>
                  </li>
                </ul>
              </Panel>
            </>
          )}
          <Pie className="lg:hidden">
            {guardar}
          </Pie>
        </div>
      </div>
    </>
  );
}

import { Check, ScrollText, Truck, FileText, type LucideIcon } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { EstadoFactura, NOMBRE_TRATAMIENTO } from "@/components/stock/comprobantes";
import { ResolverReclamo } from "@/components/stock/reclamo";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Estado, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Opciones } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Tabla } from "@/components/ui/tabla";
import { useHacer } from "@/lib/estado/hacer";
import { tienda, useStock } from "@/lib/estado/tienda";
import { fechaCorta } from "@/lib/fechas";
import { cantidad as cant, pesos, pesosConSigno, porcentaje, precio } from "@/lib/formato";
import { r3 } from "@/lib/motor/base";
import { papel, reparto, tresVias } from "@/lib/motor/consultas";
import type { Decision } from "@/lib/motor/operaciones/compras";
import { NOMBRE_ROL, quienes } from "@/lib/motor/permisos";
import type { Factura as TFactura, Reclamo } from "@/lib/motor/tipos";

type Via = ReturnType<typeof tresVias>[number];
const LETRAS = ["cero", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"];
const enLetras = (n: number, uno: string, varios: string, masculino = false) => `${n === 1 && masculino ? "un" : (LETRAS[n] ?? n)} ${n === 1 ? uno : varios}`;
/** "$ 1.800 al stock y $ 1.200 a la OC 1042" */
function enFrase(partes: string[]) {
  return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : (partes[0] ?? "");
}
const alDestino = (n: string) => (n === "stock" ? "al valor del stock" : n.startsWith("OC ") ? `a la ${n}` : `a ${n}`);

export default function Factura({ id }: { id?: string }) {
  const { b, puedo } = useStock();
  const [reclamo, setReclamo] = useState<Reclamo | null>(null);
  if (!puedo("cruce")) return <SinPermiso quien={quienes(b, "cruce", "V")} />;
  const f = b.facturas.get(id);
  if (!f)
    return (
      <Panel>
        <Vacio titulo="Esa factura no está" accion={<BotonEnlace href="/cruce">Ver las facturas</BotonEnlace>} />
      </Panel>
    );
  const p = b.proveedores.de(f.proveedorId);
  const vias = tresVias(b, f.id);
  const notas = [...new Set(vias.map((v) => v.nota?.notaId).filter(Boolean))].map((n) => b.notas.de(n!));
  const recepciones = [...new Set(vias.flatMap((v) => v.recepciones))].filter((r) => r.tipo !== "factura" || r.documento !== f.numero);
  const conProblema = vias.filter((v) => v.rf.estado === "diferencia");
  const reclamos = b.reclamos.todas().filter((r) => vias.some((v) => v.rf.id === r.renglonFacturaId));
  const total = vias.reduce((s, v) => s + v.rf.cantidad * v.rf.precio, 0);
  const unidad = (v: Via) => v.articulo?.unidad ?? "u";
  const comprobantes = 1 + notas.length + recepciones.length;
  const resumen = `${enLetras(comprobantes, "comprobante", "comprobantes", true)}, ${enLetras(vias.length, "renglón", "renglones", true)}, ${conProblema.length ? enLetras(conProblema.length, "diferencia", "diferencias") : "ninguna diferencia"}`;
  return (
    <>
      <Titulo atras={{ a: "/cruce", texto: "Facturas" }} detalle={<span className="inline-block first-letter:uppercase">{resumen}.</span>} acciones={<EstadoFactura f={f} />}>
        {p.nombre}
      </Titulo>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Comprobante Icono={ScrollText} nombre="Nota de pedido">
          {notas.length ? notas.map((n) => <Linea key={n.id} ruta={`/notas/${n.id}`} texto={`N.P. ${n.numero}`} fecha={n.fecha} />) : <span className="text-piedra">Se compró sin nota</span>}
        </Comprobante>
        <Comprobante Icono={Truck} nombre={recepciones.length > 1 ? "Remitos" : "Remito"}>
          {recepciones.length ? (
            recepciones.map((r) => <Linea key={r.id} ruta={`/recepciones/${r.id}`} texto={papel(r).replace("Remito ", "")} fecha={r.fecha} />)
          ) : (
            <span className="text-piedra">{vias.some((v) => v.recepciones.length) ? "La factura vino con el material" : "Todavía no llegó"}</span>
          )}
        </Comprobante>
        <Comprobante Icono={FileText} nombre="Factura">
          <Linea texto={f.numero} fecha={f.fecha} />
          <span className="block text-sm text-piedra">
            {pesos(total)} sin IVA{f.moneda === "USD" && `, en dólares a ${precio(f.cotizacion * 100)}`}
          </span>
        </Comprobante>
      </div>
      <Panel titulo="Renglón por renglón" pegado>
        <Tabla
          filas={vias}
          clave={(v) => v.rf.id}
          columnas={[
            {
              titulo: "Artículo",
              movil: "titulo",
              celda: (v) =>
                v.articulo ? (
                  <Ficha a={v.articulo} />
                ) : (
                  <div>
                    <p className="font-medium">{v.rf.texto}</p>
                    <p className="text-sm text-piedra">
                      {NOMBRE_TRATAMIENTO[v.rf.tratamiento]}
                      {v.rf.ocId && `, OC ${v.rf.ocId}`}
                    </p>
                  </div>
                ),
            },
            { titulo: "Pedido", numero: true, siHay: (v) => v.pedido != null, celda: (v) => (v.pedido == null ? <Nada /> : cant(v.pedido, unidad(v))) },
            { titulo: "Recibido", numero: true, siHay: (v) => !!v.articulo, celda: (v) => (v.articulo ? <span className={v.recibido < v.rf.cantidad && v.rf.estado === "diferencia" && v.rf.motivo !== "precio" ? "font-semibold text-rojo" : undefined}>{cant(v.recibido, unidad(v))}</span> : <Nada />) },
            { titulo: "Facturado", numero: true, celda: (v) => (v.articulo ? cant(v.rf.cantidad, unidad(v)) : String(v.rf.cantidad)) },
            { titulo: "Precio pedido", numero: true, siHay: (v) => v.precioPedido != null, celda: (v) => (v.precioPedido == null ? <Nada /> : precio(v.precioPedido)) },
            { titulo: "Precio factura", numero: true, celda: (v) => <span className={v.rf.motivo?.includes("precio") ? "font-semibold text-rojo" : undefined}>{precio(v.rf.precio)}</span> },
            { titulo: "Resultado", movil: "pie", celda: (v) => <Resultado v={v} /> },
          ]}
        />
      </Panel>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        {!!conProblema.length && <Resolver key={conProblema.map((v) => v.rf.id + v.rf.motivo).join()} f={f} vias={conProblema} />}
        {!!reclamos.length && (
          <Panel titulo="Reclamos" pegado>
            <ul className="divide-y divide-linea">
              {reclamos.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:px-5">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-medium">{r.detalle.replace(/^Factura \S+: /, "").replace(/^./, (x) => x.toUpperCase())}</p>
                    <p className="text-[15px] text-piedra">{r.estado === "resuelto" ? r.respuesta : `Son ${pesos(r.importe)}. Espera que conteste el proveedor.`}</p>
                  </div>
                  {r.estado === "pendiente" && puedo("cruce", "O") && (
                    <Boton tam="sm" onClick={() => setReclamo(r)}>
                      Contestó el proveedor
                    </Boton>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <DondeFue f={f} />
      </div>
      {reclamo && <ResolverReclamo r={reclamo} onCerrar={() => setReclamo(null)} />}
    </>
  );
}

const Nada = () => <span className="text-linea-fuerte">–</span>;
function Comprobante({ Icono, nombre, children }: { Icono: LucideIcon; nombre: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 gap-3 rounded-xl border border-linea bg-hoja px-4 py-3.5">
      <Icono size={20} className="mt-0.5 shrink-0 text-piedra" aria-hidden />
      <div className="min-w-0">
        <h2 className="text-sm text-piedra">{nombre}</h2>
        <div className="text-[15px] font-medium">{children}</div>
      </div>
    </section>
  );
}
function Linea({ ruta, texto, fecha }: { ruta?: string; texto: string; fecha: string }) {
  const adentro = `${texto}, ${fechaCorta(fecha)}`;
  return ruta ? (
    <Enlace href={ruta} className="block underline underline-offset-3">
      {adentro}
    </Enlace>
  ) : (
    <span className="block">{adentro}</span>
  );
}

const faltan = (v: Via) => r3(v.rf.cantidad - v.rf.reclamada - v.recibido);
const cambioDePrecio = (v: Via) => (v.precioPedido ? v.rf.precio / v.precioPedido - 1 : 0);
function Resultado({ v }: { v: Via }) {
  const { rf } = v;
  if (rf.tratamiento !== "stock") return <Estado>{rf.tratamiento === "chapa" ? "Se cruza con Producción" : "No pasa por el pañol"}</Estado>;
  if (rf.estado === "diferencia")
    return (
      <span className="flex flex-wrap gap-1.5">
        {rf.motivo?.includes("precio") && <Estado tono="mal">{`Precio ${porcentaje(Math.abs(cambioDePrecio(v)))} ${cambioDePrecio(v) > 0 ? "mayor" : "menor"}`}</Estado>}
        {rf.motivo?.includes("cantidad") && <Estado tono="mal">{`Faltan ${cant(faltan(v), v.articulo?.unidad ?? "u")}`}</Estado>}
      </span>
    );
  if (rf.estado === "sin recibir") return <Estado tono="aviso">{v.recibido ? "El resto no llegó" : "Todavía no llegó"}</Estado>;
  if (rf.estado === "reclamado") return <Estado tono="aviso">{rf.reclamada ? `Se reclaman ${cant(rf.reclamada, v.articulo?.unidad ?? "u")}` : "Se reclama el precio"}</Estado>;
  return <Estado tono="ok">{rf.estado === "aprobado" ? "Precio aprobado" : "Coincide"}</Estado>;
}

/** Qué se hace con cada diferencia, y a dónde iría cada peso antes de confirmar. */
function Resolver({ f, vias }: { f: TFactura; vias: Via[] }) {
  const { b, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const [precios, setPrecios] = useState<Record<string, Decision>>({});
  const [cantidades, setCantidades] = useState<Record<string, Decision>>({});
  const decisiones = useMemo(
    () => vias.flatMap((v) => [cantidades[v.rf.id], precios[v.rf.id]].filter(Boolean).map((decision) => ({ renglonId: v.rf.id, decision }))),
    [vias, precios, cantidades],
  );
  // Se prueba con los datos de verdad y se deja todo como estaba.
  const va = useMemo(() => (decisiones.some((d) => d.decision === "aprobar") && b ? tienda.ensayar("resolverCruce", { decisiones }, (x, grupo) => reparto(x, x.ajustes.por("grupo", grupo))) : undefined), [b, decisiones]);
  if (!puedo("cruce", "O")) return <Aviso tono="aviso" titulo="Espera que la resuelvan">{NOMBRE_ROL.panol} reclama lo que falta y {NOMBRE_ROL.administracion} aprueba los precios.</Aviso>;
  const aprueba = puedo("cruce", "A");
  const de = (que: string) => vias.filter((v) => v.rf.motivo?.includes(que)).length;
  const cuantas = de("cantidad") + (aprueba ? de("precio") : 0);
  const queda = decisiones.length < cuantas ? "Guardado. Queda algo por resolver" : !aprueba && de("precio") ? `Guardado. El precio lo aprueba ${NOMBRE_ROL.administracion}` : "";
  const partes = va ? [...(va.stock ? [["stock", va.stock] as [string, number]] : []), ...va.destinos] : [];
  return (
    <div className="grid min-w-0 gap-5">
      <Panel titulo="Qué hacemos con cada diferencia" pegado>
        <ul className="divide-y divide-linea">
          {vias.map((v) => {
            const u = v.articulo?.unidad ?? "u";
            const dePrecio = v.rf.motivo?.includes("precio");
            const deCantidad = v.rf.motivo?.includes("cantidad");
            const enJuego = Math.round((v.recibido - v.rf.cruzada) * (v.rf.precio - (v.precioPedido ?? 0)));
            return (
              <li key={v.rf.id} className="grid gap-4 px-4 py-4 md:px-5">
                {dePrecio && (
                  <div>
                    <p className="mb-2.5 text-[15px]">
                      <span className="font-mono font-medium tracking-[-0.03em]">{v.articulo?.codigo}</span> se pactó a {precio(v.precioPedido ?? 0)} y vino a {precio(v.rf.precio)}. En {cant(r3(v.recibido - v.rf.cruzada), u)} son {pesos(Math.abs(enJuego))} {enJuego > 0 ? "más" : "menos"}.
                    </p>
                    {aprueba ? (
                      <Opciones
                        nombre={`Precio de ${v.articulo?.codigo}`}
                        valor={precios[v.rf.id]}
                        onCambio={(d) => setPrecios({ ...precios, [v.rf.id]: d })}
                        opciones={[
                          { id: "aprobar", nombre: "Aprobar el precio", detalle: `Pasa a costar ${precio(v.rf.precio)}` },
                          ...(enJuego > 0 ? [{ id: "reclamar precio" as const, nombre: "Reclamar la diferencia", detalle: `El costo queda en ${precio(v.precioPedido ?? 0)}` }] : []),
                        ]}
                      />
                    ) : (
                      <p className="text-[15px] text-piedra">El precio lo aprueba {NOMBRE_ROL.administracion}.</p>
                    )}
                  </div>
                )}
                {deCantidad && (
                  <div>
                    <p className="mb-2.5 text-[15px]">
                      <span className="font-mono font-medium tracking-[-0.03em]">{v.articulo?.codigo}</span>: facturaron {cant(v.rf.cantidad, u)} y llegaron {cant(v.recibido, u)}. Los {cant(faltan(v), u)} que faltan son {pesos(faltan(v) * v.rf.precio)}.
                    </p>
                    <Opciones
                      nombre={`Faltante de ${v.articulo?.codigo}`}
                      valor={cantidades[v.rf.id]}
                      onCambio={(d) => setCantidades({ ...cantidades, [v.rf.id]: d })}
                      opciones={[
                        { id: "reclamar faltante", nombre: "Reclamar faltante", detalle: "Que lo manden o hagan nota de crédito" },
                        { id: "esperar", nombre: "Esperar", detalle: "Avisaron que viene en otra entrega" },
                      ]}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
      {!!partes.length && (
        <Aviso tono="activo" titulo="A dónde va la diferencia">
          {partes.some(([n]) => n !== "stock") ? `Parte de ese material ya se usó: ${enFrase(partes.map(([n, x]) => `${pesosConSigno(x)} ${alDestino(n)}`))}.` : `Todo sigue en el pañol: ${pesosConSigno(partes[0][1])} al valor del stock.`}
        </Aviso>
      )}
      {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      {!!cuantas && (
        <Pie>
          <Confirmar falta={decisiones.length ? "" : cuantas > 1 ? "Elegí qué hacer con cada diferencia" : "Elegí qué hacer con la diferencia"} onClick={() => hacer("resolverCruce", { decisiones }, { bien: queda || `Factura ${f.numero} resuelta` })}>
            {decisiones.length < cuantas ? `Confirmar ${decisiones.length} de ${cuantas}` : "Confirmar"}
          </Confirmar>
        </Pie>
      )}
    </div>
  );
}

/** Lo que cambió en los costos cuando se cruzó esta factura. */
function DondeFue({ f }: { f: TFactura }) {
  const { b } = useStock();
  const suyos = new Set(b.renglonesFactura.por("facturaId", f.id).map((r) => r.articuloId));
  const ajustes = [...suyos].flatMap((a) => b.ajustes.por("articuloId", a)).filter((a) => a.motivo === `Factura ${f.numero}`);
  if (!ajustes.length) return f.estado === "cruzada" ? <Aviso tono="ok" titulo="Los costos no cambiaron">Se facturó al mismo precio con que había entrado al stock.</Aviso> : null;
  const { stock, destinos } = reparto(b, ajustes);
  const filas: [string, number][] = [...(stock ? [["Valor del stock", stock] as [string, number]] : []), ...destinos];
  if (!filas.length) return null;
  return (
    <Panel titulo="Qué costos corrigió esta factura" pegado>
      <ul className="divide-y divide-linea">
        {filas.map(([n, x]) => (
          <li key={n} className="flex items-baseline justify-between gap-4 px-4 py-3 text-[15px] md:px-5">
            <span className="inline-flex items-center gap-2">
              <Check size={16} className="text-verde" aria-hidden />
              {n.startsWith("OC ") ? (
                <Enlace href={`/oc/${n.slice(3).split(",")[0]}`} className="underline underline-offset-3">
                  {n}
                </Enlace>
              ) : (
                n
              )}
            </span>
            <span className="font-medium whitespace-nowrap tabular-nums">{pesosConSigno(x)}</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">El material había entrado con un precio provisorio. La corrección queda escrita con su fecha: el movimiento original no se toca.</p>
    </Panel>
  );
}

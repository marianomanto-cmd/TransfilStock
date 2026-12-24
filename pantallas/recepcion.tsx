import { FileCheck2, QrCode, Undo2 } from "lucide-react";
import { useState } from "react";
import { BotonAnular } from "@/components/stock/anular";
import { Ficha } from "@/components/stock/articulo";
import { EstadoRecepcion } from "@/components/stock/comprobantes";
import { ElegirSeries } from "@/components/stock/elegir";
import { Papel } from "@/components/stock/papel";
import { Aviso, Dato, Estado, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Campo, Entrada, Opciones, Paso } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Hoja } from "@/components/ui/hoja";
import { Tabla } from "@/components/ui/tabla";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { dia, fechaCorta, hace, hora } from "@/lib/fechas";
import { cantidad as cant, conSigno, pesos, precio } from "@/lib/formato";
import { papel } from "@/lib/motor/consultas";
import { r3 } from "@/lib/motor/base";
import { quienes } from "@/lib/motor/permisos";
import type { Recepcion as TRecepcion, RenglonRecepcion } from "@/lib/motor/tipos";

export default function Recepcion({ id }: { id?: string }) {
  const { b, hoy, puedo } = useStock();
  const [devuelve, setDevuelve] = useState<RenglonRecepcion | null>(null);
  if (!puedo("ingresos")) return <SinPermiso quien={quienes(b, "ingresos", "V")} />;
  const r = b.recepciones.get(id);
  if (!r)
    return (
      <Panel>
        <Vacio titulo="Esa recepción no existe" accion={<BotonEnlace href="/recepciones">Ver las recepciones</BotonEnlace>} />
      </Panel>
    );
  const p = b.proveedores.de(r.proveedorId);
  const nota = b.notas.get(r.notaId);
  const renglones = b.renglonesRecepcion.por("recepcionId", r.id);
  const conPrecios = puedo("precios");
  const opera = puedo("ingresos", "O") && r.estado !== "anulada";
  const entrada = (rr: RenglonRecepcion) => b.movimientos.por("renglonId", rr.id).find((m) => m.tipo === "ingreso" && !m.anulaA);
  const grupo = renglones.map(entrada).find(Boolean)?.grupo;
  const articulo = (rr: RenglonRecepcion) => b.articulos.de(rr.articuloId);
  const series = (rr: RenglonRecepcion) => b.movimientos.por("renglonId", rr.id).filter((m) => m.tipo === "ingreso" && m.serieId && !m.anulaA).map((m) => b.series.de(m.serieId!).numero);
  const facturas = [...new Set(renglones.flatMap((rr) => b.cruces.por("renglonRecepcionId", rr.id).filter((x) => !x.anulado).map((x) => b.renglonesFactura.de(x.renglonFacturaId).facturaId)))].map((f) => b.facturas.de(f));
  const falto = renglones.filter((rr) => rr.segunPapel !== rr.cantidad);
  const inicial = b.personas.de(r.usuarioId);
  return (
    <>
      <Titulo
        atras={{ a: "/recepciones", texto: "Recepciones" }}
        detalle={
          <>
            <span className="font-medium text-tinta">{p.nombre}</span>. Lo recibió {inicial.nombre} {hace(r.fecha, hoy)}, a las {hora(r.fecha)}.
          </>
        }
        acciones={
          <>
            <EstadoRecepcion r={r} />
            {r.estado !== "anulada" && (
              <BotonEnlace href={`/etiquetas?articulos=${[...new Set(renglones.map((x) => x.articuloId))].join(",")}`} Icono={QrCode}>
                Etiquetas
              </BotonEnlace>
            )}
            {opera && grupo && <BotonAnular grupo={grupo} que="el ingreso" />}
          </>
        }
      >
        {papel(r)}
      </Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        <div className="grid min-w-0 gap-5">
          {r.tipo === "interno" && r.estado !== "anulada" && <Completar r={r} />}
          {!!falto.length && r.estado !== "anulada" && (
            <Aviso tono="aviso" titulo={falto.length === 1 ? "Un renglón no vino como dice el papel" : `${falto.length} renglones no vinieron como dice el papel`}>
              Entró lo que se contó. La diferencia se ve cuando llega la factura, para reclamarla.
            </Aviso>
          )}
          <Panel titulo="Qué entró" pegado>
            <Tabla
              filas={renglones}
              clave={(rr) => rr.id}
              columnas={[
                {
                  titulo: "Artículo",
                  movil: "titulo",
                  celda: (rr) => (
                    <Ficha
                      a={articulo(rr)}
                      extra={
                        <div className="mt-0.5 text-sm text-piedra">
                          {rr.texto !== articulo(rr).descripcion && <p>En el papel: {rr.texto}</p>}
                          <p>
                            Se guardó en <span className="font-mono tracking-[-0.03em] whitespace-nowrap">{entrada(rr)?.ubicacionId}</span>
                          </p>
                          {!!series(rr).length && <p>Serie {series(rr).join(", ")}</p>}
                          {entrada(rr)?.loteId && <p>Lote {b.lotes.de(entrada(rr)!.loteId!).numero}, vence el {fechaCorta(b.lotes.de(entrada(rr)!.loteId!).vence)}</p>}
                        </div>
                      }
                    />
                  ),
                },
                { titulo: "Papel", numero: true, celda: (rr) => cant(rr.segunPapel, articulo(rr).unidad) },
                {
                  titulo: "Contado",
                  numero: true,
                  celda: (rr) => (
                    <span className="inline-flex flex-wrap items-center justify-end gap-2">
                      {rr.segunPapel !== rr.cantidad && <Estado tono="aviso">{conSigno(r3(rr.cantidad - rr.segunPapel))}</Estado>}
                      {cant(rr.cantidad, articulo(rr).unidad)}
                    </span>
                  ),
                },
                ...(conPrecios
                  ? [
                      {
                        titulo: "Precio",
                        numero: true,
                        celda: (rr: RenglonRecepcion) => (rr.facturado > 0 ? precio(rr.importeFacturado / rr.facturado) : rr.precioProvisorio ? <span className="text-piedra">{precio(rr.precioProvisorio)}</span> : <span className="text-ambar">Sin precio</span>),
                      },
                    ]
                  : []),
                ...(opera
                  ? [
                      {
                        titulo: "Devolver",
                        movil: "pie" as const,
                        siHay: (rr: RenglonRecepcion) => rr.cantidad > rr.devuelto,
                        celda: (rr: RenglonRecepcion) =>
                          rr.cantidad > rr.devuelto ? (
                            <Boton tam="sm" tono="suave" Icono={Undo2} onClick={() => setDevuelve(rr)}>
                              {rr.devuelto ? `Van ${cant(rr.devuelto, articulo(rr).unidad)}` : "Devolver"}
                            </Boton>
                          ) : (
                            <Estado>Devuelto</Estado>
                          ),
                      },
                    ]
                  : []),
              ]}
            />
            {conPrecios && renglones.some((rr) => rr.facturado < rr.cantidad - rr.devuelto) && r.estado !== "anulada" && (
              <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">Los precios en gris son provisorios: salen de la nota de pedido o de la última compra, y se corrigen solos cuando se cruza la factura.</p>
            )}
          </Panel>
        </div>
        <div className="grid min-w-0 gap-5">
          <Panel titulo="Comprobantes">
            <dl className="grid gap-3">
              <Dato nombre="Nota de pedido">
                {nota ? (
                  puedo("notas", "P") ? (
                    <Enlace href={`/notas/${nota.id}`} className="underline underline-offset-3">
                      N.P. {nota.numero}
                    </Enlace>
                  ) : (
                    `N.P. ${nota.numero}`
                  )
                ) : (
                  <span className="font-normal text-piedra">Se compró sin nota de pedido</span>
                )}
              </Dato>
              <Dato nombre={r.tipo === "interno" ? "Comprobante interno" : r.tipo === "factura" ? "Factura que vino con el material" : "Remito"}>
                {r.documento}, {fechaCorta(r.fechaDocumento)}
              </Dato>
              {r.motivo && <Dato nombre="Nota">{r.motivo}</Dato>}
              {r.tipo !== "factura" && (
                <Dato nombre="Factura">
                  {facturas.length ? (
                    facturas.map((f) =>
                      puedo("cruce", "V") ? (
                        <Enlace key={f.id} href={`/cruce/${f.id}`} className="block underline underline-offset-3">
                          {f.numero}, {fechaCorta(f.fecha)}
                        </Enlace>
                      ) : (
                        <span key={f.id} className="block">
                          {f.numero}, {fechaCorta(f.fecha)}
                        </span>
                      ),
                    )
                  ) : (
                    <span className="font-normal text-piedra">Todavía no llegó</span>
                  )}
                </Dato>
              )}
            </dl>
            {r.tipo !== "interno" && !facturas.length && r.estado !== "anulada" && puedo("cruce", "O") && (
              <BotonEnlace href={`/cruce/nueva?proveedor=${r.proveedorId}`} Icono={FileCheck2} className="mt-4 w-full">
                Cargar la factura
              </BotonEnlace>
            )}
          </Panel>
          {r.tipo !== "interno" && (r.tipo === "remito" || conPrecios) && (
            <figure>
              <Papel
                b={b}
                chico
                papel={{ id: r.id, prueba: "", tipo: r.tipo, proveedorId: r.proveedorId, numero: r.documento, fecha: r.fechaDocumento, renglones: renglones.map((rr) => ({ texto: rr.texto, cantidad: rr.segunPapel, unidad: articulo(rr).unidad, precio: rr.facturado ? rr.importeFacturado / rr.facturado : rr.precioProvisorio, series: series(rr).length ? series(rr) : undefined })) }}
              />
              <figcaption className="mt-2 text-sm text-piedra">En la versión real acá está la foto del papel, guardada en la carpeta del proveedor en Drive.</figcaption>
            </figure>
          )}
        </div>
      </div>
      {devuelve && <Devolver key={devuelve.id} rr={devuelve} onCerrar={() => setDevuelve(null)} />}
    </>
  );
}

/** Llegó el remito de algo que había entrado sin papel. */
function Completar({ r }: { r: TRecepcion }) {
  const { hoy, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const [numero, setNumero] = useState("");
  const [fecha, setFecha] = useState(dia(hoy));
  if (!puedo("ingresos", "O")) return <Aviso tono="aviso" titulo="Entró sin remito">{r.motivo}</Aviso>;
  return (
    <Panel titulo="Falta el remito">
      <p className="mb-4 max-w-[60ch] text-[15px] text-piedra">El material ya cuenta en el stock. Cuando aparezca el papel, cargá su número: hasta entonces no se puede cruzar con la factura ni cerrar el mes sin avisar.</p>
      <form
        className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_170px_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          hacer("completarPapel", { recepcionId: r.id, documento: numero, fechaDocumento: fecha }, { bien: "Remito cargado", detalle: "Ya se puede cruzar con la factura." });
        }}
      >
        <Campo nombre="Número del remito">{(id) => <Entrada id={id} value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="0006-00021903" />}</Campo>
        <Campo nombre="Fecha">{(id) => <Entrada id={id} type="date" max={dia(hoy)} value={fecha} onChange={(e) => setFecha(e.target.value)} />}</Campo>
        <Boton type="submit" tono="principal" className="h-11 sm:mt-7.5">
          Guardar
        </Boton>
      </form>
      {fallo && (
        <Aviso tono="mal" className="mt-4" accion={fallo.seguir}>
          {fallo.mensaje}
        </Aviso>
      )}
    </Panel>
  );
}

const MOTIVOS = ["Vino fallado", "No es lo que se pidió", "Vino de más"];
function Devolver({ rr, onCerrar }: { rr: RenglonRecepcion; onCerrar: () => void }) {
  const { b, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const a = b.articulos.de(rr.articuloId);
  const max = Math.min(r3(rr.cantidad - rr.devuelto), Math.max(0, a.existencia));
  const suyas = new Set(b.movimientos.por("renglonId", rr.id).map((m) => m.serieId));
  const [n, setN] = useState<number | null>(a.control === "s" ? 0 : max);
  const [series, setSeries] = useState<string[]>([]);
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const p = b.proveedores.de(b.recepciones.de(rr.recepcionId).proveedorId);
  const cuanto = a.control === "s" ? series.length : (n ?? 0);
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo={`Devolver a ${p.nombre}`}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton
            tono="principal"
            disabled={!cuanto}
            onClick={() =>
              hacer("devolverAProveedor", { renglonId: rr.id, cantidad: cuanto, series: a.control === "s" ? series : undefined, motivo }, { bien: `Salen ${cant(cuanto, a.unidad)} de ${a.codigo}`, detalle: "Queda un reclamo abierto hasta que llegue la nota de crédito.", deshacer: "Se devolvió por error" }) && onCerrar()
            }
          >
            Devolver
          </Boton>
        </>
      }
    >
      <div className="grid gap-5">
        <Ficha a={a} ruta={false} extra={<p className="text-sm text-piedra">Quedan {cant(a.existencia, a.unidad)} en el pañol</p>} />
        {a.control === "s" ? <ElegirSeries articulo={a} valor={series} onCambio={setSeries} entre={(s) => suyas.has(s.id)} /> : <Paso grande nombre={a.descripcion} valor={n} onCambio={setN} unidad={a.unidad} max={max} />}
        <Opciones nombre="Motivo" valor={motivo} onCambio={setMotivo} opciones={MOTIVOS.map((m) => ({ id: m, nombre: m }))} />
        {puedo("precios") && a.promedio != null && cuanto > 0 && <p className="text-[15px] text-piedra">Para reclamar: cerca de {pesos(cuanto * a.promedio)}, al costo con que entró.</p>}
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

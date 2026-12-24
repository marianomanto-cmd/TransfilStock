import { useEffect, useMemo, useState } from "react";
import { Barras, BarraApilada, COLOR } from "@/components/graficos";
import { Dato, Estado, Panel, Vacio } from "@/components/ui/basicos";
import { Enlace } from "@/components/ui/enlace";
import { Hoja } from "@/components/ui/hoja";
import { Tabla } from "@/components/ui/tabla";
import { tienda, useStock } from "@/lib/estado/tienda";
import { diaCorto, fechaCorta } from "@/lib/fechas";
import { cantidad as cant, pesos, pesosConSigno, porcentaje, precio } from "@/lib/formato";
import { type ConsumoOc, PARTES, type Parte, type RenglonCosto, anulado, comprasDetras, consumoOc, contraLista, costoOc } from "@/lib/motor/consultas";
import type { Movimiento, Oc } from "@/lib/motor/tipos";
import { Ficha } from "./articulo";

const COLOR_PARTE: Record<Parte, string> = { materiales: COLOR.naranja, manoObra: COLOR.azul, chapa: COLOR.oro, directas: COLOR.violeta, terceros: COLOR.verde };
const DE_DONDE: Record<Exclude<Parte, "materiales">, string> = {
  manoObra: "Son las horas cargadas a la OC, al valor que ya calcula Administración.",
  chapa: "Es lo que consumieron sus OPI, al precio de la factura del proveedor. En la versión real se lee de Producción.",
  directas: "Son renglones de factura que van derecho a la OC, sin pasar por el pañol.",
  terceros: "Son trabajos y fletes que se facturaron para esta OC.",
};

/** Cuánto lleva costado una OC, abierto hasta el papel que originó cada peso. */
export function CostoOc({ oc }: { oc: Oc }) {
  const { b, puedo } = useStock();
  const [parte, setParte] = useState<Parte>("materiales");
  const [sigue, setSigue] = useState<string | null>(null);
  const c = useMemo(() => costoOc(b, oc.id), [b, oc.id]);
  // Lo que falta de la lista, a lo que vale hoy: adelanta en cuánto puede terminar.
  const porVenir = useMemo(() => contraLista(b, oc.id).reduce((s, x) => s + Math.max(0, x.previsto - x.entregado) * (x.articulo.promedio ?? x.articulo.ultimoPrecio ?? 0), 0), [b, oc.id]);
  useEffect(() => {
    tienda.vista(`/oc/${oc.id}:costo`);
  }, [oc.id]);
  const partes = (Object.keys(PARTES) as Parte[]).map((id) => ({ id, nombre: PARTES[id], valor: c.totales[id], color: COLOR_PARTE[id] }));
  const conVenta = puedo("importe");
  if (!c.total)
    return (
      <Panel>
        <Vacio titulo="Todavía no tiene costo">Cuando salga material para esta OC, va a aparecer acá.</Vacio>
      </Panel>
    );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
      <div className="grid min-w-0 gap-5">
        <Panel>
          <p className="text-[15px] text-piedra">{oc.estado === "terminada" ? "Costo final" : "Costo a la fecha"}</p>
          <p className="mt-0.5 mb-4 text-3xl font-semibold tracking-[-0.02em] tabular-nums md:text-4xl">{pesos(c.total)}</p>
          <BarraApilada partes={partes} texto={pesos} elegida={parte} onElegir={(id) => setParte(id as Parte)} />
          <p className="mt-3 text-sm text-piedra">Es el costo directo, sin el reparto de los gastos indirectos. Tocá una parte para ver de dónde sale.</p>
        </Panel>
        <Panel titulo={PARTES[parte]} accion={<span className="font-semibold tabular-nums">{pesos(c.totales[parte])}</span>} pegado>
          {parte === "materiales" ? <Materiales oc={oc} consumo={c.consumo} total={c.totales.materiales} onSeguir={setSigue} /> : <Renglones filas={c.partes[parte]} nota={DE_DONDE[parte]} />}
        </Panel>
      </div>
      <div className="grid min-w-0 gap-5">
        <Panel titulo="La cuenta">
          <dl className="grid gap-3.5">
            {conVenta && (
              <>
                <Dato nombre="Se vendió en, sin IVA">{pesos(oc.importe)}</Dato>
                <Dato nombre="El costo es">{porcentaje(c.total / oc.importe)} de la venta</Dato>
              </>
            )}
            {oc.estado === "abierta" && porVenir > 0 && (
              <Dato nombre="Falta entregar de la lista">
                {pesos(porVenir)} <span className="font-normal text-piedra">a los precios de hoy</span>
              </Dato>
            )}
            {c.provisorio > 0 && (
              <Dato nombre="Todavía provisorio">
                {pesos(c.provisorio)} <span className="font-normal text-piedra">en materiales sin factura</span>
              </Dato>
            )}
            {c.deInicial > 0 && (
              <Dato nombre="Del inventario inicial">
                {pesos(c.deInicial)}
                <span className="mt-0.5 block text-sm font-normal text-piedra">Ya se había contado como gasto cuando se compró. Suma al costo de la OC, y el resultado del mes no lo cuenta dos veces.</span>
              </Dato>
            )}
          </dl>
        </Panel>
        {oc.maquinas.length > 1 && <PorMaquina oc={oc} />}
      </div>
      <Seguir oc={oc} articuloId={sigue} onCerrar={() => setSigue(null)} />
    </div>
  );
}

function PorMaquina({ oc }: { oc: Oc }) {
  const { b } = useStock();
  const barras = oc.maquinas.map((m) => ({ id: m, nombre: m, valor: consumoOc(b, oc.id, m).reduce((s, x) => s + x.importe, 0) }));
  return (
    <Panel titulo="Materiales por máquina">
      <Barras barras={barras} texto={pesos} className="-mx-2" />
    </Panel>
  );
}

function Materiales({ oc, consumo, total, onSeguir }: { oc: Oc; consumo: ConsumoOc[]; total: number; onSeguir: (articuloId: string) => void }) {
  const filas = consumo.filter((x) => x.cantidad || x.importe);
  return (
    <Tabla
      filas={filas}
      clave={(x) => x.articulo.id}
      planilla={`materiales OC ${oc.id}`}
      vacio={<Vacio titulo="Todavía no salió nada del pañol" />}
      orden={["Importe", -1]}
      columnas={[
        {
          titulo: "Artículo",
          movil: "titulo",
          valor: (x) => x.articulo.codigo,
          celda: (x) => (
            <Ficha
              a={x.articulo}
              extra={
                x.provisorio && (
                  <Estado tono="aviso" className="mt-1">
                    Costo provisorio
                  </Estado>
                )
              }
            />
          ),
        },
        { titulo: "Descripción", soloPlanilla: true, valor: (x) => x.articulo.descripcion, celda: () => null },
        { titulo: "Cantidad", numero: true, movil: "extremo", valor: (x) => x.cantidad, celda: (x) => cant(x.cantidad, x.articulo.unidad) },
        {
          titulo: "Importe",
          numero: true,
          movil: "extremo",
          valor: (x) => x.importe,
          planilla: (x) => x.importe / 100,
          celda: (x) => (
            <button type="button" onClick={() => onSeguir(x.articulo.id)} className="rounded font-medium underline decoration-piedra/50 underline-offset-3 hover:decoration-tinta" aria-label={`De dónde salen ${pesos(x.importe)} de ${x.articulo.codigo}`}>
              {pesos(x.importe)}
            </button>
          ),
        },
        { titulo: "Parte", movil: "no", numero: true, valor: (x) => x.importe / (total || 1), planilla: (x) => Math.round((x.importe / (total || 1)) * 1000) / 10, celda: (x) => <span className="text-piedra">{porcentaje(x.importe / (total || 1))}</span> },
      ]}
    />
  );
}

function Renglones({ filas, nota }: { filas: RenglonCosto[]; nota: string }) {
  return (
    <>
      <Tabla
        filas={filas}
        clave={(x) => `${x.respaldo} ${x.detalle}`}
        vacio={<Vacio titulo="No tiene nada de esto" />}
        columnas={[
          { titulo: "Detalle", movil: "titulo", celda: (x) => x.detalle },
          {
            titulo: "Comprobante",
            movil: "detalle",
            celda: (x) =>
              x.ruta ? (
                <Enlace href={x.ruta} className="underline underline-offset-3">
                  {x.respaldo}
                </Enlace>
              ) : (
                x.respaldo
              ),
          },
          { titulo: "Fecha", movil: "detalle", className: "whitespace-nowrap", celda: (x) => fechaCorta(x.fecha) },
          { titulo: "Importe", movil: "extremo", numero: true, celda: (x) => <span className="font-medium">{pesos(x.importe)}</span> },
        ]}
      />
      <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">{nota}</p>
    </>
  );
}

/** Un peso, desde la OC hasta la factura que le puso precio. */
function Seguir({ oc, articuloId, onCerrar }: { oc: Oc; articuloId: string | null; onCerrar: () => void }) {
  const { b } = useStock();
  const a = b.articulos.get(articuloId);
  const salidas = a ? b.movimientos.por("articuloId", a.id).filter((m) => m.destino?.tipo === "oc" && m.destino.id === oc.id && !anulado(m)) : [];
  return (
    <Hoja abierta={!!a} onCerrar={onCerrar} ancha titulo="De dónde sale este costo" detalle={a && <Ficha a={a} className="mt-3 text-tinta" />}>
      {a && (
        <ol className="grid gap-4">
          {salidas.map((m) => (
            <Salida key={m.id} m={m} unidad={a.unidad} />
          ))}
        </ol>
      )}
    </Hoja>
  );
}

function Salida({ m, unidad }: { m: Movimiento; unidad: string }) {
  const { b } = useStock();
  const compras = m.cantidad < 0 ? comprasDetras(b, m) : [];
  const ajustes = b.ajustes.por("movimientoId", m.id);
  const n = Math.abs(m.cantidad);
  const vale = b.vales.get(m.valeId);
  return (
    <li className="rounded-xl border border-linea">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
        <div className="min-w-0">
          <p className="font-medium">
            {m.cantidad < 0 ? "Se entregaron" : "Volvieron"} {cant(n, unidad)} el {diaCorto(m.fecha)}
          </p>
          <p className="text-[15px] text-piedra">
            {[m.destino?.maquina, m.personaId && `${m.cantidad < 0 ? "Retiró" : "Devolvió"} ${b.personas.de(m.personaId).nombre}`].filter(Boolean).join(". ")}
            {vale && (
              <>
                {", con el "}
                <Enlace href={`/vales/${vale.id}`} className="underline underline-offset-3">
                  vale {vale.numero}
                </Enlace>
              </>
            )}
          </p>
        </div>
        <p className="text-lg font-semibold tabular-nums">{pesos(-m.valor)}</p>
      </div>
      {!!compras.length && (
        <div className="border-t border-linea bg-fondo/60 px-4 py-3">
          <p className="text-[15px]">
            {m.serieId ? (
              <>
                Es la unidad {b.series.de(m.serieId).numero}, y lleva su propio costo:
              </>
            ) : (
              <>
                Salieron a {precio(-m.valorInicial / n)} cada {unidad === "u" ? "una" : unidad}, el promedio de lo que había ese día:
              </>
            )}
          </p>
          <ul className="mt-2 grid gap-1.5">
            {compras.map((x) => (
              <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-4 text-[15px]">
                <span className="min-w-0">
                  {x.ruta ? (
                    <Enlace href={x.ruta} className="font-medium underline underline-offset-3">
                      {x.detalle}
                    </Enlace>
                  ) : (
                    <span className="font-medium">{x.detalle}</span>
                  )}
                  <span className="text-piedra"> del {fechaCorta(x.fecha)}</span>
                  {x.provisorio && <span className="text-ambar"> con precio provisorio</span>}
                </span>
                <span className="tabular-nums">
                  {cant(x.cantidad, unidad)} a {precio(x.precio)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!ajustes.length && (
        <ul className="grid gap-1.5 border-t border-linea px-4 py-3 text-[15px]">
          {ajustes.map((x) => (
            <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span>
                {x.motivo} <span className="text-piedra">corrigió el precio el {diaCorto(x.fecha)}</span>
              </span>
              <span className="tabular-nums">{pesosConSigno(-x.importe)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

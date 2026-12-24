import { Boxes, ClipboardList, PackageMinus, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { CostoOc } from "@/components/stock/costo-oc";
import { ListaOc } from "@/components/stock/lista-oc";
import { Estado, Panel, Pestanas, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Selector } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Tabla } from "@/components/ui/tabla";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto, fechaCorta, fechaLarga, hace } from "@/lib/fechas";
import { cantidad as cant, pesos } from "@/lib/formato";
import { NOMBRE_TIPO, anulado, seriesDeOc } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Movimiento, Oc as TOc, Serie } from "@/lib/motor/tipos";

export default function Oc({ id }: { id?: string }) {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  if (!puedo("consumo")) return <SinPermiso quien={quienes(b, "consumo", "V")} />;
  const oc = b.ocs.get(id);
  if (!oc)
    return (
      <Panel>
        <Vacio titulo="Esa OC no existe" accion={<BotonEnlace href="/oc">Ver las órdenes de compra</BotonEnlace>} />
      </Panel>
    );
  const series = seriesDeOc(b, oc.id);
  const vistas = [
    ...(puedo("costo") ? [{ id: "costo", nombre: "Costo" }] : []),
    { id: "lista", nombre: "Lista de materiales" },
    { id: "entregas", nombre: "Entregas" },
    ...(series.length ? [{ id: "equipos", nombre: "Equipos con serie", cuantos: series.length }] : []),
  ];
  const pedida = consulta.get("ver");
  const ver = vistas.some((v) => v.id === pedida) ? pedida! : vistas[0].id;
  const abierta = oc.estado === "abierta";
  return (
    <>
      <Titulo
        atras={{ a: "/oc", texto: "Órdenes de compra" }}
        detalle={
          <>
            <span className="font-medium text-tinta">{oc.trabajo}</span>, para {oc.cliente}. {abierta ? `Se entrega el ${diaCorto(oc.entrega)}, ${hace(oc.entrega, hoy)}.` : `Se entregó el ${diaCorto(oc.entrega)}.`}
          </>
        }
        acciones={
          <>
            {!abierta && <Estado tono="ok">Terminada</Estado>}
            {abierta && puedo("entregas", "O") && (
              <>
                <BotonEnlace href={`/devolver?oc=${oc.id}`} Icono={Undo2}>
                  Devolver
                </BotonEnlace>
                <BotonEnlace href={`/entregar?oc=${oc.id}`} Icono={PackageMinus} tono="tinta">
                  Entregar
                </BotonEnlace>
              </>
            )}
            {abierta && !puedo("entregas", "O") && puedo("entregas", "P") && (
              <BotonEnlace href={`/vales/nuevo?oc=${oc.id}`} Icono={ClipboardList}>
                Pedir material
              </BotonEnlace>
            )}
          </>
        }
      >
        OC {oc.id}
      </Titulo>
      <Pestanas opciones={vistas} actual={ver} />
      {ver === "costo" ? <CostoOc oc={oc} /> : ver === "lista" ? <ListaOc oc={oc} /> : ver === "entregas" ? <Entregas oc={oc} /> : <Equipos oc={oc} series={series} />}
    </>
  );
}

function Entregas({ oc }: { oc: TOc }) {
  const { b, puedo } = useStock();
  const [maquina, setMaquina] = useState("");
  const filas = useMemo(
    () =>
      b.movimientos
        .todas()
        .filter((m) => m.destino?.tipo === "oc" && m.destino.id === oc.id && !m.anulaA && (!maquina || m.destino.maquina === maquina))
        .sort((x, y) => y.orden - x.orden),
    [b, oc.id, maquina],
  );
  const a = (m: Movimiento) => b.articulos.de(m.articuloId);
  const conCosto = puedo("costo");
  return (
    <Panel
      titulo="Todo lo que salió y volvió"
      pegado
      accion={
        oc.maquinas.length > 1 && (
          <Selector aria-label="Máquina" value={maquina} onChange={(e) => setMaquina(e.target.value)} className="my-1 h-10 w-auto">
            <option value="">Todas las máquinas</option>
            {oc.maquinas.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Selector>
        )
      }
    >
      <Tabla
        filas={filas}
        clave={(m) => m.id}
        planilla={`entregas OC ${oc.id}`}
        vacio={<Vacio Icono={PackageMinus} titulo="Todavía no salió nada">Lo que el pañol entregue para esta OC va a quedar anotado acá.</Vacio>}
        columnas={[
          { titulo: "Fecha", movil: "no", className: "whitespace-nowrap", valor: (m) => m.fecha, planilla: (m) => fechaLarga(m.fecha), celda: (m) => fechaCorta(m.fecha) },
          {
            titulo: "Artículo",
            movil: "titulo",
            valor: (m) => a(m).codigo,
            celda: (m) => <Ficha a={a(m)} extra={(m.tipo !== "entrega" || anulado(m)) && <Estado tono={anulado(m) ? "neutro" : "ok"} className="mt-1">{anulado(m) ? "Anulada" : NOMBRE_TIPO[m.tipo]}</Estado>} />,
          },
          { titulo: "Cantidad", numero: true, movil: "extremo", valor: (m) => -m.cantidad, celda: (m) => <span className={cn("font-medium", anulado(m) && "line-through decoration-piedra", m.cantidad > 0 && "text-verde")}>{cant(-m.cantidad, a(m).unidad)}</span> },
          ...(oc.maquinas.length > 1 ? [{ titulo: "Máquina", movil: "detalle" as const, valor: (m: Movimiento) => m.destino?.maquina, celda: (m: Movimiento) => m.destino?.maquina ?? "" }] : []),
          {
            titulo: "Quién",
            movil: "detalle",
            valor: (m) => b.personas.get(m.personaId)?.nombre,
            celda: (m) => (
              <>
                {b.personas.get(m.personaId)?.nombre}
                <span className="md:hidden"> el {fechaCorta(m.fecha)}</span>
              </>
            ),
          },
          {
            titulo: "Vale",
            movil: "no",
            valor: (m) => b.vales.get(m.valeId)?.numero,
            celda: (m) =>
              m.valeId ? (
                <Enlace href={`/vales/${m.valeId}`} className="underline underline-offset-3">
                  {b.vales.de(m.valeId).numero}
                </Enlace>
              ) : (
                <span className="text-piedra">En el mostrador</span>
              ),
          },
          ...(conCosto ? [{ titulo: "Costo", movil: "extremo" as const, numero: true, valor: (m: Movimiento) => -m.valor, planilla: (m: Movimiento) => -m.valor / 100, celda: (m: Movimiento) => pesos(anulado(m) ? 0 : -m.valor) }] : []),
        ]}
      />
    </Panel>
  );
}

function Equipos({ oc, series }: { oc: TOc; series: Serie[] }) {
  const { b } = useStock();
  const salida = (s: Serie) => b.movimientos.por("articuloId", s.articuloId).findLast((m) => m.serieId === s.id && m.tipo === "entrega" && !anulado(m));
  return (
    <Panel titulo="Qué unidad quedó en cada máquina" pegado>
      <Tabla
        filas={series}
        clave={(s) => s.id}
        planilla={`equipos OC ${oc.id}`}
        vacio={<Vacio Icono={Boxes} titulo="No tiene equipos con número de serie" />}
        columnas={[
          { titulo: "Equipo", movil: "titulo", valor: (s) => b.articulos.de(s.articuloId).codigo, celda: (s) => <Ficha a={b.articulos.de(s.articuloId)} /> },
          { titulo: "Descripción", soloPlanilla: true, valor: (s) => b.articulos.de(s.articuloId).descripcion, celda: () => null },
          {
            titulo: "Número de serie",
            movil: "detalle",
            valor: (s) => s.numero,
            celda: (s) => (
              <>
                <span className="md:hidden">Serie </span>
                <span className="font-mono tracking-[-0.03em] text-tinta">{s.numero}</span>
              </>
            ),
          },
          { titulo: "Máquina", valor: (s) => s.destino?.maquina, celda: (s) => s.destino?.maquina ?? "" },
          { titulo: "Se puso", valor: (s) => salida(s)?.fecha, planilla: (s) => (salida(s) ? fechaLarga(salida(s)!.fecha) : ""), celda: (s) => (salida(s) ? fechaCorta(salida(s)!.fecha) : "") },
        ]}
      />
      <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">Si el cliente llama por una falla, acá está la unidad exacta que se le puso y con qué remito entró.</p>
    </Panel>
  );
}

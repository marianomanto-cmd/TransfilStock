import { ClipboardCheck } from "lucide-react";
import { useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Estado, Panel, SinPermiso, Titulo, type Tono, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Opciones } from "@/components/ui/campos";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto, hace, hora } from "@/lib/fechas";
import { cantidad as cant, conSigno, pesosConSigno, plural } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { r3 } from "@/lib/motor/base";
import { anulado } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Conteo as TConteo, RenglonConteo } from "@/lib/motor/tipos";
import { EstadoConteo } from "./conteos";

type Decision = "ajustar" | "recontar" | "dejar";
const dif = (r: RenglonConteo) => r3((r.contado ?? 0) - (r.sistema ?? 0));
const COMO: Record<RenglonConteo["estado"], [string, Tono]> = {
  "sin contar": ["Sin contar", "neutro"],
  recontar: ["Se vuelve a contar", "aviso"],
  contado: ["No coincide", "aviso"],
  coincide: ["Coincide", "ok"],
  ajustado: ["Ajustado", "ok"],
  "sin ajustar": ["Quedó como estaba", "neutro"],
};

export default function Conteo({ id }: { id?: string }) {
  const { b, yo, hoy, puedo } = useStock();
  if (!puedo("conteos")) return <SinPermiso quien={quienes(b, "conteos", "V")} />;
  const k = b.conteos.get(id);
  if (!k)
    return (
      <Panel>
        <Vacio titulo="Ese conteo no existe" accion={<BotonEnlace href="/conteos">Ver los conteos</BotonEnlace>} />
      </Panel>
    );
  const renglones = b.renglonesConteo.por("conteoId", k.id);
  const paraVer = renglones.filter((r) => r.estado === "contado");
  const resto = renglones.filter((r) => r.estado !== "contado");
  const decide = k.estado === "para aprobar" && puedo("conteos", "A") && k.contadoPor !== yo.id;
  // Al que cuenta no se le muestra el número del sistema: puede tocarle contar de nuevo.
  const aCiegas = k.estado !== "aprobado" && yo.rol === "panol";
  const contador = b.personas.get(k.contadoPor)?.nombre;
  return (
    <>
      <Titulo
        atras={{ a: "/conteos", texto: "Conteos y bajas" }}
        detalle={k.contadoEl ? `Conteo ${k.numero}. Contó ${contador} ${hace(k.contadoEl, hoy)}, a las ${hora(k.contadoEl)}.` : `Conteo ${k.numero}, abierto ${hace(k.fecha, hoy)}.`}
        acciones={
          <>
            <EstadoConteo k={k} />
            {k.estado === "abierto" && puedo("conteos", "O") && (
              <BotonEnlace href={`/contar/${k.id}`} tono="principal" Icono={ClipboardCheck}>
                {k.contadoEl ? "Volver a contar" : "Contar"}
              </BotonEnlace>
            )}
          </>
        }
      >
        {k.motivo}
      </Titulo>
      {decide ? (
        <Resolver k={k} renglones={paraVer} />
      ) : (
        !!paraVer.length && (
          <div className="grid gap-4">
            <Aviso tono="activo" titulo={paraVer.length === 1 ? "Un artículo no coincide" : `${paraVer.length} artículos no coinciden`}>
              {k.contadoPor === yo.id ? `Lo contaste vos, así que lo resuelve otra persona: ${quienes(b, "conteos", "A")}.` : `Lo resuelve ${quienes(b, "conteos", "A")}.`} Mientras tanto el stock no cambia.
            </Aviso>
            <Panel titulo="Lo que no coincide" pegado>
              <Lista renglones={paraVer} aCiegas={aCiegas} />
            </Panel>
          </div>
        )
      )}
      {!!resto.length && (
        <Panel titulo={k.estado === "aprobado" ? "Lo que se contó" : paraVer.length ? "El resto" : "Para contar"} pegado className={cn(paraVer.length && "mt-5")}>
          <Lista renglones={resto} aCiegas={aCiegas} />
        </Panel>
      )}
      {k.aprobadoPor && <p className="mt-3 text-sm text-piedra">Lo cerró {b.personas.de(k.aprobadoPor).nombre}.</p>}
    </>
  );
}

function Lista({ renglones, aCiegas }: { renglones: RenglonConteo[]; aCiegas: boolean }) {
  const { b } = useStock();
  return (
    <ul className="divide-y divide-linea">
      {renglones.map((r) => {
        const a = b.articulos.de(r.articuloId);
        const [texto, tono] = COMO[r.estado];
        const cambio = r.contado != null && r.contado !== r.sistema;
        return (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 md:px-5">
            <Ficha a={a} className="min-w-0 flex-1 basis-60" extra={<p className="font-mono text-sm tracking-[-0.03em] text-piedra">{r.ubicacionId}</p>} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 max-md:w-full max-md:justify-between md:justify-end">
              {r.contado != null && (
                <span className="text-[15px] tabular-nums">
                  {aCiegas || !cambio ? (
                    <>Se {r.contado === 1 ? "contó" : "contaron"} {cant(r.contado, a.unidad)}</>
                  ) : (
                    <>
                      <span className="text-piedra">De {cant(r.sistema ?? 0, a.unidad)} a </span>
                      {cant(r.contado, a.unidad)}
                    </>
                  )}
                </span>
              )}
              <Estado tono={tono}>{r.estado === "ajustado" ? `${texto} ${conSigno(dif(r), a.unidad)}` : texto}</Estado>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Lo que pasó en ese lugar desde la última vez que se contó: ayuda a entender la diferencia. */
function desdeElAnterior(b: Base, k: TConteo, r: RenglonConteo) {
  const anterior = b.renglonesConteo
    .por("articuloId", r.articuloId)
    .filter((x) => x.id !== r.id && x.ubicacionId === r.ubicacionId && x.contado != null)
    .map((x) => b.conteos.de(x.conteoId).contadoEl)
    .filter((f): f is string => !!f && f < k.contadoEl!)
    .sort()
    .at(-1);
  let entro = 0;
  let salio = 0;
  let entregas = 0;
  for (const m of b.movimientos.por("articuloId", r.articuloId)) {
    if (anulado(m) || m.tipo === "inicial" || m.tipo === "conteo" || m.fecha > k.contadoEl! || (anterior && m.fecha <= anterior)) continue;
    if (m.cantidad > 0) entro = r3(entro + m.cantidad);
    else salio = r3(salio - m.cantidad);
    if (m.tipo === "entrega") entregas++;
  }
  const u = b.articulos.de(r.articuloId).unidad;
  const desde = anterior ? `Desde que se contó, el ${diaCorto(anterior)}` : "Desde el inventario inicial";
  if (!entro && !salio) return `${desde}, no tuvo movimientos.`;
  return `${desde}, ${[entro && `entraron ${cant(entro, u)}`, salio && `salieron ${cant(salio, u)}${entregas > 1 ? ` en ${entregas} entregas` : ""}`].filter(Boolean).join(" y ")}.`;
}

function Resolver({ k, renglones }: { k: TConteo; renglones: RenglonConteo[] }) {
  const { b, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const precios = puedo("precios");
  const conSerie = (r: RenglonConteo) => b.articulos.de(r.articuloId).control === "s";
  const [elegido, setElegido] = useState<Record<string, Decision>>({});
  const decision = (r: RenglonConteo): Decision => elegido[r.id] ?? (conSerie(r) ? "recontar" : "ajustar");
  const vale = (r: RenglonConteo) => {
    const a = b.articulos.de(r.articuloId);
    return Math.round(dif(r) * (a.promedio ?? a.ultimoPrecio ?? 0));
  };
  const van = (d: Decision) => renglones.filter((r) => decision(r) === d);
  const total = van("ajustar").reduce((s, r) => s + vale(r), 0);
  const uno = renglones.length === 1;
  const todos: Record<Decision, string> = {
    ajustar: uno ? "Ajustar" : `Ajustar los ${renglones.length}`,
    recontar: uno ? "Pedir que lo recuenten" : `Pedir que recuenten los ${renglones.length}`,
    dejar: uno ? "Dejarlo como está" : `Dejar los ${renglones.length} como están`,
  };
  const partes = (["ajustar", "recontar", "dejar"] as const).filter((d) => van(d).length);
  const texto = partes.length === 1 ? todos[partes[0]] : partes.map((d) => `${d} ${van(d).length}`).join(partes.length === 2 ? " y " : ", ");
  const resolver = () =>
    hacer(
      "resolverConteo",
      { conteoId: k.id, decisiones: Object.fromEntries(renglones.map((r) => [r.id, decision(r)])) },
      {
        bien: (r) => (r.recontar ? `El conteo ${k.numero} vuelve al pañol` : `Conteo ${k.numero} cerrado`),
        detalle: (r) => (r.recontar ? `${plural(r.recontar, "artículo para contar", "artículos para contar")} de nuevo.` : r.ajustados ? `${plural(r.ajustados, "artículo ajustado", "artículos ajustados")}.` : "No se ajustó nada."),
      },
    );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
      <Panel titulo={renglones.length === 1 ? "Un artículo no coincide" : `${renglones.length} artículos no coinciden`} pegado>
        <ul className="divide-y divide-linea">
          {renglones.map((r) => {
            const a = b.articulos.de(r.articuloId);
            const d = dif(r);
            return (
              <li key={r.id} className="grid gap-3 px-4 py-4 md:px-5">
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                  <Ficha a={a} className="min-w-0 flex-1 basis-60" extra={<p className="font-mono text-sm tracking-[-0.03em] text-piedra">{r.ubicacionId}</p>} />
                  <dl className="grid grid-cols-3 gap-x-5 text-right max-md:w-full max-md:text-left">
                    <div>
                      <dt className="text-sm text-piedra">Sistema</dt>
                      <dd className="tabular-nums">{cant(r.sistema ?? 0, a.unidad)}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-piedra">Contado</dt>
                      <dd className="tabular-nums">{cant(r.contado ?? 0, a.unidad)}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-piedra">Diferencia</dt>
                      <dd className={cn("font-semibold tabular-nums", d < 0 ? "text-rojo" : "text-verde")}>{conSigno(d, a.unidad)}</dd>
                    </div>
                  </dl>
                </div>
                <p className="text-[15px] text-piedra">
                  {desdeElAnterior(b, k, r)}
                  {precios && !!vale(r) && (
                    <>
                      {" "}
                      La diferencia vale <span className="whitespace-nowrap">{pesosConSigno(vale(r))}</span>.
                    </>
                  )}
                </p>
                {conSerie(r) && <p className="text-[15px] text-ambar">Lleva número de serie: si falta una unidad se da de baja, y si sobra se recibe con su serie.</p>}
                <Opciones
                  nombre={`Qué hacer con ${a.codigo}`}
                  valor={decision(r)}
                  onCambio={(x) => setElegido({ ...elegido, [r.id]: x as Decision })}
                  opciones={[...(conSerie(r) ? [] : [{ id: "ajustar", nombre: "Ajustar" }]), { id: "recontar", nombre: "Que recuenten" }, { id: "dejar", nombre: "Dejarlo como está" }]}
                />
              </li>
            );
          })}
        </ul>
      </Panel>
      <div className="grid gap-5 lg:sticky lg:top-22">
        <Panel titulo="Qué va a pasar">
          <ul className="grid gap-2.5 text-[15px]">
            {!!van("ajustar").length && (
              <li>
                {van("ajustar").length === 1 ? "Un artículo queda" : `${van("ajustar").length} artículos quedan`} con lo que se contó
                {precios ? (
                  <>
                    , y el valor del stock cambia <span className="font-semibold whitespace-nowrap">{pesosConSigno(total)}</span>.
                  </>
                ) : (
                  "."
                )}
              </li>
            )}
            {!!van("recontar").length && <li>{van("recontar").length === 1 ? "Uno vuelve" : `${van("recontar").length} vuelven`} al pañol para contarse de nuevo, otra vez a ciegas.</li>}
            {!!van("dejar").length && <li>{van("dejar").length === 1 ? "Uno sigue" : `${van("dejar").length} siguen`} como dice el sistema. Queda anotado que no coincidía.</li>}
          </ul>
        </Panel>
        {fallo && <Aviso tono="mal" accion={fallo.seguir}>{fallo.mensaje}</Aviso>}
        <Pie>
          <Confirmar onClick={resolver}>{texto[0].toUpperCase() + texto.slice(1)}</Confirmar>
        </Pie>
      </div>
    </div>
  );
}

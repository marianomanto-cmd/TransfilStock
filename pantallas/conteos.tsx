import { Camera, ClipboardCheck, PackageX } from "lucide-react";
import { useMemo } from "react";
import { BarraFina } from "@/components/graficos";
import { Ficha } from "@/components/stock/articulo";
import { Aviso, Estado, Panel, Pestanas, SinPermiso, Titulo, type Tono, Vacio } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Principal, Tabla } from "@/components/ui/tabla";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, hace, mes, nombreMes } from "@/lib/fechas";
import { cantidad as cant, pesos, pesosConSigno, plural, porcentaje } from "@/lib/formato";
import { exactitud, partesDelPanol } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Baja, Conteo } from "@/lib/motor/tipos";

const TONO: Record<Conteo["estado"], Tono> = { abierto: "aviso", "para aprobar": "activo", aprobado: "ok" };
const NOMBRE: Record<Conteo["estado"], string> = { abierto: "Contando", "para aprobar": "Para aprobar", aprobado: "Cerrado" };
export const EstadoConteo = ({ k }: { k: Conteo }) => <Estado tono={TONO[k.estado]}>{NOMBRE[k.estado]}</Estado>;

export default function Conteos() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  if (!puedo("conteos")) return <SinPermiso quien={quienes(b, "conteos", "V")} />;
  const ver = consulta.get("ver") === "bajas" ? "bajas" : "conteos";
  const paraAprobar = (x: { estado: string }) => x.estado === "para aprobar";
  return (
    <>
      <Titulo
        detalle={ver === "bajas" ? "Lo que se rompió, venció o se perdió. El pañol lo pide y otra persona lo aprueba." : "El pañol cuenta sin ver lo que dice el sistema. Si algo no coincide, otra persona decide si se ajusta."}
        acciones={
          puedo("conteos", "O") && (
            <BotonEnlace href="/contar" Icono={ClipboardCheck}>
              Contar
            </BotonEnlace>
          )
        }
      >
        Conteos y bajas
      </Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "conteos", nombre: "Conteos", cuantos: b.conteos.todas().filter(paraAprobar).length },
          { id: "bajas", nombre: "Bajas", cuantos: b.bajas.todas().filter(paraAprobar).length },
        ]}
      />
      {ver === "bajas" ? <Bajas /> : <LosConteos />}
    </>
  );
}

function LosConteos() {
  const { b, hoy, puedo } = useStock();
  const precios = puedo("precios");
  const filas = b.conteos.todas();
  const de = (k: Conteo) => {
    const rs = b.renglonesConteo.por("conteoId", k.id);
    return { renglones: rs.length, distintos: rs.filter((r) => r.contado != null && r.contado !== r.sistema).length };
  };
  const ajuste = (k: Conteo) => b.movimientos.todas().reduce((s, m) => s + (m.conteoId === k.id ? m.valor : 0), 0);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
      <Panel pegado className="max-lg:order-2">
        <Tabla
          filas={filas}
          clave={(k) => k.id}
          ruta={(k) => `/conteos/${k.id}`}
          orden={["Fecha", -1]}
          planilla="conteos"
          vacio={<Vacio Icono={ClipboardCheck} titulo="Todavía no se contó nada" />}
          columnas={[
            {
              titulo: "Conteo",
              movil: "titulo",
              className: "md:min-w-44",
              valor: (k) => Number(k.numero),
              celda: (k) => (
                <>
                  <Principal href={`/conteos/${k.id}`}>{k.motivo}</Principal>
                  <span className="block text-sm text-piedra">Conteo {k.numero}</span>
                </>
              ),
            },
            { titulo: "Fecha", movil: "detalle", className: "whitespace-nowrap", valor: (k) => k.contadoEl ?? k.fecha, planilla: (k) => fechaCorta(k.contadoEl ?? k.fecha), celda: (k) => <span title={fechaCorta(k.contadoEl ?? k.fecha)}>{hace(k.contadoEl ?? k.fecha, hoy)}</span> },
            { titulo: "Contó", movil: "no", valor: (k) => b.personas.get(k.contadoPor)?.nombre, celda: (k) => b.personas.get(k.contadoPor)?.nombre ?? <span className="text-piedra">Sin contar</span> },
            {
              titulo: "Resultado",
              movil: "detalle",
              valor: (k) => de(k).distintos,
              planilla: (k) => `${de(k).distintos} de ${de(k).renglones} no coincidieron`,
              celda: (k) => {
                const { renglones, distintos } = de(k);
                if (!k.contadoEl) return plural(renglones, "artículo", "artículos");
                return distintos ? `${distintos} de ${renglones} no ${distintos === 1 ? "coincidió" : "coincidieron"}` : `Los ${renglones} coincidieron`;
              },
            },
            ...(precios ? [{ titulo: "Ajuste", movil: "extremo" as const, numero: true, siHay: (k: Conteo) => !!ajuste(k), valor: ajuste, planilla: (k: Conteo) => ajuste(k) / 100, celda: (k: Conteo) => (ajuste(k) ? pesosConSigno(ajuste(k)) : "") }] : []),
            { titulo: "Estado", movil: "extremo", valor: (k) => NOMBRE[k.estado], celda: (k) => <EstadoConteo k={k} /> },
          ]}
        />
      </Panel>
      <Exactitud />
    </div>
  );
}

/** Qué tan cierto es lo que dice el sistema, y qué hace mucho que no se cuenta. */
function Exactitud() {
  const { b, hoy } = useStock();
  const meses = useMemo(() => {
    const r = new Map<string, { contados: number; bien: number }>();
    for (const x of exactitud(b)) {
      const m = r.get(mes(x.conteo.contadoEl!)) ?? { contados: 0, bien: 0 };
      m.contados += x.contados;
      m.bien += x.bien;
      r.set(mes(x.conteo.contadoEl!), m);
    }
    return [...r];
  }, [b]);
  const partes = partesDelPanol(b).filter((p) => p.articulos > 0);
  const sinContar = partes.filter((p) => !p.ultimo);
  const viejo = partes.filter((p) => p.ultimo).sort((x, y) => x.ultimo!.localeCompare(y.ultimo!))[0];
  return (
    <Panel titulo="Cuánto coincide">
      <ul className="grid gap-3.5">
        {meses.map(([m, x]) => (
          <li key={m}>
            <p className="flex items-baseline justify-between gap-3 text-[15px]">
              <span className="first-letter:uppercase">{nombreMes(m)}</span>
              <span className="font-medium tabular-nums">{porcentaje(x.bien / x.contados)}</span>
            </p>
            <BarraFina valor={x.bien} tope={x.contados} className="mt-1.5 h-2" />
            <p className="mt-1 text-sm text-piedra">
              {x.bien} de {x.contados} artículos contados
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-linea pt-3 text-sm leading-relaxed text-piedra">
        {sinContar.length ? `${plural(sinContar.length, "parte del pañol no se contó", "partes del pañol no se contaron")} nunca.` : viejo && `Lo que hace más que no se cuenta es ${viejo.nombre}, ${hace(viejo.ultimo!, hoy)}.`}
      </p>
    </Panel>
  );
}

const TONO_BAJA: Record<Baja["estado"], Tono> = { "para aprobar": "activo", aprobada: "ok", rechazada: "mal" };
function Bajas() {
  const { b, yo, hoy, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const precios = puedo("precios");
  const filas = [...b.bajas.todas()].sort((x, y) => Number(y.estado === "para aprobar") - Number(x.estado === "para aprobar") || y.fecha.localeCompare(x.fecha));
  if (!filas.length)
    return (
      <Panel>
        <Vacio Icono={PackageX} titulo="No se dio nada de baja">
          Se piden desde la ficha del artículo, con el motivo y una foto.
        </Vacio>
      </Panel>
    );
  const costo = (x: Baja) => {
    const hechos = b.movimientos.por("articuloId", x.articuloId).filter((m) => m.bajaId === x.id);
    return hechos.length ? -hechos.reduce((s, m) => s + m.valor, 0) : x.serieId ? b.series.de(x.serieId).valor : Math.round(x.cantidad * (b.articulos.de(x.articuloId).promedio ?? 0));
  };
  const resolver = (x: Baja, aprobar: boolean) => {
    const a = b.articulos.de(x.articuloId);
    return hacer("resolverBaja", { bajaId: x.id, aprobar }, { bien: aprobar ? `Salieron ${cant(x.cantidad, a.unidad)} de ${a.codigo}` : "Baja rechazada", detalle: aprobar ? undefined : "Lo que pidieron sacar sigue en el stock." });
  };
  return (
    <div className="grid gap-4">
      {fallo && <Aviso tono="mal" accion={fallo.seguir}>{fallo.mensaje}</Aviso>}
      <Panel pegado>
        <ul className="divide-y divide-linea">
          {filas.map((x) => {
            const a = b.articulos.de(x.articuloId);
            const lote = b.lotes.get(x.loteId);
            const espera = x.estado === "para aprobar";
            const puede = espera && puedo("conteos", "A") && x.pedidaPor !== yo.id;
            return (
              <li key={x.id} className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 px-4 py-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_16.5rem] md:items-center md:px-5">
                <Ficha a={a} extra={lote ? <p className="text-sm text-piedra">Lote {lote.numero}, vence el {fechaCorta(lote.vence)}</p> : x.serieId && <p className="text-sm text-piedra">Serie {b.series.de(x.serieId).numero}</p>} />
                <div className="min-w-0 text-[15px]">
                  <p>
                    <span className="font-medium">{cant(x.cantidad, a.unidad)}</span>, {x.motivo.toLowerCase()}
                    {precios && <span className="text-piedra">, {pesos(costo(x))}</span>}
                  </p>
                  <p className="text-piedra">{x.detalle}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-piedra">
                    <span>
                      La pidió {b.personas.de(x.pedidaPor).nombre} {hace(x.fecha, hoy)}
                    </span>
                    {x.conFoto && (
                      <span className="inline-flex items-center gap-1.5">
                        <Camera size={15} aria-hidden /> Con foto
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 md:justify-end">
                  {puede ? (
                    <>
                      <Boton onClick={() => resolver(x, false)}>Rechazar</Boton>
                      <Boton tono="principal" onClick={() => resolver(x, true)}>
                        Aprobar la baja
                      </Boton>
                    </>
                  ) : (
                    <div className="md:text-right">
                      <Estado tono={TONO_BAJA[x.estado]}>
                        <span className="first-letter:uppercase">{x.estado}</span>
                      </Estado>
                      <p className="mt-1 text-sm text-piedra">{espera ? `La aprueba ${quienes(b, "conteos", "A")}` : x.resueltaPor && `La resolvió ${b.personas.de(x.resueltaPor).nombre}`}</p>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

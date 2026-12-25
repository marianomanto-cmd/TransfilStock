import { ClipboardList, ClipboardPaste, ListChecks, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Aviso, Codigo, Estado, Panel, Vacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Area, Campo, Paso } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Hoja } from "@/components/ui/hoja";
import { Tabla } from "@/components/ui/tabla";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta } from "@/lib/fechas";
import { cantidad as cant, leerNumero, plural } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { r3 } from "@/lib/motor/base";
import { type ContraLista, contraLista, reconocer } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Articulo, Oc, RenglonLista } from "@/lib/motor/tipos";
import { Ficha } from "./articulo";
import { BuscarArticulo, muestrasDe } from "./elegir";
import { Confirmar, Pie } from "./renglon-entrega";

const falta = (x: ContraLista) => Math.max(0, r3(x.previsto - x.entregado));
const sinReservar = (x: ContraLista) => Math.max(0, r3(falta(x) - x.reservado));

/** Lo que se previó en la lista contra lo que de verdad salió. */
export function ListaOc({ oc }: { oc: Oc }) {
  const { b, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const [edita, setEdita] = useState(false);
  const filas = useMemo(() => contraLista(b, oc.id), [b, oc.id]);
  const lista = b.listas.get(`LM${oc.id}`);
  const abierta = oc.estado === "abierta";
  const corrige = abierta && puedo("listas", "O");
  const reserva = abierta && (puedo("listas", "O") || puedo("entregas", "O"));
  if (edita) return <EditorLista oc={oc} onListo={() => setEdita(false)} />;
  if (!lista && !filas.length)
    return (
      <Panel>
        <Vacio Icono={ListChecks} titulo="Sin lista de materiales" accion={corrige && <Boton tono="principal" onClick={() => setEdita(true)}>Cargar la lista</Boton>}>
          Con la lista se reserva lo que hace falta y se compara lo previsto con lo que se usó. {!corrige && `La carga ${quienes(b, "listas", "O")}.`}
        </Vacio>
      </Panel>
    );
  const paraReservar = lista ? filas.filter((x) => sinReservar(x) > 0) : [];
  const noAlcanza = filas.filter((x) => x.sinStock > 0);
  const nadaReservado = filas.every((x) => !x.reservado && !x.entregado);
  const reservar = () =>
    hacer(
      "reservar",
      { ocId: oc.id, renglones: paraReservar.map((x) => ({ articuloId: x.articulo.id, cantidad: sinReservar(x) })) },
      { bien: plural(paraReservar.length, "renglón reservado", "renglones reservados"), detalle: noAlcanza.length ? `${noAlcanza.length === 1 ? "El que falta quedó" : `Los ${noAlcanza.length} que faltan quedaron`} en la lista para reponer.` : "Hay de todo en el pañol." },
    );
  return (
    <div className="grid min-w-0 gap-5">
      {!lista && <Aviso tono="aviso" titulo="Todavía no tiene lista de materiales">Se muestra lo que ya salió. Cuando esté cargada, se va a poder comparar.</Aviso>}
      {!!paraReservar.length && reserva && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-linea bg-hoja px-4 py-4 md:px-5">
          <div className="min-w-0">
            <p className="font-semibold">{nadaReservado ? "La lista todavía no está reservada" : `${plural(paraReservar.length, "renglón", "renglones")} sin reservar`}</p>
            <p className="mt-0.5 max-w-[62ch] text-[15px] text-piedra">
              {noAlcanza.length
                ? `Hay de todo menos ${noAlcanza.length < 3 ? noAlcanza.map((x) => `${enFrase(x.articulo.descripcion)} (faltan ${cant(x.sinStock, x.articulo.unidad)})`).join(" y ") : `${noAlcanza.length} artículos`}. Al reservar, eso queda en la lista para reponer.`
                : "Hay de todo. Al reservar, nadie más se lo lleva sin saberlo."}
            </p>
          </div>
          <Boton tono="principal" tam="lg" onClick={reservar} className="max-sm:w-full">
            Reservar {plural(paraReservar.length, "renglón", "renglones")}
          </Boton>
        </div>
      )}
      {fallo && <Aviso tono="mal" accion={fallo.seguir}>{fallo.mensaje}</Aviso>}
      {!paraReservar.length && !!noAlcanza.length && (
        <Aviso tono="aviso" titulo={`${noAlcanza.length === 1 ? "Un artículo no alcanza" : `${noAlcanza.length} artículos no alcanzan`} para terminar la lista`} accion={puedo("notas", "P") ? { texto: "Ver qué hay para reponer", ruta: "/reposicion" } : undefined}>
          Ya está en la lista para reponer.
        </Aviso>
      )}
      <Panel
        titulo="Contra la lista de materiales"
        pegado
        accion={
          <span className="flex flex-wrap items-center gap-2">
            {lista && (
              <span className="text-sm text-piedra">
                La cargó {b.personas.de(lista.autorId).nombre} el {fechaCorta(lista.fecha)}
              </span>
            )}
            {corrige && (
              <Boton tam="sm" onClick={() => setEdita(true)}>
                {lista ? "Corregir la lista" : "Cargar la lista"}
              </Boton>
            )}
          </span>
        }
      >
        <Tabla
          filas={filas}
          clave={(x) => x.articulo.id}
          planilla={`lista OC ${oc.id}`}
          orden={["Cómo va", 1]}
          columnas={[
            { titulo: "Artículo", movil: "titulo", valor: (x) => x.articulo.codigo, celda: (x) => <Ficha a={x.articulo} /> },
            { titulo: "Descripción", soloPlanilla: true, valor: (x) => x.articulo.descripcion, celda: () => null },
            { titulo: "Previsto", numero: true, valor: (x) => x.previsto, siHay: (x) => x.previsto > 0, celda: (x) => (x.previsto ? cant(x.previsto, x.articulo.unidad) : <span className="text-piedra">0</span>) },
            { titulo: "Entregado", numero: true, valor: (x) => x.entregado, celda: (x) => <span className={x.entregado ? undefined : "text-piedra"}>{cant(x.entregado, x.articulo.unidad)}</span> },
            { titulo: "Reservado", numero: true, valor: (x) => x.reservado, siHay: (x) => x.reservado > 0, celda: (x) => (x.reservado ? cant(x.reservado, x.articulo.unidad) : "") },
            { titulo: "Cómo va", movil: "pie", valor: (x) => orden(x), planilla: (x) => texto(x), celda: (x) => <Va x={x} /> },
          ]}
        />
      </Panel>
    </div>
  );
}

/** La descripción adentro de una oración: "imán ferrita", pero "PLC Siemens". */
const enFrase = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const orden = (x: ContraLista) => (x.sinStock > 0 ? 0 : falta(x) && sinReservar(x) ? 1 : falta(x) ? 2 : x.entregado > x.previsto ? 3 : 4);
function texto(x: ContraLista) {
  const u = x.articulo.unidad;
  if (!x.previsto) return "No estaba en la lista";
  if (x.entregado > x.previsto) return `${cant(r3(x.entregado - x.previsto), u)} de más`;
  if (!falta(x)) return "Completo";
  return `Por entregar ${cant(falta(x), u)}`;
}
function Va({ x }: { x: ContraLista }) {
  const pasado = x.entregado > x.previsto;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Estado tono={pasado ? "aviso" : falta(x) ? "neutro" : "ok"}>{texto(x)}</Estado>
      {x.sinStock > 0 && <Estado tono="mal">Faltan {cant(x.sinStock, x.articulo.unidad)} en el pañol</Estado>}
    </span>
  );
}

/* ---------- cargar o corregir ---------- */

type Linea = { articuloId: string; cantidad: number | null };
function EditorLista({ oc, onListo }: { oc: Oc; onListo: () => void }) {
  const { b } = useStock();
  const { hacer, fallo, limpiar } = useHacer();
  const [lineas, setLineas] = useState<Linea[]>(() => (b.listas.get(`LM${oc.id}`)?.renglones ?? []).map((r) => ({ ...r })));
  const [pega, setPega] = useState(false);
  const sumar = (nuevas: RenglonLista[]) => {
    limpiar();
    setLineas((antes) => {
      const r = antes.map((x) => ({ ...x }));
      for (const n of nuevas) {
        const ya = r.find((x) => x.articuloId === n.articuloId);
        if (ya) ya.cantidad = n.cantidad;
        else r.push({ ...n });
      }
      return r;
    });
  };
  const listas = lineas.filter((l) => (l.cantidad ?? 0) > 0);
  const guardar = () => {
    if (hacer("cargarLista", { ocId: oc.id, renglones: listas.map((l) => ({ articuloId: l.articuloId, cantidad: l.cantidad! })) }, { bien: `Lista de la OC ${oc.id} guardada` })) onListo();
  };
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel titulo="Lista de materiales" pegado accion={<Boton tam="sm" Icono={ClipboardPaste} onClick={() => setPega(true)}>Pegar desde una planilla</Boton>}>
        <ul className="divide-y divide-linea">
          <li className="px-4 py-4 md:px-5">
            <BuscarArticulo
              onElegir={(e) => sumar([{ articuloId: e.articulo.id, cantidad: 1 }])}
              muestras={muestrasDe(b, ["TOAC-M08-025", "SOB-025-UCF205", "GMO-SIE-3RV2011-1BA10"])}
              placeholder="Agregar un artículo"
              yaEsta={(a) => lineas.some((l) => l.articuloId === a.id)}
            />
          </li>
          {lineas.map((l, i) => {
            const a = b.articulos.de(l.articuloId);
            return (
              <li key={l.articuloId} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3.5 md:px-5">
                <Ficha a={a} ruta={false} className="min-w-0 flex-1 basis-60" />
                <div className="flex items-center gap-2 max-md:w-full max-md:justify-between">
                  <Paso nombre={a.descripcion} valor={l.cantidad} unidad={a.unidad} onCambio={(cantidad) => setLineas(lineas.map((x, k) => (k === i ? { ...x, cantidad } : x)))} />
                  <Boton tono="suave" Icono={Trash2} aria-label={`Sacar ${a.codigo}`} onClick={() => setLineas(lineas.filter((_, k) => k !== i))} className="text-piedra" />
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
      <div className="grid min-w-0 gap-5 lg:sticky lg:top-22">
        <Panel titulo="Para qué sirve">
          <p className="text-[15px] leading-relaxed text-piedra">Lo que cargues se compara con cada entrega. Con la lista guardada podés reservar, y lo que no haya pasa a la lista para reponer.</p>
        </Panel>
        {fallo && <Aviso tono="mal" accion={fallo.seguir}>{fallo.mensaje}</Aviso>}
        <Pie>
          <Confirmar falta={!listas.length ? "Agregá los materiales" : listas.length < lineas.length ? "Falta una cantidad" : ""} onClick={guardar}>
            Guardar {plural(listas.length, "renglón", "renglones")}
          </Confirmar>
          <Boton tono="suave" onClick={onListo} className="mt-2 w-full">
            Dejarla como estaba
          </Boton>
        </Pie>
      </div>
      <Pegar abierta={pega} onCerrar={() => setPega(false)} onSumar={sumar} />
    </div>
  );
}

const EJEMPLO = "TOAC-M08-025\t120\nTUA-M08\t120\nRodamiento 6205 2RS\t12\nSoporte UCF 205\t4\nBrida deslizante 2 pulgadas\t2";
interface Leida {
  texto: string;
  cantidad: number;
  articulo?: Articulo;
  parecidos: Articulo[];
}
/** Una planilla copiada: el código o el nombre, y la cantidad en otra columna. */
function leerPlanilla(b: Base, texto: string): Leida[] {
  return texto.split(/\r?\n/).flatMap((linea) => {
    const celdas = linea.split(/\t|;/).map((x) => x.trim()).filter(Boolean);
    const partes = celdas.length > 1 ? celdas : (linea.trim().match(/^(.+?)\s+([\d.,]+)$/)?.slice(1) ?? []);
    const i = partes.findLastIndex((x) => /^[\d.,]+$/.test(x));
    const cantidad = i >= 0 ? leerNumero(partes[i]) : null;
    if (!cantidad || cantidad <= 0) return [];
    // La primera columna que se reconozca manda: puede venir el número de renglón antes.
    const textos = partes.filter((x, k) => k !== i && /[a-záéíóú]/i.test(x));
    if (!textos.length) return [];
    const leidas = textos.map((t) => reconocer(b, t));
    const k = Math.max(0, leidas.findIndex((r) => r.articulo));
    return [{ texto: textos[k], cantidad, articulo: leidas[k].articulo, parecidos: leidas[k].parecidos }];
  });
}
function Pegar({ abierta, onCerrar, onSumar }: { abierta: boolean; onCerrar: () => void; onSumar: (r: RenglonLista[]) => void }) {
  const { b } = useStock();
  const [texto, setTexto] = useState("");
  const [elegidos, setElegidos] = useState<Record<string, string>>({});
  const leidas = useMemo(() => leerPlanilla(b, texto), [b, texto]);
  const cual = (x: Leida) => x.articulo ?? b.articulos.get(elegidos[x.texto]);
  const listas = leidas.filter(cual);
  const cerrar = () => {
    setTexto("");
    setElegidos({});
    onCerrar();
  };
  return (
    <Hoja
      abierta={abierta}
      onCerrar={cerrar}
      ancha
      titulo="Pegar desde una planilla"
      detalle="Copiá las columnas del código y la cantidad, como están en la lista del plano, y pegalas acá."
      pie={
        <>
          <Boton tono="suave" onClick={cerrar}>
            Cancelar
          </Boton>
          <Boton
            tono="principal"
            disabled={!listas.length}
            onClick={() => {
              onSumar(listas.map((x) => ({ articuloId: cual(x)!.id, cantidad: x.cantidad })));
              cerrar();
            }}
          >
            {listas.length ? `Agregar ${plural(listas.length, "renglón", "renglones")}` : "Agregar"}
          </Boton>
        </>
      }
    >
      <Campo nombre="Código o nombre, y cantidad">{(id) => <Area id={id} rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} className="font-mono text-sm" spellCheck={false} />}</Campo>
      {!texto && (
        <Boton tam="sm" tono="suave" Icono={ClipboardList} onClick={() => setTexto(EJEMPLO)} className="mt-2">
          Usar un ejemplo
        </Boton>
      )}
      {!!leidas.length && (
        <ul className="mt-4 divide-y divide-linea rounded-xl border border-linea">
          {leidas.map((x, i) => {
            const a = cual(x);
            return (
              <li key={`${x.texto} ${i}`} className="px-4 py-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    {a ? (
                      <>
                        <Codigo>{a.codigo}</Codigo>
                        <p className="text-sm text-piedra">{a.descripcion}</p>
                      </>
                    ) : (
                      <p className="font-medium">{x.texto}</p>
                    )}
                  </div>
                  <span className="shrink-0 tabular-nums">{a ? cant(x.cantidad, a.unidad) : x.cantidad}</span>
                </div>
                {!x.articulo && !!x.parecidos.length && !a && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-piedra">
                    ¿Cuál es?
                    {x.parecidos.slice(0, 3).map((p) => (
                      <Boton key={p.id} tam="sm" onClick={() => setElegidos({ ...elegidos, [x.texto]: p.id })}>
                        {p.codigo}
                      </Boton>
                    ))}
                  </div>
                )}
                {!x.articulo && !x.parecidos.length && (
                  <p className="mt-1 text-sm text-ambar">
                    No está en el catálogo.{" "}
                    <Enlace href="/articulos/nuevo" className="underline underline-offset-3">
                      Crearlo
                    </Enlace>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!!texto && !leidas.length && <p className="mt-3 text-[15px] text-piedra">Todavía no leí ninguna cantidad. Cada renglón necesita un código o un nombre, y un número.</p>}
    </Hoja>
  );
}

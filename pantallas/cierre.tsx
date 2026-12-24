import { CalendarCheck, ChevronRight, CircleCheckBig, Lock, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { Barras } from "@/components/graficos";
import { Confirmar } from "@/components/stock/renglon-entrega";
import { Aviso, Panel, Pestanas, SinPermiso, Titulo } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Enlace } from "@/components/ui/enlace";
import { Hoja } from "@/components/ui/hoja";
import { Tabla } from "@/components/ui/tabla";
import { useHacer } from "@/lib/estado/hacer";
import { ir, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto, mes as mesDe, nombreMes, sumarDias, sumarMeses } from "@/lib/fechas";
import { pesos, pesosConSigno, plural } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { catalogoDe } from "@/lib/motor/base";
import { type LineaDelMes, avisosDeCierre, consumoDelMes, equacion, mesParaCerrar, mesesConDatos } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";

const Mayuscula = (s: string) => s[0].toUpperCase() + s.slice(1);
const soloMes = (m: string) => nombreMes(m).split(" ")[0];

export default function Cierre() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  if (!puedo("cierre")) return <SinPermiso quien={quienes(b, "cierre", "V")} />;
  const meses = mesesConDatos(b, hoy);
  const toca = mesParaCerrar(b, hoy);
  const defecto = toca ?? meses.at(-1)!;
  const pedido = consulta.get("mes") ?? "";
  const mes = meses.includes(pedido) ? pedido : defecto;
  return (
    <>
      <Titulo detalle="Lo que había, más lo que se compró, menos lo que se consumió, tiene que dar lo que quedó. Un mes cerrado no se toca: lo que llega después entra en el mes abierto.">Cierre de mes</Titulo>
      <Pestanas campo="mes" actual={mes} defecto={defecto} opciones={meses.map((m) => ({ id: m, nombre: Mayuscula(nombreMes(m)) }))} />
      <Mes key={mes} mes={mes} toca={toca} />
    </>
  );
}

function Mes({ mes, toca }: { mes: string; toca?: string }) {
  const { b, hoy } = useStock();
  const cierre = b.cierres.get(mes);
  const cuenta = useMemo(() => {
    const e = equacion(b, mes);
    // Lo cerrado se muestra como quedó ese día, aunque después alguien cambie un artículo de rubro.
    if (cierre) return { ...e, total: { rubro: "", ...cierre.total }, rubros: Object.entries(cierre.rubros).map(([rubro, l]) => ({ rubro, ...l })) };
    return e;
  }, [b, mes, cierre]);
  const enCurso = mes === mesDe(hoy);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Cuenta mes={mes} total={cuenta.total} diferencia={cuenta.diferencia} hasta={enCurso ? hoy : sumarDias(`${sumarMeses(mes, 1)}-01`, -1)} />
      <div className="grid gap-5 lg:row-span-2">
        <Estado mes={mes} toca={toca} diferencia={cuenta.diferencia} />
      </div>
      <Panel titulo="A dónde fue el consumo" pegado>
        <Consumo mes={mes} />
      </Panel>
      <div className="min-w-0 lg:col-span-2">
        <PorRubro mes={mes} rubros={cuenta.rubros} total={cuenta.total} />
      </div>
    </div>
  );
}

/** La cuenta del mes, escrita como una suma. */
function Cuenta({ mes, total: t, diferencia, hasta }: { mes: string; total: LineaDelMes; diferencia: number; hasta: string }) {
  const partes = [
    { signo: "", nombre: "Existencia inicial", detalle: `Al 1 de ${soloMes(mes)}`, n: t.inicial },
    { signo: "+", nombre: "Compras", detalle: "Lo que entró", n: t.compras },
    { signo: "−", nombre: "Consumos", detalle: "Lo que se entregó", n: t.consumos },
    { signo: t.ajustes < 0 ? "−" : "+", nombre: "Ajustes", detalle: "Conteos y bajas", n: Math.abs(t.ajustes) },
    { signo: "=", nombre: "Existencia final", detalle: `Al ${diaCorto(hasta)}`, n: t.final },
  ];
  return (
    <Panel className="overflow-hidden">
      <dl className="@container">
        <div className="grid @2xl:grid-cols-[repeat(4,auto)_auto] @2xl:justify-between @2xl:gap-x-3">
          {partes.map((p) => (
            <div key={p.nombre} className={cn("grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2 py-2 @2xl:block @2xl:py-0", p.signo === "=" && "mt-1 border-t-2 border-tinta pt-3 @2xl:mt-0 @2xl:border-0 @2xl:pt-0")}>
              <dt className="contents text-[15px]">
                <span className="text-lg font-semibold text-piedra @2xl:mr-1 @2xl:text-base" aria-hidden>
                  {p.signo}
                </span>
                <span className="text-piedra">{p.nombre}</span>
              </dt>
              <dd className={cn("text-right font-semibold whitespace-nowrap tabular-nums @2xl:mt-1 @2xl:text-left @2xl:text-lg", p.signo === "=" ? "text-lg @2xl:text-xl" : "text-[17px]")}>{pesos(p.n)}</dd>
              <dd className="col-start-2 text-sm text-piedra @2xl:mt-0.5">{p.detalle}</dd>
            </div>
          ))}
        </div>
      </dl>
      <p className={cn("mt-4 flex gap-2.5 border-t border-linea pt-3.5 text-[15px]", diferencia ? "text-rojo" : "text-verde")}>
        {diferencia ? <TriangleAlert size={19} className="mt-0.5 shrink-0" aria-hidden /> : <CircleCheckBig size={19} className="mt-0.5 shrink-0" aria-hidden />}
        {diferencia ? `La cuenta no da: hay ${pesos(diferencia)} de diferencia contra lo que vale cada artículo.` : "La cuenta da, y es lo mismo que suman los artículos uno por uno."}
      </p>
    </Panel>
  );
}

function pendientes(b: Base, mes: string) {
  const a = avisosDeCierre(b, mes);
  return [
    a.sinPapel.length && { texto: plural(a.sinPapel.length, "ingreso sin remito", "ingresos sin remito"), detalle: "Entró con un comprobante interno", ruta: "/recepciones?ver=sin-papel" },
    a.sinFactura.length && { texto: plural(a.sinFactura.length, "ingreso espera la factura", "ingresos esperan la factura"), detalle: "Su precio es provisorio", ruta: "/recepciones?ver=sin-factura" },
    a.diferencias.length && { texto: plural(a.diferencias.length, "factura con diferencias", "facturas con diferencias"), detalle: "Falta aprobarlas o reclamarlas", ruta: a.diferencias.length === 1 ? `/cruce/${a.diferencias[0].id}` : "/cruce" },
    a.conteos.length && { texto: plural(a.conteos.length, "conteo sin cerrar", "conteos sin cerrar"), detalle: "Su ajuste todavía no está en la cuenta", ruta: a.conteos.length === 1 ? `/conteos/${a.conteos[0].id}` : "/conteos" },
    a.enRojo.length && { texto: plural(a.enRojo.length, "artículo en rojo", "artículos en rojo"), detalle: "Salió más de lo que había cargado", ruta: "/articulos?ver=rojo" },
  ].filter((x) => !!x);
}

function Estado({ mes, toca, diferencia }: { mes: string; toca?: string; diferencia: number }) {
  const { b, hoy, puedo } = useStock();
  const [seguro, setSeguro] = useState(false);
  const { hacer, fallo } = useHacer();
  const cierre = b.cierres.get(mes);
  if (cierre) {
    // Las facturas que llegaron tarde no cambian el mes cerrado: se ven en el mes en que entraron.
    const tarde = b.ajustes.todas().reduce((s, a) => s + (mesDe(b.movimientos.de(a.movimientoId).fecha) === mes && mesDe(a.fecha) > mes ? a.importe : 0), 0);
    return (
      <Panel>
        <div className="flex gap-3">
          <Lock size={20} className="mt-0.5 shrink-0 text-piedra" aria-hidden />
          <div className="text-[15px]">
            <p className="font-semibold">Mes cerrado</p>
            <p className="mt-0.5 text-piedra">
              Lo cerró {b.personas.de(cierre.usuarioId).nombre} el {diaCorto(cierre.fecha)}.
            </p>
            {!!tarde && (
              <p className="mt-2 text-piedra">
                Las facturas que llegaron después cambiaron <span className="whitespace-nowrap">{pesosConSigno(tarde)}</span>, y entraron en el mes en que llegaron.
              </p>
            )}
          </div>
        </div>
      </Panel>
    );
  }
  const lista = pendientes(b, mes);
  const enCurso = mes === mesDe(hoy);
  const puede = puedo("cierre", "A");
  return (
    <>
      <Panel titulo={enCurso ? "Lo que está sin resolver" : "Antes de cerrar"} pegado>
        {lista.length ? (
          <ul className="divide-y divide-linea">
            {lista.map((x) => (
              <li key={x.ruta}>
                <Enlace href={x.ruta} className="flex items-center gap-3 px-4 py-3 hover:bg-fondo md:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium">{x.texto}</span>
                    <span className="block text-sm text-piedra">{x.detalle}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-piedra" aria-hidden />
                </Enlace>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-4 text-[15px] text-piedra md:px-5">No quedó nada sin resolver.</p>
        )}
        {!!lista.length && !enCurso && <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">Nada de esto impide cerrar. Lo que se resuelva después entra en {nombreMes(mesDe(hoy))}.</p>}
      </Panel>
      {fallo && <Aviso tono="mal" accion={fallo.seguir}>{fallo.mensaje}</Aviso>}
      {enCurso ? (
        <p className="px-1 text-[15px] text-piedra">
          {Mayuscula(nombreMes(mes))} está en curso. Se puede cerrar desde el 1 de {soloMes(sumarMeses(mes, 1))}.
        </p>
      ) : mes !== toca ? (
        <p className="px-1 text-[15px] text-piedra">Antes hay que cerrar {nombreMes(toca!)}.</p>
      ) : puede ? (
        <Confirmar falta={diferencia ? "La cuenta no da" : undefined} onClick={() => setSeguro(true)}>
          Cerrar {nombreMes(mes)}
        </Confirmar>
      ) : (
        <p className="px-1 text-[15px] text-piedra">Lo cierra {quienes(b, "cierre", "A")}.</p>
      )}
      <Hoja
        abierta={seguro}
        onCerrar={() => setSeguro(false)}
        titulo={`¿Cerrar ${nombreMes(mes)}?`}
        pie={
          <>
            <Boton onClick={() => setSeguro(false)}>Todavía no</Boton>
            <Boton
              tono="principal"
              Icono={CalendarCheck}
              onClick={() => {
                setSeguro(false);
                if (hacer("cerrarMes", { mes }, { bien: `${Mayuscula(nombreMes(mes))} quedó cerrado`, detalle: "Sus números ya no cambian." })) ir(`/cierre?mes=${mes}`, { reemplazar: true });
              }}
            >
              Cerrar {soloMes(mes)}
            </Boton>
          </>
        }
      >
        <p className="text-[15px] leading-relaxed">No se puede volver a abrir. Las facturas, los conteos y las correcciones que lleguen después entran en el mes que esté abierto.</p>
      </Hoja>
    </>
  );
}

function Consumo({ mes }: { mes: string }) {
  const { b, puedo } = useStock();
  const [todo, setTodo] = useState(false);
  const lista = useMemo(() => consumoDelMes(b, mes), [b, mes]);
  if (!lista.length) return <p className="px-4 py-4 text-[15px] text-piedra md:px-5">Este mes no se entregó nada.</p>;
  const ver = todo ? lista : lista.slice(0, 6);
  return (
    <div className="px-2 py-2 md:px-3">
      <Barras texto={pesos} max={Math.max(...lista.map((x) => x.importe))} barras={ver.map((x) => ({ id: x.id, nombre: x.nombre, valor: x.importe, ruta: x.ocId && puedo("consumo") ? `/oc/${x.ocId}` : undefined }))} />
      {lista.length > ver.length && (
        <Boton tam="sm" tono="suave" className="mt-1" onClick={() => setTodo(true)}>
          Ver los {lista.length}
        </Boton>
      )}
    </div>
  );
}

function PorRubro({ mes, rubros, total }: { mes: string; rubros: LineaDelMes[]; total: LineaDelMes }) {
  const { b } = useStock();
  const cat = catalogoDe(b);
  const nombre = (id: string) => cat.rubro(id)?.nombre ?? "Sin clasificar";
  const columna = (titulo: string, de: (l: LineaDelMes) => number, texto: (n: number) => string, movil: "dato" | "extremo") => ({
    titulo,
    movil,
    numero: true,
    valor: de,
    planilla: (l: LineaDelMes) => de(l) / 100,
    siHay: (l: LineaDelMes) => movil === "extremo" || !!de(l),
    celda: (l: LineaDelMes) => <span className={cn("whitespace-nowrap", movil === "extremo" ? "font-medium" : "md:text-piedra")}>{de(l) || movil === "extremo" ? texto(de(l)) : ""}</span>,
  });
  const pie = "px-3 py-3 text-right whitespace-nowrap";
  return (
    <Panel titulo="Por rubro" pegado>
      <Tabla
        filas={rubros.filter((l) => l.inicial || l.compras || l.consumos || l.ajustes || l.final)}
        clave={(l) => l.rubro}
        planilla={`Cierre de ${nombreMes(mes)}`}
        orden={["Final", -1]}
        columnas={[
          { titulo: "Rubro", movil: "titulo", valor: (l) => nombre(l.rubro), celda: (l) => nombre(l.rubro) },
          columna("Inicial", (l) => l.inicial, pesos, "dato"),
          columna("Compras", (l) => l.compras, pesos, "dato"),
          columna("Consumos", (l) => l.consumos, pesos, "dato"),
          columna("Ajustes", (l) => l.ajustes, pesosConSigno, "dato"),
          columna("Final", (l) => l.final, pesos, "extremo"),
        ]}
        pie={
          <tr>
            <td className="py-3 pl-5">Total</td>
            <td className={pie}>{pesos(total.inicial)}</td>
            <td className={pie}>{pesos(total.compras)}</td>
            <td className={pie}>{pesos(total.consumos)}</td>
            <td className={pie}>{pesosConSigno(total.ajustes)}</td>
            <td className={cn(pie, "pr-5")}>{pesos(total.final)}</td>
          </tr>
        }
      />
    </Panel>
  );
}

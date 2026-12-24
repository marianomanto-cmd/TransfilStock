import { CalendarCheck, ClipboardCheck, ClipboardList, FileCheck2, Hourglass, Inbox, ListChecks, type LucideIcon, PackageMinus, PackagePlus, ReceiptText, ShieldCheck, ShoppingCart, Undo2, Wrench } from "lucide-react";
import { useMemo } from "react";
import { BarraFina } from "@/components/graficos";
import { BotonEnlace } from "@/components/ui/boton";
import { Panel, Vacio } from "@/components/ui/basicos";
import { Enlace } from "@/components/ui/enlace";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto, diaSemana, fechaCorta, mes } from "@/lib/fechas";
import { pesos, pesosCorto, porcentaje } from "@/lib/formato";
import { activos, costoOc, equacion, ocsAbiertas } from "@/lib/motor/consultas";
import { type Pendiente, paraHoy } from "@/lib/motor/hoy";
import { NOMBRE_ROL } from "@/lib/motor/permisos";
import type { Rol } from "@/lib/motor/tipos";

const ICONO: Record<Pendiente["icono"], LucideIcon> = {
  vale: ClipboardList, contar: ClipboardCheck, recibir: PackagePlus, papel: ReceiptText, herramienta: Wrench, vence: Hourglass, comprar: ShoppingCart,
  aprobar: ShieldCheck, factura: FileCheck2, catalogo: Inbox, lista: ListChecks, cierre: CalendarCheck,
};
type Accion = { texto: string; ruta: string; Icono: LucideIcon };
const ACCIONES: Record<Rol, Accion[]> = {
  panol: [
    { texto: "Entregar", ruta: "/entregar", Icono: PackageMinus },
    { texto: "Recibir", ruta: "/recibir", Icono: PackagePlus },
    { texto: "Devolver", ruta: "/devolver", Icono: Undo2 },
    { texto: "Contar", ruta: "/contar", Icono: ClipboardCheck },
  ],
  taller: [{ texto: "Pedir material", ruta: "/vales/nuevo", Icono: ClipboardList }],
  ingenieria: [],
  compras: [],
  administracion: [],
  direccion: [],
};

export default function Inicio() {
  const { b, yo, hoy } = useStock();
  const lista = useMemo(() => paraHoy(b, yo, hoy), [b, yo, hoy]);
  const acciones = ACCIONES[yo.rol];
  const nombreDia = diaSemana(hoy);
  return (
    <>
      <header className="mb-6">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">Hola, {yo.nombre.split(" ")[0]}</h1>
        <p className="mt-1 text-[15px] text-piedra">
          {nombreDia[0].toUpperCase() + nombreDia.slice(1)} {diaCorto(hoy)}, {NOMBRE_ROL[yo.rol]}
        </p>
      </header>
      {!!acciones.length && (
        <div className={cn("mb-7 grid gap-2.5", acciones.length > 1 ? "grid-cols-2 lg:grid-cols-4" : "max-w-sm")}>
          {acciones.map(({ texto, ruta, Icono }, i) => (
            <Enlace key={ruta} href={ruta} className={cn("flex h-20 items-center gap-3 rounded-xl px-4 text-lg font-semibold transition-colors md:h-24 md:px-5 md:text-xl", i === 0 ? "bg-naranja hover:bg-naranja-fuerte" : "border border-linea-fuerte bg-hoja hover:bg-fondo")}>
              <Icono size={26} strokeWidth={1.9} aria-hidden /> {texto}
            </Enlace>
          ))}
        </div>
      )}
      {yo.rol === "direccion" && <Numeros />}
      <Panel titulo="Para hoy" pegado accion={!!lista.length && <span className="text-sm text-piedra tabular-nums">{lista.length}</span>}>
        {lista.length ? (
          <ul className="divide-y divide-linea">
            {lista.map((p) => {
              const Icono = ICONO[p.icono];
              return (
                <li key={p.id} className="flex items-center gap-3.5 px-4 py-3 md:px-5">
                  <span className={cn("hidden size-10 shrink-0 place-items-center rounded-lg sm:grid", p.urgente ? "bg-naranja-claro text-naranja-texto" : "bg-fondo text-piedra")}>
                    <Icono size={20} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{p.titulo}</p>
                    <p className="text-[15px] leading-snug text-piedra">{p.detalle}</p>
                  </div>
                  <BotonEnlace href={p.ruta} className="hidden sm:inline-flex">
                    {p.accion}
                  </BotonEnlace>
                  <BotonEnlace href={p.ruta} tam="sm" className="sm:hidden">
                    {p.accion}
                  </BotonEnlace>
                </li>
              );
            })}
          </ul>
        ) : (
          <Vacio titulo="No tenés nada pendiente">Lo que te toque resolver va a aparecer acá.</Vacio>
        )}
      </Panel>
    </>
  );
}

/** Lo que mira Dirección al entrar: cuánto vale el stock y cuánto va costando cada OC. */
function Numeros() {
  const { b, hoy, puedo } = useStock();
  const { valor, total, ocs } = useMemo(
    () => ({
      valor: activos(b).reduce((s, a) => s + a.valor, 0),
      total: equacion(b, mes(hoy)).total,
      ocs: ocsAbiertas(b)
        .map((oc) => ({ oc, costo: costoOc(b, oc.id).total }))
        .sort((x, y) => x.oc.entrega.localeCompare(y.oc.entrega)),
    }),
    [b, hoy],
  );
  if (!puedo("costo") || !puedo("precios")) return null;
  return (
    <div className="mb-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <Panel>
        <p className="text-[15px] text-piedra">El stock vale hoy</p>
        <p className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">{pesos(valor)}</p>
        <dl className="mt-4 grid gap-1.5 border-t border-linea pt-3 text-[15px]">
          {[
            ["Compras del mes", total.compras],
            ["Consumos del mes", total.consumos],
          ].map(([nombre, n]) => (
            <div key={nombre} className="flex justify-between gap-3">
              <dt className="text-piedra">{nombre}</dt>
              <dd className="tabular-nums">{pesos(Number(n))}</dd>
            </div>
          ))}
        </dl>
        <BotonEnlace href="/valuacion" className="mt-4 w-full">
          Ver qué hay adentro
        </BotonEnlace>
      </Panel>
      <Panel titulo="Cuánto va costando cada OC" pegado>
        <ul className="divide-y divide-linea">
          {ocs.map(({ oc, costo }) => (
            <li key={oc.id}>
              <Enlace href={`/oc/${oc.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1.5 px-4 py-3 hover:bg-fondo md:grid-cols-[minmax(0,1fr)_10rem_11rem] md:px-5">
                <span className="min-w-0 text-[15px]">
                  <span className="font-medium">OC {oc.id}</span> <span className="text-piedra">{oc.trabajo}</span>
                  <span className="block text-sm text-piedra">Se entrega el {fechaCorta(oc.entrega)}</span>
                </span>
                <BarraFina valor={costo} tope={oc.importe} className="h-2 max-md:col-span-2 max-md:row-start-2" />
                <span className="text-right text-[15px] tabular-nums">
                  <span className="font-medium">{porcentaje(costo / oc.importe)}</span>
                  <span className="block text-sm whitespace-nowrap text-piedra">
                    {pesosCorto(costo)} de {pesosCorto(oc.importe)}
                  </span>
                </span>
              </Enlace>
            </li>
          ))}
        </ul>
        <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">Costo a la fecha sobre lo que se vendió. En las que recién empiezan todavía falta casi todo.</p>
      </Panel>
    </div>
  );
}

import { CalendarCheck, ClipboardCheck, ClipboardList, FileCheck2, Hourglass, Inbox, ListChecks, type LucideIcon, PackageMinus, PackagePlus, ReceiptText, ShieldCheck, ShoppingCart, Undo2, Wrench } from "lucide-react";
import { useMemo } from "react";
import { BotonEnlace } from "@/components/ui/boton";
import { Panel, Vacio } from "@/components/ui/basicos";
import { Enlace } from "@/components/ui/enlace";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { diaCorto, diaSemana } from "@/lib/fechas";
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

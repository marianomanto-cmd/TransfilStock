import { Building2 } from "lucide-react";
import { useMemo } from "react";
import { Estado, Panel, Pestanas, Titulo, Vacio } from "@/components/ui/basicos";
import { Principal, Tabla } from "@/components/ui/tabla";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, hace } from "@/lib/fechas";
import { pesos, porcentaje } from "@/lib/formato";
import type { Base } from "@/lib/motor";
import { contraLista, costoOc } from "@/lib/motor/consultas";
import type { Oc } from "@/lib/motor/tipos";

/** Cuánto de la lista ya se entregó: cada renglón pesa lo mismo, y cuenta la parte que salió. */
function avance(b: Base, ocId: string) {
  const rs = contraLista(b, ocId).filter((r) => r.previsto > 0);
  return { parte: rs.length ? rs.reduce((s, r) => s + Math.min(1, r.entregado / r.previsto), 0) / rs.length : null, sinStock: rs.filter((r) => r.sinStock > 0).length };
}

export default function Ocs() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const ver = consulta.get("ver") ?? "curso";
  const todas = b.ocs.todas();
  const filas = useMemo(() => b.ocs.todas().filter((o) => (o.estado === "abierta") === (ver === "curso")).map((oc) => ({ oc, avance: avance(b, oc.id), costo: costoOc(b, oc.id).total })), [b, ver]);
  type Fila = (typeof filas)[number];
  const conCosto = puedo("costo");
  const conImporte = puedo("importe") && conCosto;
  return (
    <>
      <Titulo detalle="Los pedidos de nuestros clientes. Cada cosa que sale del pañol se carga a una de estas, y de ahí sale su costo.">Órdenes de compra</Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "curso", nombre: "En curso", cuantos: todas.filter((o) => o.estado === "abierta").length },
          { id: "terminadas", nombre: "Terminadas" },
        ]}
      />
      <Panel pegado>
        <Tabla
          key={ver}
          filas={filas}
          clave={(f) => f.oc.id}
          ruta={(f) => `/oc/${f.oc.id}`}
          orden={["Entrega", ver === "curso" ? 1 : -1]}
          planilla="Órdenes de compra"
          vacio={<Vacio Icono={Building2} titulo="No hay ninguna" />}
          columnas={[
            {
              titulo: "OC",
              movil: "titulo",
              valor: (f) => f.oc.id,
              celda: ({ oc }) => (
                <>
                  <Principal href={`/oc/${oc.id}`} className="whitespace-nowrap">
                    OC {oc.id}
                  </Principal>
                  <span className="block text-[15px] md:hidden">{oc.trabajo}</span>
                </>
              ),
            },
            {
              titulo: "Trabajo",
              movil: "no",
              valor: (f) => f.oc.trabajo,
              celda: ({ oc }) => (
                <>
                  {oc.trabajo}
                  <span className="block text-sm text-piedra">{oc.cliente}</span>
                </>
              ),
            },
            { titulo: "Cliente", movil: "detalle", soloPlanilla: true, valor: (f) => f.oc.cliente, celda: (f) => f.oc.cliente },
            { titulo: "Entrega", movil: "detalle", valor: (f) => f.oc.entrega, planilla: (f) => fechaCorta(f.oc.entrega), celda: ({ oc }) => <Entrega oc={oc} hoy={hoy} /> },
            {
              titulo: "Material entregado",
              movil: "detalle",
              valor: (f) => (f.avance.parte == null ? null : Math.floor(f.avance.parte * 100)),
              celda: ({ avance: a }) => (a.parte == null ? <span className="text-piedra">Sin lista de materiales</span> : <Avance parte={a.parte} sinStock={a.sinStock} />),
            },
            ...(conCosto ? [{ titulo: "Costo a la fecha", movil: "extremo" as const, numero: true, valor: (f: Fila) => f.costo / 100, celda: (f: Fila) => pesos(f.costo) }] : []),
            ...(conImporte
              ? [
                  { titulo: "Vendida en", movil: "no" as const, numero: true, valor: (f: Fila) => f.oc.importe / 100, celda: (f: Fila) => <span className="text-piedra">{pesos(f.oc.importe)}</span> },
                  { titulo: "Costo sobre venta", movil: "extremo" as const, numero: true, valor: (f: Fila) => Math.round((f.costo / f.oc.importe) * 1000) / 10, celda: (f: Fila) => <span className="text-piedra md:text-tinta">{porcentaje(f.costo / f.oc.importe)}</span> },
                ]
              : []),
          ]}
        />
      </Panel>
    </>
  );
}

function Entrega({ oc, hoy }: { oc: Oc; hoy: string }) {
  if (oc.estado === "terminada") return <span className="whitespace-nowrap">{fechaCorta(oc.entrega)}</span>;
  const tarde = oc.entrega < hoy.slice(0, 10);
  return tarde ? <Estado tono="mal">{`Venció ${hace(oc.entrega, hoy)}`}</Estado> : <span className="whitespace-nowrap">{`${fechaCorta(oc.entrega)}, ${hace(oc.entrega, hoy)}`}</span>;
}

/** Una barra fina con lo que ya salió. */
function Avance({ parte, sinStock }: { parte: number; sinStock: number }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-tinta/10" aria-hidden>
        <span className="block h-full rounded-full bg-tinta" style={{ width: `${parte * 100}%` }} />
      </span>
      <span className="w-11 tabular-nums">{Math.floor(parte * 100)}&nbsp;%</span>
      {!!sinStock && <Estado tono="aviso">{sinStock === 1 ? "1 no alcanza" : `${sinStock} no alcanzan`}</Estado>}
    </span>
  );
}

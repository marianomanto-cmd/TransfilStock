import { NotepadText, Plus } from "lucide-react";
import { EstadoNota, totalNota } from "@/components/stock/nota";
import { Panel, Pestanas, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Principal, Tabla } from "@/components/ui/tabla";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, hace } from "@/lib/fechas";
import { pesos, plural } from "@/lib/formato";
import { faltaLlegar } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { NotaPedido } from "@/lib/motor/tipos";

const TERMINADAS: NotaPedido["estado"][] = ["recibida", "anulada"];

export default function Notas() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  if (!puedo("notas", "P")) return <SinPermiso quien={quienes(b, "notas", "P")} />;
  const conPrecios = puedo("precios");
  const todas = b.notas.todas();
  const vivas = todas.filter((n) => !TERMINADAS.includes(n.estado));
  const ver = consulta.get("ver") ?? "curso";
  const filas = ver === "aprobar" ? vivas.filter((n) => n.estado === "para aprobar") : ver === "terminadas" ? todas.filter((n) => TERMINADAS.includes(n.estado)) : vivas;
  const llegadas = (n: NotaPedido) => {
    const rs = b.renglonesNota.por("notaId", n.id);
    const faltan = rs.filter((r) => faltaLlegar(r)).length;
    return n.estado === "recibida en parte" ? `Faltan ${faltan} de ${rs.length}` : plural(rs.length, "renglón", "renglones");
  };
  return (
    <>
      <Titulo
        detalle="Lo que les pedimos a los proveedores. No es lo mismo que una OC, que es el pedido que nos hace un cliente."
        acciones={
          <>
            <BotonEnlace href="/reposicion">Ver qué falta</BotonEnlace>
            <BotonEnlace href="/notas/nueva" tono="principal" Icono={Plus}>
              Nueva nota de pedido
            </BotonEnlace>
          </>
        }
      >
        Notas de pedido
      </Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "curso", nombre: "En curso", cuantos: vivas.length },
          { id: "aprobar", nombre: "Para aprobar", cuantos: vivas.filter((n) => n.estado === "para aprobar").length },
          { id: "terminadas", nombre: "Terminadas" },
        ]}
      />
      <Panel pegado>
        <Tabla
          key={ver}
          filas={filas}
          clave={(n) => n.id}
          ruta={(n) => `/notas/${n.id}`}
          orden={["Número", -1]}
          planilla="Notas de pedido"
          vacio={<Vacio Icono={NotepadText} titulo={ver === "aprobar" ? "No hay ninguna para aprobar" : "No hay notas de pedido"} />}
          columnas={[
            {
              titulo: "Número",
              movil: "titulo",
              valor: (n) => n.numero,
              celda: (n) => (
                <>
                  <Principal href={`/notas/${n.id}`}>N.P. {n.numero}</Principal>
                  <span className="block text-[15px] md:hidden">{b.proveedores.de(n.proveedorId).nombre}</span>
                </>
              ),
            },
            { titulo: "Proveedor", movil: "no", valor: (n) => b.proveedores.de(n.proveedorId).nombre, celda: (n) => b.proveedores.de(n.proveedorId).nombre },
            { titulo: "Fecha", movil: "detalle", valor: (n) => n.fecha, celda: (n) => <span title={fechaCorta(n.fecha)}>{ver === "terminadas" ? fechaCorta(n.fecha) : hace(n.fecha, hoy)}</span> },
            { titulo: "Qué trae", movil: "detalle", valor: (n) => b.renglonesNota.por("notaId", n.id).length, celda: llegadas },
            ...(conPrecios ? [{ titulo: "Importe", movil: "extremo" as const, numero: true, valor: (n: NotaPedido) => totalNota(b, n.id) / 100, celda: (n: NotaPedido) => pesos(totalNota(b, n.id)) }] : []),
            { titulo: "Estado", movil: "extremo", valor: (n) => n.estado, celda: (n) => <EstadoNota n={n} /> },
          ]}
        />
      </Panel>
    </>
  );
}

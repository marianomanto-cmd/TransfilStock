import { PackageCheck, PackagePlus } from "lucide-react";
import { useState } from "react";
import { EstadoRecepcion } from "@/components/stock/comprobantes";
import { Panel, Pestanas, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Busqueda } from "@/components/ui/campos";
import { Principal, Tabla } from "@/components/ui/tabla";
import { plano } from "@/lib/catalogo";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, hace } from "@/lib/fechas";
import { pesos, plural } from "@/lib/formato";
import { papel, sinFactura, sinPapel } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Recepcion } from "@/lib/motor/tipos";

export default function Recepciones() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const [q, setQ] = useState("");
  if (!puedo("ingresos")) return <SinPermiso quien={quienes(b, "ingresos", "V")} />;
  const conPrecios = puedo("precios");
  const ver = consulta.get("ver") ?? "todas";
  const esperan = sinFactura(b);
  const internos = sinPapel(b);
  const renglones = (r: Recepcion) => b.renglonesRecepcion.por("recepcionId", r.id);
  const importe = (r: Recepcion) => renglones(r).reduce((s, x) => s + x.importeFacturado + Math.max(0, x.cantidad - x.devuelto - x.facturado) * x.precioProvisorio, 0);
  const busca = plano(q);
  const filas = (ver === "sin-factura" ? esperan : ver === "sin-papel" ? internos : b.recepciones.todas()).filter(
    (r) => !busca || plano(`${r.documento} ${b.proveedores.de(r.proveedorId).nombre} ${renglones(r).map((x) => `${x.texto} ${b.articulos.de(x.articuloId).codigo}`).join(" ")}`).includes(busca),
  );
  return (
    <>
      <Titulo
        detalle="Todo lo que entró al pañol, con su comprobante."
        acciones={
          puedo("ingresos", "O") && (
            <BotonEnlace href="/recibir" tono="principal" Icono={PackagePlus}>
              Recibir material
            </BotonEnlace>
          )
        }
      >
        Recepciones
      </Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "todas", nombre: "Todas" },
          { id: "sin-factura", nombre: "Esperan la factura", cuantos: esperan.length },
          { id: "sin-papel", nombre: "Sin remito", cuantos: internos.length },
        ]}
      />
      <Busqueda valor={q} onCambio={setQ} placeholder="Buscar por número, proveedor o material" className="mb-4 max-w-md" />
      <Panel pegado>
        <Tabla
          key={ver}
          filas={filas}
          clave={(r) => r.id}
          ruta={(r) => `/recepciones/${r.id}`}
          orden={["Llegó", -1]}
          planilla="Recepciones"
          vacio={
            <Vacio Icono={PackageCheck} titulo={q ? "No hay ninguna con eso" : ver === "sin-papel" ? "Todo lo que entró tiene su remito" : "No hay nada esperando factura"}>
              {q ? "Probá con otra palabra o con menos números." : undefined}
            </Vacio>
          }
          columnas={[
            {
              titulo: "Comprobante",
              movil: "titulo",
              valor: papel,
              celda: (r) => (
                <>
                  <Principal href={`/recepciones/${r.id}`} className="md:whitespace-nowrap">
                    {papel(r)}
                  </Principal>
                  <span className="block text-[15px] md:hidden">{b.proveedores.de(r.proveedorId).nombre}</span>
                </>
              ),
            },
            { titulo: "Proveedor", movil: "no", valor: (r) => b.proveedores.de(r.proveedorId).nombre, celda: (r) => b.proveedores.de(r.proveedorId).nombre },
            { titulo: "Llegó", movil: "detalle", valor: (r) => r.fecha, planilla: (r) => fechaCorta(r.fecha), celda: (r) => <span className="md:whitespace-nowrap">{hace(r.fecha, hoy)}</span> },
            { titulo: "Qué trajo", movil: "detalle", valor: (r) => renglones(r).length, celda: (r) => <span className="whitespace-nowrap">{plural(renglones(r).length, "renglón", "renglones")}</span> },
            { titulo: "Lo recibió", soloPlanilla: true, valor: (r) => b.personas.de(r.usuarioId).nombre, celda: (r) => b.personas.de(r.usuarioId).nombre },
            ...(conPrecios ? [{ titulo: "Importe", movil: "extremo" as const, numero: true, valor: (r: Recepcion) => importe(r) / 100, celda: (r: Recepcion) => (r.estado === "anulada" ? "" : importe(r) ? pesos(importe(r)) : <span className="text-piedra">Sin precio</span>) }] : []),
            { titulo: "Estado", movil: "extremo", valor: (r) => r.estado, celda: (r) => <EstadoRecepcion r={r} /> },
          ]}
        />
      </Panel>
    </>
  );
}

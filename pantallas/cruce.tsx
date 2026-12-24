import { CircleCheckBig, FileCheck2, FilePlus2 } from "lucide-react";
import { useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { EstadoFactura, NOMBRE_RECLAMO } from "@/components/stock/comprobantes";
import { ResolverReclamo } from "@/components/stock/reclamo";
import { Estado, Panel, Pestanas, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Principal, Tabla } from "@/components/ui/tabla";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, hace } from "@/lib/fechas";
import { cantidad as cant, pesos, plural } from "@/lib/formato";
import { conDiferencias } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Factura, Reclamo } from "@/lib/motor/tipos";

export default function Cruce() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const [reclamo, setReclamo] = useState<Reclamo | null>(null);
  if (!puedo("cruce")) return <SinPermiso quien={quienes(b, "cruce", "V")} />;
  const facturas = b.facturas.todas();
  const resolver = conDiferencias(b);
  const esperan = facturas.filter((f) => f.estado === "espera el material");
  const reclamos = b.reclamos.todas();
  const pendientes = reclamos.filter((r) => r.estado === "pendiente");
  const ver = consulta.get("ver") ?? "resolver";
  const filas = ver === "esperan" ? esperan : ver === "cruzadas" ? facturas.filter((f) => f.estado === "cruzada") : resolver;
  const renglones = (f: Factura) => b.renglonesFactura.por("facturaId", f.id);
  const total = (f: Factura) => renglones(f).reduce((s, r) => s + r.cantidad * r.precio, 0);
  const que = (f: Factura) => {
    const rs = renglones(f);
    const precio = rs.filter((r) => r.estado === "diferencia" && r.motivo?.includes("precio")).length;
    const falta = rs.filter((r) => r.estado === "diferencia" && r.motivo?.includes("cantidad")).length;
    const sin = rs.filter((r) => r.estado === "sin recibir").length;
    const partes = [precio && plural(precio, "precio distinto", "precios distintos"), falta && plural(falta, "faltante", "faltantes"), sin && `${plural(sin, "renglón", "renglones")} sin recibir`].filter(Boolean);
    return partes.length ? partes.join(" y ") : plural(rs.length, "renglón", "renglones");
  };
  return (
    <>
      <Titulo
        detalle="Se compara lo pedido, lo recibido y lo facturado. Lo que coincide se aprueba solo: acá se miran únicamente las diferencias."
        acciones={
          puedo("cruce", "O") && (
            <BotonEnlace href="/cruce/nueva" Icono={FilePlus2}>
              Cargar una factura
            </BotonEnlace>
          )
        }
      >
        Facturas
      </Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "resolver", nombre: "Para resolver", cuantos: resolver.length },
          { id: "esperan", nombre: "Esperan el material", cuantos: esperan.length },
          { id: "reclamos", nombre: "Reclamos", cuantos: pendientes.length },
          { id: "cruzadas", nombre: "Cruzadas" },
        ]}
      />
      <Panel pegado>
        {ver === "reclamos" ? (
          <Tabla
            key="reclamos"
            filas={[...pendientes, ...reclamos.filter((r) => r.estado === "resuelto").reverse()]}
            clave={(r) => r.id}
            planilla="Reclamos a proveedores"
            vacio={<Vacio Icono={CircleCheckBig} titulo="No hay reclamos" />}
            columnas={[
              {
                titulo: "Qué se reclama",
                movil: "titulo",
                valor: (r) => `${NOMBRE_RECLAMO[r.tipo]}. ${r.detalle}`,
                className: "min-w-64",
                celda: (r) => (
                  <>
                    <p className="font-medium">
                      {b.proveedores.de(r.proveedorId).nombre}: <span className="lowercase">{NOMBRE_RECLAMO[r.tipo]}</span>
                    </p>
                    <p className="text-sm text-piedra">{r.detalle}</p>
                  </>
                ),
              },
              { titulo: "Artículo", movil: "detalle", valor: (r) => b.articulos.de(r.articuloId).codigo, celda: (r) => <Ficha a={b.articulos.de(r.articuloId)} lado={32} /> },
              { titulo: "Cantidad", numero: true, valor: (r) => r.cantidad, celda: (r) => cant(r.cantidad, b.articulos.de(r.articuloId).unidad) },
              { titulo: "Importe", numero: true, valor: (r) => r.importe / 100, celda: (r) => pesos(r.importe) },
              { titulo: "Desde", movil: "detalle", valor: (r) => r.fecha, planilla: (r) => fechaCorta(r.fecha), celda: (r) => <span className="whitespace-nowrap">{hace(r.fecha, hoy)}</span> },
              {
                titulo: "Respuesta",
                movil: "pie",
                className: "min-w-44",
                valor: (r) => r.respuesta ?? "Pendiente",
                celda: (r) =>
                  r.estado === "resuelto" ? (
                    <span className="text-[15px] text-piedra">{r.respuesta}</span>
                  ) : puedo("cruce", "O") ? (
                    <Boton tam="sm" onClick={() => setReclamo(r)}>
                      Contestó el proveedor
                    </Boton>
                  ) : (
                    <Estado tono="aviso">Pendiente</Estado>
                  ),
              },
            ]}
          />
        ) : (
          <Tabla
            key={ver}
            filas={filas}
            clave={(f) => f.id}
            ruta={(f) => `/cruce/${f.id}`}
            orden={["Fecha", -1]}
            planilla={ver === "cruzadas" ? "Facturas cruzadas" : undefined}
            vacio={
              <Vacio Icono={ver === "resolver" ? CircleCheckBig : FileCheck2} titulo={ver === "resolver" ? "No queda ninguna diferencia" : ver === "esperan" ? "Todo lo facturado ya llegó" : "Todavía no hay facturas cruzadas"}>
                {ver === "resolver" ? "Las facturas que coinciden con lo pedido y lo recibido se aprobaron solas." : undefined}
              </Vacio>
            }
            columnas={[
              {
                titulo: "Factura",
                movil: "titulo",
                valor: (f) => f.numero,
                celda: (f) => (
                  <>
                    <Principal href={`/cruce/${f.id}`}>{f.numero}</Principal>
                    <span className="block text-[15px] md:hidden">{b.proveedores.de(f.proveedorId).nombre}</span>
                  </>
                ),
              },
              { titulo: "Proveedor", movil: "no", valor: (f) => b.proveedores.de(f.proveedorId).nombre, celda: (f) => b.proveedores.de(f.proveedorId).nombre },
              { titulo: "Fecha", movil: "detalle", valor: (f) => f.fecha, planilla: (f) => fechaCorta(f.fecha), celda: (f) => `${fechaCorta(f.fecha)}, ${hace(f.fecha, hoy)}` },
              { titulo: "Qué pasa", movil: "detalle", valor: que, celda: que },
              { titulo: "Importe", movil: "extremo", numero: true, valor: (f) => total(f) / 100, celda: (f) => pesos(total(f)) },
              { titulo: "Estado", movil: "extremo", valor: (f) => f.estado, celda: (f) => <EstadoFactura f={f} /> },
            ]}
          />
        )}
      </Panel>
      {reclamo && <ResolverReclamo r={reclamo} onCerrar={() => setReclamo(null)} />}
    </>
  );
}

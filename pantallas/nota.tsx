import { Ban, Check, PackagePlus, PencilLine, Printer, Send } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { Camino, EditorNota, EstadoNota, conPrecio } from "@/components/stock/nota";
import { Aviso, Estado, Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Enlace } from "@/components/ui/enlace";
import { Tabla } from "@/components/ui/tabla";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, hace } from "@/lib/fechas";
import { cantidad as cant, pesos } from "@/lib/formato";
import { faltaLlegar, papel } from "@/lib/motor/consultas";
import { NOMBRE_ROL, quienes } from "@/lib/motor/permisos";
import type { NotaPedido, RenglonNota } from "@/lib/motor/tipos";

export default function Nota({ id }: { id?: string }) {
  const { b, hoy, yo, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const [editando, setEditando] = useState(false);
  if (!puedo("notas", "P")) return <SinPermiso quien={quienes(b, "notas", "P")} />;
  const n = b.notas.get(id);
  if (!n)
    return (
      <Panel>
        <Vacio titulo="Esa nota de pedido no existe" accion={<BotonEnlace href="/notas">Ver las notas de pedido</BotonEnlace>} />
      </Panel>
    );
  const p = b.proveedores.de(n.proveedorId);
  const renglones = b.renglonesNota.por("notaId", n.id);
  const conPrecios = puedo("precios");
  const opera = puedo("notas", "O");
  const mia = n.pedidaPor === yo.id;
  const quien = (x: string) => b.personas.de(x).nombre;
  const recepciones = b.recepciones.por("notaId", n.id).filter((r) => r.estado !== "anulada");
  const facturas = b.facturas.por("proveedorId", n.proveedorId).filter((f) => f.notaId === n.id);
  const sinPrecio = renglones.some((r) => !(r.precio > 0));
  const pasar = (a: NotaPedido["estado"], bien: string, detalle?: string) => hacer("avanzarNota", { notaId: n.id, a }, { bien, detalle });
  if (editando && n.estado === "borrador")
    return (
      <>
        <Titulo atras={{ a: "/notas", texto: "Notas de pedido" }} acciones={<Boton onClick={() => setEditando(false)}>Dejarla como estaba</Boton>}>
          Corregir la N.P. {n.numero}
        </Titulo>
        {fallo && (
          <Aviso tono="mal" className="mb-5">
            {fallo.mensaje}
          </Aviso>
        )}
        <EditorNota
          inicial={{ proveedorId: n.proveedorId, ocId: n.ocId ?? "", comentario: n.comentario ?? "", renglones: renglones.map((r) => ({ id: r.id, articuloId: r.articuloId, cantidad: r.cantidad, precio: r.precio })) }}
          texto="Guardar los cambios"
          onGuardar={(x) => hacer("editarNota", { notaId: n.id, proveedorId: x.proveedorId, ocId: x.ocId || undefined, comentario: x.comentario, renglones: x.renglones.map((r) => ({ id: r.id, articuloId: r.articuloId, cantidad: r.cantidad!, precio: r.precio })) }, { bien: `N.P. ${n.numero} corregida` }) && setEditando(false)}
        />
      </>
    );

  const { que, boton }: { que: ReactNode; boton?: ReactNode } =
    n.estado === "borrador"
      ? {
          que: sinPrecio ? "Le faltan precios. Completalos para mandarla a aprobar." : opera ? "Está en borrador. Cuando esté lista, mandala a aprobar." : `Está en borrador. ${NOMBRE_ROL.panol} la completa y la manda a aprobar.`,
          boton: opera && !sinPrecio && (
            <Boton tono="principal" Icono={Send} onClick={() => pasar("para aprobar", `N.P. ${n.numero} para aprobar`, "La aprueba Administración o Dirección.")}>
              Mandar a aprobar
            </Boton>
          ),
        }
      : n.estado === "para aprobar"
        ? {
            que: mia ? "La armaste vos, así que la aprueba otra persona de Administración o Dirección." : puedo("notas", "A") ? "Espera tu aprobación." : "Espera que la apruebe Administración o Dirección.",
            boton: puedo("notas", "A") && !mia && (
              <Boton tono="principal" Icono={Check} onClick={() => pasar("aprobada", `N.P. ${n.numero} aprobada`, `${NOMBRE_ROL.panol} ya se la puede mandar a ${p.nombre}.`)}>
                Aprobar
              </Boton>
            ),
          }
        : n.estado === "aprobada"
          ? {
              que: `La aprobó ${n.aprobadaPor ? quien(n.aprobadaPor) : "otra persona"}. Falta mandársela a ${p.nombre}.`,
              boton: opera && (
                <Boton tono="principal" Icono={Send} onClick={() => pasar("enviada", `N.P. ${n.numero} enviada`, "Desde ahora cuenta como material en camino.")}>
                  Ya la mandé
                </Boton>
              ),
            }
          : n.estado === "enviada" || n.estado === "recibida en parte"
            ? {
                que: n.estado === "enviada" ? "El proveedor la tiene. Cuando llegue, se recibe contra esta nota." : "Llegó una parte. El resto sigue en camino.",
                boton: puedo("ingresos", "O") && (
                  <BotonEnlace href={`/recibir?nota=${n.id}`} tono="principal" Icono={PackagePlus}>
                    Recibir
                  </BotonEnlace>
                ),
              }
            : { que: n.estado === "anulada" ? "Se anuló: no cuenta como material en camino." : "Llegó todo lo pedido." };

  return (
    <>
      <Titulo
        atras={{ a: "/notas", texto: "Notas de pedido" }}
        detalle={
          <>
            <span className="font-medium text-tinta">{p.nombre}</span>. La armó {quien(n.pedidaPor)} {hace(n.fecha, hoy)}
            {n.ocId && (
              <>
                , para la{" "}
                <Enlace href={`/oc/${n.ocId}`} className="underline underline-offset-3">
                  OC {n.ocId}
                </Enlace>
              </>
            )}
            .{n.comentario && <span className="mt-1 block">«{n.comentario}»</span>}
          </>
        }
        acciones={
          <>
            <EstadoNota n={n} />
            <Boton Icono={Printer} onClick={() => print()}>
              Imprimir
            </Boton>
          </>
        }
      >
        N.P. {n.numero}
      </Titulo>
      {fallo && (
        <Aviso tono="mal" className="mb-5" accion={fallo.seguir}>
          {fallo.mensaje}
        </Aviso>
      )}
      <Panel className="no-imprimir mb-5">
        <Camino n={n} />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-[56ch] text-[15px]">{que}</p>
          <div className="flex flex-wrap gap-2">
            {boton}
            {n.estado === "borrador" && (opera || mia) && (
              <Boton tono={sinPrecio ? "principal" : "normal"} Icono={PencilLine} onClick={() => setEditando(true)}>
                {sinPrecio ? "Completar" : "Corregir"}
              </Boton>
            )}
            {n.estado === "recibida en parte" && opera && (
              <Boton onClick={() => hacer("cerrarNota", { notaId: n.id }, { bien: `N.P. ${n.numero} cerrada`, detalle: "Lo que faltaba ya no cuenta como material en camino." })}>Lo que falta no viene</Boton>
            )}
            {["borrador", "para aprobar", "aprobada", "enviada"].includes(n.estado) && (opera || (mia && n.estado === "borrador")) && (
              <Boton tono="suave" Icono={Ban} onClick={() => pasar("anulada", `N.P. ${n.numero} anulada`)}>
                Anular
              </Boton>
            )}
          </div>
        </div>
      </Panel>
      <Panel titulo="Qué se pidió" pegado>
        <Tabla
          filas={renglones}
          clave={(r) => r.id}
          columnas={[
            { titulo: "Artículo", movil: "titulo", celda: (r) => <Ficha a={b.articulos.de(r.articuloId)} /> },
            { titulo: "Pedido", numero: true, valor: (r) => r.cantidad, celda: (r) => cant(r.cantidad, b.articulos.de(r.articuloId).unidad) },
            ...(recepciones.length || n.estado === "recibida"
              ? [
                  { titulo: "Llegó", numero: true, valor: (r: RenglonNota) => r.recibida, celda: (r: RenglonNota) => cant(r.recibida, b.articulos.de(r.articuloId).unidad) },
                  {
                    titulo: "Falta",
                    numero: true,
                    siHay: (r: RenglonNota) => !!faltaLlegar(r) || !!r.cancelada,
                    celda: (r: RenglonNota) => (faltaLlegar(r) ? <Estado tono="aviso">{cant(faltaLlegar(r), b.articulos.de(r.articuloId).unidad)}</Estado> : r.cancelada ? <span className="text-piedra">{cant(r.cancelada, b.articulos.de(r.articuloId).unidad)} no vienen</span> : null),
                  },
                ]
              : []),
            ...(conPrecios
              ? [
                  { titulo: "Precio", numero: true, valor: (r: RenglonNota) => r.precio, celda: (r: RenglonNota) => <span className={r.precio ? undefined : "text-rojo"}>{conPrecio(r)}</span> },
                  { titulo: "Importe", numero: true, valor: (r: RenglonNota) => r.cantidad * r.precio, celda: (r: RenglonNota) => pesos(r.cantidad * r.precio) },
                ]
              : []),
          ]}
        />
        {conPrecios && (
          <p className="flex items-baseline justify-end gap-6 border-t border-linea px-4 py-3 md:px-5">
            <span className="text-piedra">Total sin IVA</span>
            <span className="text-xl font-semibold tabular-nums">{pesos(renglones.reduce((s, r) => s + r.cantidad * r.precio, 0))}</span>
          </p>
        )}
      </Panel>
      {(!!recepciones.length || !!facturas.length) && (
        <Panel titulo="Comprobantes" pegado className="no-imprimir mt-5">
          <ul className="divide-y divide-linea">
            {recepciones.map((r) => (
              <li key={r.id}>
                <Enlace href={`/recepciones/${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-[15px] hover:bg-fondo/60 md:px-5">
                  <span className="font-medium">{papel(r)}</span>
                  <span className="text-piedra">Llegó el {fechaCorta(r.fecha)}</span>
                </Enlace>
              </li>
            ))}
            {facturas.map((f) => (
              <li key={f.id}>
                {puedo("cruce", "O") ? (
                  <Enlace href={`/cruce/${f.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-[15px] hover:bg-fondo/60 md:px-5">
                    <span className="font-medium">Factura {f.numero}</span>
                    <span className="text-piedra first-letter:uppercase">{f.estado}</span>
                  </Enlace>
                ) : (
                  <p className="flex items-center justify-between gap-3 px-4 py-3 text-[15px] md:px-5">
                    <span className="font-medium">Factura {f.numero}</span>
                    <span className="text-piedra first-letter:uppercase">{f.estado}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

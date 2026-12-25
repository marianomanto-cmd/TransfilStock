import { EditorNota, renglonPara } from "@/components/stock/nota";
import { Aviso, SinPermiso, Titulo } from "@/components/ui/basicos";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { NOMBRE_ROL, quienes } from "@/lib/motor/permisos";

export default function NotaNueva() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const { hacer, fallo } = useHacer();
  if (!puedo("notas", "P")) return <SinPermiso quien={quienes(b, "notas", "P")} />;
  const a = b.articulos.get(consulta.get("articulo"));
  return (
    <>
      <Titulo atras={{ a: "/notas", texto: "Notas de pedido" }} detalle={puedo("notas", "O") ? "Queda en borrador hasta que la mandes a aprobar." : `Queda en borrador. ${NOMBRE_ROL.panol} le pone los precios y la manda a aprobar.`}>
        Nueva nota de pedido
      </Titulo>
      {fallo && (
        <Aviso tono="mal" className="mb-5" accion={fallo.seguir}>
          {fallo.mensaje}
        </Aviso>
      )}
      <EditorNota
        inicial={{ proveedorId: b.proveedores.get(consulta.get("proveedor"))?.id ?? a?.proveedorId ?? "", ocId: b.ocs.get(consulta.get("oc"))?.id ?? "", comentario: "", renglones: a ? [renglonPara(b, a.id, hoy)] : [] }}
        texto="Guardar el borrador"
        onGuardar={(n) =>
          hacer(
            "crearNota",
            { proveedorId: n.proveedorId, ocId: n.ocId || undefined, comentario: n.comentario, renglones: n.renglones.map((r) => ({ articuloId: r.articuloId, cantidad: r.cantidad!, precio: r.precio })) },
            { bien: (r) => `N.P. ${r.numero} en borrador`, ruta: (r) => `/notas/${r.notaId}` },
          )
        }
      />
    </>
  );
}

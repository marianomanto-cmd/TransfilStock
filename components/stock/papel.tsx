import type { PapelDeMuestra } from "@/lib/demo/documentos";
import { cn } from "@/lib/estilo";
import { fechaLarga } from "@/lib/fechas";
import { numero, pesos, precio } from "@/lib/formato";
import type { Base } from "@/lib/motor";

/** Un remito o una factura inventados, como los vería la cámara. */
export function Papel({ b, papel, chico, className }: { b: Base; papel: PapelDeMuestra; chico?: boolean; className?: string }) {
  const p = b.proveedores.de(papel.proveedorId);
  const conPrecio = papel.tipo === "factura";
  const neto = papel.renglones.reduce((s, r) => s + r.cantidad * (r.precio ?? 0), 0);
  return (
    <div className={cn("overflow-hidden bg-[#fffefb] text-[#26221f] shadow-[0_1px_2px_rgb(0_0_0/.18),0_8px_20px_-10px_rgb(0_0_0/.35)]", chico ? "p-3 text-[7.5px] leading-[1.35]" : "p-5 text-[13px] leading-normal", className)} aria-hidden={chico || undefined}>
      <div className="flex items-start justify-between gap-2 border-b border-current pb-[0.6em]">
        <div className="min-w-0">
          <p className="text-[1.35em] leading-tight font-bold">{p.nombre}</p>
          <p className="opacity-70">{p.detalle}</p>
        </div>
        <p className="grid size-[2.2em] shrink-0 place-items-center border border-current text-[1.3em] font-bold">{conPrecio ? "A" : "R"}</p>
        <div className="shrink-0 text-right">
          <p className="font-bold">{conPrecio ? "Factura" : "Remito"}</p>
          <p className="font-mono">{papel.numero}</p>
          <p>{fechaLarga(papel.fecha)}</p>
        </div>
      </div>
      <table className="mt-[0.8em] w-full font-mono text-[0.95em]">
        <thead>
          <tr className="border-b border-current/30 text-left font-sans">
            <th className="py-[0.3em] font-semibold">Cant.</th>
            <th className="font-semibold">Descripción</th>
            {conPrecio && <th className="text-right font-semibold">Precio</th>}
            {conPrecio && <th className="text-right font-semibold">Importe</th>}
          </tr>
        </thead>
        <tbody>
          {papel.renglones.map((r, i) => (
            <tr key={i} className="align-baseline">
              <td className="py-[0.25em] pr-[0.8em] whitespace-nowrap">
                {numero(r.cantidad)} {r.unidad}
              </td>
              <td className="pr-[0.8em]">
                {r.texto}
                {r.series && <span className="block opacity-75">N/S {r.series.join(", ")}</span>}
              </td>
              {conPrecio && <td className="pr-[0.8em] text-right whitespace-nowrap">{precio(r.precio ?? 0)}</td>}
              {conPrecio && <td className="text-right whitespace-nowrap">{pesos(r.cantidad * (r.precio ?? 0))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {conPrecio && (
        <p className="mt-[0.6em] border-t border-current/30 pt-[0.4em] text-right font-semibold">
          Neto {pesos(neto)} <span className="font-normal opacity-70">más IVA</span>
        </p>
      )}
      {papel.aMano && <p className="mt-[1em] -rotate-2 text-[1.25em] text-[#1d3f8f] italic [font-family:'Segoe_Print','Bradley_Hand','Comic_Neue',cursive]">{papel.aMano}</p>}
      {!conPrecio && <p className="mt-[1.6em] w-2/5 border-t border-current/40 pt-[0.2em] opacity-60">Recibí conforme</p>}
    </div>
  );
}

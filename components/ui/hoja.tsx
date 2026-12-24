import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/estilo";

/** Se abre desde abajo en el celular y en el centro en la compu. */
export function Hoja({ abierta, onCerrar, titulo, detalle, children, pie, ancha }: { abierta: boolean; onCerrar: () => void; titulo: ReactNode; detalle?: ReactNode; children: ReactNode; pie?: ReactNode; ancha?: boolean }) {
  return (
    <Dialog.Root open={abierta} onOpenChange={(a) => !a && onCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="no-imprimir fixed inset-0 z-40 animate-aparecer bg-tinta/45" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            "no-imprimir fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] animate-subir flex-col rounded-t-2xl bg-hoja shadow-hoja focus:outline-none",
            "md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[86vh] md:w-full md:-translate-x-1/2 md:-translate-y-1/2 md:animate-aparecer md:rounded-2xl",
            ancha ? "md:max-w-3xl" : "md:max-w-lg",
          )}
        >
          <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
            <div className="min-w-0">
              <Dialog.Title className="text-xl leading-snug font-semibold tracking-[-0.01em]">{titulo}</Dialog.Title>
              {detalle && <div className="mt-1 text-[15px] text-piedra">{detalle}</div>}
            </div>
            <Dialog.Close aria-label="Cerrar" className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-piedra hover:bg-fondo hover:text-tinta">
              <X size={20} aria-hidden />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-5">{children}</div>
          {pie && <div className="flex flex-wrap justify-end gap-2 border-t border-linea px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{pie}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

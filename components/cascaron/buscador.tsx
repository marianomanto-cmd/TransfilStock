import { ClipboardList, FileCheck2, FolderOpen, Hash, MapPin, Package, PackageCheck, ScrollText, Search } from "lucide-react";
import { Dialog } from "radix-ui";
import { type KeyboardEvent, useDeferredValue, useMemo, useState } from "react";
import { ir } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { buscarTodo } from "@/lib/motor/consultas";

const ICONO = { articulo: Package, oc: FolderOpen, vale: ClipboardList, ubicacion: MapPin, serie: Hash, nota: ScrollText, recepcion: PackageCheck, factura: FileCheck2 };

/** Un solo buscador para todo: artículos, OC, vales, papeles, lugares y números de serie. */
export function Buscador({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  return (
    <Dialog.Root open={abierto} onOpenChange={(a) => !a && onCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-aparecer bg-tinta/45" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 top-0 z-50 flex max-h-dvh flex-col bg-hoja shadow-hoja focus:outline-none md:inset-x-auto md:top-[12vh] md:left-1/2 md:max-h-[70vh] md:w-full md:max-w-xl md:-translate-x-1/2 md:rounded-2xl">
          <Dialog.Title className="sr-only">Buscar en todo</Dialog.Title>
          <Resultados onCerrar={onCerrar} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Resultados({ onCerrar }: { onCerrar: () => void }) {
  const { b } = useStock();
  const [texto, setTexto] = useState("");
  const [en, setEn] = useState(0);
  const q = useDeferredValue(texto);
  const lista = useMemo(() => buscarTodo(b, q), [b, q]);
  const abrir = (ruta: string) => {
    onCerrar();
    ir(ruta);
  };
  const tecla = (e: KeyboardEvent) => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d) {
      e.preventDefault();
      setEn((x) => Math.max(0, Math.min(lista.length - 1, x + d)));
    } else if (e.key === "Enter") {
      const h = buscarTodo(b, texto)[q === texto ? en : 0];
      if (h) abrir(h.ruta);
    }
  };
  return (
    <>
      <div className="flex items-center gap-3 border-b border-linea px-4">
        <Search size={19} className="shrink-0 text-piedra" aria-hidden />
        <input
          autoFocus
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setEn(0);
          }}
          onKeyDown={tecla}
          role="combobox"
          aria-expanded={!!lista.length}
          aria-controls="hallazgos"
          aria-activedescendant={lista[en] ? `hallazgo-${en}` : undefined}
          aria-label="Buscar en todo"
          placeholder="Artículo, OC, vale, remito, lugar o número de serie"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#8b837c]"
        />
        <button type="button" onClick={onCerrar} className="h-9 shrink-0 rounded-md px-2 text-sm text-piedra hover:text-tinta">
          Cerrar
        </button>
      </div>
      <ul id="hallazgos" role="listbox" aria-label="Resultados" className="min-h-0 flex-1 overflow-y-auto p-2">
        {lista.map((h, i) => {
          const Icono = ICONO[h.tipo];
          return (
            <li key={h.tipo + h.id} id={`hallazgo-${i}`} role="option" aria-selected={i === en} onPointerMove={() => setEn(i)} onClick={() => abrir(h.ruta)} className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2", i === en && "bg-fondo")}>
              <Icono size={18} className="shrink-0 text-piedra" aria-hidden />
              <span className="min-w-0">
                <span className={cn("block text-[15px] font-medium", ["articulo", "serie", "ubicacion"].includes(h.tipo) && "font-mono tracking-[-0.03em]")}>{h.titulo}</span>
                <span className="block truncate text-sm text-piedra">{h.detalle}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {!lista.length && <p className="px-5 pb-6 text-[15px] text-piedra">{q.trim() ? `Nada coincide con «${q}».` : "Probá con «allen m6 40», «1042», «ruleman» o «A-03-2»."}</p>}
    </>
  );
}

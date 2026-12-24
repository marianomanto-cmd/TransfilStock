import { ChevronDown, type LucideIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { ir } from "@/lib/estado/ruta";
import { cn } from "@/lib/estilo";

export interface OpcionDeMenu {
  texto: string;
  Icono: LucideIcon;
  alElegir?: () => void;
  ruta?: string;
  peligro?: boolean;
}
/** Lo que se hace cada tanto, para que no compita con lo de todos los días. */
export function Menu({ texto, opciones, className }: { texto: string; opciones: OpcionDeMenu[]; className?: string }) {
  if (!opciones.length) return null;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={cn("inline-flex h-10 items-center gap-2 rounded-lg border border-linea-fuerte bg-hoja px-4 text-sm font-medium hover:bg-fondo data-[state=open]:bg-fondo", className)}>
        {texto}
        <ChevronDown size={16} className="text-piedra" aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={8} className="z-50 min-w-60 animate-aparecer rounded-xl border border-linea bg-hoja p-1.5 shadow-hoja">
          {opciones.map((o) => (
            <DropdownMenu.Item key={o.texto} onSelect={() => (o.ruta ? ir(o.ruta) : o.alElegir?.())} className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-[15px] outline-none data-highlighted:bg-fondo", o.peligro && "text-rojo")}>
              <o.Icono size={18} className={cn(!o.peligro && "text-piedra")} aria-hidden />
              {o.texto}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

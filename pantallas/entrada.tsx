import { Boxes, Building2, Coins, LibraryBig, PackageMinus, ShoppingCart } from "lucide-react";
import { Marca, Nombre } from "@/components/cascaron/marca";
import { Figura } from "@/components/stock/figura";
import { CATALOGO } from "@/lib/catalogo";
import { PERSONAS } from "@/lib/demo/maestros";
import { ir } from "@/lib/estado/ruta";
import { tienda } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { ROLES } from "@/lib/motor/permisos";
import type { Rol } from "@/lib/motor/tipos";

const ICONO: Record<Rol, typeof Boxes> = { panol: PackageMinus, taller: Boxes, ingenieria: LibraryBig, compras: ShoppingCart, administracion: Building2, direccion: Coins };
/** Cajones chicos de verdad: familias del catálogo. */
const CHICOS = "TOAC TUH ARP CHR ROD SOB ENG-ASA CAD-ASA NMRV MTA BOC VESF COR BR CAB-UNI SIN CTT PG PIN-EPO SOL-GAS EPP-GUA ABS-COR HCO-MEC HER-MAN".split(" ");

function Chico({ familia, className }: { familia: string; className?: string }) {
  return (
    <div className={cn("cajon grid content-between justify-items-center gap-2 px-1.5 pt-3 pb-2.5", className)}>
      <Figura familia={familia} lado={38} />
      <span className="etiqueta w-full truncate px-1 py-0.5 text-center font-mono text-[11px] font-medium tracking-[-0.04em]">{familia}</span>
    </div>
  );
}

/** La puerta de la demo: la cajonera del pañol, y cada puesto es un cajón. */
export function Entrada() {
  const entrar = (rol: Rol) => {
    tienda.entrar(PERSONAS.find((p) => p.usuario && p.rol === rol)!.id);
    ir("/", { reemplazar: true });
  };
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1240px] flex-col px-4 pt-5 pb-8 md:px-8 md:pt-8">
      <p className="flex items-center gap-2.5">
        <Marca />
        <Nombre />
      </p>
      <div className="mt-8 mb-7 grid gap-x-12 gap-y-4 md:mt-12 md:mb-10 lg:grid-cols-[1.15fr_1fr] lg:items-end">
        <h1 className="text-[34px] leading-[1.08] font-semibold tracking-[-0.03em] md:text-[52px]">El pañol, ordenado y con su costo.</h1>
        <p className="max-w-[56ch] text-base leading-relaxed text-[#4a443f] md:text-[17px]">
          Es una demo con datos inventados. Abrí un cajón para entrar con ese puesto: cada uno ve y hace cosas distintas, y podés cambiar cuando quieras. Lo que cargues queda solo en este navegador.
        </p>
      </div>
      <div className="cajonera grid grid-cols-4 gap-1.5 p-2 sm:grid-cols-6 md:gap-2 md:p-3 lg:grid-cols-12">
        {CHICOS.slice(0, 12).map((f, i) => (
          <Chico key={f} familia={f} className={cn(i >= 4 && "hidden sm:grid", i >= 6 && "sm:hidden lg:grid")} />
        ))}
        {ROLES.map((r) => {
          const Icono = ICONO[r.id];
          const p = PERSONAS.find((x) => x.usuario && x.rol === r.id)!;
          return (
            <button key={r.id} type="button" onClick={() => entrar(r.id)} className="cajon cajon-abre col-span-4 flex items-center gap-4 p-3 text-left sm:col-span-3 md:min-h-36 md:flex-col md:items-stretch md:justify-between md:p-4 lg:col-span-4">
              <span className="etiqueta flex min-w-0 flex-1 items-center gap-3 px-3.5 py-3 md:flex-none">
                <Icono size={24} strokeWidth={1.8} className="shrink-0" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-xl leading-tight font-semibold tracking-[-0.01em]">{r.nombre}</span>
                  <span className="mt-0.5 block text-[15px] leading-snug text-[#4a443f]">{r.hace}</span>
                </span>
              </span>
              <span className="hidden items-center justify-between gap-3 px-1 md:flex">
                <span className="text-sm text-[#5d554f]">Entrás como {p.nombre}</span>
                <span className="h-2.5 w-16 rounded-full bg-madera shadow-[inset_0_1px_2px_rgb(0_0_0/.6)]" aria-hidden />
              </span>
            </button>
          );
        })}
        {CHICOS.slice(12).map((f, i) => (
          <Chico key={f} familia={f} className={cn(i >= 4 && "hidden sm:grid", i >= 6 && "sm:hidden lg:grid")} />
        ))}
      </div>
      <p className="mt-6 text-[15px] text-piedra">
        El catálogo tiene {CATALOGO.familias.size} familias, de la bulonería a las herramientas. No está conectada a Administración, a Producción ni a Drive.
      </p>
    </main>
  );
}

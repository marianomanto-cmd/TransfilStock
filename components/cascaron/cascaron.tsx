import { Check, ChevronDown, LogOut, Menu as IconoMenu, RotateCcw, ScanLine, Search, Wifi, WifiOff } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { accionesDe } from "@/components/stock/hallazgo";
import { Boton } from "@/components/ui/boton";
import { Enlace } from "@/components/ui/enlace";
import { Hoja } from "@/components/ui/hoja";
import { PRUEBAS } from "@/lib/demo/recorrido";
import { PERSONAS } from "@/lib/demo/maestros";
import { useLector } from "@/lib/estado/lector";
import { ir, useRuta } from "@/lib/estado/ruta";
import { tienda, useDemo, useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { plural } from "@/lib/formato";
import { abrirCodigo } from "@/lib/motor/consultas";
import { NOMBRE_ROL, ROLES } from "@/lib/motor/permisos";
import { sonar } from "@/lib/sonido";
import { Buscador } from "./buscador";
import { Reiniciar } from "./reiniciar";
import { Marca, Nombre } from "./marca";
import { INICIO, type Item, MENU, PESTANAS, RECORRIDO, activo } from "./menu";

export function Cascaron({ children }: { children: ReactNode }) {
  const { b, puedo } = useStock();
  const [buscando, setBuscando] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBuscando(true);
      }
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, []);
  // El botón «Con señal» la hace de cuenta; si el equipo se queda sin red de verdad, pasa lo mismo.
  useEffect(() => {
    const cortada = () => tienda.cortar("red");
    const vuelve = () => tienda.corte() === "red" && volvio();
    if (navigator.onLine) vuelve();
    else cortada();
    addEventListener("offline", cortada);
    addEventListener("online", vuelve);
    return () => {
      removeEventListener("offline", cortada);
      removeEventListener("online", vuelve);
    };
  }, []);
  // Con un lector de mano, cualquier pantalla abre lo que se escanee: una OC para entregar, un cajón para contar.
  useLector((t) => {
    const h = abrirCodigo(b, t);
    sonar(h ? "leido" : "mal");
    if (h) ir(accionesDe(b, puedo, h)[0].ruta);
    else toast.error(`No hay nada con el código «${t}»`);
  });
  return (
    <div className="flex min-h-dvh">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-tinta focus:px-4 focus:py-2 focus:text-white">
        Ir al contenido
      </a>
      <Lateral />
      <div className="flex min-w-0 flex-1 flex-col">
        <Barra onBuscar={() => setBuscando(true)} />
        <SinSenal />
        <main id="contenido" className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-16 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
      <Pestanas onMenu={() => setMenu(true)} />
      <Buscador abierto={buscando} onCerrar={() => setBuscando(false)} />
      <Hoja abierta={menu} onCerrar={() => setMenu(false)} titulo="Todo">
        <Navegacion onIr={() => setMenu(false)} amplia />
      </Hoja>
    </div>
  );
}

/* ---------- navegación ---------- */

function Navegacion({ onIr, amplia }: { onIr?: () => void; amplia?: boolean }) {
  const { b, yo, puedo } = useStock();
  const { camino } = useRuta();
  const fila = (i: Item) => {
    const aca = activo(i, camino);
    const n = i.cuantos?.(b, yo) ?? 0;
    return (
      <li key={i.ruta}>
        <Enlace
          href={i.ruta}
          onClick={onIr}
          aria-current={aca ? "page" : undefined}
          className={cn("relative flex items-center gap-3 rounded-md px-3 text-[15px] transition-colors", amplia ? "h-12" : "h-[34px]", aca ? "bg-naranja-claro font-medium before:absolute before:inset-y-1.5 before:-left-3 before:w-0.5 before:rounded before:bg-naranja" : "text-[#4a443f] hover:bg-tinta/[0.05] hover:text-tinta")}
        >
          <i.Icono size={18} strokeWidth={1.9} className={cn("shrink-0", aca ? "text-naranja-texto" : "text-piedra")} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{i.nombre}</span>
          {n > 0 && <span className="rounded bg-tinta/[0.08] px-1.5 text-[13px] font-medium tabular-nums">{n}</span>}
        </Enlace>
      </li>
    );
  };
  return (
    <nav aria-label="Secciones" className="px-3">
      <ul>{fila(INICIO)}</ul>
      {MENU.map((g) => {
        const items = g.items.filter((i) => !i.si || puedo(...i.si));
        return (
          !!items.length && (
            <div key={g.grupo} className="mt-4">
              <p className="mb-1 px-3 text-[13px] text-piedra">{g.grupo}</p>
              <ul className={cn(amplia && "grid-cols-2 gap-x-6 min-[480px]:grid")}>{items.map(fila)}</ul>
            </div>
          )
        );
      })}
    </nav>
  );
}

function Lateral() {
  const { camino } = useRuta();
  const lista = useRef<HTMLDivElement>(null);
  // Con todos los permisos el menú no entra entero: que se vea dónde estás.
  useEffect(() => {
    const aca = lista.current?.querySelector<HTMLElement>("[aria-current]");
    aca?.scrollIntoView({ block: "nearest" });
  }, [camino]);
  return (
    <aside className="no-imprimir sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-linea bg-hoja md:flex">
      <Enlace href="/" className="flex h-16 shrink-0 items-center gap-2.5 px-5">
        <Marca />
        <Nombre />
      </Enlace>
      <div ref={lista} className="min-h-0 flex-1 scroll-py-4 overflow-y-auto pt-1 pb-6 [scrollbar-width:thin]">
        <Navegacion />
      </div>
      <Progreso />
    </aside>
  );
}

function useProgreso() {
  const { b, vistas } = useStock();
  const hechas = PRUEBAS.filter((p) => p.hecha(b, vistas as Set<string>)).length;
  return { hechas, total: PRUEBAS.length };
}
function Progreso() {
  const { hechas, total } = useProgreso();
  return (
    <Enlace href="/recorrido" className="block border-t border-linea px-5 py-4 hover:bg-fondo">
      <span className="flex items-baseline justify-between text-sm">
        <span className="font-medium">Qué probar</span>
        <span className="text-piedra tabular-nums">
          {hechas} de {total}
        </span>
      </span>
      <span className="mt-2 flex gap-[3px]" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-sm", i < hechas ? "bg-naranja" : "bg-tinta/10")} />
        ))}
      </span>
    </Enlace>
  );
}

function Pestanas({ onMenu }: { onMenu: () => void }) {
  const { yo } = useStock();
  const { camino } = useRuta();
  const [una, otra] = PESTANAS[yo.rol];
  // /vales/nuevo es «Pedir», aunque también empiece con /vales.
  const cual = [INICIO, una, otra].filter((i) => activo(i, camino)).sort((x, y) => y.ruta.length - x.ruta.length)[0];
  const clase = "flex flex-1 flex-col items-center justify-center gap-1 text-[12px] font-medium";
  const tab = (i: Item) => (
    <Enlace key={i.ruta} href={i.ruta} aria-current={i === cual ? "page" : undefined} className={cn(clase, i === cual ? "text-tinta [&>svg]:text-naranja-texto" : "text-piedra")}>
      <i.Icono size={22} strokeWidth={1.9} aria-hidden />
      {i.nombre}
    </Enlace>
  );
  return (
    <nav aria-label="Accesos" className="no-imprimir fixed inset-x-0 bottom-0 z-30 flex h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-linea bg-hoja pb-[env(safe-area-inset-bottom)] md:hidden">
      {tab(INICIO)}
      {tab(una)}
      <Enlace href="/escanear" aria-current={camino === "/escanear" ? "page" : undefined} className={cn(clase, "text-tinta")}>
        <span className="-mt-6 grid size-14 place-items-center rounded-2xl bg-tinta text-white shadow-[0_0_0_4px_var(--color-fondo)]">
          <ScanLine size={26} aria-hidden />
        </span>
        <span className="-mt-0.5">Escanear</span>
      </Enlace>
      {tab(otra)}
      <button type="button" onClick={onMenu} className={cn(clase, "text-piedra")}>
        <IconoMenu size={22} strokeWidth={1.9} aria-hidden />
        Más
      </button>
    </nav>
  );
}

/* ---------- barra de arriba ---------- */

function Barra({ onBuscar }: { onBuscar: () => void }) {
  return (
    <header className="no-imprimir sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-linea bg-hoja px-3 md:h-16 md:gap-3 md:px-8">
      <Enlace href="/" aria-label="TransfilStock, inicio" className="mr-auto flex items-center gap-2 md:hidden">
        <Marca lado={26} />
        <Nombre className="hidden min-[400px]:inline" />
      </Enlace>
      <button type="button" onClick={onBuscar} className="hidden h-10 w-full max-w-md items-center gap-2.5 rounded-lg border border-linea-fuerte px-3 text-[15px] text-[#8b837c] hover:border-[#b3aca6] md:mr-auto md:flex">
        <Search size={17} aria-hidden />
        <span className="flex-1 truncate text-left">Buscar artículo, OC, vale o remito</span>
        <kbd className="rounded border border-linea px-1.5 font-sans text-xs">Ctrl K</kbd>
      </button>
      <Boton tono="suave" Icono={Search} aria-label="Buscar en todo" onClick={onBuscar} className="md:hidden" />
      <Senal />
      <Quien />
    </header>
  );
}

/** Sube lo que esperaba y lo cuenta. */
function volvio() {
  const n = tienda.volverSenal();
  sonar("bien");
  toast("Volvió la señal", { description: n ? `${n === 1 ? "Subió la carga" : `Subieron las ${n} cargas`} que esperaba${n === 1 ? "" : "n"}. ${n === 1 ? "No entró" : "Ninguna entró"} dos veces.` : "No había nada esperando." });
}
function Senal() {
  const { senal, cola } = useDemo();
  const cambiar = () => {
    if (senal) tienda.cortar("boton");
    else if (navigator.onLine) volvio();
    else toast.error("Este equipo sigue sin red", { description: "Cuando vuelva, lo que cargaste sube solo." });
  };
  return (
    <button type="button" role="switch" aria-checked={senal} onClick={cambiar} title={senal ? "Hacer de cuenta que no hay señal" : "Volver a tener señal"} className={cn("flex h-10 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[15px] font-medium transition-colors", senal ? "text-verde hover:bg-verde-claro" : "bg-ambar-claro text-ambar")}>
      {senal ? <Wifi size={19} aria-hidden /> : <WifiOff size={19} aria-hidden />}
      <span className="hidden sm:inline">{senal ? "Con señal" : "Sin señal"}</span>
      {!senal && cola > 0 && <span className="tabular-nums sm:hidden">{cola}</span>}
    </button>
  );
}
function SinSenal() {
  const { senal, cola } = useDemo();
  if (senal) return null;
  return (
    <p role="status" className="no-imprimir bg-ambar-claro px-4 py-2 text-center text-[15px] text-ambar md:px-8">
      Estás trabajando sin señal. {cola ? `${plural(cola, "carga espera", "cargas esperan")} para subir.` : "Podés cargar igual: sube cuando vuelva."}
    </p>
  );
}

function Quien() {
  const { yo } = useStock();
  const [reiniciar, setReiniciar] = useState(false);
  const item = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-[15px] outline-none data-highlighted:bg-fondo";
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="flex h-11 min-w-0 items-center gap-2.5 rounded-lg px-1.5 text-left hover:bg-fondo md:px-2">
          <Inicial nombre={yo.nombre} />
          <span className="hidden min-w-0 leading-tight sm:block">
            <span className="block truncate text-[15px] font-medium">{NOMBRE_ROL[yo.rol]}</span>
            <span className="block truncate text-[13px] text-piedra">{yo.nombre}</span>
          </span>
          <ChevronDown size={16} className="shrink-0 text-piedra" aria-hidden />
          <span className="sr-only">Cambiar de puesto</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={8} className="z-50 max-h-[calc(100dvh-5rem)] w-80 max-w-[calc(100vw-1rem)] animate-aparecer overflow-y-auto rounded-xl border border-linea bg-hoja p-1.5 shadow-hoja">
            <DropdownMenu.Label className="px-3 pt-2 pb-1.5 text-sm text-piedra">Ver la app como</DropdownMenu.Label>
            {ROLES.map((r) => {
              const p = PERSONAS.find((x) => x.usuario && x.rol === r.id)!;
              return (
                <DropdownMenu.Item
                  key={r.id}
                  className={item}
                  onSelect={() => {
                    tienda.entrar(p.id);
                    ir("/");
                  }}
                >
                  <Inicial nombre={p.nombre} chica />
                  <span className="min-w-0 flex-1 leading-tight">
                    {r.nombre} <span className="block text-[13px] text-piedra">{p.nombre}</span>
                  </span>
                  {p.id === yo.id && <Check size={18} aria-label="Es el actual" />}
                </DropdownMenu.Item>
              );
            })}
            <DropdownMenu.Separator className="my-1.5 h-px bg-linea" />
            <DropdownMenu.Item className={item} onSelect={() => ir(RECORRIDO.ruta)}>
              <RECORRIDO.Icono size={18} className="text-piedra" aria-hidden /> Qué probar en la demo
            </DropdownMenu.Item>
            <DropdownMenu.Item className={item} onSelect={() => setReiniciar(true)}>
              <RotateCcw size={18} className="text-piedra" aria-hidden /> Empezar la demo de nuevo
            </DropdownMenu.Item>
            <DropdownMenu.Item
              className={item}
              onSelect={() => {
                tienda.entrar(undefined);
                ir("/");
              }}
            >
              <LogOut size={18} className="text-piedra" aria-hidden /> Salir
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Reiniciar abierta={reiniciar} onCerrar={() => setReiniciar(false)} />
    </>
  );
}

export function Inicial({ nombre, chica }: { nombre: string; chica?: boolean }) {
  const [a, z] = nombre.split(" ");
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-lg bg-madera font-semibold text-cajon", chica ? "size-8 text-[13px]" : "size-9 text-sm")} aria-hidden>
      {a[0]}
      {z?.[0]}
    </span>
  );
}

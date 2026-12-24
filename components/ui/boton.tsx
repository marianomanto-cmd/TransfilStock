import { type VariantProps, cva } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/estilo";
import { Enlace } from "./enlace";

export const boton = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors select-none disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40",
  {
    variants: {
      tono: {
        principal: "bg-naranja text-tinta hover:bg-naranja-fuerte",
        tinta: "bg-tinta text-white hover:bg-[#35302c]",
        normal: "border border-linea-fuerte bg-hoja text-tinta hover:bg-fondo",
        suave: "text-tinta hover:bg-tinta/[0.06]",
        peligro: "border border-rojo/35 bg-hoja text-rojo hover:bg-rojo-claro",
      },
      tam: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-10 px-4 text-sm",
        lg: "h-14 rounded-xl px-6 text-base",
      },
      icono: { true: "px-0", false: "" },
    },
    compoundVariants: [
      { icono: true, tam: "sm", class: "w-8" },
      { icono: true, tam: "md", class: "w-10" },
      { icono: true, tam: "lg", class: "w-14" },
    ],
    defaultVariants: { tono: "normal", tam: "md", icono: false },
  },
);
type Aspecto = Pick<VariantProps<typeof boton>, "tono" | "tam"> & { Icono?: LucideIcon; children?: ReactNode; className?: string };

const TAMANO = { sm: 15, md: 17, lg: 21 };
const adentro = ({ Icono, tam, children }: Aspecto) => (
  <>
    {Icono && <Icono size={TAMANO[tam ?? "md"]} strokeWidth={2} aria-hidden />}
    {children}
  </>
);

/** Un botón solo con ícono lleva aria-label. */
export function Boton({ tono, tam, Icono, children, className, type = "button", ...p }: Aspecto & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={cn(boton({ tono, tam, icono: !children }), className)} {...p}>
      {adentro({ Icono, tam, children })}
    </button>
  );
}
export function BotonEnlace({ tono, tam, Icono, children, className, ...p }: Aspecto & { href: string; "aria-label"?: string; target?: string }) {
  return (
    <Enlace className={cn(boton({ tono, tam, icono: !children }), className)} {...p}>
      {adentro({ Icono, tam, children })}
    </Enlace>
  );
}

import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { ir } from "@/lib/estado/ruta";

/** Un enlace común, que adentro de la app no recarga la página. */
export function Enlace({ href, onClick, reemplazar, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; reemplazar?: boolean }) {
  return (
    <a
      href={href}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || p.target) return;
        e.preventDefault();
        ir(href, { reemplazar });
      }}
      {...p}
    />
  );
}

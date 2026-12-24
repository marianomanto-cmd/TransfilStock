import { cn } from "@/lib/estilo";

/** Una cajonera con un cajón abierto. */
export function Marca({ lado = 28, className }: { lado?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={lado} height={lado} className={cn("shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="7" fill="#3a332e" />
      <g fill="#f6f2ee">
        <rect x="5" y="5" width="10" height="6" rx="1.400" />
        <rect x="17" y="5" width="10" height="6" rx="1.400" />
        <rect x="5" y="13" width="10" height="6" rx="1.400" />
        <rect x="5" y="21" width="10" height="6" rx="1.400" />
        <rect x="17" y="21" width="10" height="6" rx="1.400" />
      </g>
      <rect x="16" y="12.500" width="12" height="7.500" rx="1.600" fill="#e8833a" />
      <rect x="20" y="15.300" width="4" height="1.900" rx=".95" fill="#3a332e" />
    </svg>
  );
}
export function Nombre({ className }: { className?: string }) {
  return <span className={cn("text-[17px] font-semibold tracking-[-0.02em]", className)}>TransfilStock</span>;
}

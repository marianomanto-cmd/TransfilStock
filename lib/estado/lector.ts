import { useEffect, useRef } from "react";

/**
 * Un lector de mano escribe como un teclado, muy rápido y con Enter al final.
 * Acá se lo distingue de una persona, para que funcione sin tocar ningún campo.
 */
type Atiende = (codigo: string) => void;
const atienden: { current: Atiende }[] = [];
let leido = "";
let ultimo = 0;

function tecla(e: KeyboardEvent) {
  const t = e.timeStamp;
  if (t - ultimo > 45) leido = "";
  ultimo = t;
  if (e.key === "Enter") {
    if (leido.length >= 4 && atienden.length) {
      e.preventDefault();
      e.stopPropagation();
      // Si el foco estaba en un campo, se saca lo que escribió el lector.
      const c = document.activeElement;
      if (c instanceof HTMLInputElement && c.value.endsWith(leido)) {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        set.call(c, c.value.slice(0, -leido.length));
        c.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const codigo = leido;
      leido = "";
      atienden.at(-1)!.current(codigo);
    }
    leido = "";
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) leido += e.key;
}

/** La última pantalla que lo pide es la que recibe lo escaneado. */
export function useLector(atender: Atiende | null) {
  const ref = useRef<Atiende>(() => {});
  useEffect(() => {
    if (atender) ref.current = atender;
  });
  const hay = !!atender;
  useEffect(() => {
    if (!hay) return;
    if (!atienden.length) addEventListener("keydown", tecla, true);
    atienden.push(ref);
    return () => {
      atienden.splice(atienden.indexOf(ref), 1);
      if (!atienden.length) removeEventListener("keydown", tecla, true);
    };
  }, [hay]);
}

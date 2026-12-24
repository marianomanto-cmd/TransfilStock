import { useCallback, useState } from "react";
import { toast } from "sonner";
import { type Args, ErrorDeStock, type Nombre, type Resultado } from "@/lib/motor";
import { sonar } from "@/lib/sonido";
import { ir } from "./ruta";
import { tienda } from "./tienda";

export interface Fallo {
  mensaje: string;
  seguir?: { texto: string; ruta: string };
}
interface Opciones<R> {
  /** lo que se avisa cuando sale bien */
  bien?: string | ((r: R) => string);
  detalle?: string | ((r: R) => string | undefined);
  /** deja deshacer por unos segundos, con este motivo */
  deshacer?: string;
  /** a dónde sigue */
  ruta?: string | ((r: R) => string | undefined);
}

/** Hace algo en el stock desde una pantalla: suena, avisa y muestra el error donde se está mirando. */
export function useHacer() {
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const hacer = useCallback(<N extends Nombre>(nombre: N, args: Args<N>, o: Opciones<Resultado<N>> = {}): Resultado<N> | undefined => {
    let r: Resultado<N>;
    try {
      r = tienda.hacer(nombre, args);
    } catch (e) {
      if (!(e instanceof ErrorDeStock)) throw e;
      sonar("mal");
      setFallo({ mensaje: e.message, seguir: e.seguir });
      return;
    }
    setFallo(null);
    sonar("bien");
    const de = <T,>(x: T | ((r: Resultado<N>) => T) | undefined) => (typeof x === "function" ? (x as (r: Resultado<N>) => T)(r) : x);
    const mensaje = de(o.bien);
    if (mensaje) {
      const grupo = tienda.ultima();
      toast(mensaje, {
        description: de(o.detalle),
        duration: o.deshacer ? 9000 : 5000,
        action: o.deshacer ? { label: "Deshacer", onClick: () => deshacer(grupo, o.deshacer!) } : undefined,
      });
    }
    const ruta = de(o.ruta);
    if (ruta) ir(ruta);
    return r;
  }, []);
  return { hacer, fallo, limpiar: useCallback(() => setFallo(null), []) };
}

function deshacer(grupo: string, motivo: string) {
  try {
    tienda.hacer("anular", { grupo, motivo });
    sonar("bien");
    toast("Listo, se deshizo", { description: "Queda anotado como una anulación." });
  } catch (e) {
    if (!(e instanceof ErrorDeStock)) throw e;
    sonar("mal");
    toast.error(e.message);
  }
}

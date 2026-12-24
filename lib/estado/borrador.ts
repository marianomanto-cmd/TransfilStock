import { useEffect, useState } from "react";

/**
 * Lo que se está cargando en una planilla larga queda guardado en el equipo:
 * si hay que ir a atender a alguien, al volver sigue ahí.
 */
export function useBorrador<T>(clave: string, inicial: T) {
  const lugar = `transfilstock.borrador.${clave}`;
  const [valor, setValor] = useState<T>(() => {
    try {
      return (JSON.parse(sessionStorage.getItem(lugar) ?? "null") as T | null) ?? inicial;
    } catch {
      return inicial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(lugar, JSON.stringify(valor));
    } catch {
      // Sin lugar para guardar: se sigue igual, sin borrador.
    }
  }, [lugar, valor]);
  const borrar = () => {
    try {
      sessionStorage.removeItem(lugar);
    } catch {}
  };
  return [valor, setValor, borrar] as const;
}

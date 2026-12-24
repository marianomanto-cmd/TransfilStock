import type { Catalogo } from "@/lib/catalogo";

/** Lee un código aunque le falten los ceros: TOAC-M6-40 es TOAC-M06-040. */
export function leer(cat: Catalogo, codigo: string) {
  const exacto = cat.leer(codigo);
  if (exacto) return exacto;
  const partes = codigo.trim().toUpperCase().replace(/[\s×]+/g, "-").replace(/(\d)X(?=\d)/g, "$1-").split("-");
  const formas = (p: string): string[] => {
    const m = /^(\D*)(\d+)$/.exec(p);
    return m ? [p, ...[2, 3, 4].filter((n) => n > m[2].length).map((n) => m[1] + m[2].padStart(n, "0"))] : [p];
  };
  const probar = (i: number, hecho: string[]): ReturnType<Catalogo["leer"]> => {
    if (i === partes.length) return cat.leer(hecho.join("-"));
    for (const f of formas(partes[i])) {
      const r = probar(i + 1, [...hecho, f]);
      if (r) return r;
    }
    return null;
  };
  return partes.length <= 5 ? probar(0, []) : null;
}

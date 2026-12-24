/** Baja una planilla que Excel abre bien en español: punto y coma, coma decimal y acentos. */
export function bajarPlanilla(nombre: string, titulos: string[], filas: (string | number | null | undefined)[][]) {
  const celda = (v: string | number | null | undefined) => {
    if (v == null) return "";
    if (typeof v === "number") return String(Math.round(v * 1000) / 1000).replace(".", ",");
    // Un texto que empieza como fórmula se escapa para que la planilla no la ejecute.
    const t = /^[=+\-@\t]/.test(v) ? `'${v}` : v;
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const texto = [titulos, ...filas].map((f) => f.map(celda).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", texto], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nombre}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

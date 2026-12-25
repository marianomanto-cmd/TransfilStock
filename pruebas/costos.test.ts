import { describe, expect, test } from "vitest";
import type { Base } from "@/lib/motor";
import { comprasDetras, costoOc, equacion, historial, paraResolver } from "@/lib/motor/consultas";
import { efecto } from "@/lib/motor/operaciones/compras";
import { articulo, baseDePrueba, hacer, pesos } from "./base";

const oc = { tipo: "oc", id: "1042", maquina: "máquina 2" } as const;

/** El ejemplo de la propuesta, paso por paso. */
function ejemplo() {
  const b = baseDePrueba();
  const id = articulo(b, "TOAC", ["", "M06", 40, ""]);
  const ver = () => {
    const a = b.articulos.de(id);
    return { existencia: a.existencia, promedio: a.promedio! / 100, stock: a.valor / 100, oc: costoOc(b, "1042").totales.materiales / 100 };
  };
  hacer(b, "panol", "recibir", {
    proveedorId: "P1", tipo: "factura", documento: "A 0003-00004310", fechaDocumento: "2026-12-02",
    renglones: [{ texto: "BULON ALLEN 6X40", articuloId: id, segunPapel: 100, cantidad: 100, precio: pesos(200) }],
  }, "2026-12-02T10:00");
  const { notaId } = hacer(b, "panol", "crearNota", { proveedorId: "P1", renglones: [{ articuloId: id, cantidad: 200, precio: pesos(230) }] }, "2026-12-05T10:00");
  hacer(b, "panol", "avanzarNota", { notaId, a: "para aprobar" }, "2026-12-05T10:05");
  hacer(b, "administracion", "avanzarNota", { notaId, a: "aprobada" }, "2026-12-05T11:00");
  hacer(b, "panol", "avanzarNota", { notaId, a: "enviada" }, "2026-12-05T11:30");
  return { b, id, notaId, ver };
}
const remito = (b: Base, id: string, notaId: string, cantidad = 200) =>
  hacer(b, "panol", "recibir", {
    proveedorId: "P1", tipo: "remito", documento: "0003-00012345", fechaDocumento: "2026-12-09", notaId,
    renglones: [{ texto: "BULON ALLEN 6X40", articuloId: id, segunPapel: 200, cantidad }],
  }, "2026-12-09T10:00");
const entregar = (b: Base, id: string, cantidad: number, fecha = "2026-12-11T10:00") =>
  hacer(b, "panol", "entregar", { destino: oc, personaId: "taller", renglones: [{ articuloId: id, cantidad }] }, fecha);
const factura = (b: Base, id: string, notaId: string, cantidad = 200, precio = 245) =>
  hacer(b, "administracion", "cargarFactura", {
    proveedorId: "P1", numero: "A 0003-00004521", fecha: "2026-12-18", moneda: "ARS", cotizacion: 1, notaId,
    renglones: [{ texto: "BULON ALLEN 6X40", articuloId: id, cantidad, precio: pesos(precio), tratamiento: "stock" }],
  }, "2026-12-18T10:00");

describe("el ejemplo de la propuesta", () => {
  test("cada paso da los números publicados", () => {
    const { b, id, notaId, ver } = ejemplo();
    expect(ver()).toEqual({ existencia: 100, promedio: 200, stock: 20_000, oc: 0 });
    remito(b, id, notaId);
    expect(ver()).toEqual({ existencia: 300, promedio: 220, stock: 66_000, oc: 0 });
    expect(b.articulos.de(id).provisorio).toBe(pesos(46_000));
    entregar(b, id, 120);
    expect(ver()).toEqual({ existencia: 180, promedio: 220, stock: 39_600, oc: 26_400 });

    // El precio no es el pactado: no se toca nada hasta que Administración lo apruebe.
    const { facturaId, estado } = factura(b, id, notaId);
    expect(estado).toBe("con diferencias");
    expect(ver().stock).toBe(39_600);
    const [r] = b.renglonesFactura.por("facturaId", facturaId);
    expect(r).toMatchObject({ estado: "diferencia", motivo: "precio" });

    const { grupo } = hacer(b, "administracion", "resolverCruce", { decisiones: [{ renglonId: r.id, decision: "aprobar" }] }, "2026-12-18T11:00");
    expect(ver()).toEqual({ existencia: 180, promedio: 230, stock: 41_400, oc: 27_600 });
    const e = efecto({ b }, grupo);
    expect(e.compras).toBe(pesos(3_000));
    expect(e.stock).toBe(pesos(1_800));
    expect(e.destinos).toEqual([{ destino: oc, importe: pesos(1_200) }]);
    // Las compras son iguales al stock más la OC.
    expect(b.renglonesRecepcion.todas().reduce((s, x) => s + x.importeFacturado, 0)).toBe(pesos(69_000));
    expect(ver().stock + ver().oc).toBe(69_000);
    expect(b.articulos.de(id).provisorio).toBe(0);
    expect(costoOc(b, "1042").provisorio).toBe(0);
  });

  test("el movimiento original queda como se escribió y el ajuste va aparte", () => {
    const { b, id, notaId } = ejemplo();
    remito(b, id, notaId);
    entregar(b, id, 120);
    const { facturaId } = factura(b, id, notaId);
    const [r] = b.renglonesFactura.por("facturaId", facturaId);
    hacer(b, "administracion", "resolverCruce", { decisiones: [{ renglonId: r.id, decision: "aprobar" }] }, "2026-12-18T11:00");
    const h = historial(b, id);
    expect(h.map((x) => [x.fecha.slice(5, 10), x.existencia, x.valor / 100])).toEqual([
      ["12-02", 100, 20_000],
      ["12-09", 300, 66_000],
      ["12-11", 180, 39_600],
      ["12-18", 180, 41_400],
    ]);
    expect(h[2].m!.valorInicial).toBe(pesos(-26_400));
    expect(h[2].m!.valor).toBe(pesos(-27_600));
  });

  test("si no se acepta el precio, el stock queda al valor pactado y se reclama la diferencia", () => {
    const { b, id, notaId, ver } = ejemplo();
    remito(b, id, notaId);
    entregar(b, id, 120);
    const { facturaId } = factura(b, id, notaId);
    const [r] = b.renglonesFactura.por("facturaId", facturaId);
    hacer(b, "administracion", "resolverCruce", { decisiones: [{ renglonId: r.id, decision: "reclamar precio" }] });
    expect(ver()).toMatchObject({ promedio: 220, stock: 39_600, oc: 26_400 });
    const [re] = b.reclamos.todas();
    expect(re).toMatchObject({ tipo: "precio", importe: pesos(3_000), estado: "pendiente" });
    // El proveedor no afloja: se paga igual y recién ahí cambia el costo.
    hacer(b, "administracion", "resolverReclamo", { reclamoId: re.id, resultado: "se paga igual" });
    expect(ver()).toMatchObject({ promedio: 230, stock: 41_400, oc: 27_600 });
  });

  test("si el precio coincide, se cruza sin que nadie toque nada", () => {
    const { b, id, notaId } = ejemplo();
    remito(b, id, notaId);
    const { estado } = factura(b, id, notaId, 200, 230);
    expect(estado).toBe("cruzada");
    expect(b.articulos.de(id).provisorio).toBe(0);
    expect(b.recepciones.todas().at(-1)!.estado).toBe("facturada");
  });

  test("lo que falta se reclama y lo que llegó se cruza", () => {
    const { b, id, notaId } = ejemplo();
    remito(b, id, notaId, 160);
    const { facturaId } = factura(b, id, notaId, 200, 230);
    const [r] = b.renglonesFactura.por("facturaId", facturaId);
    expect(r).toMatchObject({ estado: "diferencia", motivo: "cantidad", cruzada: 160 });
    hacer(b, "panol", "resolverCruce", { decisiones: [{ renglonId: r.id, decision: "reclamar faltante" }] });
    expect(b.renglonesFactura.de(r.id)).toMatchObject({ estado: "reclamado", reclamada: 40 });
    expect(b.reclamos.todas()[0]).toMatchObject({ tipo: "faltante", cantidad: 40, importe: pesos(9_200) });
    // Al final lo mandan con otro remito: se cruza solo contra la misma factura.
    hacer(b, "panol", "resolverReclamo", { reclamoId: b.reclamos.todas()[0].id, resultado: "lo mandan" });
    hacer(b, "panol", "recibir", {
      proveedorId: "P1", tipo: "remito", documento: "0003-00012399", fechaDocumento: "2026-12-20", notaId,
      renglones: [{ texto: "BULON ALLEN 6X40", articuloId: id, segunPapel: 40, cantidad: 40 }],
    }, "2026-12-20T10:00");
    expect(b.facturas.de(facturaId).estado).toBe("cruzada");
    expect(b.articulos.de(id)).toMatchObject({ existencia: 300, provisorio: 0 });
  });

  test("si falla el precio y también la cantidad, cada uno resuelve lo suyo", () => {
    const { b, id, notaId } = ejemplo();
    remito(b, id, notaId, 160);
    const { facturaId } = factura(b, id, notaId);
    const [r] = b.renglonesFactura.por("facturaId", facturaId);
    const esperan = () => [false, true].map((aprueba) => paraResolver(b, aprueba).length);
    expect(r.motivo).toBe("precio y cantidad");
    expect(esperan()).toEqual([1, 1]);
    // Quien compra reclama lo que falta: ya no le queda nada, y el precio sigue esperando a Administración.
    hacer(b, "panol", "resolverCruce", { decisiones: [{ renglonId: r.id, decision: "reclamar faltante" }] });
    expect(b.renglonesFactura.de(r.id)).toMatchObject({ estado: "diferencia", motivo: "precio" });
    expect(esperan()).toEqual([0, 1]);
    hacer(b, "administracion", "resolverCruce", { decisiones: [{ renglonId: r.id, decision: "aprobar" }] });
    expect(esperan()).toEqual([0, 0]);
  });

  test("la factura que llega antes no suma existencia hasta que se cuenta el material", () => {
    const { b, id, notaId } = ejemplo();
    const { facturaId, estado } = factura(b, id, notaId, 200, 230);
    expect(estado).toBe("espera el material");
    expect(b.articulos.de(id).existencia).toBe(100);
    remito(b, id, notaId);
    expect(b.facturas.de(facturaId).estado).toBe("cruzada");
    expect(b.articulos.de(id)).toMatchObject({ existencia: 300, valor: pesos(66_000), provisorio: 0 });
  });
});

describe("casos que no salen derecho", () => {
  test("se entrega sin existencia, queda en rojo y se corrige con la próxima entrada", () => {
    const b = baseDePrueba();
    const id = articulo(b, "ARG", ["", "10", ""]);
    hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 10, precio: pesos(50) }, "2026-12-01T09:00");
    const r = entregar(b, id, 22, "2026-12-02T09:00");
    expect(r.enRojo).toEqual([{ articuloId: id, saldo: -12 }]);
    expect(b.articulos.de(id)).toMatchObject({ existencia: -12, valor: pesos(-600) });
    expect(costoOc(b, "1042").totales.materiales).toBe(pesos(1_100));
    // Entran 100 a $ 80: 12 cubren lo que ya había salido.
    hacer(b, "panol", "recibir", {
      proveedorId: "P1", tipo: "factura", documento: "A 1", fechaDocumento: "2026-12-03",
      renglones: [{ texto: "GROWER 3/8", articuloId: id, segunPapel: 100, cantidad: 100, precio: pesos(80) }],
    }, "2026-12-03T09:00");
    expect(b.articulos.de(id)).toMatchObject({ existencia: 88, valor: pesos(88 * 80), promedio: pesos(80) });
    expect(costoOc(b, "1042").totales.materiales).toBe(pesos(500 + 960));
  });

  test("una devolución vuelve con el costo con que salió", () => {
    const b = baseDePrueba();
    const id = articulo(b, "TUH", ["", "M08", ""]);
    hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 100, precio: pesos(10) }, "2026-12-01T09:00");
    entregar(b, id, 40, "2026-12-02T09:00");
    hacer(b, "panol", "recibir", {
      proveedorId: "P1", tipo: "factura", documento: "A 2", fechaDocumento: "2026-12-03",
      renglones: [{ texto: "TUERCA 8", articuloId: id, segunPapel: 60, cantidad: 60, precio: pesos(20) }],
    }, "2026-12-03T09:00");
    expect(b.articulos.de(id).promedio).toBe(pesos(15));
    hacer(b, "panol", "devolver", { destino: oc, personaId: "taller", renglones: [{ articuloId: id, cantidad: 40 }] }, "2026-12-04T09:00");
    expect(costoOc(b, "1042").totales.materiales).toBe(0);
    expect(b.articulos.de(id)).toMatchObject({ existencia: 160, valor: pesos(600 + 1200 + 400) });
    expect(() => hacer(b, "panol", "devolver", { destino: oc, personaId: "taller", renglones: [{ articuloId: id, cantidad: 1 }] })).toThrow(/hasta 0/);
  });

  test("lo que lleva número de serie conserva el costo de su factura", () => {
    const b = baseDePrueba();
    const id = articulo(b, "NMRV", ["", "050", "I0030", "071B14"]);
    const uno = (doc: string, serie: string, precio: number, dia: string) =>
      hacer(b, "panol", "recibir", {
        proveedorId: "P2", tipo: "factura", documento: doc, fechaDocumento: dia,
        renglones: [{ texto: "NMRV 050", articuloId: id, segunPapel: 1, cantidad: 1, precio: pesos(precio), series: [serie] }],
      }, `${dia}T09:00`).series[0];
    const s1 = uno("A 10", "SN-1", 300_000, "2026-12-02");
    const s2 = uno("A 11", "SN-2", 360_000, "2026-12-03");
    hacer(b, "panol", "entregar", { destino: oc, personaId: "taller", renglones: [{ articuloId: id, cantidad: 1, series: [s2] }] }, "2026-12-04T09:00");
    expect(costoOc(b, "1042").totales.materiales).toBe(pesos(360_000));
    expect(b.articulos.de(id)).toMatchObject({ existencia: 1, valor: pesos(300_000) });
    expect(b.series.de(s1).estado).toBe("stock");
    expect(b.series.de(s2)).toMatchObject({ estado: "entregada", destino: oc });
    expect(() => hacer(b, "panol", "entregar", { destino: oc, personaId: "taller", renglones: [{ articuloId: id, cantidad: 1, series: [s2] }] })).toThrow(/figura como entregada/);
    expect(() => uno("A 12", "SN-1", 1, "2026-12-05")).toThrow(/ya está cargada/);
  });

  test("una pieza armada cuesta lo que costaron sus materiales, aunque el precio llegue después", () => {
    const b = baseDePrueba();
    const tornillo = articulo(b, "TOAC", ["", "M06", 40, ""]);
    const soporte = articulo(b, "STD-SOP", [200, 120]);
    hacer(b, "panol", "recibir", {
      proveedorId: "P1", tipo: "remito", documento: "R 1", fechaDocumento: "2026-12-02",
      renglones: [{ texto: "x", articuloId: tornillo, segunPapel: 100, cantidad: 100 }],
    }, "2026-12-02T09:00");
    hacer(b, "panol", "armar", { articuloId: soporte, cantidad: 2, materiales: [{ articuloId: tornillo, cantidad: 8 }] }, "2026-12-03T09:00");
    expect(b.articulos.de(soporte)).toMatchObject({ existencia: 2, valor: 0 });
    hacer(b, "panol", "entregar", { destino: oc, personaId: "taller", renglones: [{ articuloId: soporte, cantidad: 1 }] }, "2026-12-04T09:00");
    hacer(b, "administracion", "cargarFactura", {
      proveedorId: "P1", numero: "A 1", fecha: "2026-12-05", moneda: "ARS", cotizacion: 1,
      renglones: [{ texto: "x", articuloId: tornillo, cantidad: 100, precio: pesos(250), tratamiento: "stock" }],
    }, "2026-12-05T09:00");
    expect(b.articulos.de(soporte)).toMatchObject({ existencia: 1, valor: pesos(1_000) });
    expect(costoOc(b, "1042").totales.materiales).toBe(pesos(1_000));
  });

  test("el valor del inventario del primer día queda marcado al consumirse", () => {
    const b = baseDePrueba();
    const id = articulo(b, "TUH", ["", "M08", ""]);
    hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 100, precio: pesos(10) }, "2026-12-01T09:00");
    hacer(b, "panol", "recibir", {
      proveedorId: "P1", tipo: "factura", documento: "A 2", fechaDocumento: "2026-12-03",
      renglones: [{ texto: "TUERCA 8", articuloId: id, segunPapel: 100, cantidad: 100, precio: pesos(30) }],
    }, "2026-12-03T09:00");
    entregar(b, id, 50, "2026-12-04T09:00");
    expect(costoOc(b, "1042")).toMatchObject({ totales: { materiales: pesos(1_000) }, deInicial: pesos(250) });
  });

  test("un ajuste que llega después no cambia un mes cerrado", () => {
    const { b, id, notaId } = ejemplo();
    remito(b, id, notaId);
    entregar(b, id, 120);
    const antes = equacion(b, "2026-12");
    hacer(b, "administracion", "cerrarMes", { mes: "2026-12" }, "2027-01-04T09:00");
    expect(() => factura(b, id, notaId)).toThrow(/diciembre de 2026 está cerrado/);
    const { facturaId } = hacer(b, "administracion", "cargarFactura", {
      proveedorId: "P1", numero: "A 0003-00004521", fecha: "2026-12-18", moneda: "ARS", cotizacion: 1, notaId,
      renglones: [{ texto: "x", articuloId: id, cantidad: 200, precio: pesos(245), tratamiento: "stock" }],
    }, "2027-01-05T09:00");
    hacer(b, "administracion", "resolverCruce", { decisiones: [{ renglonId: b.renglonesFactura.por("facturaId", facturaId)[0].id, decision: "aprobar" }] }, "2027-01-05T10:00");
    expect(equacion(b, "2026-12").total).toEqual(antes.total);
    const enero = equacion(b, "2027-01");
    expect(enero.diferencia).toBe(0);
    expect(enero.total).toMatchObject({ inicial: antes.total.final, compras: pesos(3_000), consumos: pesos(1_200), ajustes: 0, final: pesos(41_400) });
    expect(() => hacer(b, "panol", "entregar", { destino: oc, personaId: "taller", renglones: [{ articuloId: id, cantidad: 1 }] }, "2026-12-30T09:00")).toThrow(/está cerrado/);
  });
});

describe("de dónde sale el costo de una entrega", () => {
  test("muestra las compras que formaban el stock ese día, y no las que vinieron después", () => {
    const { b, id, notaId } = ejemplo();
    remito(b, id, notaId);
    entregar(b, id, 120);
    // Otra compra, posterior a la entrega: no la formó.
    hacer(b, "panol", "recibir", {
      proveedorId: "P2", tipo: "factura", documento: "A 0001-00000077", fechaDocumento: "2026-12-14",
      renglones: [{ texto: "ALLEN M6X40", articuloId: id, segunPapel: 50, cantidad: 50, precio: pesos(300) }],
    }, "2026-12-14T10:00");
    const entrega = b.movimientos.por("articuloId", id).find((m) => m.tipo === "entrega")!;
    const compras = comprasDetras(b, entrega);
    expect(compras.map((c) => [c.cantidad, c.precio, c.provisorio])).toEqual([
      [200, pesos(230), true],
      [100, pesos(200), false],
    ]);
  });
});

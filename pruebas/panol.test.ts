import { describe, expect, test } from "vitest";
import { papelesDeMuestra } from "@/lib/demo/documentos";
import { sembrar } from "@/lib/demo/semillas";
import { ejecutar } from "@/lib/motor";
import { consumoOc, enCamino, prestado } from "@/lib/motor/consultas";
import { articulo, baseDePrueba, hacer, pesos } from "./base";

const alSector = { tipo: "sector", id: "armado" } as const;

test("los lotes salen por vencimiento, y uno vencido solo si no queda otro", () => {
  const b = baseDePrueba();
  const id = articulo(b, "PIN-CAT", ["EPO", "001L"]);
  hacer(b, "panol", "cargarInicial", {
    articuloId: id,
    cantidad: 9,
    precio: pesos(100),
    lotes: [
      { numero: "VENCIDO", vence: "2026-12-01", cantidad: 3 },
      { numero: "LEJOS", vence: "2027-12-01", cantidad: 3 },
      { numero: "CERCA", vence: "2027-01-15", cantidad: 3 },
    ],
  });
  const saldos = () => Object.fromEntries(b.lotes.por("articuloId", id).map((l) => [l.numero, l.saldo]));
  hacer(b, "panol", "entregar", { destino: alSector, personaId: "taller", renglones: [{ articuloId: id, cantidad: 4 }] });
  expect(saldos()).toEqual({ VENCIDO: 3, CERCA: 0, LEJOS: 2 });

  const loteId = b.lotes.todas().find((l) => l.numero === "VENCIDO")!.id;
  const { bajaId } = hacer(b, "panol", "pedirBaja", { articuloId: id, cantidad: 3, loteId, motivo: "Vencido", detalle: "", conFoto: false });
  hacer(b, "administracion", "resolverBaja", { bajaId, aprobar: true });
  expect(saldos()).toEqual({ VENCIDO: 0, CERCA: 0, LEJOS: 2 });
  expect(b.articulos.de(id)).toMatchObject({ existencia: 2, valor: pesos(200) });
});

test("una herramienta se presta y vuelve: no se consume", () => {
  const b = baseDePrueba();
  const id = articulo(b, "HER-ELE", ["AMOLADORA", 115]);
  hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 2, precio: pesos(1000), series: ["S1", "S2"] });
  const [serie] = b.series.por("articuloId", id);
  expect(() => hacer(b, "panol", "entregar", { destino: alSector, personaId: "taller", renglones: [{ articuloId: id, cantidad: 1, series: [serie.id] }] })).toThrow(/se presta/);
  const { prestamoId } = hacer(b, "panol", "prestar", { articuloId: id, personaId: "taller", cantidad: 1, serieId: serie.id, vence: "2026-12-12" });
  expect(prestado(b, id)).toBe(1);
  expect(b.articulos.de(id)).toMatchObject({ existencia: 2, valor: pesos(2000) });
  hacer(b, "panol", "devolverPrestamo", { prestamoId });
  expect(prestado(b, id)).toBe(0);
});

test("lo que el proveedor ya no va a mandar deja de estar en camino", () => {
  const b = baseDePrueba();
  const id = articulo(b, "QS", ["0025", 6]);
  const { notaId } = hacer(b, "compras", "crearNota", { proveedorId: "P1", renglones: [{ articuloId: id, cantidad: 50, precio: pesos(10) }] });
  hacer(b, "compras", "avanzarNota", { notaId, a: "para aprobar" });
  hacer(b, "administracion", "avanzarNota", { notaId, a: "aprobada" });
  hacer(b, "compras", "avanzarNota", { notaId, a: "enviada" });
  hacer(b, "panol", "recibir", { proveedorId: "P1", tipo: "remito", documento: "R1", fechaDocumento: "2026-12-10", notaId, renglones: [{ texto: "RACOR", articuloId: id, segunPapel: 40, cantidad: 40 }] });
  expect(enCamino(b, id)).toBe(10);
  hacer(b, "compras", "cerrarNota", { notaId });
  expect(enCamino(b, id)).toBe(0);
  expect(b.notas.de(notaId).estado).toBe("recibida");
});

describe("entrega inmediata", () => {
  test("lo que un vale esperaba entra y sale en el mismo paso, y el vale queda cumplido", () => {
    const b = sembrar("2026-12-09");
    const vale = b.vales.de("V0227");
    const pedido = b.renglonesVale.por("valeId", vale.id).find((x) => x.entregada < x.cantidad)!;
    const papel = papelesDeMuestra(b, "2026-12-09").find((p) => p.id === "ceibo")!;
    const antes = b.articulos.de(pedido.articuloId).existencia;
    const r = ejecutar(
      b,
      "recibir",
      {
        proveedorId: papel.proveedorId,
        tipo: papel.tipo,
        documento: papel.numero,
        fechaDocumento: papel.fecha,
        notaId: papel.notaId,
        renglones: [{ texto: papel.renglones[0].texto, articuloId: pedido.articuloId, segunPapel: 1, cantidad: 1, series: papel.renglones[0].series, entrega: { destino: vale.destino, personaId: vale.personaId, valeId: vale.id } }],
      },
      { id: "x1", usuarioId: "lino", fecha: "2026-12-09T15:00" },
    );
    expect(r.series).toHaveLength(1);
    expect(b.articulos.de(pedido.articuloId).existencia).toBe(antes);
    expect(b.vales.de(vale.id).estado).toBe("entregado");
    expect(b.series.de(r.series[0]).destino).toMatchObject({ tipo: "oc", id: "1043" });
    expect(consumoOc(b, "1043").find((x) => x.articulo.id === pedido.articuloId)?.cantidad).toBe(1);
  });
});

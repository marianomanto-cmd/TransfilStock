import { describe, expect, test } from "vitest";
import { papelesDeMuestra } from "@/lib/demo/documentos";
import { PRUEBAS, propias } from "@/lib/demo/recorrido";
import { sembrar } from "@/lib/demo/semillas";
import { mes, sumarMeses } from "@/lib/fechas";
import { ejecutar } from "@/lib/motor";
import * as q from "@/lib/motor/consultas";
import { paraHoy } from "@/lib/motor/hoy";
import { leer } from "@/lib/motor/leer";
import { catalogoDe } from "@/lib/motor/base";
import { ROLES } from "@/lib/motor/permisos";

// Un jueves cualquiera, principio y fin de mes, un domingo, un 29 de febrero.
const DIAS = ["2026-12-24", "2027-01-01", "2027-01-31", "2027-03-01", "2027-05-16", "2027-08-30", "2028-02-29"];

describe.each(DIAS)("la demo abierta el %s", (hoy) => {
  const b = sembrar(hoy);
  const art = (codigo: string) => b.articulos.por("codigo", codigo)[0];

  test("todos los códigos se leen y ninguno está repetido", () => {
    const codigos = q.activos(b).filter((a) => a.estado === "activo").map((a) => a.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(codigos.filter((c) => !leer(catalogoDe(b), c))).toEqual([]);
  });

  test("el tornillo M6 × 40 cuenta su historia", () => {
    const t = art("TOAC-M06-040");
    expect([t.existencia, t.valor, t.promedio]).toEqual([180, 3_960_000, 22_000]);
    expect(q.consumoOc(b, "1042").find((x) => x.articulo.id === t.id)).toMatchObject({ cantidad: 120, importe: 2_640_000 });
    expect(q.conDiferencias(b).map((f) => f.numero)).toEqual(["0003-00004521"]);
  });

  test("quedan pendientes de cada tipo, y ninguno de más", () => {
    expect(q.enRojo(b).map((a) => [a.codigo, a.existencia])).toEqual([["ARG-10", -12]]);
    expect(b.vales.todas().filter(q.valeVivo).map((v) => v.numero)).toEqual(["0227", "0230", "0231"]);
    expect(b.vales.todas().at(-1)!.numero).toBe("0231");
    expect(b.notas.get("NP7001")?.estado).toBe("recibida en parte");
    expect(q.facturadoSinRecibir(b)).toHaveLength(1);
    expect(q.sinPapel(b)).toHaveLength(1);
    expect(q.prestamosVencidos(b, hoy)).toHaveLength(1);
    for (const e of ["borrador", "para aprobar", "aprobada", "enviada"]) expect(b.notas.todas().some((n) => n.estado === e)).toBe(true);
    expect(b.solicitudes.todas().filter((s) => s.estado === "para aprobar").map((s) => s.tipo)).toEqual(["familia", "sin clasificar"]);
    for (const p of b.personas.todas().filter((x) => x.usuario))
      for (const { titulo, lista } of paraHoy(b, p, hoy)) {
        expect(lista.length, `${p.nombre}: ${titulo}`).toBeGreaterThan(0);
        expect(new Set(lista.map((x) => x.id)).size).toBe(lista.length);
      }
  });

  test("hay una persona por puesto, y el recorrido pasa por los cuatro", () => {
    expect(b.personas.todas().filter((p) => p.usuario).map((p) => p.rol)).toEqual(ROLES.map((r) => r.id));
    expect(ROLES.every((r) => PRUEBAS.some((p) => p.rol === r.id))).toBe(true);
  });

  test("el vale 0231 se puede entregar entero", () => {
    const rs = b.renglonesVale.por("valeId", "V0231");
    expect(rs).toHaveLength(6);
    for (const r of rs) expect(b.articulos.de(r.articuloId).existencia).toBeGreaterThanOrEqual(r.cantidad);
  });

  test("las cuentas cierran todos los meses", () => {
    for (const m of [-2, -1, 0]) {
      const { total, diferencia } = q.equacion(b, sumarMeses(mes(hoy), m));
      expect(diferencia).toBe(0);
      expect(total.inicial + total.compras - total.consumos + total.ajustes).toBe(total.final);
      expect(q.consumoDelMes(b, sumarMeses(mes(hoy), m)).reduce((s, x) => s + x.importe, 0)).toBe(total.consumos);
    }
    expect(b.cierres.todas().map((c) => c.id)).toEqual([sumarMeses(mes(hoy), -2)]);
  });

  test("los papeles de muestra se cargan, y el repetido no", () => {
    const c = sembrar(hoy);
    const pedido = { usuarioId: "lino", fecha: `${hoy}T10:00` };
    for (const p of papelesDeMuestra(c, hoy)) {
      const cargar = () =>
        ejecutar(
          c,
          "recibir",
          {
            proveedorId: p.proveedorId,
            tipo: p.tipo,
            documento: p.numero,
            fechaDocumento: p.fecha,
            notaId: p.notaId,
            renglones: p.renglones.flatMap((r) => {
              const { articulo } = q.reconocer(c, r.texto, p.proveedorId);
              return articulo ? [{ texto: r.texto, articuloId: articulo.id, segunPapel: r.cantidad, cantidad: r.cantidad, series: r.series, precio: r.precio }] : [];
            }),
          },
          { ...pedido, id: p.id },
        );
      if (p.id === "repetido") expect(cargar).toThrow("ya se cargó");
      else expect(cargar().renglones).toBe(p.id === "jacaranda" ? 4 : p.renglones.length);
    }
    expect(c.facturas.todas().at(-1)).toMatchObject({ proveedorId: "CAL", estado: "cruzada" });
  });

  test("el recorrido lleva a algo que existe y arranca sin nada hecho", () => {
    expect(propias(b)).toEqual([]);
    for (const p of PRUEBAS) {
      expect(p.hecha(b, new Set())).toBe(false);
      expect(p.ruta(b)).not.toMatch(/[/=]$/);
    }
  });
});

test("con la misma fecha sale siempre la misma historia", () => {
  const foto = (b: ReturnType<typeof sembrar>) => JSON.stringify([b.movimientos.todas(), b.ajustes.todas(), b.articulos.todas()]);
  expect(foto(sembrar("2026-12-24"))).toBe(foto(sembrar("2026-12-24")));
});

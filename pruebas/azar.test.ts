import { describe, expect, test } from "vitest";
import { type Base, ErrorDeStock } from "@/lib/motor";
import { importeRecibido, recalcular } from "@/lib/motor/costos";
import { consumoDelMes, costoOc, equacion } from "@/lib/motor/consultas";
import { r3 } from "@/lib/motor/base";
import { articulo, baseDePrueba, hacer, pesos } from "./base";

/** Números al azar que se pueden repetir. */
function azar(semilla: number) {
  let s = semilla;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function controlar(b: Base) {
  let stock = 0;
  for (const a of b.articulos.todas()) {
    const movs = b.movimientos.por("articuloId", a.id);
    const cuenta = r3(movs.reduce((s, m) => s + (m.tipo === "traslado" ? 0 : m.cantidad), 0));
    const lugares = r3(b.existencias.por("articuloId", a.id).reduce((s, e) => s + e.cantidad, 0));
    expect(a.existencia, `${a.codigo}: existencia`).toBe(cuenta);
    expect(lugares, `${a.codigo}: lugares`).toBe(cuenta);
    const libro = movs.reduce((s, m) => s + m.valorInicial, 0) + b.ajustes.por("articuloId", a.id).reduce((s, x) => s + x.importe, 0);
    expect(a.valor, `${a.codigo}: libro`).toBe(libro);
    expect(movs.reduce((s, m) => s + m.valor, 0), `${a.codigo}: valor vigente`).toBe(a.valor);
    if (a.existencia === 0) expect(Math.abs(a.valor), `${a.codigo}: sin existencia no hay valor`).toBeLessThanOrEqual(1);
    if (a.existencia > 0) expect(a.valor).toBeGreaterThanOrEqual(0);
    expect(a.deInicial).toBeGreaterThanOrEqual(0);
    if (a.control === "s") expect(b.series.por("articuloId", a.id).filter((s) => s.estado === "stock").length).toBe(a.existencia);
    if (a.control === "l" && b.lotes.por("articuloId", a.id).length) {
      for (const l of b.lotes.por("articuloId", a.id)) expect(l.saldo).toBeGreaterThanOrEqual(0);
      expect(r3(b.lotes.por("articuloId", a.id).reduce((s, l) => s + l.saldo, 0))).toBe(Math.max(0, a.existencia));
    }
    stock += a.valor;
  }
  // Lo comprado es lo que dicen los comprobantes.
  const compras = b.movimientos.todas().filter((m) => m.tipo === "ingreso" && !m.anuladoPor).reduce((s, m) => s + m.valor, 0);
  const papeles = b.recepciones
    .todas()
    .filter((r) => r.estado !== "anulada")
    .flatMap((r) => b.renglonesRecepcion.por("recepcionId", r.id))
    .reduce((s, rr) => s + importeRecibido(b, rr.id).total, 0);
  expect(compras).toBe(papeles);
  // Y el mes cierra, encadenado con el siguiente.
  const nov = equacion(b, "2026-11");
  const dic = equacion(b, "2026-12");
  expect(nov.diferencia).toBe(0);
  expect(dic.total.inicial).toBe(nov.total.final);
  expect(dic.total.final).toBe(stock);
  for (const l of [...nov.rubros, ...dic.rubros]) expect(l.inicial + l.compras - l.consumos + l.ajustes).toBe(l.final);
  // Lo que se repartió entre las OC y los sectores es lo mismo que dice la cuenta.
  expect(consumoDelMes(b, "2026-12").reduce((s, x) => s + x.importe, 0)).toBe(dic.total.consumos);
}

describe("secuencias al azar", () => {
  test.each(Array.from({ length: 40 }, (_, i) => i + 1))("semilla %i: la cuenta cierra en cada paso", (semilla) => {
    const b = baseDePrueba();
    const r = azar(semilla * 7919);
    const de = <X>(l: X[]) => l[Math.floor(r() * l.length)];
    const entero = (a: number, z: number) => a + Math.floor(r() * (z - a + 1));
    const comunes = [
      articulo(b, "TOAC", ["", "M06", 40, ""], "A-01-1"),
      articulo(b, "TUH", ["", "M08", ""], "A-01-2"),
      articulo(b, "CAB-UNI", ["0250", "NEG"], "A-01-3"),
    ];
    const serie = articulo(b, "NMRV", ["", "050", "I0030", "071B14"], "A-01-1");
    const lote = articulo(b, "PIN-EPO", ["RAL7035", "004L"], "A-01-2");
    const armado = articulo(b, "STD-SOP", [200, 120], "A-01-3");
    const todos = [...comunes, serie, lote, armado];
    let minuto = 0;
    let papel = 0;
    let n = 0;
    const cuando = () => {
      minuto += 37;
      const d = Math.floor(minuto / 480);
      const dia = d < 28 ? `2026-11-${String(d + 1).padStart(2, "0")}` : `2026-12-${String(Math.min(d - 27, 28)).padStart(2, "0")}`;
      return `${dia}T${String(8 + Math.floor((minuto % 480) / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`;
    };
    const cantidad = (id: string) => (id === comunes[2] ? r3(entero(1, 400) / 4) : id === serie || id === lote || id === armado ? entero(1, 4) : entero(1, 120));
    const oc = () => ({ tipo: "oc" as const, id: de(["1042", "1043"]) });
    let hechas = 0;
    let rechazadas = 0;

    const pasos: [number, () => void][] = [
      [5, () => {
        const factura = r() < 0.4;
        const renglones = [...new Set([de(todos.slice(0, 5)), de(todos.slice(0, 5))])].map((id) => {
          const q = cantidad(id);
          const contado = r() < 0.15 ? Math.max(1, Math.floor(q * 0.8)) : q;
          return {
            texto: `papel ${id}`, articuloId: id, segunPapel: q, cantidad: contado,
            precio: factura ? entero(100, 90_000) : undefined,
            series: id === serie ? Array.from({ length: contado }, () => `SN${++n}`) : undefined,
            lote: id === lote ? { numero: `L${entero(1, 6)}`, vence: `2027-0${entero(1, 9)}-15` } : undefined,
            entrega: r() < 0.15 ? { destino: oc(), personaId: "taller" } : undefined,
          };
        });
        hacer(b, "panol", "recibir", { proveedorId: "P1", tipo: factura ? "factura" : "remito", documento: `D${++papel}`, fechaDocumento: "2026-11-01", renglones }, cuando());
      }],
      [8, () => {
        const id = de(todos);
        const libres = b.series.por("articuloId", serie).filter((s) => s.estado === "stock");
        const q = id === serie ? Math.min(libres.length, entero(1, 2)) : cantidad(id);
        hacer(b, "panol", "entregar", { destino: r() < 0.8 ? oc() : { tipo: "sector", id: "armado" }, personaId: "taller", renglones: [{ articuloId: id, cantidad: q, series: id === serie ? libres.slice(0, q).map((s) => s.id) : undefined }] }, cuando());
      }],
      [3, () => {
        const m = de(b.movimientos.todas().filter((x) => x.tipo === "entrega" && !x.anuladoPor));
        if (!m) return;
        const q = m.articuloId === comunes[2] ? r3(-m.cantidad / 2) : Math.max(1, Math.floor(-m.cantidad * r()));
        hacer(b, "panol", "devolver", { destino: m.destino!, personaId: "taller", renglones: [{ articuloId: m.articuloId, cantidad: q, series: m.serieId ? [m.serieId] : undefined }] }, cuando());
      }],
      [2, () => {
        const id = de([...comunes, lote]);
        const { conteoId } = hacer(b, "panol", "abrirConteo", { motivo: "azar", renglones: [{ articuloId: id, ubicacionId: b.articulos.de(id).ubicacionId }] }, cuando());
        const [k] = b.renglonesConteo.por("conteoId", conteoId);
        const hay = b.existencias.get(`${id}|${k.ubicacionId}`)?.cantidad ?? 0;
        const { conDiferencia } = hacer(b, "panol", "cargarConteo", { conteoId, contado: { [k.id]: Math.max(0, hay + entero(-5, 5)) } }, cuando());
        if (conDiferencia) hacer(b, "administracion", "resolverConteo", { conteoId, decisiones: { [k.id]: r() < 0.85 ? "ajustar" : "dejar" } }, cuando());
      }],
      [1, () => {
        const id = de([...comunes, lote, serie]);
        const s = b.series.por("articuloId", serie).find((x) => x.estado === "stock");
        const { bajaId } = hacer(b, "panol", "pedirBaja", { articuloId: id, cantidad: id === serie ? 1 : Math.min(cantidad(id), Math.max(1, b.articulos.de(id).existencia)), serieId: id === serie ? s?.id : undefined, motivo: "Rotura", detalle: "", conFoto: false }, cuando());
        hacer(b, "administracion", "resolverBaja", { bajaId, aprobar: true }, cuando());
      }],
      [1, () => {
        const rr = de(b.renglonesRecepcion.todas().filter((x) => x.articuloId !== serie));
        if (rr) hacer(b, "panol", "devolverAProveedor", { renglonId: rr.id, cantidad: rr.articuloId === comunes[2] ? 1.25 : entero(1, 5), motivo: "Vino mal" }, cuando());
      }],
      [2, () => {
        const m = de(b.movimientos.todas().filter((x) => !x.anuladoPor && !x.anulaA && x.tipo !== "inicial"));
        if (m) hacer(b, "administracion", "anular", { grupo: m.grupo, motivo: "Se cargó por error" }, cuando());
      }],
      [4, () => {
        const rr = de(b.renglonesRecepcion.todas().filter((x) => x.facturado < x.cantidad));
        if (!rr) return;
        const precio = Math.max(1, Math.round((rr.precioProvisorio || 5_000) * (0.8 + r() * 0.5)));
        const { facturaId } = hacer(b, "administracion", "cargarFactura", { proveedorId: "P1", numero: `F${++papel}`, fecha: "2026-11-01", moneda: "ARS", cotizacion: 1, renglones: [{ texto: rr.texto, articuloId: rr.articuloId, cantidad: r() < 0.2 ? rr.cantidad + 2 : rr.cantidad, precio, tratamiento: "stock" }] }, cuando());
        for (const x of b.renglonesFactura.por("facturaId", facturaId))
          if (x.estado === "diferencia") hacer(b, "administracion", "resolverCruce", { decisiones: [{ renglonId: x.id, decision: x.motivo === "cantidad" ? de(["reclamar faltante", "esperar"] as const) : de(["aprobar", "reclamar precio"] as const) }] }, cuando());
      }],
      [2, () => hacer(b, "panol", "armar", { articuloId: armado, cantidad: entero(1, 2), materiales: [{ articuloId: comunes[0], cantidad: entero(2, 9) }, { articuloId: comunes[1], cantidad: entero(2, 9) }] }, cuando()) && undefined],
      [1, () => {
        const id = de([...comunes, serie]);
        const de_ = b.articulos.de(id).ubicacionId;
        hacer(b, "panol", "trasladar", { articuloId: id, desdeId: de_, haciaId: de(["A-01-1", "A-01-2", "A-01-3"]), cantidad: 1 }, cuando());
      }],
    ];
    const peso = pasos.reduce((s, [p]) => s + p, 0);
    for (let i = 0; i < 260; i++) {
      let k = r() * peso;
      const paso = pasos.find(([p]) => (k -= p) < 0)![1];
      const antes = { v: b.version, m: b.movimientos.cantidad, e: b.existencias.todas(), a: b.articulos.todas(), s: b.series.todas() };
      try {
        paso();
        hechas++;
      } catch (e) {
        if (!(e instanceof ErrorDeStock)) throw e;
        rechazadas++;
        // Un paso con varias operaciones pudo dejar hecha la primera; la que falla no deja rastros.
        if (b.version === antes.v) {
          expect(b.movimientos.cantidad).toBe(antes.m);
          expect(b.existencias.todas()).toEqual(antes.e);
          expect(b.articulos.todas()).toEqual(antes.a);
          expect(b.series.todas()).toEqual(antes.s);
        }
      }
      if (i % 5 === 0) controlar(b);
    }
    controlar(b);
    expect(hechas).toBeGreaterThan(150);
    expect(rechazadas).toBeGreaterThan(3);
    // Rehacer todas las cuentas desde cero da exactamente lo mismo.
    const ajustes = b.ajustes.cantidad;
    for (const id of todos) recalcular(b, id, { grupo: "control", fecha: "2026-12-28T18:00", motivo: "control" });
    expect(b.ajustes.cantidad).toBe(ajustes);
    // El costo de las OC es la suma de lo que salió hacia ellas.
    const aOc = -b.movimientos.todas().filter((m) => m.destino?.tipo === "oc" && !m.anuladoPor && !m.anulaA).reduce((s, m) => s + m.valor, 0);
    expect(costoOc(b, "1042").totales.materiales + costoOc(b, "1043").totales.materiales).toBe(aOc);
  });
});

test("una operación repetida entra una sola vez", () => {
  const b = baseDePrueba();
  const id = articulo(b, "TUH", ["", "M08", ""]);
  hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 100, precio: pesos(10) }, "2026-12-01T09:00");
  const args = { destino: { tipo: "oc" as const, id: "1042" }, personaId: "taller", renglones: [{ articuloId: id, cantidad: 30 }] };
  const uno = hacer(b, "panol", "entregar", args, "2026-12-02T09:00", "del-celular");
  const dos = hacer(b, "panol", "entregar", args, "2026-12-02T09:05", "del-celular");
  expect(dos).toEqual(uno);
  expect(b.articulos.de(id).existencia).toBe(70);
});

import { describe, expect, test } from "vitest";
import { type Args, type Nombre, ejecutar } from "@/lib/motor";
import { quienAprueba } from "@/lib/motor/operaciones/articulos";
import { ROLES, puede } from "@/lib/motor/permisos";
import { articulo, baseDePrueba, hacer, pesos } from "./base";

/** Cada operación con quiénes la pueden hacer. */
function preparar() {
  const b = baseDePrueba();
  const id = articulo(b, "TUH", ["", "M08", ""]);
  hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 100, precio: pesos(10) }, "2026-12-01T09:00");
  const oc = { tipo: "oc" as const, id: "1042" };
  const { recepcionId } = hacer(b, "panol", "recibir", { proveedorId: "P1", tipo: "remito", documento: "R1", fechaDocumento: "2026-12-02", renglones: [{ texto: "tuerca", articuloId: id, segunPapel: 10, cantidad: 10 }] }, "2026-12-02T09:00");
  const { conteoId } = hacer(b, "panol", "abrirConteo", { motivo: "x", renglones: [{ articuloId: id, ubicacionId: "A-01-1" }] });
  hacer(b, "panol", "cargarConteo", { conteoId, contado: { [b.renglonesConteo.por("conteoId", conteoId)[0].id]: 90 } });
  const { bajaId } = hacer(b, "panol", "pedirBaja", { articuloId: id, cantidad: 1, motivo: "Rotura", detalle: "", conFoto: false });
  const { notaId } = hacer(b, "taller", "crearNota", { proveedorId: "P1", renglones: [{ articuloId: id, cantidad: 5, precio: pesos(10) }] });
  hacer(b, "panol", "avanzarNota", { notaId, a: "para aprobar" });
  return { b, id, oc, recepcionId, conteoId, bajaId, notaId };
}
type Caso = [quienes: string, nombre: Nombre, args: (p: ReturnType<typeof preparar>) => unknown];
const casos: Caso[] = [
  ["panol administracion", "recibir", ({ id }) => ({ proveedorId: "P1", tipo: "remito", documento: "R2", fechaDocumento: "2026-12-10", renglones: [{ texto: "x", articuloId: id, segunPapel: 1, cantidad: 1 }] })],
  ["panol administracion", "entregar", ({ id, oc }) => ({ destino: oc, personaId: "taller", renglones: [{ articuloId: id, cantidad: 1 }] })],
  ["panol taller administracion", "pedirVale", ({ id, oc }) => ({ destino: oc, personaId: "taller", sector: "armado", para: "hoy", renglones: [{ articuloId: id, cantidad: 1 }] })],
  ["panol administracion", "abrirConteo", ({ id }) => ({ motivo: "x", renglones: [{ articuloId: id, ubicacionId: "A-01-1" }] })],
  ["administracion", "resolverConteo", ({ conteoId }) => ({ conteoId, decisiones: {} })],
  ["administracion", "resolverBaja", ({ bajaId }) => ({ bajaId, aprobar: true })],
  ["panol taller administracion", "crearArticulo", () => ({ familia: "TOAC", valores: ["", "M06", 40, ""], ubicacionId: "A-01-1" })],
  ["panol taller administracion direccion", "solicitar", () => ({ tipo: "familia", detalle: "", familia: { id: "ZZZ", nombre: "Pieza de prueba", rubroId: "bul", unidad: "u", control: "q", tramos: [{ l: "Largo", p: 3, u: "mm", x: 10 }] } })],
  ["taller", "cargarLista", ({ id }) => ({ ocId: "1042", renglones: [{ articuloId: id, cantidad: 4 }] })],
  ["panol taller administracion direccion", "crearNota", ({ id }) => ({ proveedorId: "P1", renglones: [{ articuloId: id, cantidad: 1, precio: 100 }] })],
  ["administracion direccion", "avanzarNota", ({ notaId }) => ({ notaId, a: "aprobada" })],
  ["panol administracion", "cargarFactura", ({ id }) => ({ proveedorId: "P1", numero: "F1", fecha: "2026-12-10", moneda: "ARS", cotizacion: 1, renglones: [{ texto: "x", articuloId: id, cantidad: 1, precio: 100, tratamiento: "stock" }] })],
  ["administracion", "cerrarMes", () => ({ mes: "2026-12" })],
  ["direccion", "cambiarPermiso", () => ({ rol: "taller", funcion: "precios", nivel: "V" })],
];

describe("cada rol hace lo suyo", () => {
  for (const [quienes, nombre, args] of casos)
    test(nombre, () => {
      const pueden: string[] = [];
      for (const r of ROLES) {
        const p = preparar();
        const antes = p.b.version;
        try {
          ejecutar(p.b, nombre, args(p) as Args<typeof nombre>, { id: "prueba", usuarioId: r.id, fecha: "2027-01-10T10:00" });
          pueden.push(r.id);
        } catch (e) {
          expect((e as Error).message).toMatch(/no tiene permiso/);
          expect(p.b.version).toBe(antes);
        }
      }
      expect(pueden.join(" ")).toBe(quienes);
    });
});

test("el taller no ve precios; quien compra sí, y el costo de una OC lo ven dos puestos", () => {
  const b = baseDePrueba();
  expect(ROLES.filter((r) => puede(b, r.id, "precios")).map((r) => r.id)).toEqual(["panol", "administracion", "direccion"]);
  expect(ROLES.filter((r) => puede(b, r.id, "costo")).map((r) => r.id)).toEqual(["administracion", "direccion"]);
});

test("nadie aprueba lo que cargó", () => {
  const b = baseDePrueba();
  const id = articulo(b, "TUH", ["", "M08", ""]);
  hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 100, precio: pesos(10) }, "2026-12-01T09:00");
  const { conteoId } = hacer(b, "administracion", "abrirConteo", { motivo: "x", renglones: [{ articuloId: id, ubicacionId: "A-01-1" }] });
  hacer(b, "administracion", "cargarConteo", { conteoId, contado: { [b.renglonesConteo.por("conteoId", conteoId)[0].id]: 90 } });
  expect(() => hacer(b, "administracion", "resolverConteo", { conteoId, decisiones: {} })).toThrow(/no aprueba su propio conteo/);
  const { bajaId } = hacer(b, "administracion", "pedirBaja", { articuloId: id, cantidad: 1, motivo: "Rotura", detalle: "", conFoto: false });
  expect(() => hacer(b, "administracion", "resolverBaja", { bajaId, aprobar: true })).toThrow(/no aprueba la suya/);
  const { notaId } = hacer(b, "administracion", "crearNota", { proveedorId: "P1", renglones: [{ articuloId: id, cantidad: 1, precio: 100 }] });
  hacer(b, "administracion", "avanzarNota", { notaId, a: "para aprobar" });
  expect(() => hacer(b, "administracion", "avanzarNota", { notaId, a: "aprobada" })).toThrow(/no aprueba la suya/);
  hacer(b, "direccion", "avanzarNota", { notaId, a: "aprobada" });
});

test("quien compra y recibe no aprueba su nota, su conteo ni su baja", () => {
  const { b, notaId, conteoId, bajaId } = preparar();
  expect(() => hacer(b, "panol", "avanzarNota", { notaId, a: "aprobada" })).toThrow(/no tiene permiso/);
  expect(() => hacer(b, "panol", "resolverConteo", { conteoId, decisiones: {} })).toThrow(/no tiene permiso/);
  expect(() => hacer(b, "panol", "resolverBaja", { bajaId, aprobar: true })).toThrow(/no tiene permiso/);
});

test("un código lo aprueba el puesto que sabe, y si ahí no hay nadie más, el que sigue", () => {
  const b = baseDePrueba();
  const quien = (grupo: "D" | "I", pedidaPor: string, tipo?: string) => quienAprueba(b, { grupo, pedidaPor, tipo });
  expect([quien("D", "panol"), quien("I", "panol"), quien("D", "taller", "rubro")]).toEqual(["taller", "administracion", "direccion"]);
  expect([quien("D", "taller"), quien("I", "administracion"), quien("D", "direccion", "rubro")]).toEqual(["direccion", "direccion", "administracion"]);
  const { solicitudId } = hacer(b, "direccion", "solicitar", { tipo: "rubro", detalle: "", rubro: { id: "", nombre: "Iluminación", grupo: "D", detalle: "Luminarias" } });
  expect(() => hacer(b, "direccion", "resolverSolicitud", { solicitudId, accion: "aprobar" })).toThrow(/Le toca a Administración/);
  expect(() => hacer(b, "taller", "resolverSolicitud", { solicitudId, accion: "aprobar" })).toThrow(/la aprueba Administración/);
  hacer(b, "administracion", "resolverSolicitud", { solicitudId, accion: "aprobar" });
  // Con dos personas en el puesto, una le aprueba a la otra.
  b.personas.agregar({ id: "taller2", nombre: "Otra persona", rol: "taller", sector: "Armado", usuario: true });
  expect(quien("D", "taller")).toBe("taller");
});

test("un vale lo anula quien lo cargó, aunque lo retire otra persona", () => {
  const { b, id, oc } = preparar();
  b.personas.agregar({ id: "soldadura", nombre: "Otra persona", rol: "taller", sector: "Soldadura", usuario: false });
  const { valeId } = hacer(b, "taller", "pedirVale", { destino: oc, personaId: "soldadura", sector: "Soldadura", para: "hoy", renglones: [{ articuloId: id, cantidad: 1 }] });
  expect(() => hacer(b, "direccion", "anularVale", { valeId })).toThrow(/no tiene permiso/);
  hacer(b, "taller", "anularVale", { valeId });
  expect(b.vales.de(valeId).estado).toBe("anulado");
});

test("una carga la anula quien la hizo, en el día; después, Administración", () => {
  const b = baseDePrueba();
  b.personas.agregar({ id: "panol2", nombre: "Otra persona", rol: "panol", sector: "Pañol", usuario: true });
  const id = articulo(b, "TUH", ["", "M08", ""]);
  hacer(b, "panol", "cargarInicial", { articuloId: id, cantidad: 100, precio: pesos(10) }, "2026-12-01T09:00");
  const entregar = (op: string) => hacer(b, "panol", "entregar", { destino: { tipo: "oc", id: "1042" }, personaId: "taller", renglones: [{ articuloId: id, cantidad: 10 }] }, "2026-12-10T09:00", op);
  entregar("e1");
  entregar("e2");
  expect(() => hacer(b, "panol2", "anular", { grupo: "e1", motivo: "x" }, "2026-12-10T10:00")).toThrow(/quien lo cargó/);
  expect(() => hacer(b, "panol", "anular", { grupo: "e1", motivo: "x" }, "2026-12-11T10:00")).toThrow(/quien lo cargó/);
  hacer(b, "panol", "anular", { grupo: "e1", motivo: "x" }, "2026-12-10T10:00");
  hacer(b, "administracion", "anular", { grupo: "e2", motivo: "x" }, "2026-12-15T10:00");
  expect(b.articulos.de(id)).toMatchObject({ existencia: 100, valor: pesos(1_000) });
  expect(() => hacer(b, "administracion", "anular", { grupo: "e2", motivo: "x" })).toThrow(/ya está anulado/);
});

test("un borrador se rehace entero, y ya aprobado no se toca", () => {
  const b = baseDePrueba();
  const uno = articulo(b, "TOAC", ["", "M06", 40, "", ""]);
  const dos = articulo(b, "TOAC", ["", "M08", 20, "", ""], "A-01-2");
  const { notaId } = hacer(b, "panol", "crearNota", { proveedorId: "P1", renglones: [{ articuloId: uno, cantidad: 100, precio: 200_00 }] });
  const [r] = b.renglonesNota.por("notaId", notaId);
  // Quien la armó la puede corregir; otra persona necesita operar notas de pedido.
  hacer(b, "panol", "editarNota", { notaId, renglones: [{ id: r.id, articuloId: uno, cantidad: 150, precio: 210_00 }, { articuloId: dos, cantidad: 50, precio: 300_00 }] });
  expect(b.renglonesNota.por("notaId", notaId).map((x) => [x.articuloId, x.cantidad, x.precio])).toEqual([[uno, 150, 210_00], [dos, 50, 300_00]]);
  expect(() => hacer(b, "taller", "editarNota", { notaId, renglones: [{ articuloId: dos, cantidad: 50, precio: 300_00 }] })).toThrow();
  hacer(b, "administracion", "editarNota", { notaId, renglones: [{ articuloId: dos, cantidad: 80, precio: 300_00 }] });
  expect(b.renglonesNota.por("notaId", notaId).map((x) => [x.articuloId, x.cantidad])).toEqual([[dos, 80]]);
  expect(() => hacer(b, "administracion", "editarNota", { notaId, renglones: [] })).toThrow(/sin renglones/);
  hacer(b, "panol", "avanzarNota", { notaId, a: "para aprobar" });
  expect(() => hacer(b, "administracion", "editarNota", { notaId, renglones: [{ articuloId: dos, cantidad: 10, precio: 1 }] })).toThrow(/no se cambia/);
});

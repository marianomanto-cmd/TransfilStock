import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Tienda } from "@/lib/estado/tienda";

/** Un navegador de mentira: cada tienda nueva es como abrir otra pestaña o recargar. */
class Cajon {
  datos = new Map<string, string>();
  getItem = (k: string) => this.datos.get(k) ?? null;
  setItem = (k: string, v: string) => void this.datos.set(k, v);
  removeItem = (k: string) => void this.datos.delete(k);
}
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T13:00:00Z") });
  vi.stubGlobal("localStorage", new Cajon());
  vi.stubGlobal("sessionStorage", new Cajon());
  vi.stubGlobal("addEventListener", () => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const abrir = () => {
  const t = new Tienda();
  t.abrir();
  vi.advanceTimersByTime(50);
  expect(t.leer().estado).toBe("lista");
  return t;
};
const discos = (t: Tienda) => t.leer().b.articulos.por("codigo", "ABS-COR-115-10-AC")[0];
const entregar = (t: Tienda, cantidad: number) => t.hacer("entregar", { destino: { tipo: "oc", id: "1042" }, personaId: "tadeo", renglones: [{ articuloId: discos(t).id, cantidad }] });

test("al recargar, lo que hizo cada uno se vuelve a armar igual", () => {
  const una = abrir();
  una.entrar("lino");
  const habia = discos(una).existencia;
  entregar(una, 3);
  expect(discos(una).existencia).toBe(habia - 3);
  const otra = abrir();
  expect(otra.leer().persona?.id).toBe("lino");
  expect(discos(otra).existencia).toBe(habia - 3);
  expect(otra.leer().b.movimientos.cantidad).toBe(una.leer().b.movimientos.cantidad);
});

test("lo cargado sin señal espera, aguanta una recarga y sube una sola vez", () => {
  const una = abrir();
  una.entrar("lino");
  const habia = discos(una).existencia;
  una.cortar("red");
  entregar(una, 2);
  entregar(una, 1);
  expect(una.leer()).toMatchObject({ senal: false, cola: 2 });
  const otra = abrir();
  expect(otra.leer()).toMatchObject({ senal: false, cola: 2 });
  expect(otra.corte()).toBe("red");
  expect(otra.volverSenal()).toBe(2);
  expect(otra.leer()).toMatchObject({ senal: true, cola: 0 });
  expect(discos(otra).existencia).toBe(habia - 3);
  expect(abrir().leer()).toMatchObject({ senal: true, cola: 0 });
});

test("dos pestañas abiertas no se pisan", () => {
  const una = abrir();
  const otra = abrir();
  una.entrar("lino");
  otra.entrar("lino");
  const habia = discos(una).existencia;
  entregar(una, 2);
  entregar(otra, 5);
  expect(discos(otra).existencia).toBe(habia - 7);
  entregar(una, 1);
  expect(discos(una).existencia).toBe(habia - 8);
});

test("al empezar de nuevo no queda nada de lo anterior", () => {
  const una = abrir();
  una.entrar("lino");
  const habia = discos(una).existencia;
  una.cortar("boton");
  entregar(una, 4);
  una.reiniciar();
  expect(discos(una).existencia).toBe(habia);
  expect(una.leer()).toMatchObject({ senal: true, cola: 0 });
  expect(discos(abrir()).existencia).toBe(habia);
});

test("quien vuelve con algo guardado de antes arranca de nuevo, con aviso, y elige puesto", () => {
  localStorage.setItem("transfilstock.demo", JSON.stringify({ version: 1, desde: "2026-12-23", hechas: [{ id: "x", nombre: "crearNota", args: {}, quien: "brenda", fecha: "2026-12-23T10:00" }], vistas: ["/valuacion"], cola: [] }));
  sessionStorage.setItem("transfilstock.persona", "brenda");
  const t = abrir();
  expect(t.leer()).toMatchObject({ persona: undefined, desde: "2026-12-24" });
  expect(t.leer().aviso).toMatch(/arrancó de nuevo/);
  t.entrar("lino");
  entregar(t, 1);
  expect(abrir().leer()).toMatchObject({ persona: { id: "lino" }, aviso: undefined });
});

test("sin nada cargado, los datos se corren al día de hoy", () => {
  abrir();
  vi.setSystemTime(new Date("2027-01-05T13:00:00Z"));
  expect(abrir().leer().desde).toBe("2027-01-05");
});

import { describe, expect, test } from "vitest";
import { CATALOGO, LISTAS, armar, opciones, problemaDelNumero } from "@/lib/catalogo";
import { adivinar } from "@/lib/motor/adivinar";
import { DATOS_COMUNES, comoSeEscribe, ejemplos, prefijoLibre, prefijoSugerido } from "@/lib/motor/proponer";
import { catalogoDe } from "@/lib/motor/base";
import { abrirCodigo, buscarArticulos, reconocer } from "@/lib/motor/consultas";
import { leer } from "@/lib/motor/leer";
import { parecidos } from "@/lib/motor/operaciones/articulos";
import { articulo, baseDePrueba, hacer, pesos } from "./base";

describe("familias", () => {
  test("cada familia arma su ejemplo y lo vuelve a leer", () => {
    expect(CATALOGO.familias.size).toBe(365);
    for (const f of CATALOGO.familias.values()) {
      const x = armar(f);
      expect(x.falta, f.p).toBeNull();
      expect(x.codigo, f.p).toMatch(/^[A-Z0-9]+(-[A-Z0-9]+)*$/);
      const l = CATALOGO.leer(x.codigo);
      expect(l?.familia.p, x.codigo).toBe(f.p);
      expect(armar(l!.familia, l!.valores).codigo).toBe(x.codigo);
    }
  });
  test("cada valor de cada lista también vuelve", () => {
    for (const f of CATALOGO.familias.values())
      f.s.forEach((s, i) => {
        for (const [clave] of opciones(s)) {
          const valores = f.s.map((t, k) => (k === i ? clave : t.o ? (t.x ?? opciones(t)[0][0]) : (t.x ?? "")));
          const x = armar(f, valores);
          const l = CATALOGO.leer(x.codigo);
          expect(l && armar(l.familia, l.valores).codigo, `${f.p}, ${s.l} = ${clave}`).toBe(x.codigo);
        }
      });
  });
  test("ninguna lista repite claves", () => {
    for (const [n, l] of Object.entries(LISTAS)) expect(new Set(l.map((o) => o[0])).size, n).toBe(l.length);
  });
  test("lee códigos escritos sin los ceros", () => {
    for (const t of ["TOAC-M6-40", "toac m6 40", "TOAC-M06-040", "TOAC M6x40"]) {
      const l = leer(CATALOGO, t);
      expect(l && armar(l.familia, l.valores).codigo, t).toBe("TOAC-M06-040");
    }
    expect(leer(CATALOGO, "cualquier cosa")).toBeNull();
  });
});

describe("códigos nuevos", () => {
  test("no se crea dos veces el mismo artículo, y se muestran los parecidos", () => {
    const b = baseDePrueba();
    const id = articulo(b, "TOAC", ["", "M06", 40, ""]);
    articulo(b, "TOAC", ["", "M06", 45, ""]);
    articulo(b, "TOAC", ["", "M08", 60, ""]);
    expect(() => articulo(b, "TOAC", ["", "M06", 40, ""])).toThrow(/TOAC-M06-040 ya existe/);
    expect(parecidos({ b }, "TOAC", ["", "M06", 40, ""]).map((a) => a.codigo)).toEqual(["TOAC-M06-045"]);
    expect(b.articulos.de(id).descripcion).toBe("Tornillo Allen cabeza cilíndrica M6 × 40 mm, pavonado");
  });

  test("un valor nuevo entra con código provisorio y al aprobarlo conserva su historia", () => {
    const b = baseDePrueba();
    const s = hacer(b, "panol", "solicitar", { tipo: "valor", familia: "SIN", valores: ["OTR", "XS2D-04"], dato: "Marca", clave: "ZIL", texto: "Marca Zil", ubicacionId: "A-01-1" });
    if (!("codigo" in s)) throw new Error("sin código");
    expect(s.codigo).toBe("PEND-0123");
    hacer(b, "panol", "recibir", { proveedorId: "P1", tipo: "factura", documento: "A 1", fechaDocumento: "2026-12-10", renglones: [{ texto: "SENSOR ZIL XS2D", articuloId: s.articuloId!, segunPapel: 3, cantidad: 3, precio: pesos(9_000) }] });
    expect(() => hacer(b, "administracion", "resolverSolicitud", { solicitudId: s.solicitudId, accion: "aprobar" })).toThrow(/la aprueba Ingeniería/);
    hacer(b, "ingenieria", "resolverSolicitud", { solicitudId: s.solicitudId, accion: "aprobar" });
    const a = b.articulos.de(s.articuloId!);
    expect(a).toMatchObject({ codigo: "SIN-ZIL-XS2D-04", estado: "activo", existencia: 3, valor: pesos(27_000) });
    expect(abrirCodigo(b, "PEND-0123")?.id).toBe(a.id);
    // El valor queda disponible para el próximo.
    expect(catalogoDe(b).leer("SIN-ZIL-OTRO")?.familia.p).toBe("SIN");
    hacer(b, "panol", "crearArticulo", { familia: "SIN", valores: ["ZIL", "OTRO"], ubicacionId: "A-01-2" });
  });

  test("lo que nadie reconoce entra igual y después se clasifica o se une", () => {
    const b = baseDePrueba();
    const bueno = articulo(b, "RE-SL", [35, 47, 7]);
    hacer(b, "panol", "cargarInicial", { articuloId: bueno, cantidad: 4, precio: pesos(1_000) }, "2026-12-01T09:00");
    const s = hacer(b, "panol", "solicitar", { tipo: "sin clasificar", detalle: "Aro de goma con resorte, 35 de adentro", grupo: "D", unidad: "u", ubicacionId: "A-01-2" });
    if (!("codigo" in s)) throw new Error("sin código");
    hacer(b, "panol", "recibir", { proveedorId: "P1", tipo: "factura", documento: "A 1", fechaDocumento: "2026-12-10", renglones: [{ texto: "RETEN 35X47", articuloId: s.articuloId!, segunPapel: 2, cantidad: 2, precio: pesos(1_600) }] });
    expect(() => hacer(b, "ingenieria", "resolverSolicitud", { solicitudId: s.solicitudId, accion: "rechazar", respuesta: "no va" })).toThrow(/Ya entraron 2/);
    hacer(b, "ingenieria", "resolverSolicitud", { solicitudId: s.solicitudId, accion: "unir", unirA: bueno });
    expect(b.articulos.de(bueno)).toMatchObject({ existencia: 6, valor: pesos(7_200) });
    expect(b.articulos.de(s.articuloId!)).toMatchObject({ existencia: 0, valor: 0, estado: "unido" });
    // La etiqueta vieja y los nombres viejos llevan al artículo que quedó.
    expect(abrirCodigo(b, s.articuloId!)?.id).toBe(bueno);
    expect(reconocer(b, "RETEN 35X47", "P1")).toMatchObject({ articulo: { id: bueno }, seguro: true });
  });

  test("una familia nueva se propone, la aprueba otro y queda lista para usar", () => {
    const b = baseDePrueba();
    const familia = { id: "ZZZ", nombre: "Pieza de prueba", rubroId: "bul", unidad: "u", control: "q" as const, tramos: [{ l: "Largo", p: 3, u: "mm", x: 25 }] };
    expect(() => hacer(b, "panol", "solicitar", { tipo: "familia", detalle: "", familia: { ...familia, id: "TOAC" } })).toThrow(/ya es de Tornillo/);
    expect(() => hacer(b, "panol", "solicitar", { tipo: "familia", detalle: "", familia: { ...familia, id: "CAB" } })).toThrow(/se confunde con CAB-/);
    const { solicitudId } = hacer(b, "ingenieria", "solicitar", { tipo: "familia", detalle: "", familia });
    expect(() => hacer(b, "ingenieria", "resolverSolicitud", { solicitudId, accion: "aprobar" })).toThrow(/no lo aprueba/);
    hacer(b, "direccion", "resolverSolicitud", { solicitudId, accion: "aprobar" });
    const { codigo } = hacer(b, "panol", "crearArticulo", { familia: "ZZZ", valores: [120], ubicacionId: "A-01-1" });
    expect(codigo).toBe("ZZZ-120");
    expect(b.articulos.por("codigo", codigo)[0].descripcion).toBe("Pieza de prueba 120 mm");
  });
});

describe("buscador", () => {
  const b = baseDePrueba();
  const allen = articulo(b, "TOAC", ["", "M06", 40, ""]);
  articulo(b, "TOAC", ["", "M06", 45, ""]);
  articulo(b, "TOAC", ["", "M08", 40, ""]);
  const ruleman = articulo(b, "ROD", ["", "6205-2RS"]);
  const codo = articulo(b, "QSL", ["0025", 6]);
  const primero = (q: string) => buscarArticulos(b, q)[0]?.id;
  test("encuentra como se habla en el taller", () => {
    for (const q of ["allen 6x40", "bulon allen 6 x 40", "M6x40", "toac-m06-040", "tornillo allen m6 40"]) expect(primero(q), q).toBe(allen);
    for (const q of ["ruleman 6205", "6205", "rod 6205"]) expect(primero(q), q).toBe(ruleman);
    for (const q of ["codo 1/4", 'racor codo 1/4"', "codo ¼"]) expect(primero(q), q).toBe(codo);
    expect(primero("racor codo 6")).toBe(codo);
    expect(primero("zapatilla")).toBeUndefined();
  });
  test("aprende el nombre de un proveedor", () => {
    expect(reconocer(b, "BULON ALLEN 6X40 NEGRO", "P1").seguro).toBe(false);
    hacer(b, "panol", "recibir", { proveedorId: "P1", tipo: "remito", documento: "R9", fechaDocumento: "2026-12-10", renglones: [{ texto: "BULON ALLEN 6X40 NEGRO", articuloId: allen, segunPapel: 5, cantidad: 5 }] });
    expect(reconocer(b, "bulon allen 6x40 negro", "P1")).toMatchObject({ seguro: true, articulo: { id: allen } });
  });
  test("un QR, un código tipeado y el número suelto abren lo mismo", () => {
    for (const t of ["https://ejemplo.com/q/" + allen, allen, "TOAC-M06-040", "toac-m6-40"]) expect(abrirCodigo(b, t)?.id, t).toBe(allen);
    expect(abrirCodigo(b, "OC1042")?.ruta).toBe("/oc/1042");
    expect(abrirCodigo(b, "U-A-01-2")?.tipo).toBe("ubicacion");
    expect(abrirCodigo(b, "xx")).toBeNull();
  });
});

test("un nombre de papel que nadie conoce se vuelve familia y medidas", () => {
  const casos = {
    "RACOR T ROSCA 1/4 X 6": "QST-0025-06",
    "TORN. ALLEN 10X30": "TOAC-M10-030",
    "BULON HEX M12 X 60 ZINC": "TOH-M12-060-ZIN",
    "RULEMAN 6206 2RS": "ROD-6206-2RS",
    "CABLE UNIPOLAR 2.5 ROJO": "CAB-UNI-0250-ROJ",
    "ORING 20X3": "OR-0200-300",
    // Lo que el papel no dice queda sin poner.
    "MOTOR 1 HP 4P B14": "MTA-?-B14-0100-4P",
  };
  for (const [texto, codigo] of Object.entries(casos)) {
    const [x] = adivinar(CATALOGO, texto);
    expect(armar(x.familia, x.valores).codigo, texto).toBe(codigo);
  }
  expect(adivinar(CATALOGO, "COSO RARO")).toEqual([]);
});

test("un número que no entra dice por qué", () => {
  const largo = CATALOGO.familia("TOAC")!.s.find((s) => s.l === "Largo")!;
  expect(problemaDelNumero(largo, 40)).toBeNull();
  expect(problemaDelNumero(largo, "")).toBeNull();
  expect(problemaDelNumero(largo, 0)).toMatch(/mayor que cero/);
  expect(problemaDelNumero(largo, 1200)).toBe("Entra hasta 999 mm.");
  expect(problemaDelNumero(largo, 12.5)).toBe("Se anota de a 1 mm.");
  expect(armar(CATALOGO.familia("TOAC")!, ["", "M10", "", "", ""])).toMatchObject({ codigo: "TOAC-M10-?", falta: "Largo" });
});

test("el prefijo que se propone está libre y se parece a los del rubro", () => {
  const casos: [string, string, RegExp][] = [
    ["Regulador de gas con caudalímetro", "sold", /^SOL-/],
    ["Carbones para amoladora", "mto", /^MTO-/],
    ["Pasahilos de nylon", "cab", /^[A-Z]{2,4}(-[A-Z]{3})?$/],
    ["Tornillo Parker", "bul", /./],
  ];
  for (const [nombre, rubro, forma] of casos) {
    const p = prefijoSugerido(CATALOGO, nombre, rubro);
    expect(p, nombre).toMatch(forma);
    expect(p).toMatch(/^[A-Z]{2,6}(-[A-Z]{2,4})?$/);
    expect(prefijoLibre(CATALOGO, p), p).toBe(true);
  }
  expect(prefijoSugerido(CATALOGO, "", "bul")).toBe("");
});

test("cada familia puede mostrar códigos de ejemplo que se vuelven a leer", () => {
  for (const f of CATALOGO.familias.values()) {
    const lista = ejemplos(f);
    expect(lista.length, f.p).toBeGreaterThan(0);
    for (const a of lista) expect(CATALOGO.leer(a.codigo)?.familia.p, a.codigo).toBe(f.p);
  }
  for (const d of DATOS_COMUNES) {
    const f = { p: "ZZZ", n: "Prueba", s: [d.tramo], u: "u", c: "q" as const, rubro: CATALOGO.rubro("bul")! };
    expect(armar(f).falta, d.nombre).toBeNull();
    expect(comoSeEscribe(d.tramo), d.nombre).toMatch(/\.$/);
  }
});

import { type Base, ErrorDeStock, catalogoDe, r3 } from "../base";
import { type Control, type Grupo, type Tramo, type Valor, UNIDADES, armar, nombreLista, opciones, plano } from "@/lib/catalogo";
import { NOMBRE_ROL } from "../permisos";
import type { Articulo, FamiliaNueva, Presentacion, Rol, RubroNuevo, Solicitud } from "../tipos";
import { type Contexto, operacion } from "./nucleo";
import { recordarNombre } from "./panol";

interface DatosDePanol {
  ubicacionId: string;
  minimo?: number;
  pedir?: number;
  presentacion?: Presentacion;
  proveedorId?: string;
}

/**
 * A qué puesto le toca aprobar un código: Taller e ingeniería los directos, Administración los
 * indirectos, Dirección los rubros. Nadie aprueba lo que pidió: si en ese puesto no hay otra
 * persona, le toca a Dirección, y lo que pide Dirección a Administración.
 */
export function quienAprueba(b: Base, s: Pick<Solicitud, "grupo" | "pedidaPor"> & { tipo?: string }): Rol {
  const rol = s.tipo === "rubro" ? "direccion" : s.grupo === "D" ? "taller" : "administracion";
  if (b.personas.todas().some((p) => p.usuario && p.rol === rol && p.id !== s.pedidaPor)) return rol;
  return rol === "direccion" ? "administracion" : "direccion";
}
/** Dirección puede con cualquiera que no haya pedido. */
export const puedeAprobar = (c: Pick<Contexto, "b" | "usuario" | "puede">, s: Pick<Solicitud, "grupo" | "tipo" | "pedidaPor">) =>
  c.puede("familias", "A") && c.usuario.id !== s.pedidaPor && (c.usuario.rol === "direccion" || c.usuario.rol === quienAprueba(c.b, s));

function siguienteId(c: Contexto) {
  return `A${String(c.b.siguiente("articulo")).padStart(4, "0")}`;
}
const enCero = {
  existencia: 0,
  valor: 0,
  promedio: null,
  ultimoPrecio: null,
  ultimaCompra: null,
  deInicial: 0,
  provisorio: 0,
};

export const buscarCodigo = (c: Pick<Contexto, "b">, codigo: string) =>
  c.b.articulos.por("codigo", codigo).find((a) => a.estado !== "unido");

export const crearArticulo = operacion(
  (c, a: { familia: string; valores: Valor[]; nombres?: string[]; id?: string } & DatosDePanol) => {
    c.exigir("articulos", "O");
    const { b } = c;
    const f = catalogoDe(b).familia(a.familia);
    if (!f) throw new ErrorDeStock("Falta elegir la familia.");
    const x = armar(f, a.valores);
    if (x.falta) throw new ErrorDeStock(`Falta completar «${x.falta}» o no entra en sus dígitos.`);
    const ya = buscarCodigo(c, x.codigo);
    if (ya) throw new ErrorDeStock(`${x.codigo} ya existe. No hace falta crearlo de nuevo.`, { texto: "Usar el que ya existe", ruta: `/articulos/${ya.id}` });
    if (!b.ubicaciones.get(a.ubicacionId)) throw new ErrorDeStock("Falta decir dónde se guarda.");
    const art = b.articulos.agregar({
      ...enCero,
      id: a.id ?? siguienteId(c),
      codigo: x.codigo,
      descripcion: x.descripcion,
      familia: f.p,
      valores: a.valores,
      rubro: f.rubro.id,
      grupo: f.rubro.grupo,
      unidad: f.u,
      control: f.c,
      ubicacionId: a.ubicacionId,
      minimo: a.minimo ?? 0,
      pedir: a.pedir ?? 0,
      presentacion: a.presentacion,
      proveedorId: a.proveedorId,
      estado: "activo",
      alta: c.fecha,
      altaPor: c.usuario.id,
    });
    for (const n of a.nombres ?? []) recordarNombre(c, art, n);
    return { articuloId: art.id, codigo: art.codigo };
  },
);

/** Mismo todo, menos una medida: lo que conviene mirar antes de crear otro. */
export function parecidos(c: Pick<Contexto, "b">, familia: string, valores: Valor[]): Articulo[] {
  return c.b.articulos
    .por("familia", familia)
    .filter((x) => x.estado === "activo" && x.valores.filter((v, i) => String(v) !== String(valores[i])).length === 1);
}

/* ---------- solicitudes ---------- */

export type ArgsSolicitar =
  | ({ tipo: "sin clasificar"; detalle: string; grupo: Grupo; unidad: string } & DatosDePanol)
  | ({ tipo: "valor"; familia: string; valores: Valor[]; dato: string; clave: string; texto: string } & DatosDePanol)
  | { tipo: "familia"; familia: FamiliaNueva; detalle: string }
  | { tipo: "rubro"; rubro: RubroNuevo; detalle: string };

export const solicitar = operacion((c, a: ArgsSolicitar) => {
  const { b } = c;
  const cat = catalogoDe(b);
  const comun = () => {
    const numero = String(b.siguiente("solicitud", 123)).padStart(4, "0");
    return { id: `SO${numero}`, numero, fecha: c.fecha, pedidaPor: c.usuario.id, estado: "para aprobar" as const };
  };
  /** El material entra igual, con un código provisorio. */
  const provisorio = (numero: string, d: DatosDePanol, x: Pick<Articulo, "descripcion" | "grupo" | "rubro" | "unidad" | "control">) => {
    if (!b.ubicaciones.get(d.ubicacionId)) throw new ErrorDeStock("Falta decir dónde se guarda.");
    return b.articulos.agregar({
      ...enCero,
      ...x,
      id: siguienteId(c),
      codigo: `PEND-${numero}`,
      familia: "",
      valores: [],
      ubicacionId: d.ubicacionId,
      minimo: d.minimo ?? 0,
      pedir: d.pedir ?? 0,
      presentacion: d.presentacion,
      proveedorId: d.proveedorId,
      estado: "provisorio",
      alta: c.fecha,
      altaPor: c.usuario.id,
    }).id;
  };

  if (a.tipo === "sin clasificar") {
    c.exigir("articulos", "O");
    if (!a.detalle.trim()) throw new ErrorDeStock("Contá qué es, con tus palabras.");
    const s = comun();
    const articuloId = provisorio(s.numero, a, {
      descripcion: a.detalle.trim(),
      grupo: a.grupo,
      rubro: "",
      unidad: a.unidad,
      control: "q",
    });
    b.solicitudes.agregar({ ...s, tipo: a.tipo, detalle: a.detalle.trim(), grupo: a.grupo, articuloId });
    return { solicitudId: s.id, numero: s.numero, articuloId, codigo: `PEND-${s.numero}` };
  }

  if (a.tipo === "valor") {
    c.exigir("familias", "P");
    c.exigir("articulos", "O");
    const f = cat.familia(a.familia);
    const i = f?.s.findIndex((s) => s.l === a.dato) ?? -1;
    if (!f || i < 0) throw new ErrorDeStock("Falta elegir la familia y el dato que recibe el valor nuevo.");
    const clave = a.clave.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const texto = a.texto.trim();
    if (!clave || !texto) throw new ErrorDeStock("El valor nuevo necesita unas letras para el código y un nombre.");
    const lista = opciones(f.s[i]);
    const ya = lista.find((o) => o[0] === clave || plano(o[1]) === plano(texto));
    if (ya) throw new ErrorDeStock(`«${ya[1]}» ya está en la lista, como ${ya[0] || "valor habitual"}. Elegilo y seguí.`);
    const valores = a.valores.map((v, k) => (k === i ? clave : v));
    const x = armar({ ...f, s: f.s.map((s, k) => (k === i ? { ...s, o: [...lista, [clave, texto] as [string, string]] } : s)) }, valores);
    if (x.falta) throw new ErrorDeStock(`Falta completar «${x.falta}» o no entra en sus dígitos.`);
    const s = comun();
    const articuloId = provisorio(s.numero, a, {
      descripcion: x.descripcion,
      grupo: f.rubro.grupo,
      rubro: f.rubro.id,
      unidad: f.u,
      control: f.c,
    });
    b.solicitudes.agregar({
      ...s,
      tipo: a.tipo,
      detalle: `${texto} en «${a.dato}» de ${f.n}`,
      grupo: f.rubro.grupo,
      articuloId,
      familia: f.p,
      valores,
      valorNuevo: { id: `${nombreLista(f, f.s[i])}/${clave}`, lista: nombreLista(f, f.s[i]), clave, texto },
    });
    return { solicitudId: s.id, numero: s.numero, articuloId, codigo: `PEND-${s.numero}` };
  }

  c.exigir("familias", a.tipo === "rubro" ? "A" : "P");
  if (a.tipo === "familia") {
    const familia = controlarFamilia(c, a.familia);
    const s = comun();
    b.solicitudes.agregar({
      ...s,
      tipo: a.tipo,
      detalle: a.detalle.trim() || familia.nombre,
      grupo: cat.rubro(familia.rubroId)!.grupo,
      familiaNueva: familia,
    });
    return { solicitudId: s.id, numero: s.numero };
  }
  const id = plano(a.rubro.nombre).replace(/[^a-z0-9]/g, "").slice(0, 12);
  if (!id || !a.rubro.detalle.trim()) throw new ErrorDeStock("El rubro necesita un nombre y qué incluye.");
  if (cat.rubros.some((r) => r.id === id || plano(r.nombre) === plano(a.rubro.nombre.trim()))) throw new ErrorDeStock(`El rubro «${a.rubro.nombre}» ya existe.`);
  const s = comun();
  b.solicitudes.agregar({
    ...s,
    tipo: "rubro",
    detalle: a.detalle.trim() || a.rubro.nombre,
    grupo: a.rubro.grupo,
    rubroNuevo: { ...a.rubro, id, nombre: a.rubro.nombre.trim(), detalle: a.rubro.detalle.trim() },
  });
  return { solicitudId: s.id, numero: s.numero };
});

const CONTROLES: Control[] = ["q", "b", "s", "l", "e", "p"];

/** Lo que tiene que tener una familia: prefijo libre, datos con su formato, unidad y control. */
export function problemaDeFamilia(c: Pick<Contexto, "b">, f: FamiliaNueva, solicitudId?: string): string | null {
  const cat = catalogoDe(c.b);
  const pedida = c.b.solicitudes.todas().find((s) => s.estado === "para aprobar" && s.id !== solicitudId && s.familiaNueva && (s.familiaNueva.id === f.id.trim().toUpperCase() || plano(s.familiaNueva.nombre) === plano(f.nombre.trim())));
  if (pedida) return `${c.b.personas.de(pedida.pedidaPor).nombre} ya pidió «${pedida.familiaNueva!.nombre}» (${pedida.familiaNueva!.id}). Es la solicitud ${pedida.numero}.`;
  const p = f.id.trim().toUpperCase();
  if (!/^[A-Z]{2,6}(-[A-Z]{2,4})?$/.test(p)) return "El prefijo lleva de 2 a 6 letras, sin números ni acentos.";
  const ya = cat.familia(p);
  if (ya) return `El prefijo ${p} ya es de ${ya.n}.`;
  const pisa = [...cat.familias.keys()].find((k) => k.startsWith(`${p}-`) || p.startsWith(`${k}-`));
  if (pisa) return `${p} se confunde con ${pisa}. Elegí otro prefijo.`;
  if (!f.nombre.trim()) return "Falta el nombre de la familia.";
  if ([...cat.familias.values()].some((x) => plano(x.n) === plano(f.nombre.trim()))) return `Ya hay una familia que se llama «${f.nombre.trim()}».`;
  if (!cat.rubro(f.rubroId)) return "Falta elegir el rubro.";
  if (!UNIDADES[f.unidad]) return "Falta elegir la unidad.";
  if (!CONTROLES.includes(f.control)) return "Falta elegir el control.";
  if (!f.tramos.length) return "Falta al menos un dato que la distinga: una medida, una rosca o el código del fabricante.";
  if (f.tramos.some((t) => !t.l.trim())) return "Hay un dato sin nombre.";
  if (new Set(f.tramos.map((t) => t.l)).size < f.tramos.length) return "Hay dos datos con el mismo nombre.";
  for (const t of f.tramos) {
    if (!Array.isArray(t.o)) continue;
    if (t.o.length < 2) return `«${t.l}» necesita al menos dos valores, cada uno con sus letras.`;
    const claves = t.o.map((o) => o[0]);
    const repetida = claves.find((k, i) => claves.indexOf(k) !== i);
    if (repetida) return `En «${t.l}» hay dos valores con las letras ${repetida}.`;
  }
  const x = armar({ p, n: f.nombre, s: f.tramos, u: f.unidad, c: f.control, rubro: cat.rubro(f.rubroId)! });
  if (x.falta) return `Falta un ejemplo para «${x.falta}», o no entra en sus dígitos.`;
  return null;
}
function controlarFamilia(c: Contexto, f: FamiliaNueva, solicitudId?: string): FamiliaNueva {
  const p = problemaDeFamilia(c, f, solicitudId);
  if (p) throw new ErrorDeStock(p);
  return { ...f, id: f.id.trim().toUpperCase(), nombre: f.nombre.trim(), tramos: f.tramos.map((t: Tramo) => ({ ...t })) };
}

export const resolverSolicitud = operacion(
  (
    c,
    a: {
      solicitudId: string;
      accion: "aprobar" | "unir" | "rechazar";
      /** para lo que llegó sin clasificar */
      familia?: string;
      valores?: Valor[];
      unirA?: string;
      respuesta?: string;
    },
  ) => {
    const { b } = c;
    const s = b.solicitudes.de(a.solicitudId);
    if (s.estado !== "para aprobar") throw new ErrorDeStock(`La solicitud ${s.numero} ya está ${s.estado}.`);
    const toca = NOMBRE_ROL[quienAprueba(b, s)];
    if (s.pedidaPor === c.usuario.id) throw new ErrorDeStock(`Quien pide un código no lo aprueba. Le toca a ${toca}.`);
    if (!puedeAprobar(c, s)) throw new ErrorDeStock(`Esta solicitud la aprueba ${toca}.`);
    const cerrar = (estado: "aprobada" | "unida" | "rechazada") =>
      b.solicitudes.cambiar(s.id, { estado, resueltaPor: c.usuario.id, resueltaEl: c.fecha, respuesta: a.respuesta?.trim() || undefined });

    if (a.accion === "unir") {
      if (!s.articuloId || !a.unirA) throw new ErrorDeStock("Falta elegir con qué artículo se une.");
      unir(c, s.articuloId, a.unirA);
      cerrar("unida");
      return { solicitudId: s.id, articuloId: a.unirA };
    }
    if (a.accion === "rechazar") {
      if (!a.respuesta?.trim()) throw new ErrorDeStock("Contá por qué, así quien la pidió sabe cómo seguir.");
      const art = b.articulos.get(s.articuloId);
      if (art && art.existencia !== 0)
        throw new ErrorDeStock(`Ya entraron ${art.existencia} con ese código provisorio. Unilo a un artículo que exista o aprobalo con otros datos.`);
      if (art) b.articulos.cambiar(art.id, { estado: "unido" });
      cerrar("rechazada");
      return { solicitudId: s.id };
    }

    if (s.familiaNueva) b.familiasNuevas.agregar(controlarFamilia(c, s.familiaNueva, s.id));
    if (s.rubroNuevo) b.rubrosNuevos.agregar(s.rubroNuevo);
    if (s.valorNuevo && !b.valoresNuevos.get(s.valorNuevo.id)) b.valoresNuevos.agregar(s.valorNuevo);
    if (s.articuloId) {
      const f = catalogoDe(b).familia(a.familia ?? s.familia ?? "");
      if (!f) throw new ErrorDeStock("Falta elegir la familia.");
      const valores = a.valores ?? s.valores ?? [];
      const x = armar(f, valores);
      if (x.falta) throw new ErrorDeStock(`Falta completar «${x.falta}» o no entra en sus dígitos.`);
      const ya = buscarCodigo(c, x.codigo);
      if (ya) throw new ErrorDeStock(`${x.codigo} ya existe. En vez de aprobarlo, unilo.`, { texto: "Ver el que ya existe", ruta: `/articulos/${ya.id}` });
      const art = b.articulos.de(s.articuloId);
      if (f.c === "s" && art.existencia !== 0) throw new ErrorDeStock(`${f.n} lleva número de serie y ya entraron ${art.existencia} sin serie. Sacalas antes de aprobar.`);
      b.articulos.cambiar(art.id, {
        codigo: x.codigo,
        descripcion: x.descripcion,
        familia: f.p,
        valores,
        rubro: f.rubro.id,
        grupo: f.rubro.grupo,
        unidad: f.u,
        control: f.c,
        estado: "activo",
      });
      // El nombre provisorio y el que escribió pañol siguen sirviendo para buscarlo.
      recordarNombre(c, b.articulos.de(art.id), art.codigo, undefined, "Código provisorio");
      if (s.tipo === "sin clasificar") recordarNombre(c, b.articulos.de(art.id), art.descripcion);
    }
    cerrar("aprobada");
    return { solicitudId: s.id, articuloId: s.articuloId };
  },
);

/* ---------- unión de repetidos ---------- */

/** El que se retira queda como nombre del otro. Su existencia pasa con su costo y su historial se conserva. */
function unir(c: Contexto, deId: string, aId: string) {
  const { b } = c;
  const de = c.articulo(deId);
  const a = c.articulo(aId);
  if (de.id === a.id) throw new ErrorDeStock("Son el mismo artículo.");
  if (de.unidad !== a.unidad) throw new ErrorDeStock(`${de.codigo} se cuenta en ${UNIDADES[de.unidad][1]} y ${a.codigo} en ${UNIDADES[a.unidad][1]}: no se pueden unir.`);
  if (de.control !== a.control && (de.control === "s" || a.control === "s" || a.control === "l"))
    throw new ErrorDeStock(`${de.codigo} y ${a.codigo} se controlan distinto: no se pueden unir.`);
  if (de.control === "s") throw new ErrorDeStock("Los artículos con número de serie se unen en la versión real, unidad por unidad.");
  if (de.existencia < 0) throw new ErrorDeStock(`${de.codigo} tiene el saldo en rojo. Contalo antes de unirlo.`);
  const detalle = `Unión de ${de.codigo} con ${a.codigo}`;
  let total = 0;
  for (const e of b.existencias.por("articuloId", de.id)) {
    if (e.cantidad <= 0) continue;
    c.mover({ tipo: "armado_sale", articuloId: de.id, cantidad: -e.cantidad, ubicacionId: e.ubicacionId, detalle });
    total = r3(total + e.cantidad);
  }
  if (total > 0) c.mover({ tipo: "armado_entra", articuloId: a.id, cantidad: total, ubicacionId: a.ubicacionId, detalle });
  for (const x of b.alias.por("articuloId", de.id)) b.alias.cambiar(x.id, { articuloId: a.id });
  recordarNombre(c, a, de.codigo, undefined, "Código que se retiró");
  recordarNombre(c, a, de.descripcion, undefined, "Código que se retiró");
  b.articulos.cambiar(de.id, { estado: "unido", unidoA: a.id });
  c.costear();
}

export const unirArticulos = operacion((c, a: { deId: string; aId: string }) => {
  c.exigir("articulos", "A");
  unir(c, a.deId, a.aId);
  return { articuloId: a.aId };
});

/* ---------- datos de pañol ---------- */

export const ajustarArticulo = operacion(
  (c, a: { articuloId: string } & Partial<Pick<Articulo, "minimo" | "pedir" | "ubicacionId" | "presentacion" | "proveedorId">>) => {
    c.exigir("articulos", "O");
    const { articuloId, ...cambios } = a;
    const art = c.articulo(articuloId);
    if (cambios.minimo != null && !(cambios.minimo >= 0)) throw new ErrorDeStock("El mínimo no puede ser menor que cero.");
    if (cambios.ubicacionId && !c.b.ubicaciones.get(cambios.ubicacionId)) throw new ErrorDeStock("Esa ubicación no existe.");
    c.b.articulos.cambiar(art.id, cambios);
    return { articuloId: art.id };
  },
);

export const agregarNombre = operacion((c, a: { articuloId: string; texto: string }) => {
  c.exigir("articulos", "O");
  const art = c.articulo(a.articuloId);
  if (!a.texto.trim()) throw new ErrorDeStock("Escribí cómo lo llaman.");
  if (!recordarNombre(c, art, a.texto)) throw new ErrorDeStock(`${art.codigo} ya se encuentra con ese nombre.`);
  return { articuloId: art.id };
});


/**
 * Cuánto vale lo que hay y cuánto costó lo que salió.
 *
 * - Lo que se cuenta va por promedio ponderado; lo que lleva número de serie
 *   conserva el costo de su propia factura.
 * - El precio definitivo puede llegar después de haber usado el material. En ese
 *   caso se rehace la cuenta desde el principio y la diferencia se escribe como
 *   un ajuste con fecha de hoy: el movimiento original no se toca.
 * - Si se entrega más de lo que había, la parte sin respaldo sale al último
 *   precio conocido y se corrige con la próxima entrada.
 *
 * Todo en centavos enteros, así que en cualquier momento se cumple que
 * lo comprado = lo que queda + lo que se consumió + lo que se ajustó.
 */
import { type Base, r3 } from "./base";
import type { Articulo, Movimiento } from "./tipos";

/** Un importe y qué parte viene del inventario inicial o de un precio sin factura. */
interface Pozo {
  q: number;
  v: number;
  ini: number;
  pro: number;
}

interface Egreso extends Pozo {
  /** entregado sin tener existencia, y a qué precio se estimó */
  falta: number;
  estimado: number;
  devuelto: Pozo;
}

interface Costo {
  valor: number;
  deInicial: number;
  provisorio: boolean;
}

const vacio = (): Pozo => ({ q: 0, v: 0, ini: 0, pro: 0 });

/** Saca una parte del pozo. Si se lleva todo, se lleva también el último centavo. */
function sacar(p: Pozo, q: number): Pozo {
  const todo = q >= p.q;
  const parte = (n: number) => (todo ? n : Math.round((n * q) / p.q));
  const s = { q: todo ? p.q : q, v: parte(p.v), ini: parte(p.ini), pro: parte(p.pro) };
  p.q = r3(p.q - s.q);
  p.v -= s.v;
  p.ini -= s.ini;
  p.pro -= s.pro;
  return s;
}
function sumar(p: Pozo, s: Pozo) {
  p.q = r3(p.q + s.q);
  p.v += s.v;
  p.ini += s.ini;
  p.pro += s.pro;
}

/** Importe del renglón recibido: lo facturado a su precio y el resto al provisorio. */
export function importeRecibido(b: Base, renglonId: string) {
  const r = b.renglonesRecepcion.de(renglonId);
  const sinFactura = r3(r.cantidad - r.facturado);
  const provisorio = Math.round(sinFactura * r.precioProvisorio);
  return { total: r.importeFacturado + provisorio, provisorio, cantidad: r.cantidad };
}

const precioRecibido = (b: Base, renglonId: string) => {
  const r = importeRecibido(b, renglonId);
  return r.total / r.cantidad;
};

/** Un renglón puede entrar en varios movimientos, uno por unidad con serie: se reparte sin perder centavos. */
function parteDelRenglon(b: Base, m: Movimiento): Pozo {
  const { total, provisorio, cantidad } = importeRecibido(b, m.renglonId!);
  let antes = 0;
  for (const o of b.movimientos.por("renglonId", m.renglonId)) {
    if (o.id === m.id) break;
    if (o.tipo === "ingreso") antes = r3(antes + o.cantidad);
  }
  const hasta = r3(antes + m.cantidad);
  const parte = (n: number) => Math.round((n * hasta) / cantidad) - Math.round((n * antes) / cantidad);
  return { q: m.cantidad, v: parte(total), ini: 0, pro: parte(provisorio) };
}

const anulado = (m: Movimiento) => !!(m.anuladoPor || m.anulaA);

/** Suma de los materiales que se usaron en un armado propio. */
function materialesDelArmado(b: Base, m: Movimiento): Pozo {
  const p = vacio();
  const grupo = b.movimientos.por("grupo", m.grupo);
  for (const x of grupo) {
    if (x.tipo !== "armado_sale" || anulado(x)) continue;
    p.v -= x.valor;
    p.ini += x.deInicial;
    if (x.provisorio) p.pro -= x.valor;
  }
  // Si salieron varias piezas con serie, se reparte en partes iguales.
  const piezas = grupo.filter((x) => x.tipo === "armado_entra" && !anulado(x));
  const total = piezas.reduce((a, x) => a + x.cantidad, 0);
  let antes = 0;
  for (const x of piezas) {
    if (x.id === m.id) break;
    antes += x.cantidad;
  }
  const parte = (n: number) =>
    Math.round((n * (antes + m.cantidad)) / total) - Math.round((n * antes) / total);
  return { q: m.cantidad, v: parte(p.v), ini: parte(p.ini), pro: parte(p.pro) };
}

type Estado = Pick<
  Articulo,
  "existencia" | "valor" | "promedio" | "ultimoPrecio" | "ultimaCompra" | "deInicial" | "provisorio"
>;

function pasadaPromedio(b: Base, movs: Movimiento[]) {
  const costos = new Map<string, Costo>();
  const egresos = new Map<string, Egreso>();
  const sinCubrir: Egreso[] = [];
  const pozo = vacio();
  let ultimo: number | null = null;
  let cuando: string | null = null;
  let referencia: number | null = null;
  const pagado = (precio: number, fecha: string) => {
    if (!(precio > 0)) return;
    ultimo = precio;
    cuando = fecha;
  };

  const entrar = (e: Pozo) => {
    const resto = { ...e };
    while (sinCubrir.length && resto.q > 0) {
      const f = sinCubrir[0];
      const s = sacar(resto, Math.min(f.falta, resto.q));
      f.falta = r3(f.falta - s.q);
      sumar(f, s);
      if (f.falta === 0) sinCubrir.shift();
    }
    sumar(pozo, resto);
  };
  const salir = (m: Movimiento, q: number, precio?: number) => {
    const cubierto = Math.min(q, pozo.q);
    let s: Pozo;
    if (precio != null && cubierto > 0 && cubierto < pozo.q) {
      // Vuelve al proveedor al precio con el que entró.
      s = sacar({ ...pozo }, cubierto);
      s.v = Math.min(Math.round(precio * cubierto), pozo.v);
      pozo.q = r3(pozo.q - cubierto);
      pozo.v -= s.v;
      pozo.ini -= s.ini;
      pozo.pro = Math.min(pozo.pro - s.pro, pozo.v);
    } else s = cubierto > 0 ? sacar(pozo, cubierto) : vacio();
    const e: Egreso = {
      ...s,
      falta: r3(q - cubierto),
      estimado: precio ?? ultimo ?? referencia ?? 0,
      devuelto: vacio(),
    };
    egresos.set(m.id, e);
    if (e.falta > 0) sinCubrir.push(e);
  };
  const volver = (m: Movimiento): Pozo => {
    const e = egresos.get(m.origenId!);
    if (!e) return { q: m.cantidad, v: Math.round(m.cantidad * (ultimo ?? 0)), ini: 0, pro: 0 };
    let q = m.cantidad;
    const r = vacio();
    // Primero cancela lo que había salido sin existencia: eso nunca estuvo en el estante.
    const sinRespaldo = Math.min(q, e.falta);
    if (sinRespaldo > 0) {
      const v = Math.round(e.falta * e.estimado) - Math.round(r3(e.falta - sinRespaldo) * e.estimado);
      e.falta = r3(e.falta - sinRespaldo);
      const s = { q: sinRespaldo, v, ini: 0, pro: 0 };
      sumar(e, s);
      sumar(e.devuelto, s);
      if (e.falta === 0) sinCubrir.splice(sinCubrir.indexOf(e), 1);
      r.v = v;
      q = r3(q - sinRespaldo);
    }
    if (q > 0) {
      const queda = {
        q: r3(e.q - e.devuelto.q),
        v: e.v - e.devuelto.v,
        ini: e.ini - e.devuelto.ini,
        pro: e.pro - e.devuelto.pro,
      };
      const s = sacar(queda, q);
      s.q = q;
      sumar(e.devuelto, s);
      entrar(s);
      r.v += s.v;
      r.ini = s.ini;
      r.pro = s.pro;
    }
    r.q = m.cantidad;
    return r;
  };

  for (const m of movs) {
    const q = Math.abs(m.cantidad);
    if (m.cantidad > 0) {
      let e: Pozo;
      switch (m.tipo) {
        case "devolucion":
          e = volver(m);
          break;
        case "ingreso":
          e = parteDelRenglon(b, m);
          pagado(precioRecibido(b, m.renglonId!), m.fecha);
          entrar(e);
          break;
        case "inicial":
          e = { q, v: m.valorInicial, ini: m.valorInicial, pro: 0 };
          if (ultimo == null) pagado(m.valorInicial / q, m.fecha);
          entrar(e);
          break;
        case "armado_entra":
          e = materialesDelArmado(b, m);
          pagado(e.v / q, m.fecha);
          entrar(e);
          break;
        default: {
          const unidad = pozo.q > 0 ? pozo.v / pozo.q : (ultimo ?? 0);
          e = { q, v: Math.round(unidad * q), ini: 0, pro: 0 };
          entrar(e);
        }
      }
      costos.set(m.id, { valor: e.v, deInicial: e.ini, provisorio: e.pro !== 0 });
    } else {
      salir(m, q, m.tipo === "a_proveedor" ? precioRecibido(b, m.renglonId!) : undefined);
    }
    if (pozo.q > 0) referencia = pozo.v / pozo.q;
  }
  // Lo que salió se conoce recién al final: una entrada posterior pudo cubrirlo.
  for (const [id, e] of egresos)
    costos.set(id, {
      valor: -(e.v + Math.round(e.falta * e.estimado)),
      deInicial: e.ini,
      provisorio: e.pro !== 0 || e.falta > 0,
    });
  const enRojo = sinCubrir.reduce((a, e) => r3(a + e.falta), 0);
  const valorEnRojo = sinCubrir.reduce((a, e) => a + Math.round(e.falta * e.estimado), 0);
  const estado: Estado = {
    existencia: r3(pozo.q - enRojo),
    valor: pozo.v - valorEnRojo,
    promedio: pozo.q > 0 ? pozo.v / pozo.q : enRojo > 0 ? valorEnRojo / enRojo : (ultimo ?? referencia),
    ultimoPrecio: ultimo,
    ultimaCompra: cuando,
    deInicial: pozo.ini,
    provisorio: pozo.pro,
  };
  return { costos, estado, series: null };
}

/** Cada unidad con el costo de su propia factura. */
function pasadaSerie(b: Base, movs: Movimiento[]) {
  const costos = new Map<string, Costo>();
  const unidades = new Map<string, Pozo & { esta: boolean }>();
  let ultimo: number | null = null;
  let cuando: string | null = null;
  const pagado = (precio: number, fecha: string) => {
    if (!(precio > 0)) return;
    ultimo = precio;
    cuando = fecha;
  };
  for (const m of movs) {
    const id = m.serieId!;
    if (m.cantidad > 0) {
      let e: Pozo;
      const antes = unidades.get(id);
      if (m.tipo === "ingreso") {
        e = parteDelRenglon(b, m);
        pagado(e.v, m.fecha);
      } else if (m.tipo === "inicial") {
        e = { q: 1, v: m.valorInicial, ini: m.valorInicial, pro: 0 };
        if (ultimo == null) pagado(e.v, m.fecha);
      } else if (m.tipo === "armado_entra") {
        e = materialesDelArmado(b, m);
        pagado(e.v, m.fecha);
      } else e = antes ?? { q: 1, v: Math.round(ultimo ?? 0), ini: 0, pro: 0 };
      unidades.set(id, { ...e, esta: true });
      costos.set(m.id, { valor: e.v, deInicial: e.ini, provisorio: e.pro !== 0 });
    } else {
      const u = unidades.get(id) ?? { ...vacio(), esta: true };
      costos.set(m.id, { valor: -u.v, deInicial: u.ini, provisorio: u.pro !== 0 });
      unidades.set(id, { ...u, esta: false });
    }
  }
  const hay = [...unidades.values()].filter((u) => u.esta);
  const suma = (k: "v" | "ini" | "pro") => hay.reduce((a, u) => a + u[k], 0);
  const estado: Estado = {
    existencia: hay.length,
    valor: suma("v"),
    promedio: hay.length ? suma("v") / hay.length : ultimo,
    ultimoPrecio: ultimo,
    ultimaCompra: cuando,
    deInicial: suma("ini"),
    provisorio: suma("pro"),
  };
  return { costos, estado, series: unidades };
}

export interface Causa {
  grupo: string;
  fecha: string;
  motivo: string;
}

/** Rehace la cuenta de un artículo y escribe las diferencias como ajustes. */
export function recalcular(b: Base, articuloId: string, causa: Causa, nivel = 0) {
  if (nivel > 12) throw new Error(`Los armados de ${articuloId} dan vueltas en círculo`);
  const art = b.articulos.de(articuloId);
  const movs = b.movimientos
    .por("articuloId", articuloId)
    .filter((m) => m.tipo !== "traslado" && !anulado(m))
    .sort((x, y) => x.orden - y.orden);
  const { costos, estado, series } = art.control === "s" ? pasadaSerie(b, movs) : pasadaPromedio(b, movs);

  const armados = new Set<string>();
  for (const m of movs) {
    const c = costos.get(m.id)!;
    if (c.valor === m.valor && c.deInicial === m.deInicial && c.provisorio === m.provisorio) continue;
    const nuevo = m.grupo === causa.grupo;
    if (!nuevo && c.valor !== m.valor)
      b.ajustes.agregar({
        id: `AJ${b.siguiente("ajuste")}`,
        orden: b.siguiente("orden"),
        fecha: causa.fecha,
        grupo: causa.grupo,
        movimientoId: m.id,
        articuloId,
        importe: c.valor - m.valor,
        motivo: causa.motivo,
      });
    b.movimientos.cambiar(m.id, { ...c, ...(nuevo ? { valorInicial: c.valor } : null) });
    if (m.tipo === "armado_sale") armados.add(m.grupo);
  }
  if (series)
    for (const [id, u] of series) if (b.series.get(id) && b.series.de(id).valor !== u.v) b.series.cambiar(id, { valor: u.v });

  const igual = (Object.keys(estado) as (keyof Estado)[]).every((k) => art[k] === estado[k]);
  if (!igual) b.articulos.cambiar(articuloId, estado);

  // Si cambió el costo de un material, cambia el de la pieza que se armó con él.
  for (const g of armados)
    for (const m of b.movimientos.por("grupo", g))
      if (m.tipo === "armado_entra") recalcular(b, m.articuloId, causa, nivel + 1);
}

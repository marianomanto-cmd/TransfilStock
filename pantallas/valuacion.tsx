import { useEffect, useMemo } from "react";
import { Area, BarraFina, COLOR } from "@/components/graficos";
import { Ficha } from "@/components/stock/articulo";
import { Cantidad, Dato, Panel, Pestanas, SinPermiso, Titulo } from "@/components/ui/basicos";
import { Enlace } from "@/components/ui/enlace";
import { Principal, Tabla } from "@/components/ui/tabla";
import { UNIDADES } from "@/lib/catalogo";
import { useRuta } from "@/lib/estado/ruta";
import { tienda, useStock } from "@/lib/estado/tienda";
import { dia, diaCorto, fechaCorta, sumarDias } from "@/lib/fechas";
import { cantidad, pesos, pesosCorto, porcentaje, precio } from "@/lib/formato";
import { catalogoDe } from "@/lib/motor/base";
import { activos, cotizacion, evolucion, reposicion, valorPorRubro } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Articulo } from "@/lib/motor/tipos";

export default function Valuacion() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const ver = consulta.get("ver") === "articulos" ? "articulos" : "rubros";
  const pasa = puedo("precios");
  useEffect(() => {
    if (pasa) tienda.vista("/valuacion");
  }, [pasa]);
  const rubros = useMemo(() => valorPorRubro(b, hoy).filter((r) => r.valor || r.reposicion), [b, hoy]);
  // Un punto por semana, desde el primer movimiento hasta hoy.
  const serie = useMemo(() => {
    const primero = dia(b.movimientos.todas()[0]?.fecha ?? hoy);
    const fechas = [dia(hoy)];
    while (sumarDias(fechas[0], -7) >= primero) fechas.unshift(sumarDias(fechas[0], -7));
    return evolucion(b, fechas);
  }, [b, hoy]);
  if (!pasa) return <SinPermiso quien={quienes(b, "precios", "V")} />;
  const suma = (de: (r: (typeof rubros)[number]) => number) => rubros.reduce((s, r) => s + de(r), 0);
  const [valor, provisorio, deInicial, reponer] = [suma((r) => r.valor), suma((r) => r.provisorio), suma((r) => r.deInicial), suma((r) => r.reposicion)];
  return (
    <>
      <Titulo detalle="Cada artículo vale lo que se pagó por él, según las facturas. Entra con la compra y sale con el consumo.">Valor del stock</Titulo>
      <div className="mb-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        <Panel>
          <p className="text-[15px] text-piedra">Vale hoy, sin IVA</p>
          <p className="mt-0.5 mb-5 text-3xl font-semibold tracking-[-0.02em] tabular-nums md:text-4xl">{pesos(valor)}</p>
          <Area
            fechas={serie.map((x) => x.fecha)}
            series={[
              { id: "D", nombre: "Directos", color: COLOR.naranja, valores: serie.map((x) => x.D) },
              { id: "I", nombre: "Indirectos", color: COLOR.azul, valores: serie.map((x) => x.I) },
            ]}
            texto={pesosCorto}
            corto={pesosCorto}
            etiqueta={fechaCorta}
          />
        </Panel>
        <Panel titulo="Qué hay adentro">
          <dl className="grid gap-3.5">
            <Dato nombre="Con precio provisorio">
              {pesos(provisorio)}
              <span className="mt-0.5 block text-sm font-normal text-piedra">
                Ya entró y espera la factura.{" "}
                <Enlace href="/recepciones?ver=sin-factura" className="underline underline-offset-3">
                  Ver qué es
                </Enlace>
              </span>
            </Dato>
            <Dato nombre="Del inventario inicial">
              {pesos(deInicial)}
              <span className="mt-0.5 block text-sm font-normal text-piedra">Es el {porcentaje(deInicial / valor)} del valor. Baja a medida que se usa lo que ya estaba.</span>
            </Dato>
            <Dato nombre="Reponerlo hoy costaría">
              {pesos(reponer)}
              <span className="mt-0.5 block text-sm font-normal text-piedra">El último precio de cada cosa, actualizado por el dólar. Hoy está a {pesos(cotizacion(b, hoy) * 100)}.</span>
            </Dato>
          </dl>
        </Panel>
      </div>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "rubros", nombre: "Por rubro" },
          { id: "articulos", nombre: "Por artículo" },
        ]}
      />
      {ver === "rubros" ? <PorRubro rubros={rubros} /> : <PorArticulo />}
      <p className="mt-3 text-sm text-piedra">Al {diaCorto(hoy)}. La planilla baja con todos los decimales, para el contador.</p>
    </>
  );
}

function PorRubro({ rubros }: { rubros: ReturnType<typeof valorPorRubro> }) {
  const { b } = useStock();
  const cat = catalogoDe(b);
  const nombre = (id: string) => cat.rubro(id)?.nombre ?? "Sin clasificar";
  const tope = Math.max(...rubros.map((r) => r.valor));
  const suma = (de: (r: (typeof rubros)[number]) => number) => rubros.reduce((s, r) => s + de(r), 0);
  const total = suma((r) => r.valor);
  const hayProvisorio = rubros.some((r) => r.provisorio > 0);
  return (
    <Panel pegado>
      <Tabla
        filas={rubros}
        clave={(r) => r.rubro}
        ruta={(r) => (cat.rubro(r.rubro) ? `/articulos?rubro=${r.rubro}` : "/articulos?ver=provisorios")}
        orden={["Valor", -1]}
        planilla="valor del stock por rubro"
        columnas={[
          {
            titulo: "Rubro",
            movil: "titulo",
            valor: (r) => nombre(r.rubro),
            className: "md:w-[38%]",
            celda: (r) => (
              <>
                <Principal href={cat.rubro(r.rubro) ? `/articulos?rubro=${r.rubro}` : "/articulos?ver=provisorios"}>{nombre(r.rubro)}</Principal>
                <BarraFina valor={r.valor} parcial={r.provisorio} tope={tope} className="mt-1.5 h-2 max-md:hidden" />
              </>
            ),
          },
          { titulo: "Contra el mayor", soloMovil: true, movil: "pie", celda: (r) => <BarraFina valor={r.valor} parcial={r.provisorio} tope={tope} className="-mt-1 h-2" /> },
          { titulo: "Grupo", soloPlanilla: true, valor: (r) => (cat.rubro(r.rubro)?.grupo === "I" ? "Indirecto" : "Directo"), celda: () => null },
          { titulo: "Artículos", movil: "no", numero: true, valor: (r) => r.articulos, celda: (r) => r.articulos },
          { titulo: "Valor", movil: "extremo", numero: true, valor: (r) => r.valor, planilla: (r) => r.valor / 100, celda: (r) => <span className="font-medium">{pesos(r.valor)}</span> },
          { titulo: "Del total", movil: "extremo", numero: true, valor: (r) => r.valor / total, planilla: (r) => Math.round((r.valor / total) * 1000) / 10, celda: (r) => <span className="text-piedra max-md:text-sm">{porcentaje(r.valor / total)}</span> },
          { titulo: "Provisorio", movil: "no", numero: true, valor: (r) => r.provisorio, planilla: (r) => r.provisorio / 100, celda: (r) => (r.provisorio ? pesos(r.provisorio) : "") },
          { titulo: "Reponerlo hoy", movil: "no", numero: true, valor: (r) => r.reposicion, planilla: (r) => r.reposicion / 100, celda: (r) => <span className="text-piedra">{pesos(r.reposicion)}</span> },
        ]}
        pie={
          <tr>
            <td className="py-3 pl-5">Total</td>
            <td className="px-3 text-right">{suma((r) => r.articulos)}</td>
            <td className="px-3 text-right whitespace-nowrap">{pesos(total)}</td>
            <td />
            <td className="px-3 text-right whitespace-nowrap">{pesos(suma((r) => r.provisorio))}</td>
            <td className="py-3 pr-5 pl-3 text-right whitespace-nowrap">{pesos(suma((r) => r.reposicion))}</td>
          </tr>
        }
      />
      {hayProvisorio && <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">La parte rayada de la barra es provisoria: cambia cuando llega la factura.</p>}
    </Panel>
  );
}

function PorArticulo() {
  const { b, hoy } = useStock();
  const cat = catalogoDe(b);
  const filas = useMemo(() => activos(b).filter((a) => a.existencia || a.valor), [b]);
  const hoySale = (a: Articulo) => Math.round((reposicion(b, a, hoy) ?? 0) * a.existencia);
  return (
    <Panel pegado>
      <Tabla
        filas={filas}
        clave={(a) => a.id}
        ruta={(a) => `/articulos/${a.id}`}
        orden={["Valor", -1]}
        planilla="stock valorizado"
        columnas={[
          { titulo: "Artículo", movil: "titulo", valor: (a) => a.codigo, celda: (a) => <Ficha a={a} /> },
          { titulo: "Descripción", soloPlanilla: true, valor: (a) => a.descripcion, celda: () => null },
          { titulo: "Rubro", soloPlanilla: true, valor: (a) => cat.rubro(a.rubro)?.nombre ?? "Sin clasificar", celda: () => null },
          { titulo: "Cuenta", soloMovil: true, movil: "detalle", celda: (a) => (a.existencia > 0 ? `${cantidad(a.existencia, a.unidad)} a ${precio(a.valor / a.existencia)}` : cantidad(a.existencia, a.unidad)) },
          { titulo: "Existencia", movil: "no", numero: true, valor: (a) => a.existencia, celda: (a) => <Cantidad n={a.existencia} u={a.unidad} /> },
          { titulo: "Unidad", soloPlanilla: true, valor: (a) => UNIDADES[a.unidad][1], celda: () => null },
          {
            titulo: "Por unidad",
            movil: "no",
            numero: true,
            valor: (a) => (a.existencia > 0 ? a.valor / a.existencia : a.promedio),
            planilla: (a) => (a.existencia > 0 ? a.valor / a.existencia / 100 : null),
            celda: (a) => (a.existencia > 0 ? precio(a.valor / a.existencia) : ""),
          },
          { titulo: "Valor", movil: "extremo", numero: true, valor: (a) => a.valor, planilla: (a) => a.valor / 100, celda: (a) => <span className="font-medium">{pesos(a.valor)}</span> },
          { titulo: "Reponerlo hoy", movil: "no", numero: true, valor: hoySale, planilla: (a) => hoySale(a) / 100, celda: (a) => <span className="text-piedra">{pesos(hoySale(a))}</span> },
        ]}
      />
    </Panel>
  );
}

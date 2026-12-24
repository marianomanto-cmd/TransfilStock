import { ArrowLeftRight } from "lucide-react";
import { useDeferredValue, useMemo } from "react";
import { Ficha } from "@/components/stock/articulo";
import { Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Busqueda, Selector } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Tabla } from "@/components/ui/tabla";
import { plano } from "@/lib/catalogo";
import { filtrar, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { fechaCorta, fechaLarga, hora, mes, nombreMes } from "@/lib/fechas";
import { cantidad as cant, conSigno, pesosConSigno } from "@/lib/formato";
import { NOMBRE_TIPO, anulado, buscarArticulos, mesesConDatos, nombreDestino, respaldo, rutaRespaldo } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { Movimiento, TipoMovimiento } from "@/lib/motor/tipos";

/** El inventario inicial no se mezcla con lo de todos los días. */
const TIPOS: { id: string; nombre: string; tipos: TipoMovimiento[] }[] = [
  { id: "ingresos", nombre: "Ingresos", tipos: ["ingreso"] },
  { id: "entregas", nombre: "Entregas", tipos: ["entrega"] },
  { id: "devoluciones", nombre: "Devoluciones", tipos: ["devolucion"] },
  { id: "conteos", nombre: "Ajustes por conteo", tipos: ["conteo"] },
  { id: "bajas", nombre: "Bajas", tipos: ["baja"] },
  { id: "traslados", nombre: "Traslados", tipos: ["traslado"] },
  { id: "armados", nombre: "Armados en el taller", tipos: ["armado_sale", "armado_entra"] },
  { id: "proveedor", nombre: "Vueltos al proveedor", tipos: ["a_proveedor"] },
  { id: "inicial", nombre: "Inventario inicial", tipos: ["inicial"] },
];

export default function Movimientos() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const q = consulta.get("q") ?? "";
  const tipo = TIPOS.find((t) => t.id === consulta.get("tipo"));
  const cuando = consulta.get("mes") ?? "";
  const busca = useDeferredValue(q);
  const filas = useMemo(() => {
    const t = plano(busca).trim();
    const suyos = t ? new Set(buscarArticulos(b, busca).map((a) => a.id)) : null;
    return b.movimientos
      .todas()
      .filter(
        (m) =>
          (tipo ? tipo.tipos.includes(m.tipo) : m.tipo !== "inicial") &&
          (!cuando || mes(m.fecha) === cuando) &&
          (!t || suyos!.has(m.articuloId) || plano(`${respaldo(b, m)} ${nombreDestino(b, m.destino)} ${b.personas.get(m.personaId)?.nombre ?? ""} ${m.detalle ?? ""}`).includes(t)),
      )
      .sort((x, y) => y.fecha.localeCompare(x.fecha) || y.orden - x.orden);
  }, [b, busca, tipo, cuando]);
  if (!puedo("entregas")) return <SinPermiso quien={quienes(b, "entregas", "V")} />;
  const precios = puedo("precios");
  const a = (m: Movimiento) => b.articulos.de(m.articuloId);
  const conQue = (m: Movimiento) => respaldo(b, m) || (m.personaId ? b.personas.de(m.personaId).nombre : "");
  const retiro = (m: Movimiento) => (m.personaId && m.destino?.tipo !== "persona" ? b.personas.de(m.personaId).nombre : "");
  return (
    <>
      <Titulo detalle="Todo lo que entró, salió o se corrigió. No se borra nada: lo que se anula queda a la vista con su motivo.">Movimientos</Titulo>
      <div className="mb-4 grid gap-2 md:grid-cols-[minmax(0,1fr)_15rem_13rem]">
        <Busqueda valor={q} onCambio={(v) => filtrar({ q: v })} placeholder="Buscar artículo, OC, remito o persona" />
        <Selector aria-label="Qué movimientos" value={tipo?.id ?? ""} onChange={(e) => filtrar({ tipo: e.target.value })}>
          <option value="">Todos los movimientos</option>
          {TIPOS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
        </Selector>
        <Selector aria-label="De qué mes" value={cuando} onChange={(e) => filtrar({ mes: e.target.value })}>
          <option value="">De todos los meses</option>
          {mesesConDatos(b, hoy)
            .reverse()
            .map((m) => (
              <option key={m} value={m}>
                De {nombreMes(m)}
              </option>
            ))}
        </Selector>
      </div>
      <Panel pegado>
        <Tabla
          key={`${tipo?.id} ${cuando} ${busca ? "q" : ""}`}
          filas={filas}
          clave={(m) => m.id}
          planilla="movimientos"
          vacio={<Vacio Icono={ArrowLeftRight} titulo={q ? `Nada coincide con «${q}»` : "No hay ninguno así"}>Probá con otro mes o con otro tipo de movimiento.</Vacio>}
          columnas={[
            {
              titulo: "Fecha",
              movil: "no",
              className: "whitespace-nowrap",
              valor: (m) => m.fecha,
              planilla: (m) => `${fechaLarga(m.fecha)} ${hora(m.fecha)}`,
              celda: (m) => (
                <>
                  {fechaCorta(m.fecha)} <span className="text-piedra">{hora(m.fecha)}</span>
                </>
              ),
            },
            { titulo: "Artículo", movil: "titulo", valor: (m) => a(m).codigo, celda: (m) => <Ficha a={a(m)} lado={40} /> },
            { titulo: "Descripción", soloPlanilla: true, valor: (m) => a(m).descripcion, celda: () => null },
            {
              titulo: "Movimiento",
              movil: "detalle",
              valor: (m) => NOMBRE_TIPO[m.tipo],
              celda: (m) => (
                <>
                  <span className={cn(anulado(m) && "line-through decoration-piedra")}>{NOMBRE_TIPO[m.tipo]}</span>
                  <span className="md:hidden"> del {fechaCorta(m.fecha)}</span>
                  {anulado(m) && <span className="text-sm text-piedra md:block"> {m.anulaA ? "anula a otro" : "anulado"}</span>}
                </>
              ),
            },
            {
              titulo: "Comprobante o destino",
              movil: "detalle",
              valor: conQue,
              celda: (m) => {
                const ruta = rutaRespaldo(b, m);
                return (
                  <>
                    {ruta ? (
                      <Enlace href={ruta} className="underline decoration-piedra/50 underline-offset-3 hover:decoration-tinta">
                        {conQue(m)}
                      </Enlace>
                    ) : (
                      conQue(m)
                    )}
                    {retiro(m) && <span className="block text-sm text-piedra">{m.tipo === "devolucion" ? "Devolvió" : "Retiró"} {retiro(m)}</span>}
                  </>
                );
              },
            },
            {
              titulo: "Cantidad",
              movil: "extremo",
              numero: true,
              valor: (m) => m.cantidad,
              celda: (m) => <span className={cn("font-medium", anulado(m) && "text-piedra line-through", !anulado(m) && m.cantidad > 0 && m.tipo !== "traslado" && "text-verde")}>{m.tipo === "traslado" ? cant(m.cantidad, a(m).unidad) : conSigno(m.cantidad, a(m).unidad)}</span>,
            },
            ...(precios ? [{ titulo: "Importe", movil: "extremo" as const, numero: true, valor: (m: Movimiento) => m.valor, planilla: (m: Movimiento) => m.valor / 100, celda: (m: Movimiento) => <span className="max-md:text-sm max-md:text-piedra">{m.valor ? pesosConSigno(m.valor) : ""}</span> }] : []),
            { titulo: "Lo cargó", movil: "no", valor: (m) => b.personas.de(m.usuarioId).nombre, celda: (m) => <span className="text-piedra">{b.personas.de(m.usuarioId).nombre}</span> },
          ]}
        />
      </Panel>
    </>
  );
}

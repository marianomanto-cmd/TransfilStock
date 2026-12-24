import { Cylinder, Undo2, Wrench } from "lucide-react";
import { useState } from "react";
import { Ficha } from "@/components/stock/articulo";
import { BuscarArticulo, ElegirPersona, muestraDe } from "@/components/stock/elegir";
import { Confirmar } from "@/components/stock/renglon-entrega";
import { Aviso, Cantidad, Panel, Pestanas, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, Opciones, Paso, Selector } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { Tabla } from "@/components/ui/tabla";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { dia, diaCorto, fechaCorta, hace, sumarDias, sumarHabiles } from "@/lib/fechas";
import { cantidad as cant, plural } from "@/lib/formato";
import { activos, prestado } from "@/lib/motor/consultas";
import { envasesDe, esHerramienta } from "@/lib/motor/operaciones/gestion";
import { quienes } from "@/lib/motor/permisos";
import type { Articulo, Prestamo } from "@/lib/motor/tipos";

export default function Prestamos() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const pedido = b.articulos.get(consulta.get("articulo"));
  const [prestando, setPrestando] = useState<Articulo | true | undefined>(pedido && esHerramienta(pedido) ? pedido : undefined);
  if (!puedo("entregas")) return <SinPermiso quien={quienes(b, "entregas", "V")} />;
  const afuera = b.prestamos.todas().filter((p) => !p.devuelto);
  const ver = consulta.get("ver") ?? (pedido?.control === "e" ? "envases" : "prestadas");
  const opera = puedo("entregas", "O");
  return (
    <>
      <Titulo
        detalle="Las herramientas no se consumen: salen a nombre de alguien y vuelven. Los tubos de gas se gastan, pero el envase es del proveedor."
        acciones={
          opera && (
            <Boton tono="principal" Icono={Wrench} onClick={() => setPrestando(true)}>
              Prestar
            </Boton>
          )
        }
      >
        Préstamos y envases
      </Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "prestadas", nombre: "Prestadas", cuantos: afuera.length },
          { id: "herramientas", nombre: "Todas las herramientas" },
          { id: "envases", nombre: "Tubos de gas" },
        ]}
      />
      {ver === "prestadas" && <Prestadas lista={afuera} opera={opera} />}
      {ver === "herramientas" && <Herramientas opera={opera} onPrestar={setPrestando} />}
      {ver === "envases" && <Envases opera={puedo("ingresos", "O")} />}
      {prestando && <Prestar de={prestando === true ? undefined : prestando} onCerrar={() => setPrestando(undefined)} />}
    </>
  );
}

function Prestadas({ lista, opera }: { lista: Prestamo[]; opera: boolean }) {
  const { b, hoy } = useStock();
  const { hacer } = useHacer();
  const vencido = (p: Prestamo) => p.vence < dia(hoy);
  const serie = (p: Prestamo) => (p.serieId ? `serie ${b.series.de(p.serieId).numero}` : p.cantidad > 1 ? plural(p.cantidad, "unidad", "unidades") : "");
  return (
    <Panel pegado>
      <Tabla
        filas={[...lista].sort((x, y) => x.vence.localeCompare(y.vence))}
        clave={(p) => p.id}
        planilla="herramientas prestadas"
        vacio={
          <Vacio Icono={Wrench} titulo="Todas las herramientas están en el pañol">
            Cuando prestes una va a aparecer acá, con quién la tiene.
          </Vacio>
        }
        columnas={[
          { titulo: "Herramienta", movil: "titulo", valor: (p) => b.articulos.de(p.articuloId).descripcion, celda: (p) => <Ficha a={b.articulos.de(p.articuloId)} extra={serie(p) && <p className="text-sm text-piedra first-letter:uppercase">{serie(p)}</p>} /> },
          {
            titulo: "Quién la tiene",
            movil: "detalle",
            valor: (p) => b.personas.de(p.personaId).nombre,
            celda: (p) => (
              <>
                {b.personas.de(p.personaId).nombre} <span className="text-piedra">de {b.personas.de(p.personaId).sector}</span>
              </>
            ),
          },
          { titulo: "Desde", movil: "no", className: "whitespace-nowrap", valor: (p) => p.fecha, planilla: (p) => fechaCorta(p.fecha), celda: (p) => hace(p.fecha, hoy) },
          { titulo: "Vuelve", movil: "detalle", className: "whitespace-nowrap", valor: (p) => p.vence, planilla: (p) => fechaCorta(p.vence), celda: (p) => <span className={cn(vencido(p) && "font-medium text-rojo")}>{vencido(p) ? `Volvía el ${diaCorto(p.vence)}` : `Vuelve el ${diaCorto(p.vence)}`}</span> },
          ...(opera
            ? [
                {
                  titulo: "",
                  movil: "extremo" as const,
                  numero: true,
                  celda: (p: Prestamo) => (
                    <Boton Icono={Undo2} onClick={() => hacer("devolverPrestamo", { prestamoId: p.id }, { bien: "Volvió al pañol", detalle: `${b.articulos.de(p.articuloId).descripcion}, que tenía ${b.personas.de(p.personaId).nombre}.` })}>
                      Volvió
                    </Boton>
                  ),
                },
              ]
            : []),
        ]}
      />
    </Panel>
  );
}

function Herramientas({ opera, onPrestar }: { opera: boolean; onPrestar: (a: Articulo) => void }) {
  const { b } = useStock();
  const libres = (a: Articulo) => a.existencia - prestado(b, a.id);
  const quien = (a: Articulo) =>
    b.prestamos
      .por("articuloId", a.id)
      .filter((p) => !p.devuelto)
      .map((p) => b.personas.de(p.personaId).nombre)
      .join(" y ");
  return (
    <Panel pegado>
      <Tabla
        filas={activos(b).filter(esHerramienta)}
        clave={(a) => a.id}
        planilla="herramientas"
        columnas={[
          { titulo: "Herramienta", movil: "titulo", valor: (a) => a.descripcion, celda: (a) => <Ficha a={a} /> },
          { titulo: "Lugar", movil: "no", valor: (a) => a.ubicacionId, celda: (a) => <span className="font-mono tracking-[-0.03em]">{a.ubicacionId}</span> },
          { titulo: "En el pañol", movil: "detalle", valor: libres, celda: (a) => <span className={cn(!libres(a) && "text-ambar")}>{libres(a) ? `${libres(a)} de ${a.existencia} en el pañol` : "No queda ninguna"}</span> },
          { titulo: "Quién la tiene", movil: "detalle", siHay: (a) => !!quien(a), valor: quien, celda: (a) => quien(a) && <span className="text-piedra">La tiene {quien(a)}</span> },
          ...(opera
            ? [
                {
                  titulo: "",
                  movil: "extremo" as const,
                  numero: true,
                  celda: (a: Articulo) => (
                    <Boton disabled={!libres(a)} onClick={() => onPrestar(a)}>
                      Prestar
                    </Boton>
                  ),
                },
              ]
            : []),
        ]}
      />
    </Panel>
  );
}

const PLAZOS = { hoy: "Hoy", manana: "Mañana", semana: "En una semana", otro: "Otro día" } as const;
function Prestar({ de, onCerrar }: { de?: Articulo; onCerrar: () => void }) {
  const { b, hoy } = useStock();
  const { hacer, fallo, limpiar } = useHacer();
  const [a, setA] = useState(de);
  const [serie, setSerie] = useState("");
  const [cantidad, setCantidad] = useState<number | null>(1);
  const [persona, setPersona] = useState("");
  const [plazo, setPlazo] = useState<keyof typeof PLAZOS>("hoy");
  const [otro, setOtro] = useState(sumarDias(hoy, 14));
  const herramientas = activos(b).filter(esHerramienta);
  const prestadas = a ? b.prestamos.por("articuloId", a.id).filter((p) => !p.devuelto) : [];
  const series = a?.control === "s" ? b.series.por("articuloId", a.id).filter((s) => s.estado === "stock" && !prestadas.some((p) => p.serieId === s.id)) : [];
  const libres = a ? a.existencia - prestado(b, a.id) : 0;
  const vence = plazo === "hoy" ? dia(hoy) : plazo === "manana" ? sumarHabiles(hoy, 1) : plazo === "semana" ? sumarHabiles(hoy, 5) : otro;
  const elegir = (x: Articulo | undefined, s = "") => {
    setA(x);
    setSerie(s);
    setCantidad(1);
    limpiar();
  };
  const falta = !a ? "Elegí la herramienta" : !libres ? "No queda ninguna en el pañol" : a.control === "s" && !serie ? "Elegí cuál se lleva" : !cantidad ? "Poné cuántas" : !persona ? "Elegí a quién" : "";
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Prestar una herramienta"
      pie={
        <Confirmar
          falta={falta}
          onClick={() => {
            if (hacer("prestar", { articuloId: a!.id, personaId: persona, cantidad: a!.control === "s" ? 1 : cantidad!, vence, serieId: serie || undefined }, { bien: `La tiene ${b.personas.de(persona).nombre}`, detalle: `${a!.descripcion}. Vuelve el ${diaCorto(vence)}.` })) onCerrar();
          }}
        >
          Prestar{persona && ` a ${b.personas.de(persona).nombre}`}
        </Confirmar>
      }
    >
      <div className="grid gap-5">
        {a ? (
          <div className="flex items-center justify-between gap-3">
            <Ficha a={a} ruta={false} extra={!libres && <p className="text-sm text-ambar">La tiene {prestadas.map((p) => b.personas.de(p.personaId).nombre).join(" y ")}</p>} />
            <Boton tam="sm" tono="suave" onClick={() => elegir(undefined)}>
              Cambiar
            </Boton>
          </div>
        ) : (
          <BuscarArticulo entre={herramientas} muestras={herramientas.slice(1, 5).map(muestraDe)} titulo="Escanear la herramienta" placeholder="Buscar o escanear" onElegir={({ articulo, serie: s }) => elegir(articulo, s?.estado === "stock" ? s.id : "")} />
        )}
        {a?.control === "s" && !!series.length && <Opciones nombre="Cuál se lleva" valor={serie} onCambio={setSerie} opciones={series.map((s) => ({ id: s.id, nombre: <span className="font-mono">{s.numero}</span> }))} />}
        {a && a.control !== "s" && libres > 1 && (
          <div>
            <p className="mb-2 text-[15px] font-medium">Cuántas</p>
            <Paso nombre={a.descripcion} valor={cantidad} onCambio={setCantidad} unidad={a.unidad} max={libres} />
          </div>
        )}
        <ElegirPersona nombre="Quién se la lleva" valor={persona} onCambio={setPersona} />
        <div>
          <p className="mb-2 text-[15px] font-medium">Cuándo vuelve</p>
          <Opciones nombre="Cuándo vuelve" valor={plazo} onCambio={setPlazo} opciones={Object.entries(PLAZOS).map(([id, nombre]) => ({ id: id as keyof typeof PLAZOS, nombre }))} />
          {plazo === "otro" && <Entrada type="date" aria-label="Fecha de devolución" min={dia(hoy)} value={otro} onChange={(e) => setOtro(e.target.value || dia(hoy))} className="mt-2 max-w-52" />}
        </div>
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

function Envases({ opera }: { opera: boolean }) {
  const { b } = useStock();
  const [devolviendo, setDevolviendo] = useState<Articulo>();
  const gases = activos(b).filter((a) => a.control === "e");
  const datos = new Map(gases.map((a) => [a.id, envasesDe({ b }, a.id)]));
  return (
    <div className="grid gap-5">
      <Panel pegado>
        <Tabla
          filas={gases}
          clave={(a) => a.id}
          columnas={[
            { titulo: "Gas", movil: "titulo", valor: (a) => a.descripcion, celda: (a) => <Ficha a={a} /> },
            { titulo: "Llenos", numero: true, valor: (a) => datos.get(a.id)!.llenos, celda: (a) => <Cantidad n={datos.get(a.id)!.llenos} u="" className="font-semibold" /> },
            { titulo: "Vacíos", numero: true, valor: (a) => datos.get(a.id)!.afuera, celda: (a) => <Cantidad n={datos.get(a.id)!.afuera} u="" className={cn("font-semibold", datos.get(a.id)!.afuera > 0 && "text-ambar")} /> },
            ...(opera
              ? [
                  {
                    titulo: "",
                    movil: "pie" as const,
                    siHay: (a: Articulo) => datos.get(a.id)!.afuera > 0,
                    numero: true,
                    celda: (a: Articulo) => (
                      <Boton disabled={!datos.get(a.id)!.afuera} onClick={() => setDevolviendo(a)}>
                        Devolver vacíos
                      </Boton>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Panel>
      <Panel titulo="Devoluciones al proveedor" pegado>
        <Tabla
          filas={b.envases.todas().slice().reverse()}
          clave={(e) => e.id}
          planilla="envases devueltos"
          vacio={<Vacio Icono={Cylinder} titulo="Todavía no se devolvió ningún envase" />}
          columnas={[
            { titulo: "Fecha", movil: "extremo", valor: (e) => e.fecha, planilla: (e) => fechaCorta(e.fecha), celda: (e) => <span className="text-piedra">{fechaCorta(e.fecha)}</span> },
            { titulo: "Envases", movil: "titulo", valor: (e) => e.cantidad, celda: (e) => <span className="font-medium">{cant(e.cantidad, "")} de {b.articulos.de(e.articuloId).descripcion.replace("Gas para soldar y cortar ", "")}</span> },
            { titulo: "Proveedor", movil: "detalle", valor: (e) => b.proveedores.de(e.proveedorId).nombre, celda: (e) => b.proveedores.de(e.proveedorId).nombre },
            { titulo: "Remito de devolución", movil: "detalle", valor: (e) => e.remito, celda: (e) => `Remito ${e.remito}` },
          ]}
        />
      </Panel>
      {devolviendo && <DevolverVacios a={devolviendo} afuera={datos.get(devolviendo.id)!.afuera} onCerrar={() => setDevolviendo(undefined)} />}
    </div>
  );
}

function DevolverVacios({ a, afuera, onCerrar }: { a: Articulo; afuera: number; onCerrar: () => void }) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const [cantidad, setCantidad] = useState<number | null>(afuera);
  const [remito, setRemito] = useState("");
  const [proveedor, setProveedor] = useState(a.proveedorId ?? b.envases.por("articuloId", a.id).at(-1)?.proveedorId ?? "");
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Devolver tubos vacíos"
      detalle={a.descripcion}
      pie={
        <Confirmar
          falta={!cantidad ? "Poné cuántos vuelven" : !proveedor ? "Elegí el proveedor" : !remito.trim() ? "Falta el número de remito" : ""}
          onClick={() => {
            if (hacer("devolverEnvase", { articuloId: a.id, proveedorId: proveedor, cantidad: cantidad!, remito }, { bien: `${plural(cantidad!, "tubo devuelto", "tubos devueltos")}`, detalle: `Queda respaldado por el remito ${remito}.` })) onCerrar();
          }}
        >
          Confirmar la devolución
        </Confirmar>
      }
    >
      <div className="grid gap-5">
        <Paso nombre="tubos vacíos" valor={cantidad} onCambio={setCantidad} unidad="" max={afuera} grande />
        <Campo nombre="Se los lleva">
          {(id) => (
            <Selector id={id} value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
              <option value="" disabled>
                Elegir un proveedor
              </option>
              {b.proveedores.todas().map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
        <Campo nombre="Remito de devolución" ayuda="Es lo que evita que después cobren el envase.">
          {(id) => <Entrada id={id} value={remito} onChange={(e) => setRemito(e.target.value)} placeholder="0001-00002204" />}
        </Campo>
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Aviso } from "@/components/ui/basicos";
import { Campo, Casilla, Entrada, Opciones, Paso, Selector } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { UNIDADES } from "@/lib/catalogo";
import { type Fallo, useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { fechaLarga } from "@/lib/fechas";
import { cantidad as cant, leerNumero } from "@/lib/formato";
import { esHerramienta } from "@/lib/motor/operaciones/gestion";
import type { Articulo } from "@/lib/motor/tipos";
import { Ficha } from "./articulo";
import { BuscarArticulo, ElegirLugar, ElegirSeries, muestraDe } from "./elegir";
import { Confirmar } from "./renglon-entrega";

interface DeFicha {
  a: Articulo;
  onCerrar: () => void;
}
const Falla = ({ fallo }: { fallo: Fallo | null }) =>
  fallo && (
    <Aviso tono="mal" accion={fallo.seguir}>
      {fallo.mensaje}
    </Aviso>
  );
const lugaresCon = (b: ReturnType<typeof useStock>["b"], a: Articulo) => b.existencias.por("articuloId", a.id).filter((e) => e.cantidad > 0);

/** De qué lugar sale, cuando el artículo está en más de uno. */
function DeQueLugar({ a, valor, onCambio }: { a: Articulo; valor: string; onCambio: (id: string) => void }) {
  const { b } = useStock();
  const lugares = lugaresCon(b, a);
  if (lugares.length < 2) return null;
  return (
    <div>
      <p className="mb-2 text-[15px] font-medium">De qué lugar</p>
      <Opciones nombre="De qué lugar" valor={valor} onCambio={onCambio} opciones={lugares.map((e) => ({ id: e.ubicacionId, nombre: <span className="font-mono">{e.ubicacionId}</span>, detalle: `Hay ${cant(e.cantidad, a.unidad)}` }))} />
    </div>
  );
}

/** Cambiar algo de lugar. Si es para siempre, también cambia dónde se guarda. */
export function Mover({ a, onCerrar }: DeFicha) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const lugares = lugaresCon(b, a);
  const [desde, setDesde] = useState(lugares.find((e) => e.ubicacionId === a.ubicacionId)?.ubicacionId ?? lugares[0]?.ubicacionId ?? a.ubicacionId);
  const [hacia, setHacia] = useState(a.ubicacionId);
  const hay = lugares.find((e) => e.ubicacionId === desde)?.cantidad ?? 0;
  const [cantidad, setCantidad] = useState<number | null>(hay);
  const [series, setSeries] = useState<string[]>([]);
  const [siempre, setSiempre] = useState(true);
  const conSerie = a.control === "s";
  const cuanto = conSerie ? series.length : cantidad;
  const mover = () => {
    const bien = `${a.codigo} ahora está en ${hacia}`;
    const r = hay ? hacer("trasladar", { articuloId: a.id, desdeId: desde, haciaId: hacia, cantidad: cuanto!, series: conSerie ? series : undefined, habitual: siempre }, { bien, detalle: siempre ? "Desde ahora se guarda ahí." : `Se sigue guardando en ${a.ubicacionId}.`, deshacer: "Se movió por error" }) : hacer("ajustarArticulo", { articuloId: a.id, ubicacionId: hacia }, { bien, detalle: "Todavía no hay existencia para mover." });
    if (r) onCerrar();
  };
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Cambiar de lugar"
      detalle={a.descripcion}
      pie={
        <Confirmar falta={hacia === desde ? "Elegí el lugar nuevo" : hay && !cuanto ? (conSerie ? "Elegí cuáles se mueven" : "Poné cuánto se mueve") : ""} onClick={mover}>
          Mover a {hacia}
        </Confirmar>
      }
    >
      <div className="grid gap-5">
        <DeQueLugar a={a} valor={desde} onCambio={(id) => { setDesde(id); setCantidad(lugares.find((e) => e.ubicacionId === id)!.cantidad); }} />
        <p className="flex items-center gap-3 font-mono text-xl font-medium">
          {desde} <ArrowRight size={20} className="text-piedra" aria-label="pasa a" /> <span className={hacia === desde ? "text-piedra" : "text-naranja-texto"}>{hacia === desde ? "?" : hacia}</span>
        </p>
        <ElegirLugar valor={hacia} onCambio={setHacia} nombre="Lugar nuevo" />
        {hay > 0 &&
          (conSerie ? (
            <ElegirSeries articulo={a} valor={series} onCambio={setSeries} />
          ) : (
            <div>
              <p className="mb-2 text-[15px] font-medium">Cuánto se mueve</p>
              <Paso nombre={a.descripcion} valor={cantidad} onCambio={setCantidad} unidad={a.unidad} max={hay} presentacion={a.presentacion} />
            </div>
          ))}
        <Casilla marcada={siempre} onCambio={setSiempre}>
          Guardarlo siempre ahí
        </Casilla>
        <Falla fallo={fallo} />
      </div>
    </Hoja>
  );
}

const MOTIVOS = ["Se rompió", "Se venció", "Se perdió", "Vino fallado", "Ya no se usa"];
/** Sacar del stock algo que no se consumió. La aprueba otra persona. */
export function Baja({ a, onCerrar }: DeFicha) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const lugares = lugaresCon(b, a);
  const lotes = b.lotes.por("articuloId", a.id).filter((l) => l.saldo > 0);
  const [desde, setDesde] = useState(lugares[0]?.ubicacionId ?? a.ubicacionId);
  const [lote, setLote] = useState(lotes.length === 1 ? lotes[0].id : "");
  const [series, setSeries] = useState<string[]>([]);
  const [cantidad, setCantidad] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [detalle, setDetalle] = useState("");
  const [foto, setFoto] = useState(false);
  const conSerie = a.control === "s";
  const max = lotes.find((l) => l.id === lote)?.saldo ?? lugares.find((e) => e.ubicacionId === desde)?.cantidad ?? a.existencia;
  const falta = conSerie && !series.length ? "Elegí cuál se da de baja" : lotes.length && !lote ? "Elegí el lote" : !conSerie && !cantidad ? "Poné cuánto se da de baja" : !motivo ? "Elegí el motivo" : "";
  const pedir = () => {
    const r = hacer(
      "pedirBaja",
      { articuloId: a.id, cantidad: conSerie ? 1 : cantidad!, ubicacionId: desde, serieId: series.at(-1), loteId: lote || undefined, motivo, detalle, conFoto: foto },
      { bien: (x) => `Baja ${x.numero} para aprobar`, detalle: "Sigue en el stock hasta que Administración la apruebe." },
    );
    if (r) onCerrar();
  };
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Dar de baja"
      detalle={a.descripcion}
      pie={
        <Confirmar falta={falta} onClick={pedir}>
          Pedir la baja
        </Confirmar>
      }
    >
      <div className="grid gap-5">
        {conSerie && <ElegirSeries articulo={a} valor={series} onCambio={(s) => setSeries(s.slice(-1))} />}
        {!!lotes.length && (
          <Campo nombre="Lote">
            {(id) => (
              <Selector id={id} value={lote} onChange={(e) => setLote(e.target.value)}>
                <option value="" disabled>
                  Elegir el lote
                </option>
                {lotes.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.numero}, vence {fechaLarga(l.vence)}, quedan {cant(l.saldo, a.unidad)}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
        )}
        {!conSerie && (
          <>
            <DeQueLugar a={a} valor={desde} onCambio={setDesde} />
            <Paso nombre={a.descripcion} valor={cantidad} onCambio={setCantidad} unidad={a.unidad} max={max} vacio="Cuánto" />
          </>
        )}
        <div>
          <p className="mb-2 text-[15px] font-medium">Qué pasó</p>
          <Opciones nombre="Qué pasó" valor={motivo} onCambio={setMotivo} opciones={MOTIVOS.map((m) => ({ id: m, nombre: m }))} />
        </div>
        <Campo nombre="Algo más para contar">{(id) => <Entrada id={id} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Se cayó al descargarlo" />}</Campo>
        <Casilla marcada={foto} onCambio={setFoto}>
          Adjuntar una foto <span className="text-piedra">(en la demo no se saca)</span>
        </Casilla>
        <Falla fallo={fallo} />
      </div>
    </Hoja>
  );
}

/** Mínimo, cuánto pedir, cómo viene y a quién. */
export function EditarDatos({ a, onCerrar }: DeFicha) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const texto = (n: number | undefined) => (n ? String(n).replace(".", ",") : "");
  const [minimo, setMinimo] = useState(texto(a.minimo));
  const [pedir, setPedir] = useState(texto(a.pedir));
  const [caja, setCaja] = useState(a.presentacion?.nombre ?? "");
  const [contenido, setContenido] = useState(texto(a.presentacion?.contenido));
  const [proveedor, setProveedor] = useState(a.proveedorId ?? "");
  const u = UNIDADES[a.unidad][1];
  const guardar = () => {
    const n = leerNumero(contenido);
    const r = hacer("ajustarArticulo", { articuloId: a.id, minimo: leerNumero(minimo) ?? 0, pedir: leerNumero(pedir) ?? 0, presentacion: caja.trim() && n ? { nombre: caja.trim(), contenido: n } : undefined, proveedorId: proveedor || undefined }, { bien: "Datos guardados", detalle: a.codigo });
    if (r) onCerrar();
  };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Cuándo y a quién pedirlo" detalle={a.descripcion} pie={<Confirmar onClick={guardar}>Guardar</Confirmar>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo nombre="Avisar cuando queden" ayuda={u}>{(id) => <Entrada id={id} inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} placeholder="0" />}</Campo>
        <Campo nombre="Pedir de a" ayuda={u}>{(id) => <Entrada id={id} inputMode="decimal" value={pedir} onChange={(e) => setPedir(e.target.value)} placeholder="0" />}</Campo>
        <Campo nombre="Viene en" ayuda="Caja, bolsa, rollo">{(id) => <Entrada id={id} value={caja} onChange={(e) => setCaja(e.target.value)} placeholder="caja" />}</Campo>
        <Campo nombre="Que trae" ayuda={u}>{(id) => <Entrada id={id} inputMode="decimal" value={contenido} onChange={(e) => setContenido(e.target.value)} placeholder="100" />}</Campo>
        <Campo nombre="Proveedor habitual" className="sm:col-span-2">
          {(id) => (
            <Selector id={id} value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
              <option value="">Ninguno en especial</option>
              {b.proveedores.todas().map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
        <div className="sm:col-span-2">
          <Falla fallo={fallo} />
        </div>
      </div>
    </Hoja>
  );
}

/** Dos códigos para la misma cosa: queda uno y el otro pasa a ser un nombre más. */
export function Unir({ a, onCerrar }: DeFicha) {
  const { b } = useStock();
  const { hacer, fallo, limpiar } = useHacer();
  const [con, setCon] = useState<Articulo>();
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Unir con otro artículo"
      detalle={<>Se retira {a.codigo} y queda como otro nombre del que elijas.</>}
      pie={
        <Confirmar falta={con ? "" : "Elegí con cuál se une"} onClick={() => hacer("unirArticulos", { deId: a.id, aId: con!.id }, { bien: `${a.codigo} quedó unido a ${con!.codigo}`, detalle: "Quien lo busque por el código viejo lo sigue encontrando.", ruta: `/articulos/${con!.id}` }) && onCerrar()}>
          Unir
        </Confirmar>
      }
    >
      <div className="grid gap-5">
        {con ? (
          <button
            type="button"
            onClick={() => {
              setCon(undefined);
              limpiar();
            }}
            className="rounded-xl border border-linea-fuerte p-3 text-left hover:bg-fondo"
          >
            <Ficha a={con} ruta={false} extra={<p className="mt-1 text-sm">Tocá para cambiarlo</p>} />
          </button>
        ) : (
          <BuscarArticulo
            onElegir={(e) => e.articulo.id !== a.id && setCon(e.articulo)}
            muestras={b.articulos.por("rubro", a.rubro).filter((x) => x.id !== a.id && x.estado === "activo").slice(0, 3).map(muestraDe)}
          />
        )}
        {con && (
          <ul className="grid list-disc gap-1.5 pl-5 text-[15px] leading-relaxed">
            <li>{a.existencia ? `${cant(a.existencia, a.unidad)} pasan a ${con.codigo}, con su costo.` : `${a.codigo} no tiene existencia para pasar.`}</li>
            <li>La historia de los dos se conserva.</li>
            <li>La etiqueta vieja sigue llevando al artículo que queda.</li>
          </ul>
        )}
        <Falla fallo={fallo} />
      </div>
    </Hoja>
  );
}

/** Algo que se armó en el taller y vuelve al stock con el costo de lo que lleva adentro. */
export function Armar({ a, onCerrar }: DeFicha) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const [cuantos, setCuantos] = useState<number | null>(1);
  const [serie, setSerie] = useState("");
  const [lleva, setLleva] = useState<{ articulo: Articulo; cantidad: number | null }[]>([]);
  const usables = b.articulos.todas().filter((x) => x.existencia > 0 && x.control !== "s" && x.id !== a.id && !esHerramienta(x));
  const falta = !cuantos ? "Poné cuántos se armaron" : !lleva.length ? "Agregá lo que lleva adentro" : lleva.some((x) => !x.cantidad) ? "Falta una cantidad" : "";
  const armar = () => {
    const r = hacer("armar", { articuloId: a.id, cantidad: cuantos!, series: a.control === "s" && serie.trim() ? [serie.trim()] : undefined, materiales: lleva.map((x) => ({ articuloId: x.articulo.id, cantidad: x.cantidad! })) }, { bien: `Entró ${cant(cuantos!, a.unidad)} de ${a.codigo}`, detalle: "Con el costo de los materiales que usó.", deshacer: "Se anotó por error" });
    if (r) onCerrar();
  };
  return (
    <Hoja
      abierta
      ancha
      onCerrar={onCerrar}
      titulo="Anotar un armado"
      detalle="Salen los materiales y entra la pieza terminada, con ese costo."
      pie={
        <Confirmar falta={falta} onClick={armar}>
          Anotar el armado
        </Confirmar>
      }
    >
      <div className="grid gap-5">
        <Ficha a={a} ruta={false} />
        <div className="flex flex-wrap items-end gap-5">
          <div>
            <p className="mb-2 text-[15px] font-medium">Cuántos se armaron</p>
            <Paso nombre={a.descripcion} valor={cuantos} onCambio={setCuantos} unidad={a.unidad} />
          </div>
          {a.control === "s" && cuantos === 1 && (
            <Campo nombre="Número de serie" ayuda="Si queda vacío lo pone la app" className="w-52">
              {(id) => <Entrada id={id} value={serie} onChange={(e) => setSerie(e.target.value)} className="font-mono" />}
            </Campo>
          )}
        </div>
        <div className="grid gap-3">
          <p className="text-[15px] font-medium">Qué lleva adentro</p>
          {lleva.map((x, i) => (
            <div key={x.articulo.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-linea p-3">
              <Ficha a={x.articulo} ruta={false} lado={38} extra={<p className="text-sm text-piedra">Hay {cant(x.articulo.existencia, x.articulo.unidad)}</p>} />
              <Paso nombre={x.articulo.descripcion} valor={x.cantidad} onCambio={(n) => setLleva(n === 0 ? lleva.filter((_, k) => k !== i) : lleva.map((y, k) => (k === i ? { ...y, cantidad: n } : y)))} unidad={x.articulo.unidad} max={x.articulo.existencia} />
            </div>
          ))}
          <BuscarArticulo
            onElegir={(e) => !lleva.some((x) => x.articulo.id === e.articulo.id) && setLleva([...lleva, { articulo: e.articulo, cantidad: 1 }])}
            entre={usables}
            muestras={usables.filter((x) => x.rubro === "aut" || x.rubro === "com").slice(0, 3).map(muestraDe)}
            placeholder="Agregar un material"
            yaEsta={(x) => lleva.some((y) => y.articulo.id === x.id)}
          />
        </div>
        <Falla fallo={fallo} />
      </div>
    </Hoja>
  );
}
export const seArma = (a: Articulo) => a.rubro === "std";

import { ArrowLeft, Camera, CheckCheck, FileX2, ImagePlus, Keyboard, PackageCheck, QrCode, Truck } from "lucide-react";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { Papel } from "@/components/stock/papel";
import { type LineaRecibida, RenglonRecibido } from "@/components/stock/recepcion";
import { BuscarArticulo } from "@/components/stock/elegir";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Cantidad, Panel, SinPermiso, Titulo } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Campo, Entrada, Opciones, Selector } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { type PapelDeMuestra, papelesDeMuestra } from "@/lib/demo/documentos";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { dia, diaCorto, hace } from "@/lib/fechas";
import { plural } from "@/lib/formato";
import type { Base, Resultado } from "@/lib/motor";
import { faltaLlegar, reconocer } from "@/lib/motor/consultas";
import { quienes } from "@/lib/motor/permisos";
import type { NotaPedido, TipoDocumento } from "@/lib/motor/tipos";

interface Cabeza {
  proveedorId: string;
  tipo: TipoDocumento;
  documento: string;
  fecha: string;
  notaId?: string;
  motivo: string;
}
const MOTIVOS = ["El chofer no trajo el remito", "Se compró en mostrador", "Lo trajo alguien de la empresa", "Otro"];
let clave = 0;
const linea = (l: Partial<LineaRecibida> & Pick<LineaRecibida, "texto" | "segunPapel" | "unidad">): LineaRecibida => ({ clave: `r${++clave}`, contado: null, parecidos: [], series: [], lote: { numero: "", vence: "" }, ...l });

function deMuestra(b: Base, p: PapelDeMuestra) {
  return p.renglones.map((r) => {
    const x = reconocer(b, r.texto, p.proveedorId);
    return linea({ texto: r.texto, segunPapel: r.cantidad, unidad: r.unidad, precio: r.precio, series: r.series ?? [], articuloId: x.seguro ? x.articulo?.id : undefined, parecidos: [...new Set([...(x.seguro ? [] : [x.articulo]), ...x.parecidos].flatMap((a) => a?.id ?? []))].slice(0, 4) });
  });
}
const deNota = (b: Base, n: NotaPedido) =>
  b.renglonesNota
    .por("notaId", n.id)
    .filter((r) => faltaLlegar(r) > 0)
    .map((r) => {
      const a = b.articulos.de(r.articuloId);
      return linea({ texto: a.descripcion, segunPapel: faltaLlegar(r), unidad: a.unidad, articuloId: a.id });
    });

type Paso = { es: "elegir" } | { es: "leyendo"; papel: PapelDeMuestra } | { es: "revisar"; papel?: PapelDeMuestra } | { es: "listo"; r: Resultado<"recibir">; articulos: string[]; tipo: TipoDocumento };

export default function Recibir() {
  const { b, hoy, desde, puedo } = useStock();
  const { consulta } = useRuta();
  const [paso, setPaso] = useState<Paso>({ es: "elegir" });
  const [cabeza, setCabeza] = useState<Cabeza>({ proveedorId: "", tipo: "remito", documento: "", fecha: dia(hoy), motivo: MOTIVOS[0] });
  const [lineas, setLineas] = useState<LineaRecibida[]>([]);
  // Los papeles se arman con lo que había al abrir la pantalla; si uno ya entró, la app lo va a decir.
  const papeles = useMemo(() => papelesDeMuestra(b, desde), [b, desde]);
  const nota = b.notas.get(consulta.get("nota"));

  useEffect(() => {
    if (paso.es !== "leyendo") return;
    const t = setTimeout(() => setPaso({ es: "revisar", papel: paso.papel }), 1300);
    return () => clearTimeout(t);
  }, [paso]);
  useEffect(() => {
    scrollTo(0, 0);
  }, [paso.es]);
  if (!puedo("ingresos", "O")) return <SinPermiso quien={quienes(b, "ingresos", "O")} />;

  const leer = (p: PapelDeMuestra) => {
    setCabeza({ proveedorId: p.proveedorId, tipo: p.tipo, documento: p.numero, fecha: p.fecha, notaId: p.notaId, motivo: MOTIVOS[0] });
    setLineas(deMuestra(b, p));
    setPaso({ es: "leyendo", papel: p });
  };
  const aMano = (c: Partial<Cabeza>, ls: LineaRecibida[] = []) => {
    setCabeza({ proveedorId: "", tipo: "remito", documento: "", fecha: dia(hoy), motivo: MOTIVOS[0], ...c });
    setLineas(ls);
    setPaso({ es: "revisar" });
  };
  if (paso.es === "elegir") return <Elegir papeles={papeles} nota={nota} onLeer={leer} onMano={aMano} />;
  if (paso.es === "leyendo") return <Leyendo papel={paso.papel} />;
  if (paso.es === "listo") return <Listo {...paso} onOtro={() => setPaso({ es: "elegir" })} />;
  return (
    <Revisar
      papel={paso.papel}
      cabeza={cabeza}
      setCabeza={setCabeza}
      lineas={lineas}
      setLineas={setLineas}
      onVolver={() => setPaso({ es: "elegir" })}
      onListo={(r) => setPaso({ es: "listo", r, articulos: lineas.filter((l) => l.contado).map((l) => l.articuloId!), tipo: cabeza.tipo })}
    />
  );
}

/* ---------- 1. qué llegó ---------- */

function Elegir({ papeles, nota, onLeer, onMano }: { papeles: PapelDeMuestra[]; nota?: NotaPedido; onLeer: (p: PapelDeMuestra) => void; onMano: (c: Partial<Cabeza>, ls?: LineaRecibida[]) => void }) {
  const { b, hoy } = useStock();
  const enViaje = b.notas.todas().filter((n) => n.estado === "enviada" || n.estado === "recibida en parte").reverse();
  const primero = nota && papeles.find((p) => p.notaId === nota.id);
  const lista = primero ? [primero, ...papeles.filter((p) => p !== primero)] : papeles;
  const desdeNota = (n: NotaPedido) => onMano({ proveedorId: n.proveedorId, notaId: n.id }, deNota(b, n));
  return (
    <>
      <Titulo detalle="Se le saca una foto al papel, la app lo lee y vos contás lo que llegó.">Recibir</Titulo>
      {nota && (
        <Aviso tono="activo" className="mb-5" titulo={`Esperás la N.P. ${nota.numero} de ${b.proveedores.de(nota.proveedorId).nombre}`}>
          {primero ? "Su papel es el primero de acá abajo. También la podés cargar sin foto: " : "Todavía no hay un papel de muestra para esta. "}
          <button type="button" onClick={() => desdeNota(nota)} className="font-semibold underline underline-offset-3">
            recibir desde la nota de pedido
          </button>
          .
        </Aviso>
      )}
      <Panel titulo="Sacale una foto al papel" accion={<span className="text-sm text-piedra">Lectura simulada</span>}>
        <p className="mb-4 max-w-[70ch] text-[15px] text-piedra">En la demo no se lee ningún papel de verdad. Elegí uno de estos y hacé de cuenta que le sacaste la foto.</p>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {lista.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onLeer(p)} className="group flex h-full w-full flex-col rounded-xl border border-linea-fuerte bg-fondo text-left transition-colors hover:border-tinta">
                <span className="block h-40 w-full overflow-hidden rounded-t-xl px-5 pt-4">
                  <Papel b={b} papel={p} chico className="transition-transform duration-200 group-hover:-translate-y-1.5" />
                </span>
                <span className="block flex-1 rounded-b-xl border-t border-linea bg-hoja p-3.5">
                  <span className="flex items-center gap-2 font-medium">
                    <Camera size={17} className="shrink-0 text-naranja-texto" aria-hidden />
                    {p.tipo === "remito" ? "Remito" : "Factura"} de {b.proveedores.de(p.proveedorId).nombre}
                  </span>
                  <span className="mt-1 block text-[15px] leading-snug text-piedra">{p.prueba}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel titulo="Lo que está por llegar" pegado>
          <ul className="divide-y divide-linea">
            {enViaje.map((n) => (
              <li key={n.id} className="flex items-center gap-3 px-4 py-3 md:px-5">
                <Truck size={20} className="hidden shrink-0 text-piedra sm:block" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{b.proveedores.de(n.proveedorId).nombre}</p>
                  <p className="text-[15px] text-piedra">
                    N.P. {n.numero}, {n.estado === "enviada" ? `enviada ${hace(n.fecha, hoy)}` : "falta una parte"}
                  </p>
                </div>
                <Boton onClick={() => desdeNota(n)}>Recibir</Boton>
              </li>
            ))}
            {!enViaje.length && <li className="px-5 py-6 text-[15px] text-piedra">No hay notas de pedido en viaje.</li>}
          </ul>
        </Panel>
        <Panel titulo="Sin foto">
          <div className="grid gap-2.5">
            {[
              { Icono: Keyboard, t: "Cargar el papel a mano", d: "Si la foto no sale o preferís escribirlo.", c: {} },
              { Icono: FileX2, t: "No trajo papel", d: "Entra igual con un comprobante interno, y queda pendiente hasta que aparezca el remito.", c: { tipo: "interno" as const } },
            ].map(({ Icono, t, d, c }) => (
              <button key={t} type="button" onClick={() => onMano(c)} className="flex items-start gap-3.5 rounded-lg border border-linea-fuerte px-4 py-3 text-left hover:bg-fondo">
                <Icono size={21} className="mt-0.5 shrink-0 text-piedra" aria-hidden />
                <span>
                  <span className="block font-medium">{t}</span>
                  <span className="block text-[15px] text-piedra">{d}</span>
                </span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

function Leyendo({ papel }: { papel: PapelDeMuestra }) {
  const { b } = useStock();
  return (
    <div className="mx-auto max-w-md pt-2" role="status">
      <h1 className="mb-5 text-center text-xl font-semibold">Leyendo el papel</h1>
      <div className="relative overflow-hidden rounded-sm">
        <Papel b={b} papel={papel} />
        <span className="absolute inset-x-0 top-0 h-16 animate-[leer_1.3s_ease-in-out] border-b-2 border-naranja bg-linear-to-b from-transparent to-naranja/20" aria-hidden />
      </div>
      <p className="mt-5 text-center text-[15px] text-piedra">En la versión real lo hace una IA en unos segundos. Acá la lectura es simulada.</p>
    </div>
  );
}

/* ---------- 2. contar y confirmar ---------- */

function Revisar({ papel, cabeza, setCabeza, lineas, setLineas, onVolver, onListo }: { papel?: PapelDeMuestra; cabeza: Cabeza; setCabeza: (c: Cabeza) => void; lineas: LineaRecibida[]; setLineas: (l: LineaRecibida[]) => void; onVolver: () => void; onListo: (r: Resultado<"recibir">) => void }) {
  const { b, hoy } = useStock();
  const { hacer, fallo } = useHacer();
  const [foto, setFoto] = useState<string>();
  const [ver, setVer] = useState(false);
  const interno = cabeza.tipo === "interno";
  const notas = b.notas.todas().filter((n) => n.proveedorId === cabeza.proveedorId && (n.estado === "enviada" || n.estado === "recibida en parte" || n.id === cabeza.notaId));
  const repetida = !interno && cabeza.documento ? b.recepciones.por("proveedorId", cabeza.proveedorId).find((r) => r.documento === cabeza.documento.trim() && r.tipo === cabeza.tipo && r.estado !== "anulada") : undefined;
  const contadas = lineas.filter((l) => l.contado != null && l.articuloId);
  const conAlgo = contadas.filter((l) => l.contado);
  const sinReconocer = lineas.filter((l) => !l.articuloId).length;
  const sinContar = lineas.length - contadas.length - sinReconocer;
  const serie = conAlgo.find((l) => b.articulos.de(l.articuloId!).control === "s" && l.series.filter((s) => s.trim()).length !== l.contado);
  const lote = conAlgo.find((l) => b.articulos.de(l.articuloId!).control === "l" && (!l.lote.numero.trim() || !l.lote.vence));
  const falta = !cabeza.proveedorId
    ? "Elegí el proveedor"
    : !interno && !cabeza.documento.trim()
      ? "Falta el número del papel"
      : !lineas.length
        ? "Agregá lo que llegó"
        : sinReconocer
          ? `${plural(sinReconocer, "renglón", "renglones")} sin reconocer`
          : sinContar
            ? `Falta contar ${plural(sinContar, "renglón", "renglones")}`
            : !conAlgo.length
              ? "No llegó nada"
              : serie
                ? `Falta la serie de ${b.articulos.de(serie.articuloId!).codigo}`
                : lote
                  ? `Falta el lote de ${b.articulos.de(lote.articuloId!).codigo}`
                  : "";
  const confirmar = () => {
    const r = hacer("recibir", {
      proveedorId: cabeza.proveedorId,
      tipo: cabeza.tipo,
      documento: cabeza.documento,
      fechaDocumento: cabeza.fecha,
      notaId: cabeza.notaId,
      motivo: interno ? cabeza.motivo : undefined,
      renglones: conAlgo.map((l) => {
        const a = b.articulos.de(l.articuloId!);
        const vale = b.vales.get(l.entregarA);
        return { texto: l.texto, articuloId: a.id, segunPapel: l.segunPapel, cantidad: l.contado!, series: a.control === "s" ? l.series : undefined, lote: a.control === "l" ? l.lote : undefined, precio: cabeza.tipo === "factura" ? l.precio : undefined, entrega: vale && { destino: vale.destino, personaId: vale.personaId, valeId: vale.id } };
      }),
    });
    if (r) onListo(r);
  };
  const cambiar = (c: Partial<Cabeza>) => setCabeza({ ...cabeza, ...c });
  const elegirFoto = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (foto) URL.revokeObjectURL(foto);
    setFoto(f && URL.createObjectURL(f));
  };
  const completos = lineas.every((l) => l.contado === l.segunPapel);
  const nombre = cabeza.proveedorId ? b.proveedores.de(cabeza.proveedorId).nombre : "";
  return (
    <>
      <button type="button" onClick={onVolver} className="-ml-1 mb-2 inline-flex h-8 items-center gap-1.5 rounded-md px-1 text-sm text-piedra hover:text-tinta">
        <ArrowLeft size={16} aria-hidden /> Elegir otro papel
      </button>
      <Titulo detalle={papel ? `${papel.tipo === "remito" ? "Remito" : "Factura"} ${papel.numero}. Contá cada cosa: la app la compara con el papel${cabeza.notaId ? ` y con la N.P. ${b.notas.de(cabeza.notaId).numero}` : ""}.` : interno ? "Entra con un comprobante interno. Cuando aparezca el remito se completa el número." : "Cargá los datos del papel y contá lo que llegó."}>
        {nombre || (interno ? "Ingreso sin papel" : "Carga a mano")}
      </Titulo>
      {repetida && (
        <Aviso tono="mal" className="mb-5" titulo={`Este ${cabeza.tipo} ya se cargó el ${diaCorto(repetida.fecha)}`} accion={{ texto: "Ver la carga anterior", ruta: `/recepciones/${repetida.id}` }}>
          La app no lo suma dos veces.
        </Aviso>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid gap-5 lg:sticky lg:top-20">
          {papel ? (
            <div>
              <div className={cn("max-h-28 overflow-hidden lg:max-h-none", ver && "max-h-none")}>
                <Papel b={b} papel={papel} className="text-[11px]!" />
              </div>
              <button type="button" onClick={() => setVer(!ver)} className="mt-2 text-sm font-medium underline underline-offset-3 lg:hidden">
                {ver ? "Achicar el papel" : "Ver el papel entero"}
              </button>
            </div>
          ) : (
            <Panel titulo="Los datos">
              <div className="grid gap-4">
                <Campo nombre="Proveedor">
                  {(id) => (
                    <Selector id={id} value={cabeza.proveedorId} onChange={(e) => cambiar({ proveedorId: e.target.value, notaId: undefined })}>
                      <option value="" disabled>
                        Elegir
                      </option>
                      {b.proveedores.todas().map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </Selector>
                  )}
                </Campo>
                {interno ? (
                  <Campo nombre="Por qué no hay papel">
                    {(id) => (
                      <Selector id={id} value={cabeza.motivo} onChange={(e) => cambiar({ motivo: e.target.value })}>
                        {MOTIVOS.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </Selector>
                    )}
                  </Campo>
                ) : (
                  <>
                    <Opciones nombre="Qué papel es" valor={cabeza.tipo} onCambio={(tipo) => cambiar({ tipo })} opciones={[{ id: "remito", nombre: "Remito" }, { id: "factura", nombre: "Factura" }]} />
                    <Campo nombre="Número">{(id) => <Entrada id={id} value={cabeza.documento} onChange={(e) => cambiar({ documento: e.target.value })} placeholder="0001-00001234" className="font-mono" />}</Campo>
                    <Campo nombre="Fecha del papel">{(id) => <Entrada id={id} type="date" max={dia(hoy)} value={cabeza.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />}</Campo>
                    <div>
                      {/* La foto se ve en la pantalla y no sale del equipo. */}
                      {foto && <img src={foto} alt="La foto que sacaste del papel" className="mb-3 max-h-72 w-full rounded-lg object-contain" />}
                      <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-linea-fuerte px-4 text-sm font-medium hover:bg-fondo has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta">
                        <ImagePlus size={17} aria-hidden /> {foto ? "Cambiar la foto" : "Agregar una foto"}
                        <input type="file" accept="image/*" capture="environment" onChange={elegirFoto} className="sr-only" />
                      </label>
                      <p className="mt-1.5 text-sm text-piedra">En la demo tu foto no se lee, no se guarda y no sale de este equipo.</p>
                    </div>
                  </>
                )}
                {!!notas.length && (
                  <Campo nombre="Nota de pedido" ayuda="Para comparar lo que llegó con lo que se pidió.">
                    {(id) => (
                      <Selector
                        id={id}
                        value={cabeza.notaId ?? ""}
                        onChange={(e) => {
                          cambiar({ notaId: e.target.value || undefined });
                          if (e.target.value && !lineas.length) setLineas(deNota(b, b.notas.de(e.target.value)));
                        }}
                      >
                        <option value="">Ninguna</option>
                        {notas.map((n) => (
                          <option key={n.id} value={n.id}>
                            N.P. {n.numero}, del {diaCorto(n.fecha)}
                          </option>
                        ))}
                      </Selector>
                    )}
                  </Campo>
                )}
              </div>
            </Panel>
          )}
        </div>
        <div className="grid gap-5">
          <Panel
            titulo="Lo que llegó"
            pegado
            accion={
              lineas.length > 1 && !sinReconocer ? (
                <Boton tam="sm" Icono={CheckCheck} onClick={() => setLineas(lineas.map((l) => ({ ...l, contado: completos ? null : l.segunPapel })))}>
                  {completos ? "Volver a contar" : "Está todo como dice"}
                </Boton>
              ) : (
                <span className="text-sm text-piedra tabular-nums">
                  {contadas.length} de {lineas.length}
                </span>
              )
            }
          >
            <ul className="divide-y divide-linea">
              {lineas.map((l) => (
                <RenglonRecibido key={l.clave} linea={l} proveedorId={cabeza.proveedorId} deNota={cabeza.notaId ? b.renglonesNota.por("notaId", cabeza.notaId).find((r) => r.articuloId === l.articuloId) : undefined} onCambio={(n) => setLineas(lineas.map((x) => (x.clave === l.clave ? n : x)))} />
              ))}
            </ul>
            <div className="border-t border-linea px-4 py-4 md:px-5">
              <p className="mb-2 text-[15px] font-medium">{lineas.length ? "¿Vino algo más?" : "Qué llegó"}</p>
              <BuscarArticulo
                muestras={[]}
                placeholder="Buscar un artículo para sumarlo"
                yaEsta={(a) => lineas.some((l) => l.articuloId === a.id)}
                onElegir={({ articulo: a }) => !lineas.some((l) => l.articuloId === a.id) && setLineas([...lineas, linea({ texto: a.descripcion, segunPapel: papel ? 0 : 1, unidad: a.unidad, articuloId: a.id, contado: 1 })])}
                nada={(t) => (
                  <span>
                    Nada coincide con «{t}».{" "}
                    <button type="button" className="font-semibold text-tinta underline underline-offset-3" onClick={() => setLineas([...lineas, linea({ texto: t, segunPapel: 1, unidad: "u" })])}>
                      Cargarlo como algo nuevo
                    </button>
                  </span>
                )}
              />
            </div>
          </Panel>
          {fallo && (
            <Aviso tono="mal" accion={fallo.seguir}>
              {fallo.mensaje}
            </Aviso>
          )}
          <Pie>
            <Confirmar falta={repetida ? "Este papel ya está cargado" : falta} onClick={confirmar} className="md:w-auto md:min-w-72">
              Confirmar el ingreso de {plural(conAlgo.length, "renglón", "renglones")}
            </Confirmar>
          </Pie>
        </div>
      </div>
    </>
  );
}

/* ---------- 3. entró ---------- */

function Listo({ r, articulos, tipo, onOtro }: { r: Resultado<"recibir">; articulos: string[]; tipo: TipoDocumento; onOtro: () => void }) {
  const { b } = useStock();
  const rec = b.recepciones.de(r.recepcionId);
  const rs = b.renglonesRecepcion.por("recepcionId", rec.id);
  const factura = tipo === "factura" ? b.facturas.por("proveedorId", rec.proveedorId).find((f) => f.numero === rec.documento) : undefined;
  const nota = b.notas.get(rec.notaId);
  const faltan = nota ? b.renglonesNota.por("notaId", nota.id).filter((x) => faltaLlegar(x) > 0) : [];
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-verde text-white">
          <PackageCheck size={28} aria-hidden />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Entró a stock</h1>
          <p className="text-piedra">
            Recepción {r.numero}, {b.proveedores.de(rec.proveedorId).nombre}
          </p>
        </div>
      </div>
      <Panel pegado>
        <ul className="divide-y divide-linea">
          {rs.map((x) => {
            const a = b.articulos.de(x.articuloId);
            const directo = b.movimientos.por("renglonId", x.id).length > 0 && b.movimientos.por("grupo", b.movimientos.por("renglonId", x.id)[0].grupo).find((m) => m.articuloId === a.id && m.tipo === "entrega");
            return (
              <li key={x.id} className="flex items-baseline justify-between gap-4 px-5 py-3">
                <span className="min-w-0">
                  <Enlace href={`/articulos/${a.id}`} className="font-mono text-[15px] font-medium tracking-[-0.03em] hover:underline">
                    {a.codigo}
                  </Enlace>
                  <span className="block text-[15px] text-piedra">{directo ? `Ya se entregó al vale ${b.vales.get(directo.valeId)?.numero}` : `Guardalo en ${a.ubicacionId}`}</span>
                </span>
                <Cantidad n={x.cantidad} u={a.unidad} className="font-semibold" />
              </li>
            );
          })}
        </ul>
      </Panel>
      <div className="mt-5 grid gap-3">
        {rec.tipo === "interno" && <Aviso tono="aviso">Entró con el comprobante {rec.documento}. Cuando aparezca el remito, se completa desde la recepción.</Aviso>}
        {factura && (
          <Aviso tono={factura.estado === "cruzada" ? "ok" : "aviso"} titulo={factura.estado === "cruzada" ? "La factura se cruzó sola" : "La factura no coincide"}>
            {factura.estado === "cruzada" ? "Coinciden la nota de pedido, lo que contaste y lo facturado: el costo ya es definitivo." : "Administración la tiene en su lista para resolver."}
          </Aviso>
        )}
        {tipo === "remito" && <Aviso>El valor es provisorio, con el precio de la nota de pedido, hasta que llegue la factura.</Aviso>}
        {!!r.nuevosNombres.length && <Aviso tono="activo">La app aprendió {plural(r.nuevosNombres.length, "nombre nuevo", "nombres nuevos")} de este proveedor: la próxima vez los reconoce sola.</Aviso>}
        {nota && !!faltan.length && (
          <Aviso tono="aviso">
            De la N.P. {nota.numero} {faltan.length === 1 ? "queda" : "quedan"} {plural(faltan.length, "renglón", "renglones")} por llegar. {faltan.length === 1 ? "Sigue" : "Siguen"} en camino.
          </Aviso>
        )}
      </div>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Boton tono="principal" onClick={onOtro}>
          Recibir otro papel
        </Boton>
        <BotonEnlace href={`/etiquetas?articulos=${[...new Set(articulos)].join(",")}`} Icono={QrCode}>
          Imprimir etiquetas
        </BotonEnlace>
        <BotonEnlace tono="suave" href={`/recepciones/${rec.id}`}>
          Ver la recepción
        </BotonEnlace>
      </div>
    </div>
  );
}

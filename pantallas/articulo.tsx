import { ArrowLeftRight, ClipboardCheck, Combine, Copy, Hammer, PackageMinus, PackageX, Plus, Printer, Truck, Wrench } from "lucide-react";
import { useState } from "react";
import { BotonAnular } from "@/components/stock/anular";
import { EstadoArticulo } from "@/components/stock/articulo";
import { Armar, Baja, EditarDatos, Mover, Unir, seArma } from "@/components/stock/ficha-hojas";
import { Frente } from "@/components/stock/figura";
import { Qr } from "@/components/stock/qr";
import { Aviso, Cantidad, Codigo, Dato, Estado, Panel, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Entrada } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Menu } from "@/components/ui/menu";
import { Tabla } from "@/components/ui/tabla";
import { CONTROLES, UNIDADES } from "@/lib/catalogo";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { dia, diasEntre, fechaCorta, fechaLarga, hace, hora } from "@/lib/fechas";
import { cantidad as cant, cantidadLarga, conSigno, pesos, pesosConSigno, plural, precio } from "@/lib/formato";
import { catalogoDe } from "@/lib/motor/base";
import { NOMBRE_TIPO, type Suceso, anulado, disponible, enCamino, faltaLlegar, historial, nombreDestino, nombreUbicacion, reparto, reposicion, respaldo, rutaRespaldo, valeVivo } from "@/lib/motor/consultas";
import { esHerramienta } from "@/lib/motor/operaciones/gestion";
import type { Articulo, Serie } from "@/lib/motor/tipos";

type Cual = "mover" | "baja" | "editar" | "unir" | "armar";
export default function ArticuloDetalle({ id }: { id?: string }) {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  const [abierta, setAbierta] = useState<Cual>();
  const a = b.articulos.get(id);
  if (!a)
    return (
      <Panel>
        <Vacio titulo="Ese artículo no existe" accion={<BotonEnlace href="/articulos">Ver todos los artículos</BotonEnlace>}>
          Puede ser de otra copia de la demo, o de antes de empezarla de nuevo.
        </Vacio>
      </Panel>
    );
  if (a.estado === "unido") {
    const otro = b.articulos.get(a.unidoA);
    return (
      <Panel>
        <Vacio titulo={`${a.codigo} ya no se usa`} accion={otro ? <BotonEnlace href={`/articulos/${otro.id}`} tono="principal">Ver {otro.codigo}</BotonEnlace> : <BotonEnlace href="/articulos">Ver todos los artículos</BotonEnlace>}>
          {otro ? `Era lo mismo que ${otro.codigo}. Ahora su existencia y su historia están ahí.` : "Se pidió como artículo nuevo y se rechazó."}
        </Vacio>
      </Panel>
    );
  }
  const f = catalogoDe(b).familia(a.familia);
  const opera = puedo("entregas", "O");
  const edita = puedo("articulos", "O");
  const herramienta = esHerramienta(a);
  const s = b.solicitudes.todas().find((x) => x.articuloId === a.id && x.estado === "para aprobar");
  const cerrar = () => setAbierta(undefined);
  const nombres = b.alias.por("articuloId", a.id).filter((x) => x.texto !== a.codigo);
  return (
    <>
      <Titulo
        atras={{ a: "/articulos", texto: "Artículos" }}
        antes={<Frente familia={a.familia} rubro={a.rubro} lado={72} />}
        detalle={
          <>
            <span className="block text-base text-tinta">{a.descripcion}</span>
            {(f?.no || !!nombres.length) && (
              <span className="mt-0.5 block text-sm">
                {f?.no}
                {f?.no && !!nombres.length && ". "}
                {!!nombres.length && `También: ${nombres.slice(0, 3).map((n) => n.texto).join(", ")}`}
              </span>
            )}
          </>
        }
        acciones={
          <>
            {opera &&
              (herramienta ? (
                <BotonEnlace href={`/prestamos?articulo=${a.id}`} tono="principal" Icono={Wrench}>
                  Prestar
                </BotonEnlace>
              ) : (
                <BotonEnlace href={`/entregar?articulo=${a.id}`} tono="principal" Icono={PackageMinus}>
                  Entregar
                </BotonEnlace>
              ))}
            {puedo("conteos", "O") && (
              <BotonEnlace href={`/contar?articulo=${a.id}`} Icono={ClipboardCheck}>
                Contar
              </BotonEnlace>
            )}
            <Menu
              texto="Más"
              opciones={[
                ...(edita ? [{ texto: "Imprimir la etiqueta", Icono: Printer, ruta: `/etiquetas?articulos=${a.id}` }] : []),
                ...(opera ? [{ texto: "Cambiar de lugar", Icono: ArrowLeftRight, alElegir: () => setAbierta("mover") }] : []),
                ...(opera && seArma(a) ? [{ texto: "Anotar un armado", Icono: Hammer, alElegir: () => setAbierta("armar") }] : []),
                ...(edita && a.familia ? [{ texto: "Crear uno parecido", Icono: Copy, ruta: `/articulos/nuevo?como=${a.id}` }] : []),
                ...(puedo("articulos", "A") && !s ? [{ texto: "Unir con otro artículo", Icono: Combine, alElegir: () => setAbierta("unir") }] : []),
                ...(puedo("conteos", "O") && a.existencia > 0 ? [{ texto: "Dar de baja", Icono: PackageX, alElegir: () => setAbierta("baja"), peligro: true }] : []),
              ]}
            />
          </>
        }
      >
        <span className="font-mono text-[0.92em] tracking-[-0.04em]">{a.codigo}</span>
      </Titulo>

      {s && (
        <Aviso tono="activo" titulo="Tiene un código provisorio" accion={puedo("articulos", "P") ? { texto: "Ver la solicitud", ruta: `/solicitudes?ver=${s.id}` } : undefined} className="mb-5">
          Lo pidió {b.personas.de(s.pedidaPor).nombre} {hace(s.fecha, hoy)}. Se puede recibir y entregar igual; cuando se apruebe, el código cambia solo.
        </Aviso>
      )}
      {a.existencia < 0 && (
        <Aviso tono="mal" titulo="Salió más de lo que figuraba" accion={puedo("conteos", "O") ? { texto: "Contarlo ahora", ruta: `/contar?articulo=${a.id}` } : undefined} className="mb-5">
          Faltó cargar un ingreso o hubo un error al entregar. Contarlo lo deja en orden.
        </Aviso>
      )}

      {/* En el celular va primero lo que se mira más seguido. */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5 max-lg:contents">
          <Cuanto a={a} />
          {a.control === "s" && <Series a={a} elegida={consulta.get("serie") ?? undefined} />}
          {a.control === "l" && <Lotes a={a} />}
          <Panel
            className="max-lg:order-3"
            titulo="En el pañol"
            accion={
              edita && (
                <Boton tam="sm" tono="suave" onClick={() => setAbierta("editar")}>
                  Editar
                </Boton>
              )
            }
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              <Dato nombre="Se guarda en">
                <Enlace href={`/estantes/${a.ubicacionId[0]}?lugar=${a.ubicacionId}`} className="underline underline-offset-3">
                  {nombreUbicacion(b, a.ubicacionId)}
                </Enlace>
              </Dato>
              <Dato nombre="Se controla">
                <span className="first-letter:uppercase">{CONTROLES[a.control]}</span>, en {UNIDADES[a.unidad][1]}
              </Dato>
              {a.presentacion && (
                <Dato nombre="Viene en">
                  {a.presentacion.nombre} de {cant(a.presentacion.contenido, a.unidad)}
                </Dato>
              )}
              <Dato nombre="Avisa cuando quedan">{a.minimo ? `${cant(a.minimo, a.unidad)}${a.pedir ? `, y se piden ${cant(a.pedir, a.unidad)}` : ""}` : "No avisa"}</Dato>
              {a.proveedorId && <Dato nombre="Proveedor habitual">{b.proveedores.de(a.proveedorId).nombre}</Dato>}
              {f && (
                <Dato nombre="Familia">
                  <Enlace href={`/familias/${f.p}`} className="underline underline-offset-3">
                    {f.n}
                  </Enlace>
                </Dato>
              )}
            </dl>
            <div className="mt-5 flex items-center gap-3 border-t border-linea pt-4">
              <Qr id={a.id} lado={64} />
              <p className="text-sm text-piedra">El QR lleva un número interno que no cambia nunca, aunque algún día cambie el código.</p>
            </div>
          </Panel>
        </div>
        <div className="grid min-w-0 gap-5 max-lg:contents">
          {puedo("precios") && <Valor a={a} />}
          <Nombres a={a} />
        </div>
        <Historia a={a} />
      </div>
      {abierta === "mover" && <Mover a={a} onCerrar={cerrar} />}
      {abierta === "baja" && <Baja a={a} onCerrar={cerrar} />}
      {abierta === "editar" && <EditarDatos a={a} onCerrar={cerrar} />}
      {abierta === "unir" && <Unir a={a} onCerrar={cerrar} />}
      {abierta === "armar" && <Armar a={a} onCerrar={cerrar} />}
    </>
  );
}

function Cuanto({ a }: { a: Articulo }) {
  const { b } = useStock();
  const reservas = b.reservas.por("articuloId", a.id).filter((r) => r.estado === "activa" && r.cantidad > r.entregada);
  const esperados = b.renglonesNota.por("articuloId", a.id).filter((r) => faltaLlegar(r) > 0 && ["aprobada", "enviada", "recibida en parte"].includes(b.notas.de(r.notaId).estado));
  const enVale = b.renglonesVale.por("articuloId", a.id).filter((r) => valeVivo(b.vales.de(r.valeId)) && r.cantidad > r.entregada);
  const lugares = b.existencias.por("articuloId", a.id).filter((e) => e.cantidad !== 0);
  const prestados = b.prestamos.por("articuloId", a.id).filter((p) => !p.devuelto);
  const libre = disponible(b, a);
  const enlace = "font-medium underline underline-offset-3";
  const filas: { id: string; que: React.ReactNode; cuanto: number }[] = [
    ...reservas.map((r) => ({ id: r.id, que: <>Reservado para la <Enlace href={`/oc/${r.ocId}`} className={enlace}>OC {r.ocId}</Enlace></>, cuanto: r.cantidad - r.entregada })),
    ...prestados.map((p) => ({ id: p.id, que: <>Lo tiene {b.personas.de(p.personaId).nombre}, vuelve el {fechaCorta(p.vence)}</>, cuanto: p.cantidad })),
    ...enVale.map((r) => ({ id: r.id, que: <>Pedido en el <Enlace href={`/vales/${r.valeId}`} className={enlace}>vale {b.vales.de(r.valeId).numero}</Enlace>, para {nombreDestino(b, b.vales.de(r.valeId).destino)}</>, cuanto: r.cantidad - r.entregada })),
    ...esperados.map((r) => ({ id: r.id, que: <>En camino, <Enlace href={`/notas/${r.notaId}`} className={enlace}>N.P. {b.notas.de(r.notaId).numero}</Enlace> a {b.proveedores.de(b.notas.de(r.notaId).proveedorId).nombre}</>, cuanto: faltaLlegar(r) })),
  ];
  return (
    <Panel>
      <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
        <div>
          <p className="flex items-center gap-2.5 text-sm text-piedra">
            Existencia <EstadoArticulo a={a} />
          </p>
          <p className={cn("mt-1 text-4xl leading-none font-semibold tracking-[-0.03em] tabular-nums", a.existencia < 0 && "text-rojo")}>{cantidadLarga(a.existencia, a.unidad)}</p>
        </div>
        {(!!reservas.length || !!prestados.length) && <Medida nombre="Disponible" n={libre} u={a.unidad} />}
        {esperados.length > 1 && <Medida nombre="En camino" n={enCamino(b, a.id)} u={a.unidad} />}
      </div>
      {(lugares.length > 1 || (lugares.length === 1 && lugares[0].ubicacionId !== a.ubicacionId)) && (
        <p className="mt-4 text-[15px]">
          Está en {lugares.map((e, i) => <span key={e.id}>{i > 0 && (i === lugares.length - 1 ? " y " : ", ")}<span className="font-mono tracking-[-0.03em]">{e.ubicacionId}</span> ({cant(e.cantidad, a.unidad)})</span>)}.
        </p>
      )}
      {!!filas.length && (
        <ul className="mt-5 divide-y divide-linea border-t border-linea">
          {filas.map((x) => (
            <li key={x.id} className="flex items-baseline justify-between gap-4 py-2.5 text-[15px]">
              <span className="min-w-0">{x.que}</span>
              <Cantidad n={x.cuanto} u={a.unidad} className="font-medium" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
const Medida = ({ nombre, n, u }: { nombre: string; n: number; u: string }) => (
  <div>
    <p className="text-sm text-piedra">{nombre}</p>
    <p className="mt-0.5 text-xl font-semibold tracking-[-0.02em]">
      <Cantidad n={n} u={u} />
    </p>
  </div>
);

function Valor({ a }: { a: Articulo }) {
  const { b, hoy } = useStock();
  const repo = reposicion(b, a, hoy);
  return (
    <Panel titulo="Cuánto vale">
      {a.promedio == null ? (
        <p className="text-[15px] text-piedra">Todavía no entró con precio.</p>
      ) : (
        <dl className="grid gap-4">
          <Dato nombre="Valor del stock">
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums">{pesos(a.valor)}</span>
          </Dato>
          <Dato nombre={a.control === "s" ? "Costo promedio (cada uno tiene el suyo)" : "Costo promedio"}>{precio(a.promedio)}</Dato>
          {a.ultimoPrecio != null && (
            <Dato nombre="Último precio">
              {precio(a.ultimoPrecio)} {a.ultimaCompra && <span className="font-normal text-piedra">el {fechaLarga(a.ultimaCompra)}</span>}
            </Dato>
          )}
          {repo != null && (
            <Dato nombre="Reponerlo hoy">
              {precio(repo)}
              <span className="block text-sm font-normal text-piedra">El último precio en dólares, por la cotización de hoy.</span>
            </Dato>
          )}
        </dl>
      )}
      {(a.provisorio > 0 || a.deInicial > 0) && (
        <div className="mt-4 grid gap-1.5 border-t border-linea pt-3 text-sm text-piedra">
          {a.provisorio > 0 && <p>De eso, {pesos(a.provisorio)} todavía son de remitos sin factura. Se corrigen solos cuando llegue.</p>}
          {a.deInicial > 0 && <p>{a.provisorio > 0 ? "Y" : "De eso,"} {pesos(a.deInicial)} vienen del inventario del primer día, con un precio puesto a mano.</p>}
        </div>
      )}
    </Panel>
  );
}

function Nombres({ a }: { a: Articulo }) {
  const { b, puedo } = useStock();
  const { hacer, fallo, limpiar } = useHacer();
  const [texto, setTexto] = useState("");
  const nombres = b.alias.por("articuloId", a.id);
  const agregar = () => hacer("agregarNombre", { articuloId: a.id, texto }, { bien: "Nombre agregado", detalle: `Desde ahora «${texto.trim()}» lleva a ${a.codigo}.` }) && setTexto("");
  if (!nombres.length && !puedo("articulos", "O")) return null;
  return (
    <Panel titulo="Cómo lo llaman" className="max-lg:order-4">
      {nombres.length ? (
        <ul className="grid gap-2.5">
          {nombres.map((n) => (
            <li key={n.id} className="text-[15px] leading-snug">
              {n.texto}
              <span className="block text-sm text-piedra">{n.origen}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[15px] text-piedra">Cuando se reciba con el nombre de un proveedor, la app lo aprende.</p>
      )}
      {puedo("articulos", "O") && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            agregar();
          }}
        >
          <div className="flex gap-2">
            <Entrada
              aria-label="Otro nombre"
              placeholder="Agregar otro nombre"
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                limpiar();
              }}
            />
            <Boton type="submit" Icono={Plus} aria-label="Agregar el nombre" disabled={!texto.trim()} />
          </div>
          {fallo && <p className="mt-2 text-sm text-rojo">{fallo.mensaje}</p>}
        </form>
      )}
    </Panel>
  );
}

const ESTADO_SERIE: Record<Serie["estado"], { texto: string; tono: "ok" | "neutro" }> = { stock: { texto: "En el pañol", tono: "ok" }, entregada: { texto: "Entregada", tono: "neutro" }, baja: { texto: "Dada de baja", tono: "neutro" }, devuelta: { texto: "Volvió al proveedor", tono: "neutro" }, anulada: { texto: "Ingreso anulado", tono: "neutro" } };
function Series({ a, elegida }: { a: Articulo; elegida?: string }) {
  const { b, puedo } = useStock();
  const series = [...b.series.por("articuloId", a.id)].sort((x, y) => Number(y.id === elegida) - Number(x.id === elegida) || Number(y.estado === "stock") - Number(x.estado === "stock"));
  const prestada = (s: Serie) => b.prestamos.por("articuloId", a.id).find((p) => p.serieId === s.id && !p.devuelto);
  const donde = (s: Serie) => {
    const p = prestada(s);
    if (p) return `La tiene ${b.personas.de(p.personaId).nombre}`;
    return s.estado === "stock" ? `En ${s.ubicacionId ?? a.ubicacionId}` : s.destino ? nombreDestino(b, s.destino) : "";
  };
  return (
    <Panel titulo="Uno por uno" pegado>
      <Tabla
        filas={series}
        clave={(s) => s.id}
        vacio={<Vacio titulo="Todavía no entró ninguno">Al recibirlos se anota el número de serie de cada uno.</Vacio>}
        columnas={[
          { titulo: "Número de serie", movil: "titulo", valor: (s) => s.numero, celda: (s) => <Codigo className={cn(s.id === elegida && "rounded bg-naranja-claro px-1.5 py-0.5 text-naranja-texto")}>{s.numero}</Codigo> },
          { titulo: "Estado", movil: "extremo", valor: (s) => ESTADO_SERIE[s.estado].texto, celda: (s) => (prestada(s) ? <Estado tono="aviso">Prestada</Estado> : <Estado tono={ESTADO_SERIE[s.estado].tono}>{ESTADO_SERIE[s.estado].texto}</Estado>) },
          { titulo: "Dónde está", movil: "detalle", siHay: (s) => !!donde(s), valor: donde, celda: (s) => (s.destino?.tipo === "oc" && s.estado === "entregada" ? <Enlace href={`/oc/${s.destino.id}`} className="underline-offset-3 hover:underline">{donde(s)}</Enlace> : donde(s)) },
          ...(puedo("precios") ? [{ titulo: "Su costo", numero: true, valor: (s: Serie) => s.valor, planilla: (s: Serie) => s.valor / 100, celda: (s: Serie) => pesos(s.valor) }] : []),
        ]}
      />
    </Panel>
  );
}

function Lotes({ a }: { a: Articulo }) {
  const { b, hoy } = useStock();
  const lotes = b.lotes.por("articuloId", a.id).filter((l) => l.saldo > 0).sort((x, y) => x.vence.localeCompare(y.vence));
  return (
    <Panel titulo="Por lote" pegado>
      <Tabla
        filas={lotes}
        clave={(l) => l.id}
        vacio={<Vacio titulo="No queda ningún lote con saldo" />}
        columnas={[
          { titulo: "Lote", movil: "titulo", valor: (l) => l.numero, celda: (l) => <Codigo>{l.numero}</Codigo> },
          {
            titulo: "Vence",
            movil: "detalle",
            valor: (l) => l.vence,
            celda: (l) => {
              const faltan = diasEntre(dia(hoy), l.vence);
              return (
                <span className={cn(faltan < 0 ? "font-medium text-rojo" : faltan <= 45 && "font-medium text-ambar")}>
                  {faltan < 0 ? "Venció" : "Vence"} el {fechaLarga(l.vence)}
                </span>
              );
            },
          },
          { titulo: "Queda", movil: "extremo", numero: true, valor: (l) => l.saldo, celda: (l) => <Cantidad n={l.saldo} u={a.unidad} className="font-semibold" /> },
        ]}
      />
      {lotes.length > 1 && <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">Al entregar sale primero el que vence antes.</p>}
    </Panel>
  );
}

function Historia({ a }: { a: Articulo }) {
  const { b, puedo } = useStock();
  const precios = puedo("precios");
  const sucesos = historial(b, a.id).reverse();
  const sinAjustes = precios ? sucesos : sucesos.filter((s) => s.m);
  const que = (s: Suceso) => (s.ajustes ? "Ajuste de precio" : s.m!.tipo === "traslado" ? "Cambio de lugar" : NOMBRE_TIPO[s.m!.tipo]);
  const repartido = (s: Suceso) => {
    const { stock, destinos } = reparto(b, s.ajustes!);
    return [...(stock ? [`${pesos(stock)} al stock`] : []), ...destinos.map(([n, v]) => `${pesos(v)} a ${n.startsWith("OC") ? "la " : ""}${n}`)].join(" y ");
  };
  const conQue = (s: Suceso) => {
    if (s.ajustes) return <span>{s.ajustes[0].motivo}<span className="block text-sm text-piedra">{repartido(s)}</span></span>;
    const ruta = rutaRespaldo(b, s.m!);
    const texto = respaldo(b, s.m!) || (s.m!.personaId ? b.personas.de(s.m!.personaId).nombre : "");
    const quien = s.m!.personaId && s.m!.destino?.tipo !== "persona" ? b.personas.de(s.m!.personaId).nombre : "";
    return (
      <span>
        {ruta ? (
          <Enlace href={ruta} className="underline-offset-3 hover:underline">
            {texto}
          </Enlace>
        ) : (
          texto
        )}
        {quien && <span className="block text-sm text-piedra">Retiró {quien}</span>}
      </span>
    );
  };
  return (
    <Panel titulo="Su historia" pegado className="max-lg:order-2 lg:col-span-2">
      <Tabla
        filas={sinAjustes}
        clave={(s) => s.id}
        planilla={`historia ${a.codigo}`}
        vacio={<Vacio Icono={Truck} titulo="Todavía no tuvo movimientos">Cuando entre o salga, queda anotado acá.</Vacio>}
        columnas={[
          { titulo: "Fecha", movil: "no", className: "whitespace-nowrap", valor: (s) => s.fecha, planilla: (s) => fechaLarga(s.fecha), celda: (s) => <span title={`${fechaLarga(s.fecha)} ${hora(s.fecha)}`}>{fechaCorta(s.fecha)}</span> },
          {
            titulo: "Movimiento",
            movil: "titulo",
            valor: que,
            celda: (s) => (
              <span className={cn("font-medium md:font-normal", s.m && anulado(s.m) && "line-through decoration-piedra")}>
                {que(s)} <span className="font-normal text-piedra md:hidden">{fechaCorta(s.fecha)}</span>
              </span>
            ),
          },
          { titulo: "Comprobante o destino", movil: "detalle", planilla: (s) => (s.ajustes ? `${s.ajustes[0].motivo}: ${repartido(s)}` : respaldo(b, s.m!)), celda: conQue },
          { titulo: "Cantidad", movil: "extremo", numero: true, valor: (s) => s.cantidad, celda: (s) => (s.cantidad ? <span className={cn("font-medium whitespace-nowrap tabular-nums", s.cantidad > 0 && "text-verde")}>{conSigno(s.cantidad, a.unidad)}</span> : s.m?.tipo === "traslado" ? cant(s.m.cantidad, a.unidad) : null) },
          ...(precios ? [{ titulo: "Costo", siHay: (s: Suceso) => !!s.importe, numero: true, valor: (s: Suceso) => s.importe, planilla: (s: Suceso) => s.importe / 100, celda: (s: Suceso) => (s.importe ? <span className="whitespace-nowrap">{pesosConSigno(s.importe)}</span> : null) }] : []),
          { titulo: "Existencia", siHay: (s) => !s.ajustes, numero: true, valor: (s) => s.existencia, celda: (s) => <Cantidad n={s.existencia} u={a.unidad} /> },
          ...(precios ? [{ titulo: "Valor", movil: "no" as const, numero: true, valor: (s: Suceso) => s.valor, planilla: (s: Suceso) => s.valor / 100, celda: (s: Suceso) => <span className="whitespace-nowrap">{pesos(s.valor)}</span> }] : []),
        ]}
      />
      <Deshacer sucesos={sucesos} />
    </Panel>
  );
}

/** El último movimiento se puede anular desde acá, que es donde uno descubre el error. */
function Deshacer({ sucesos }: { sucesos: Suceso[] }) {
  const { b, yo, hoy } = useStock();
  const ultimo = sucesos.find((s) => s.m);
  const m = ultimo?.m;
  if (!m || !["entrega", "ingreso", "devolucion", "traslado"].includes(m.tipo) || anulado(m) || dia(m.fecha) !== dia(hoy)) return null;
  const otros = new Set(b.movimientos.por("grupo", m.grupo).map((x) => x.articuloId)).size - 1;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linea px-4 py-2.5 text-sm text-piedra md:px-5">
      <span>
        Lo último lo cargó {m.usuarioId === yo.id ? "tu usuario" : b.personas.de(m.usuarioId).nombre} a las {hora(m.fecha)}
        {otros > 0 && `, con ${plural(otros, "artículo más", "artículos más")}`}.
      </span>
      <BotonAnular grupo={m.grupo} que={m.tipo === "ingreso" ? "el ingreso" : m.tipo === "entrega" ? "la entrega" : m.tipo === "traslado" ? "el cambio de lugar" : "la devolución"} />
    </div>
  );
}

import { Check, Combine, Inbox, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { DatosDeFamilia, ElegirFamilia, Placa } from "@/components/stock/armador";
import { Existencia, Ficha } from "@/components/stock/articulo";
import { BuscarArticulo, muestraDe } from "@/components/stock/elegir";
import { Muestras, Regla } from "@/components/stock/regla";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Codigo, Estado, Panel, Pestanas, SinPermiso, Titulo, type Tono, Vacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Area, Campo } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { Tabla } from "@/components/ui/tabla";
import { type Familia, type Valor, armar, enBlanco, nombreLista, opciones } from "@/lib/catalogo";
import { type Fallo, useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, hace } from "@/lib/fechas";
import { cantidad as cant, plural } from "@/lib/formato";
import { contexto } from "@/lib/motor";
import { catalogoDe } from "@/lib/motor/base";
import { tituloSolicitud } from "@/lib/motor/hoy";
import { buscarCodigo, parecidos, puedeAprobar, quienAprueba } from "@/lib/motor/operaciones/articulos";
import { quienes } from "@/lib/motor/permisos";
import type { Articulo, Solicitud } from "@/lib/motor/tipos";

const TONO: Record<Solicitud["estado"], Tono> = { "para aprobar": "activo", aprobada: "ok", unida: "ok", rechazada: "mal" };
const EstadoSolicitud = ({ s }: { s: Solicitud }) => (
  <Estado tono={TONO[s.estado]}>
    <span className="first-letter:uppercase">{s.estado}</span>
  </Estado>
);

export default function Solicitudes() {
  const { b, hoy, puedo } = useStock();
  const { consulta } = useRuta();
  if (!puedo("articulos", "P")) return <SinPermiso quien={quienes(b, "articulos", "P")} />;
  const una = b.solicitudes.get(consulta.get("ver"));
  if (una) return <Una key={una.id} s={una} />;
  const pendientes = b.solicitudes.todas().filter((s) => s.estado === "para aprobar");
  const ver = consulta.get("lista") ?? "pendientes";
  const filas = ver === "pendientes" ? pendientes : b.solicitudes.todas().filter((s) => s.estado !== "para aprobar");
  return (
    <>
      <Titulo detalle="Lo que todavía no está en el catálogo. El material entra igual con un código provisorio; acá se le pone el definitivo.">Solicitudes</Titulo>
      <Pestanas
        campo="lista"
        actual={ver}
        opciones={[
          { id: "pendientes", nombre: "Para aprobar", cuantos: pendientes.length },
          { id: "resueltas", nombre: "Resueltas" },
        ]}
      />
      <Panel pegado>
        <Tabla
          filas={[...filas].reverse()}
          clave={(s) => s.id}
          ruta={(s) => `/solicitudes?ver=${s.id}`}
          vacio={
            <Vacio Icono={Inbox} titulo={ver === "pendientes" ? "No hay nada para aprobar" : "Todavía no se resolvió ninguna"}>
              Cuando alguien pida un artículo, un valor o una familia que no existe, aparece acá.
            </Vacio>
          }
          columnas={[
            {
              titulo: "Pedido",
              movil: "titulo",
              valor: (s) => s.numero,
              celda: (s) => (
                <>
                  <span className="font-medium">{tituloSolicitud(b, s)}</span>
                  <span className="block text-sm text-piedra">Solicitud {s.numero}</span>
                </>
              ),
            },
            { titulo: "Lo pidió", movil: "detalle", valor: (s) => b.personas.de(s.pedidaPor).nombre, celda: (s) => `${b.personas.de(s.pedidaPor).nombre}, ${hace(s.fecha, hoy)}` },
            { titulo: "Aprueba", movil: "detalle", valor: (s) => quienAprueba(s.grupo, s.tipo), celda: (s) => (s.estado === "para aprobar" ? <span className="text-piedra">Aprueba {quienAprueba(s.grupo, s.tipo)}</span> : s.resueltaPor ? <span className="text-piedra">Resolvió {b.personas.de(s.resueltaPor).nombre}</span> : null) },
            { titulo: "Estado", movil: "extremo", valor: (s) => s.estado, celda: (s) => <EstadoSolicitud s={s} /> },
          ]}
        />
      </Panel>
    </>
  );
}

function Una({ s }: { s: Solicitud }) {
  const { b, yo, hoy } = useStock();
  const { hacer, fallo } = useHacer();
  const [abierta, setAbierta] = useState<"unir" | "rechazar">();
  const pendiente = s.estado === "para aprobar";
  const mia = s.pedidaPor === yo.id;
  const puede = pendiente && !mia && puedeAprobar(contexto(b, yo.id, hoy), s.grupo, s.tipo);
  const a = b.articulos.get(s.articuloId);
  const familia: Familia | undefined = s.familiaNueva && { p: s.familiaNueva.id, n: s.familiaNueva.nombre, s: s.familiaNueva.tramos, u: s.familiaNueva.unidad, c: s.familiaNueva.control, no: s.familiaNueva.norma, rubro: catalogoDe(b).rubro(s.familiaNueva.rubroId)! };
  const aprobar = (mas: { familia?: string; valores?: Valor[] } = {}, bien = "Quedó aprobado", detalle?: string) => hacer("resolverSolicitud", { solicitudId: s.id, accion: "aprobar", ...mas }, { bien, detalle });
  const otros = (
    <>
      {a && (
        <Boton Icono={Combine} onClick={() => setAbierta("unir")}>
          Es uno que ya existe
        </Boton>
      )}
      <Boton tono="peligro" Icono={X} onClick={() => setAbierta("rechazar")}>
        Rechazar
      </Boton>
    </>
  );
  return (
    <>
      <Titulo atras={{ a: "/solicitudes", texto: "Solicitudes" }} detalle={`Solicitud ${s.numero}. La pidió ${b.personas.de(s.pedidaPor).nombre} ${hace(s.fecha, hoy)}.`}>
        {tituloSolicitud(b, s)}
      </Titulo>
      {!puede && (
        <div className="mb-5">
          {pendiente ? (
            <Aviso tono="activo" titulo={mia ? "La pediste vos, la aprueba otra persona" : `La aprueba ${quienAprueba(s.grupo, s.tipo)}`}>
              {mia && `Le toca a ${quienAprueba(s.grupo, s.tipo)}${quienAprueba(s.grupo, s.tipo) === "Dirección" ? "" : " o a Dirección"}. `}En la demo podés cambiar de puesto desde tu nombre, arriba.
            </Aviso>
          ) : (
            <Aviso tono={s.estado === "rechazada" ? "mal" : "ok"} titulo={s.estado === "unida" ? "Era uno que ya existía" : s.estado === "rechazada" ? "Se rechazó" : "Aprobada"} accion={a && s.estado !== "rechazada" ? { texto: "Ver el artículo", ruta: `/articulos/${a.unidoA ?? a.id}` } : familia ? { texto: "Ver la familia", ruta: `/familias/${familia.p}` } : undefined}>
              {s.resueltaPor && `La resolvió ${b.personas.de(s.resueltaPor).nombre}${s.resueltaEl ? ` el ${fechaCorta(s.resueltaEl)}` : ""}.`} {s.respuesta}
            </Aviso>
          )}
        </div>
      )}
      {s.tipo === "sin clasificar" && a && puede && <Clasificar s={s} a={a} fallo={fallo} otros={otros} onAprobar={(f, v, codigo) => aprobar({ familia: f, valores: v }, `Ahora es ${codigo}`, `${a.codigo} queda como otro nombre y la etiqueta sigue sirviendo.`)} onUnir={(id) => hacer("resolverSolicitud", { solicitudId: s.id, accion: "unir", unirA: id }, { bien: `Se unió a ${b.articulos.de(id).codigo}` })} />}
      {!(s.tipo === "sin clasificar" && puede) && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid min-w-0 gap-5">
            {s.tipo === "sin clasificar" && a && (
              <Panel titulo="Cómo se describió">
                <p className="text-lg">«{s.detalle}»</p>
              </Panel>
            )}
            {s.valorNuevo && s.familia && <ValorNuevo s={s} />}
            {familia && (
              <Panel titulo="Cómo se arma el código" pegado>
                <Regla f={familia} />
              </Panel>
            )}
            {s.rubroNuevo && (
              <Panel titulo={s.rubroNuevo.nombre}>
                <p className="text-[15px]">{s.rubroNuevo.detalle}</p>
                <p className="mt-2 text-sm text-piedra">{s.rubroNuevo.grupo === "D" ? "Va en la máquina: se carga al costo de cada OC." : "Se gasta trabajando: se reparte entre los sectores que lo usan."}</p>
              </Panel>
            )}
            {a && s.estado !== "rechazada" && <YaEntro a={a.estado === "unido" ? b.articulos.de(a.unidoA!) : a} />}
          </div>
          <div className="grid min-w-0 gap-5">
            {familia && (
              <>
                <Panel titulo="Tres códigos de muestra">
                  <Muestras f={familia} />
                  {s.detalle !== s.familiaNueva!.nombre && <p className="mt-4 text-[15px]">«{s.detalle}»</p>}
                </Panel>
              </>
            )}
            {fallo && (
              <Aviso tono="mal" accion={fallo.seguir}>
                {fallo.mensaje}
              </Aviso>
            )}
            {puede && (
              <>
                <Pie>
                  <Confirmar onClick={() => aprobar({}, s.familiaNueva ? `Se creó la familia ${s.familiaNueva.nombre}` : s.rubroNuevo ? `Se creó el rubro ${s.rubroNuevo.nombre}` : `«${s.valorNuevo?.texto}» ya está en la lista`, s.familiaNueva ? "Desde ahora se pueden crear artículos con ella." : undefined)}>
                    <Check size={20} aria-hidden /> Aprobar
                  </Confirmar>
                </Pie>
                <div className="flex flex-wrap gap-2">{otros}</div>
              </>
            )}
          </div>
        </div>
      )}
      {abierta === "unir" && a && <UnirA a={a} onCerrar={() => setAbierta(undefined)} onUnir={(id) => hacer("resolverSolicitud", { solicitudId: s.id, accion: "unir", unirA: id }, { bien: `Se unió a ${b.articulos.de(id).codigo}`, detalle: a.existencia ? `Pasaron ${cant(a.existencia, a.unidad)} con su costo.` : undefined })} fallo={fallo} />}
      {abierta === "rechazar" && <Rechazar onCerrar={() => setAbierta(undefined)} onRechazar={(respuesta) => hacer("resolverSolicitud", { solicitudId: s.id, accion: "rechazar", respuesta }, { bien: "Se rechazó la solicitud", detalle: "Quien la pidió ve el motivo." })} fallo={fallo} />}
    </>
  );
}

function YaEntro({ a }: { a: Articulo }) {
  return (
    <Panel titulo={a.existencia ? "Ya está en uso" : "Todavía no entró"}>
      <div className="flex items-center justify-between gap-4">
        <Ficha a={a} />
        <Existencia a={a} className="text-lg" />
      </div>
    </Panel>
  );
}

function ValorNuevo({ s }: { s: Solicitud }) {
  const { b } = useStock();
  const cat = catalogoDe(b);
  const f = cat.familia(s.familia!)!;
  const v = s.valorNuevo!;
  const i = f.s.findIndex((t) => t.o && nombreLista(f, t) === v.lista);
  const conEl = { ...f, s: f.s.map((t, k) => (k === i && !opciones(t).some((o) => o[0] === v.clave) ? { ...t, o: [...opciones(t), [v.clave, v.texto] as [string, string]] } : t)) };
  const usan = [...cat.familias.values()].filter((x) => x.s.some((t) => t.o && nombreLista(x, t) === v.lista)).length;
  return (
    <Panel titulo="Cómo quedaría">
      <Placa armado={armar(conEl, s.valores ?? enBlanco(f))} familia={f.p} />
      <p className="mt-4 text-[15px] leading-relaxed">
        Se suma <span className="font-medium">«{v.texto}»</span>, que en el código es <Codigo>{v.clave}</Codigo>, a la lista de «{f.s[i]?.l}». {usan > 1 ? `Esa lista la usan ${plural(usan, "familia", "familias")}: va a estar en todas.` : `Es una lista propia de ${f.n.toLowerCase()}.`}
      </p>
      <p className="mt-2 text-sm text-piedra">Ahora tiene: {opciones(f.s[i]).slice(0, 8).map((o) => o[1]).join(", ")}{opciones(f.s[i]).length > 8 && ` y ${opciones(f.s[i]).length - 8} más`}.</p>
    </Panel>
  );
}

/** Lo que alguien describió con sus palabras: acá se le busca la familia y se completan los datos. */
function Clasificar({ s, a, otros, fallo, onAprobar, onUnir }: { s: Solicitud; a: Articulo; otros: ReactNode; fallo: Fallo | null; onAprobar: (familia: string, valores: Valor[], codigo: string) => void; onUnir: (id: string) => void }) {
  const { b } = useStock();
  const [f, setF] = useState<Familia>();
  const [valores, setValores] = useState<Valor[]>([]);
  const armado = f && armar(f, valores);
  const existente = armado && !armado.falta ? buscarCodigo({ b }, armado.codigo) : undefined;
  const cerca = f && armado && !armado.falta && !existente ? parecidos({ b }, f.p, valores).slice(0, 4) : [];
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
      <Panel
        titulo={f ? f.n : "¿Qué familia es?"}
        accion={
          f && (
            <Boton tam="sm" tono="suave" onClick={() => setF(undefined)}>
              Cambiar
            </Boton>
          )
        }
      >
        {f ? (
          <DatosDeFamilia f={f} valores={valores} onCambio={setValores} />
        ) : (
          <ElegirFamilia
            texto={s.detalle}
            onElegir={(x, v) => {
              setF(x);
              setValores(v ?? enBlanco(x));
            }}
          />
        )}
      </Panel>
      <div className="grid min-w-0 gap-5 lg:sticky lg:top-22">
        {armado ? (
          <Placa armado={armado} familia={f.p} />
        ) : (
          <Panel titulo="Cómo se describió">
            <p className="text-lg">«{s.detalle}»</p>
          </Panel>
        )}
        <YaEntro a={a} />
        {existente && (
          <Aviso tono="ok" titulo={`${existente.codigo} ya existe`}>
            Hay {cant(existente.existencia, existente.unidad)} en {existente.ubicacionId}. En vez de aprobarlo de nuevo, se unen.
          </Aviso>
        )}
        {!!cerca.length && (
          <Panel titulo="Se diferencian en un solo dato" pegado>
            <ul className="divide-y divide-linea">
              {cerca.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <Ficha a={x} lado={38} />
                  <Existencia a={x} />
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {fallo && (
          <Aviso tono="mal" accion={fallo.seguir}>
            {fallo.mensaje}
          </Aviso>
        )}
        <Pie>
          {existente ? (
            <Confirmar onClick={() => onUnir(existente.id)}>Unirlo a {existente.codigo}</Confirmar>
          ) : (
            <Confirmar falta={!f ? "Elegí la familia" : armado!.falta ? `Falta «${armado!.falta}»` : ""} onClick={() => onAprobar(f!.p, valores, armado!.codigo)}>
              Aprobar como {armado?.codigo}
            </Confirmar>
          )}
        </Pie>
        <div className="flex flex-wrap gap-2">{otros}</div>
      </div>
    </div>
  );
}

function UnirA({ a, onCerrar, onUnir, fallo }: { a: Articulo; onCerrar: () => void; onUnir: (id: string) => unknown; fallo: Fallo | null }) {
  const { b } = useStock();
  const [con, setCon] = useState<Articulo>();
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Es uno que ya existe" detalle={`Lo que entró como ${a.codigo} pasa al artículo que elijas.`} pie={<Confirmar falta={con ? "" : "Elegí cuál es"} onClick={() => onUnir(con!.id) && onCerrar()}>Unir a {con?.codigo}</Confirmar>}>
      <div className="grid gap-5">
        {con ? (
          <div className="flex items-center justify-between gap-3">
            <Ficha a={con} ruta={false} />
            <Boton tam="sm" tono="suave" onClick={() => setCon(undefined)}>
              Cambiar
            </Boton>
          </div>
        ) : (
          <BuscarArticulo onElegir={(e) => setCon(e.articulo)} entre={b.articulos.todas().filter((x) => x.estado === "activo")} muestras={b.articulos.todas().filter((x) => x.estado === "activo" && x.grupo === a.grupo).slice(0, 3).map(muestraDe)} autoFocus />
        )}
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

function Rechazar({ onCerrar, onRechazar, fallo }: { onCerrar: () => void; onRechazar: (respuesta: string) => unknown; fallo: Fallo | null }) {
  const [respuesta, setRespuesta] = useState("");
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Rechazar la solicitud"
      pie={
        <>
          <Boton onClick={onCerrar}>Volver</Boton>
          <Boton tono="peligro" disabled={!respuesta.trim()} onClick={() => onRechazar(respuesta) && onCerrar()}>
            Rechazar
          </Boton>
        </>
      }
    >
      <div className="grid gap-4">
        <Campo nombre="Por qué" ayuda="Así quien la pidió sabe cómo seguir">
          {(id) => <Area id={id} rows={3} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} placeholder="Es el mismo que ya compramos, con otra marca" />}
        </Campo>
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

import { ChevronRight, CircleCheck, Plus } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Aviso, Codigo, Estado } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Busqueda, Campo, Entrada, Opciones, Selector } from "@/components/ui/campos";
import { type Armado, CONTROLES, type Familia, type Tramo, UNIDADES, type Valor, armar, enBlanco, opciones, plano, problemaDelNumero } from "@/lib/catalogo";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { leerNumero, plural } from "@/lib/formato";
import { catalogoDe } from "@/lib/motor/base";
import { adivinar } from "@/lib/motor/adivinar";
import { lugarSugerido } from "@/lib/motor/consultas";
import { buscarCodigo, parecidos, quienAprueba } from "@/lib/motor/operaciones/articulos";
import { NOMBRE_ROL } from "@/lib/motor/permisos";
import type { Articulo } from "@/lib/motor/tipos";
import { Existencia, Ficha } from "./articulo";
import { ElegirLugar } from "./elegir";
import { Figura, Frente } from "./figura";
import { Confirmar } from "./renglon-entrega";

const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
export const nombreOpcion = (s: Tramo, [clave, texto]: [string, string]) => mayuscula(texto) + (!clave && (s.ter || s.hb) ? ", lo habitual" : "");

/* ---------- el código, como se ve en el cajón ---------- */

/** Cada pedazo del código con el nombre de lo que dice. Lo que falta queda marcado. */
export function Placa({ armado, familia, onTramo, className }: { armado: Armado; familia?: string; /** al tocar un pedazo se va a su dato */ onTramo?: (i: number) => void; className?: string }) {
  return (
    <div className={cn("cajon flex items-center gap-4 rounded-lg px-4 py-4", className)}>
      <Figura familia={familia} lado={64} className="hidden min-[420px]:block" />
      <div className="etiqueta min-w-0 flex-1 px-3.5 py-3">
        <p className="flex flex-wrap items-start gap-y-2 font-mono text-[22px] leading-none font-semibold tracking-[-0.03em]" aria-label={armado.codigo}>
          {armado.tramos.map((t, n) => {
            const falta = t.texto.includes("?");
            const P = onTramo && t.i != null ? "button" : "span";
            return (
              <span key={n} className="flex items-start">
                {n > 0 && <span className="text-piedra">-</span>}
                <P type={P === "button" ? "button" : undefined} onClick={P === "button" ? () => onTramo!(t.i!) : undefined} className="flex flex-col items-start rounded-sm px-px text-left">
                  <span className={cn(falta && "text-naranja-texto")}>{t.texto}</span>
                  <span className={cn("mt-1.5 font-sans text-[11.5px] font-normal tracking-normal", falta ? "text-naranja-texto" : "text-piedra")}>{t.dato}</span>
                </P>
              </span>
            );
          })}
        </p>
        <p className="mt-3 text-[15px] leading-snug">{armado.descripcion}</p>
      </div>
    </div>
  );
}

/* ---------- la familia ---------- */

function BotonFamilia({ f, onClick, detalle }: { f: Familia; onClick: () => void; detalle?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-fondo">
      <Frente familia={f.p} rubro={f.rubro.id} lado={42} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-snug font-medium">{f.n}</span>
        <span className="block text-sm text-piedra">{detalle ?? `Por ejemplo ${armar(f).codigo}`}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-piedra" aria-hidden />
    </button>
  );
}

/** Encontrar la familia: por el nombre, por el rubro o por lo que dice un papel. */
export function ElegirFamilia({ onElegir, texto = "", grupo, nada }: { onElegir: (f: Familia, valores?: Valor[]) => void; /** cómo lo nombra el papel */ texto?: string; grupo?: "D" | "I"; nada?: ReactNode }) {
  const { b } = useStock();
  const cat = catalogoDe(b);
  const [q, setQ] = useState("");
  const [rubro, setRubro] = useState<string>();
  const conjeturas = useMemo(() => (texto ? adivinar(cat, texto) : []), [cat, texto]);
  const lista = q.trim() ? cat.buscar(q).filter((f) => !grupo || f.rubro.grupo === grupo) : rubro ? cat.rubro(rubro)!.familias : [];
  return (
    <div className="grid gap-4">
      {!!conjeturas.length && !q && !rubro && (
        <div>
          <p className="mb-2 text-[15px] font-medium">Por el nombre, parece</p>
          <ul className="divide-y divide-linea overflow-hidden rounded-xl border border-linea">
            {conjeturas.map((x) => (
              <li key={x.familia.p}>
                <BotonFamilia f={x.familia} onClick={() => onElegir(x.familia, x.valores)} detalle={<Codigo>{armar(x.familia, x.valores).codigo}</Codigo>} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <Busqueda valor={q} onCambio={setQ} placeholder={conjeturas.length ? "O buscar otra familia" : "Buscar la familia: tornillo, sello, cable"} />
      {!q.trim() && (
        <div className="grid gap-3">
          {(["D", "I"] as const)
            .filter((g) => !grupo || g === grupo)
            .map((g) => (
              <div key={g}>
                <p className="mb-1.5 text-sm text-piedra">{g === "D" ? "Va en la máquina" : "Se gasta trabajando"}</p>
                <div className="flex flex-wrap gap-1.5">
                  {cat.rubros
                    .filter((r) => r.grupo === g && r.familias.length)
                    .map((r) => (
                      <button key={r.id} type="button" aria-pressed={r.id === rubro} onClick={() => setRubro(r.id === rubro ? undefined : r.id)} className={cn("min-h-9 rounded-lg border px-3 py-1.5 text-left text-sm transition-colors", r.id === rubro ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-hoja hover:bg-fondo")}>
                        {r.nombre}
                      </button>
                    ))}
                </div>
              </div>
            ))}
        </div>
      )}
      {(q.trim() || rubro) && (
        <div className="overflow-hidden rounded-xl border border-linea">
          {lista.length ? (
            <ul className="max-h-[26rem] divide-y divide-linea overflow-y-auto">
              {lista.map((f) => (
                <li key={f.p}>
                  <BotonFamilia f={f} onClick={() => onElegir(f)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-4 text-[15px] text-piedra">Ninguna familia se llama así. Probá con otra palabra o elegí un rubro.</p>
          )}
        </div>
      )}
      {nada}
    </div>
  );
}

/* ---------- los datos ---------- */

export interface ValorNuevo {
  dato: string;
  clave: string;
  texto: string;
}
const OTRO = "otro valor";
const claveSugerida = (t: string) => plano(t).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);

function DatoNumero({ s, valor, onCambio, id }: { s: Tramo; valor: Valor; onCambio: (v: Valor) => void; id: string }) {
  const [texto, setTexto] = useState<string | null>(null);
  const unidad = s.u && !s.u.startsWith("<") ? s.u : "";
  return (
    <div className="flex h-11 w-full max-w-44 items-center rounded-lg border border-linea-fuerte bg-hoja pr-3 focus-within:border-tinta">
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={texto ?? String(valor).replace(".", ",")}
        placeholder={String(s.x ?? "").replace(".", ",")}
        onChange={(e) => {
          setTexto(e.target.value);
          onCambio(leerNumero(e.target.value) ?? "");
        }}
        onBlur={() => setTexto(null)}
        className="h-full w-full min-w-0 rounded-lg bg-transparent px-3 text-base tabular-nums outline-none placeholder:text-tenue"
      />
      {unidad && <span className="text-sm text-piedra">{unidad}</span>}
    </div>
  );
}

/** Los datos que pide la familia, cada uno con la forma que le toca. */
export function DatosDeFamilia({ f, valores, onCambio, nuevo, onNuevo, prefijoId = "dato" }: { f: Familia; valores: Valor[]; onCambio: (v: Valor[]) => void; nuevo?: ValorNuevo; /** si se puede pedir un valor que no está */ onNuevo?: (n: ValorNuevo | undefined) => void; prefijoId?: string }) {
  const [pidiendo, setPidiendo] = useState<string>();
  const iMat = f.s.findIndex((s) => s.mat);
  const especial = iMat >= 0 && !!valores[iMat];
  const poner = (i: number, v: Valor) => onCambio(valores.map((x, k) => (k === i ? v : x)));
  const elegirDe = (s: Tramo, i: number, v: string) => {
    setPidiendo(v === OTRO ? s.l : pidiendo === s.l ? undefined : pidiendo);
    if (v !== OTRO) poner(i, v);
  };
  return (
    <div className="grid gap-5">
      {f.s.map((s, i) => {
        if (s.ter && especial) return null;
        const id = `${prefijoId}-${i}`;
        const lista = opciones(s);
        const cortas = lista.length <= 6 && lista.every((o) => o[1].length <= 22);
        const mio = nuevo?.dato === s.l ? nuevo : undefined;
        const elegido = lista.some((o) => o[0] === valores[i]);
        const puedePedir = !!onNuevo && !nuevo;
        return (
          <div key={s.l} id={`${id}-caja`} className="scroll-mt-24">
            {mio ? (
              <>
                <p className="mb-1.5 text-[15px] font-medium">{s.l}</p>
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-naranja/60 bg-naranja-claro/50 px-3.5 py-2.5">
                  <span className="font-medium">{mio.texto}</span>
                  <Codigo className="text-piedra">{mio.clave}</Codigo>
                  <Estado tono="activo">Valor nuevo</Estado>
                  <button
                    type="button"
                    onClick={() => {
                      onNuevo?.(undefined);
                      poner(i, "");
                    }}
                    className="ml-auto text-sm underline underline-offset-3"
                  >
                    Sacarlo
                  </button>
                </div>
              </>
            ) : s.o && cortas ? (
              <>
                <p className="mb-1.5 text-[15px] font-medium">{s.l}</p>
                <Opciones
                  nombre={s.l}
                  valor={pidiendo === s.l ? OTRO : elegido ? String(valores[i]) : undefined}
                  onCambio={(v) => elegirDe(s, i, v)}
                  opciones={[...lista.map((o) => ({ id: o[0], nombre: nombreOpcion(s, o) as ReactNode })), ...(puedePedir ? [{ id: OTRO, nombre: <span className="font-normal opacity-75">Otro</span> }] : [])]}
                />
              </>
            ) : s.o ? (
              <Campo nombre={s.l}>
                {(k) => (
                  <Selector id={k} value={pidiendo === s.l ? OTRO : elegido ? String(valores[i]) : "?"} onChange={(e) => elegirDe(s, i, e.target.value)} className="max-w-sm">
                    {!elegido && (
                      <option value="?" disabled>
                        Elegir
                      </option>
                    )}
                    {lista.map((o) => (
                      <option key={o[0]} value={o[0]}>
                        {nombreOpcion(s, o)}
                      </option>
                    ))}
                    {puedePedir && <option value={OTRO}>Otro, que no está en la lista</option>}
                  </Selector>
                )}
              </Campo>
            ) : s.t ? (
              <Campo nombre={s.l} ayuda={s.x ? `Tal como está escrito en la pieza, por ejemplo ${s.x}.` : undefined}>
                {(k) => <Entrada id={k} value={String(valores[i] ?? "")} onChange={(e) => poner(i, e.target.value)} className="max-w-sm font-mono" autoCapitalize="characters" autoComplete="off" />}
              </Campo>
            ) : (
              <Campo nombre={s.l} error={problemaDelNumero(s, valores[i] ?? "")}>
                {(k) => <DatoNumero id={k} s={s} valor={valores[i] ?? ""} onCambio={(v) => poner(i, v)} />}
              </Campo>
            )}
            {pidiendo === s.l && !mio && (
              <PedirValor
                s={s}
                onCancelar={() => setPidiendo(undefined)}
                onListo={(n) => {
                  onNuevo?.(n);
                  poner(i, n.clave);
                  setPidiendo(undefined);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Un valor que no está en la lista. Se pide, y mientras tanto el material entra igual. */
function PedirValor({ s, onListo, onCancelar }: { s: Tramo; onListo: (n: ValorNuevo) => void; onCancelar: () => void }) {
  const [texto, setTexto] = useState("");
  const [clave, setClave] = useState<string>();
  const letras = clave ?? claveSugerida(texto);
  const lista = opciones(s);
  const ya = lista.find((o) => o[0] === letras || (texto.trim() && plano(o[1]) === plano(texto.trim())));
  return (
    <div className="mt-3 grid gap-4 rounded-xl border border-linea-fuerte p-4">
      <p className="font-medium">Un valor nuevo para «{s.l}»</p>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <Campo nombre="Cómo se llama">{(id) => <Entrada id={id} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={lista.find((o) => o[0])?.[1]} autoFocus />}</Campo>
        <Campo nombre="En el código">{(id) => <Entrada id={id} value={letras} onChange={(e) => setClave(plano(e.target.value).toUpperCase().replace(/[^A-Z0-9]/g, ""))} className="font-mono" maxLength={8} />}</Campo>
      </div>
      {ya && letras && <p className="text-[15px] text-rojo">«{ya[1]}» ya está en la lista, como {ya[0] || "lo habitual"}.</p>}
      <div className="flex flex-wrap gap-2">
        <Boton tono="tinta" Icono={Plus} disabled={!texto.trim() || !letras || !!ya} onClick={() => onListo({ dato: s.l, clave: letras, texto: texto.trim() })}>
          Usar este valor
        </Boton>
        <Boton tono="suave" onClick={onCancelar}>
          Cancelar
        </Boton>
      </div>
    </div>
  );
}

/* ---------- todo junto ---------- */

export interface Creado {
  articuloId: string;
  codigo: string;
  unidad: string;
  provisorio: boolean;
}
interface Arranque {
  familia?: string;
  valores?: Valor[];
  texto?: string;
  proveedorId?: string;
  /** dónde se va a guardar, si ya se eligió */
  lugar?: string;
  onListo: (r: Creado) => void;
  /** qué hacer si resulta que ya existía */
  onUsar?: (a: Articulo) => void;
}

/** El estado de un artículo que se está armando. Lo usan la pantalla de crear y la de recibir. */
export function useArmador({ familia, valores: iniciales, texto, proveedorId, lugar: lugarInicial, onListo, onUsar }: Arranque) {
  const { b, yo } = useStock();
  const { hacer, fallo, limpiar } = useHacer();
  const cat = catalogoDe(b);
  const [prefijo, setPrefijo] = useState(familia);
  const f = prefijo ? cat.familia(prefijo) : undefined;
  const [valores, setValores] = useState<Valor[]>(() => iniciales ?? (f ? enBlanco(f) : []));
  const [nuevo, setNuevo] = useState<ValorNuevo>();
  const [lugar, setLugar] = useState(lugarInicial);
  const [minimo, setMinimo] = useState("");
  const [pedir, setPedir] = useState("");
  const [caja, setCaja] = useState("");
  const [contenido, setContenido] = useState("");
  const [proveedor, setProveedor] = useState(proveedorId ?? "");

  const completa = f && nuevo ? { ...f, s: f.s.map((s) => (s.l === nuevo.dato ? { ...s, o: [...opciones(s), [nuevo.clave, nuevo.texto] as [string, string]] } : s)) } : f;
  const armado = completa && armar(completa, valores);
  const existente = armado && !armado.falta && !nuevo ? buscarCodigo({ b }, armado.codigo) : undefined;
  const cerca = f && armado && !armado.falta && !existente ? parecidos({ b }, f.p, valores).sort((x, y) => y.existencia - x.existencia) : [];
  const ubicacionId = lugar ?? (f ? lugarSugerido(b, f.p, f.rubro.id) : "");
  const problema = f?.s.map((s, i) => problemaDelNumero(s, valores[i] ?? "")).find((x) => x);
  const falta = !f ? "Elegí la familia" : armado!.falta ? (problema ? `Revisá «${armado!.falta}»` : `Falta «${armado!.falta}»`) : "";

  const elegir = (x: Familia | undefined, v?: Valor[]) => {
    setPrefijo(x?.p);
    setValores(v ?? (x ? enBlanco(x) : []));
    setNuevo(undefined);
    setLugar(lugarInicial);
    limpiar();
  };
  const crear = () => {
    if (!f || !armado) return;
    const datos = {
      ubicacionId,
      minimo: leerNumero(minimo) ?? 0,
      pedir: leerNumero(pedir) ?? 0,
      proveedorId: proveedor || undefined,
      presentacion: caja.trim() && leerNumero(contenido) ? { nombre: caja.trim(), contenido: leerNumero(contenido)! } : undefined,
    };
    if (nuevo) {
      const r = hacer("solicitar", { tipo: "valor", familia: f.p, valores, dato: nuevo.dato, clave: nuevo.clave, texto: nuevo.texto, ...datos }, { bien: (x) => `Quedó como ${x.codigo}`, detalle: `Ya se puede usar. ${NOMBRE_ROL[quienAprueba(b, { grupo: f.rubro.grupo, pedidaPor: yo.id })]} aprueba «${nuevo.texto}» y el código pasa a ser ${armado.codigo}.` });
      if (r?.articuloId) onListo({ articuloId: r.articuloId, codigo: r.codigo!, unidad: f.u, provisorio: true });
      return;
    }
    const r = hacer("crearArticulo", { familia: f.p, valores, ...datos }, { bien: (x) => `Se creó ${x.codigo}`, detalle: "Se puede recibir, reservar y pedir desde ahora." });
    if (r) onListo({ articuloId: r.articuloId, codigo: r.codigo, unidad: f.u, provisorio: false });
  };
  return { b, yo, f, valores, setValores, nuevo, setNuevo, armado, existente, cerca, ubicacionId, setLugar, minimo, setMinimo, pedir, setPedir, caja, setCaja, contenido, setContenido, proveedor, setProveedor, texto, elegir, crear, falta, fallo, onUsar };
}
type Armador = ReturnType<typeof useArmador>;

export function BotonCrear({ de }: { de: Armador }) {
  if (de.existente && de.onUsar)
    return (
      <Boton tono="principal" tam="lg" className="w-full" onClick={() => de.onUsar!(de.existente!)}>
        Usar el que ya existe
      </Boton>
    );
  return (
    <Confirmar falta={de.existente ? "Ese código ya existe" : de.falta} onClick={de.crear}>
      {de.nuevo ? "Pedir el valor y usarlo ya" : `Crear ${de.armado?.codigo}`}
    </Confirmar>
  );
}

/** Avisa si ya está, o muestra los que se diferencian en un solo dato. */
export function Repetidos({ de }: { de: Armador }) {
  const { existente, cerca, onUsar } = de;
  const cuanto = (a: Articulo) => (
    <span className="shrink-0 text-right text-[15px]">
      <Existencia a={a} />
      <span className="block font-mono text-[13px] text-piedra">{a.ubicacionId}</span>
    </span>
  );
  if (existente)
    return (
      <div className="rounded-xl border border-verde/40 bg-verde-claro/60 p-4">
        <p className="mb-3 flex items-center gap-2 font-medium text-verde">
          <CircleCheck size={19} aria-hidden /> Ya existe, no hace falta crearlo
        </p>
        <div className="flex items-center justify-between gap-3">
          <Ficha a={existente} ruta={onUsar ? false : undefined} />
          {cuanto(existente)}
        </div>
      </div>
    );
  if (!cerca.length) return null;
  return (
    <div>
      <p className="mb-2 text-[15px] font-medium">
        {cerca.length === 1 ? "Hay uno parecido" : `Hay ${plural(cerca.length, "parecido", "parecidos")}`} <span className="font-normal text-piedra">y cambia un solo dato. ¿No será {cerca.length === 1 ? "ese" : "uno de esos"}?</span>
      </p>
      <ul className="divide-y divide-linea rounded-xl border border-linea">
        {cerca.slice(0, 4).map((a) => (
          <li key={a.id}>
            {onUsar ? (
              <button type="button" onClick={() => onUsar(a)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-fondo">
                <Ficha a={a} ruta={false} lado={38} />
                {cuanto(a)}
              </button>
            ) : (
              <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                <Ficha a={a} lado={38} />
                {cuanto(a)}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Dónde se guarda y, si se sabe, cuándo y a quién pedirlo. */
export function DatosDePanol({ de }: { de: Armador }) {
  const u = de.f ? UNIDADES[de.f.u][1] : "";
  return (
    <div className="grid gap-5">
      <ElegirLugar valor={de.ubicacionId} onCambio={de.setLugar} />
      <details className="group">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded text-[15px] font-medium [&::-webkit-details-marker]:hidden">
          <ChevronRight size={17} className="transition-transform group-open:rotate-90" aria-hidden /> Cuándo y a quién pedirlo <span className="font-normal text-piedra">(se puede después)</span>
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo nombre="Avisar cuando queden" ayuda={u}>{(id) => <Entrada id={id} inputMode="decimal" value={de.minimo} onChange={(e) => de.setMinimo(e.target.value)} placeholder="0" />}</Campo>
          <Campo nombre="Pedir de a" ayuda={u}>{(id) => <Entrada id={id} inputMode="decimal" value={de.pedir} onChange={(e) => de.setPedir(e.target.value)} placeholder="0" />}</Campo>
          <Campo nombre="Viene en" ayuda="Caja, bolsa, rollo">{(id) => <Entrada id={id} value={de.caja} onChange={(e) => de.setCaja(e.target.value)} placeholder="caja" />}</Campo>
          <Campo nombre="Que trae" ayuda={u}>{(id) => <Entrada id={id} inputMode="decimal" value={de.contenido} onChange={(e) => de.setContenido(e.target.value)} placeholder="100" />}</Campo>
          <Campo nombre="Proveedor habitual" className="sm:col-span-2">
            {(id) => (
              <Selector id={id} value={de.proveedor} onChange={(e) => de.setProveedor(e.target.value)}>
                <option value="">Ninguno en especial</option>
                {de.b.proveedores.todas().map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
        </div>
      </details>
    </div>
  );
}

/** Cómo se cuenta y se controla la familia, en una línea. */
export const comoSeControla = (f: Familia) => `Se cuenta en ${UNIDADES[f.u][1]} y se controla ${CONTROLES[f.c]}.`;

export function FallaArmador({ de }: { de: Armador }) {
  return (
    de.fallo && (
      <Aviso tono="mal" accion={de.fallo.seguir}>
        {de.fallo.mensaje}
      </Aviso>
    )
  );
}

import { ArrowDown, ArrowUp, Hash, List, Plus, Trash2, Type } from "lucide-react";
import { Placa } from "@/components/stock/armador";
import { Muestras } from "@/components/stock/regla";
import { Confirmar, Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Codigo, Panel, SinPermiso, Titulo } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Casilla, Entrada, Opciones, Selector } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { type Control, type Familia, type Tramo, UNIDADES, armar, opciones, plano } from "@/lib/catalogo";
import { useBorrador } from "@/lib/estado/borrador";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { leerNumero } from "@/lib/formato";
import { catalogoDe } from "@/lib/motor/base";
import { problemaDeFamilia, quienAprueba } from "@/lib/motor/operaciones/articulos";
import { NOMBRE_ROL, quienes } from "@/lib/motor/permisos";
import { DATOS_COMUNES, comoSeEscribe, prefijoSugerido } from "@/lib/motor/proponer";
import type { FamiliaNueva } from "@/lib/motor/tipos";

interface Dato {
  id: string;
  tramo: Tramo;
  /** lo creó quien propone; los del catálogo ya vienen con su formato */
  propio?: boolean;
}
interface Propuesta {
  nombre: string;
  rubroId: string;
  norma: string;
  /** vacío: el que sugiere la app */
  prefijo: string;
  datos: Dato[];
  unidad: string;
  control: Control;
  motivo: string;
}
const VACIA: Propuesta = { nombre: "", rubroId: "", norma: "", prefijo: "", datos: [], unidad: "u", control: "q", motivo: "" };
const MAXIMO = 5;
const COMO_SE_CONTROLA: { id: Control; nombre: string; detalle: string }[] = [
  { id: "q", nombre: "Por cantidad", detalle: "Sale lo que se cuenta" },
  { id: "b", nombre: "Por bolsa cerrada", detalle: "Sale la bolsa o la caja entera" },
  { id: "s", nombre: "Con número de serie", detalle: "Cada uno tiene su historia y su costo" },
  { id: "l", nombre: "Por lote", detalle: "Vence, y sale primero lo más viejo" },
  { id: "e", nombre: "Envase retornable", detalle: "El tubo vacío vuelve al proveedor" },
  { id: "p", nombre: "Se presta", detalle: "Sale a nombre de alguien y vuelve" },
];
const letras = (t: string) => plano(t).toUpperCase().replace(/[^A-Z0-9]/g, "");

export default function FamiliaNuevaPantalla() {
  const { b, yo, puedo } = useStock();
  const { hacer, fallo } = useHacer();
  const [x, setX, borrar] = useBorrador<Propuesta>("familia-nueva", VACIA);
  if (!puedo("familias", "P")) return <SinPermiso quien={quienes(b, "familias", "P")} />;
  const cat = catalogoDe(b);
  const poner = (c: Partial<Propuesta>) => setX({ ...x, ...c });
  const rubro = cat.rubro(x.rubroId);
  const pedidos = b.solicitudes.todas().flatMap((s) => (s.estado === "para aprobar" && s.familiaNueva ? [s.familiaNueva.id] : []));
  const sugerido = rubro && x.nombre.trim() ? prefijoSugerido(cat, x.nombre, x.rubroId, pedidos) : "";
  const prefijo = x.prefijo || sugerido;
  const tramos = x.datos.map((d) => ({ ...d.tramo, o: Array.isArray(d.tramo.o) ? d.tramo.o.filter((o) => o[0] && o[1].trim()) : d.tramo.o }));
  const familia: FamiliaNueva = { id: prefijo, nombre: x.nombre.trim(), rubroId: x.rubroId, unidad: x.unidad, control: x.control, norma: x.norma.trim() || undefined, tramos };
  const muestra: Familia = { p: prefijo || "?", n: x.nombre.trim() || "Nombre de la familia", s: tramos.filter((t) => !Array.isArray(t.o) || t.o.length), u: x.unidad, c: x.control, rubro: rubro ?? cat.rubros[0] };
  const falta = !x.nombre.trim() ? "Falta el nombre" : !rubro ? "Falta elegir el rubro" : (problemaDeFamilia({ b }, familia) ?? "");
  const parecidas = x.nombre.trim().length > 3 ? cat.buscar(x.nombre).slice(0, 3) : [];
  const cambiar = (i: number, t: Partial<Tramo>) => poner({ datos: x.datos.map((d, k) => (k === i ? { ...d, tramo: { ...d.tramo, ...t } } : d)) });
  const mover = (i: number, a: number) => {
    const l = [...x.datos];
    l.splice(a, 0, ...l.splice(i, 1));
    poner({ datos: l });
  };
  const sumar = (tramo: Tramo, propio?: boolean) => poner({ datos: [...x.datos, { id: `${tramo.l}${x.datos.reduce((n, d) => Math.max(n, Number(/\d+$/.exec(d.id)?.[0] ?? 0)), 0) + 1}`, tramo, propio }] });
  const lleno = x.datos.length >= MAXIMO;
  const mandar = () => {
    const r = hacer("solicitar", { tipo: "familia", familia, detalle: x.motivo.trim() || x.nombre.trim() }, { bien: (s) => `Solicitud ${s.numero} enviada`, detalle: `La tiene que aprobar ${NOMBRE_ROL[quienAprueba(b, { grupo: rubro!.grupo, pedidaPor: yo.id })]}.`, ruta: (s) => `/solicitudes?ver=${s.solicitudId}` });
    if (r) borrar();
  };
  return (
    <>
      <Titulo atras={{ a: "/familias", texto: "Familias" }} detalle="Se dice qué datos la distinguen y la app escribe el código igual que en las demás. Antes de usarse la aprueba otra persona.">
        Proponer una familia
      </Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid min-w-0 gap-5">
          <Panel titulo="Qué es">
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo nombre="Nombre" ayuda="En singular, como lo dirías en el taller" className="sm:col-span-2">
                {(id) => <Entrada id={id} value={x.nombre} onChange={(e) => poner({ nombre: e.target.value })} placeholder="Regulador de gas con caudalímetro" />}
              </Campo>
              <Campo nombre="Rubro">
                {(id) => (
                  <Selector id={id} value={x.rubroId} onChange={(e) => poner({ rubroId: e.target.value })}>
                    <option value="" disabled>
                      Elegir el rubro
                    </option>
                    {(["D", "I"] as const).map((g) => (
                      <optgroup key={g} label={g === "D" ? "Van en la máquina" : "Se gastan trabajando"}>
                        {cat.rubros
                          .filter((r) => r.grupo === g)
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.nombre}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </Selector>
                )}
              </Campo>
              <Campo nombre="Norma, si tiene">{(id) => <Entrada id={id} value={x.norma} onChange={(e) => poner({ norma: e.target.value })} placeholder="DIN 912" />}</Campo>
            </div>
            {!!parecidas.length && (
              <div className="mt-5 rounded-lg bg-fondo px-4 py-3 text-[15px]">
                <p className="font-medium">¿No será una de estas?</p>
                <ul className="mt-1.5 grid gap-1">
                  {parecidas.map((f) => (
                    <li key={f.p}>
                      <Enlace href={`/familias/${f.p}`} className="underline underline-offset-3">
                        {f.n}
                      </Enlace>{" "}
                      <Codigo className="text-sm text-piedra">{armar(f).codigo}</Codigo>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>

          <Panel titulo="Qué la distingue" accion={<span className="text-sm text-piedra">{x.datos.length} de {MAXIMO}</span>}>
            <p className="mb-4 max-w-[60ch] text-[15px] text-piedra">Los datos que hacen que dos piezas de esta familia no sean la misma. Van al código en este orden.</p>
            {!!x.datos.length && (
              <ol className="mb-5 grid gap-3">
                {x.datos.map((d, i) => (
                  <li key={d.id} className="rounded-xl border border-linea p-4">
                    <div className="flex items-start justify-between gap-2">
                      {d.propio ? <Entrada aria-label="Nombre del dato" value={d.tramo.l} onChange={(e) => cambiar(i, { l: e.target.value })} className="max-w-60" /> : <p className="pt-1.5 font-medium">{d.tramo.l}</p>}
                      <span className="flex shrink-0">
                        <Boton tam="sm" tono="suave" Icono={ArrowUp} aria-label={`Subir ${d.tramo.l}`} disabled={!i} onClick={() => mover(i, i - 1)} />
                        <Boton tam="sm" tono="suave" Icono={ArrowDown} aria-label={`Bajar ${d.tramo.l}`} disabled={i === x.datos.length - 1} onClick={() => mover(i, i + 1)} />
                        <Boton tam="sm" tono="suave" Icono={Trash2} aria-label={`Sacar ${d.tramo.l}`} onClick={() => poner({ datos: x.datos.filter((_, k) => k !== i) })} />
                      </span>
                    </div>
                    <EditarDato d={d} onCambio={(t) => cambiar(i, t)} />
                  </li>
                ))}
              </ol>
            )}
            {lleno ? (
              <p className="text-[15px] text-piedra">Con cinco datos alcanza para distinguir cualquier pieza. Para poner otro hay que sacar uno.</p>
            ) : (
              <>
                <p className="mb-2 text-[15px] font-medium">Agregar un dato que ya usa el catálogo</p>
                <div className="flex flex-wrap gap-1.5">
                  {DATOS_COMUNES.filter((d) => !x.datos.some((y) => y.tramo.l === d.tramo.l)).map((d) => (
                    <button key={d.id} type="button" onClick={() => sumar({ ...d.tramo })} className="min-h-9 rounded-lg border border-linea-fuerte bg-hoja px-3 py-1.5 text-sm hover:bg-fondo">
                      {d.nombre}
                    </button>
                  ))}
                </div>
                <p className="mt-5 mb-2 text-[15px] font-medium">O uno nuevo</p>
                <div className="flex flex-wrap gap-2">
                  <Boton Icono={Hash} onClick={() => sumar({ l: "Medida", p: 3, x: 10, u: "mm" }, true)}>
                    Un número
                  </Boton>
                  <Boton Icono={List} onClick={() => sumar({ l: "Tipo", o: [["", ""], ["", ""]] }, true)}>
                    Una lista
                  </Boton>
                  <Boton Icono={Type} onClick={() => sumar({ l: "Modelo", t: 1, x: "AB-120" }, true)}>
                    Un texto de la pieza
                  </Boton>
                </div>
              </>
            )}
          </Panel>

          <Panel titulo="Cómo se cuenta y se controla">
            <div className="grid gap-5">
              <div>
                <p className="mb-1.5 text-[15px] font-medium">Se cuenta en</p>
                <Opciones nombre="Se cuenta en" valor={x.unidad} onCambio={(unidad) => poner({ unidad })} opciones={Object.entries(UNIDADES).map(([id, n]) => ({ id, nombre: n[1] }))} />
              </div>
              <div>
                <p className="mb-1.5 text-[15px] font-medium">Se controla</p>
                <Opciones nombre="Se controla" valor={x.control} onCambio={(control) => poner({ control })} opciones={COMO_SE_CONTROLA} className="grid sm:grid-cols-2" />
              </div>
              <Campo nombre="Para qué hace falta" ayuda="Lo lee quien aprueba">
                {(id) => <Entrada id={id} value={x.motivo} onChange={(e) => poner({ motivo: e.target.value })} placeholder="Compramos dos para las soldadoras nuevas" />}
              </Campo>
            </div>
          </Panel>
        </div>

        <div className="grid min-w-0 gap-5 lg:sticky lg:top-22">
          <Placa armado={armar(muestra)} />
          <Panel>
            <Campo nombre="Prefijo" ayuda={x.prefijo ? undefined : sugerido ? "Lo sugiere la app: está libre y se parece a los de su rubro." : "La app lo sugiere cuando pongas el nombre y el rubro."}>
              {(id) => <Entrada id={id} value={prefijo} onChange={(e) => poner({ prefijo: plano(e.target.value).toUpperCase().replace(/[^A-Z-]/g, "") })} className="font-mono" maxLength={11} />}
            </Campo>
            {!falta && (
              <div className="mt-5">
                <p className="mb-2 text-[15px] font-medium">Tres códigos de muestra</p>
                <Muestras f={muestra} />
              </div>
            )}
          </Panel>
          {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
          {falta && !!x.nombre.trim() && !!rubro && !!x.datos.length && <Aviso tono="aviso">{falta}</Aviso>}
          <Pie>
            <Confirmar falta={falta && (falta.length > 34 ? "Falta completar" : falta)} onClick={mandar}>
              Mandar a aprobar
            </Confirmar>
          </Pie>
        </div>
      </div>
    </>
  );
}

function EditarDato({ d, onCambio }: { d: Dato; onCambio: (t: Partial<Tramo>) => void }) {
  const s = d.tramo;
  if (Array.isArray(s.o)) {
    const lista = s.o;
    const cambiar = (i: number, clave: string, texto: string) => onCambio({ o: lista.map((o, k) => (k === i ? [clave, texto] : o)) });
    return (
      <div className="mt-3 grid gap-2">
        <div className="grid grid-cols-[1fr_7rem_2rem] gap-2 text-sm text-piedra">
          <span>Cómo se llama</span>
          <span>En el código</span>
        </div>
        {lista.map(([clave, texto], i) => (
          <div key={i} className="grid grid-cols-[1fr_7rem_2rem] items-center gap-2">
            <Entrada aria-label={`Valor ${i + 1}`} value={texto} onChange={(e) => cambiar(i, !clave || clave === letras(texto).slice(0, 3) ? letras(e.target.value).slice(0, 3) : clave, e.target.value)} placeholder={["automático", "manual"][i]} />
            <Entrada aria-label={`Letras del valor ${i + 1}`} value={clave} onChange={(e) => cambiar(i, letras(e.target.value), texto)} className="font-mono" maxLength={8} />
            <Boton tam="sm" tono="suave" Icono={Trash2} aria-label={`Sacar el valor ${i + 1}`} disabled={lista.length < 3} onClick={() => onCambio({ o: lista.filter((_, k) => k !== i) })} />
          </div>
        ))}
        <Boton tam="sm" tono="suave" Icono={Plus} className="justify-self-start" onClick={() => onCambio({ o: [...lista, ["", ""]] })}>
          Otro valor
        </Boton>
      </div>
    );
  }
  if (s.o) {
    const lista = opciones(s);
    return (
      <p className="mt-1 text-sm text-piedra">
        {comoSeEscribe(s)} Son los mismos valores que usa el resto del catálogo: {lista.slice(0, 4).map((o) => o[1]).join(", ")}
        {lista.length > 4 && ` y ${lista.length - 4} más`}.
      </p>
    );
  }
  const unidad = s.u?.startsWith("<") ? (s.u.split("|")[1] ?? "").trim() : (s.u ?? "");
  return (
    <div className="mt-3 grid gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <Campo nombre="Un ejemplo" className="w-36">
          {(id) => <Entrada id={id} inputMode={s.t ? undefined : "decimal"} value={String(s.x ?? "").replace(".", ",")} onChange={(e) => onCambio({ x: s.t ? e.target.value : (leerNumero(e.target.value) ?? "") })} />}
        </Campo>
        {!s.t && (
          <>
            {d.propio && (
              <Campo nombre="En" className="w-24">
                {(id) => <Entrada id={id} value={unidad} onChange={(e) => onCambio({ u: e.target.value })} placeholder="mm" />}
              </Campo>
            )}
            <Campo nombre="Dígitos" className="w-24">
              {(id) => (
                <Selector id={id} value={s.p} onChange={(e) => onCambio({ p: Number(e.target.value) })}>
                  {[2, 3, 4, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </Selector>
              )}
            </Campo>
            <Casilla marcada={(s.m ?? 1) > 1} onCambio={(si) => onCambio({ m: si ? 10 : undefined })} className="h-11">
              Con un decimal
            </Casilla>
          </>
        )}
      </div>
      <p className="text-sm text-piedra">{comoSeEscribe(s)}</p>
    </div>
  );
}

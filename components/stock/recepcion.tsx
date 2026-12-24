import { ArrowRightLeft, Check, CircleHelp, Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { Aviso, Codigo, Estado } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Casilla, Entrada, Opciones, Paso, Selector } from "@/components/ui/campos";
import { UNIDADES } from "@/lib/catalogo";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { cn } from "@/lib/estilo";
import { cantidad as cant, plural } from "@/lib/formato";
import { elDestino, lugaresLibres, valeVivo } from "@/lib/motor/consultas";
import type { Articulo, RenglonNota } from "@/lib/motor/tipos";
import { Ficha } from "./articulo";
import { BuscarArticulo, ElegirLugar, muestraDe } from "./elegir";

export interface LineaRecibida {
  clave: string;
  /** como lo nombra el papel */
  texto: string;
  segunPapel: number;
  unidad: string;
  contado: number | null;
  articuloId?: string;
  /** la app no lo dio por seguro y una persona lo confirmó */
  elegido?: boolean;
  parecidos: string[];
  series: string[];
  lote: { numero: string; vence: string };
  precio?: number;
  entregarA?: string;
}

/** El vale vivo que espera justo esto. */
export function useEspera(a: Articulo | undefined) {
  const { b } = useStock();
  if (!a) return;
  const r = b.renglonesVale.por("articuloId", a.id).find((x) => x.entregada < x.cantidad && valeVivo(b.vales.de(x.valeId)) && a.existencia < x.cantidad - x.entregada);
  return r && { vale: b.vales.de(r.valeId), falta: r.cantidad - r.entregada };
}

/** Un renglón del papel: qué es, cuánto llegó y lo que lo identifica. */
export function RenglonRecibido({ linea, onCambio, deNota }: { linea: LineaRecibida; onCambio: (l: LineaRecibida) => void; deNota?: RenglonNota }) {
  const { b } = useStock();
  const a = b.articulos.get(linea.articuloId);
  const espera = useEspera(a);
  const [cambiando, setCambiando] = useState(false);
  const n = linea.contado;
  const difiere = n != null && n !== linea.segunPapel;
  const poner = (contado: number | null) => onCambio({ ...linea, contado });
  const elegir = (x: Pick<Articulo, "id" | "unidad">) => {
    setCambiando(false);
    onCambio({ ...linea, articuloId: x.id, unidad: x.unidad, elegido: true });
  };
  const quedan = deNota && n != null ? deNota.cantidad - deNota.recibida - (deNota.cancelada ?? 0) - n : 0;
  return (
    <li className={cn("px-4 py-4 md:px-5", n != null && a && "bg-verde-claro/35")}>
      <p className="mb-2 flex flex-wrap items-baseline gap-x-3 text-[15px] text-piedra">
        <span>
          Dice «<span className="text-tinta">{linea.texto}</span>», {cant(linea.segunPapel, linea.unidad)}
        </span>
      </p>
      {a && !cambiando ? (
        <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
          <div className="min-w-0 flex-1 basis-60">
            <Ficha a={a} ruta={false} />
            <button type="button" onClick={() => setCambiando(true)} className="mt-1 ml-14 text-sm text-piedra underline underline-offset-3 hover:text-tinta">
              No es este
            </button>
          </div>
          <div className="flex items-start gap-2">
            <Paso nombre={a.descripcion} valor={n} vacio="—" unidad={a.unidad} presentacion={a.presentacion} onCambio={poner} />
            <Boton Icono={Check} tono={n === linea.segunPapel ? "tinta" : "normal"} className="h-11 px-3 sm:px-4" aria-pressed={n === linea.segunPapel} onClick={() => poner(n === linea.segunPapel ? null : linea.segunPapel)}>
              Completo
            </Boton>
          </div>
        </div>
      ) : (
        <Reconocer linea={linea} onElegir={elegir} onDejar={a ? () => setCambiando(false) : undefined} />
      )}
      {a && !cambiando && (
        <div className="mt-2 grid gap-3 md:pl-14">
          {linea.elegido && <Estado tono="activo" className="justify-self-start">La próxima vez se reconoce solo</Estado>}
          {difiere && (
            <p className="text-[15px] text-ambar">
              {n! < linea.segunPapel ? `Faltan ${cant(linea.segunPapel - n!, a.unidad)}` : `Sobran ${cant(n! - linea.segunPapel, a.unidad)}`} contra el papel. Entra lo que contaste.
            </p>
          )}
          {deNota && quedan > 0 && !difiere && <p className="text-[15px] text-ambar">La nota pedía {cant(deNota.cantidad, a.unidad)}: {quedan === 1 ? "queda" : "quedan"} {cant(quedan, a.unidad)} por llegar.</p>}
          {a.control === "s" && !!n && n <= 20 && (
            <fieldset>
              <legend className="mb-1.5 text-[15px] font-medium">{n === 1 ? "Número de serie, está en la chapita" : "Números de serie, están en las chapitas"}</legend>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: n }, (_, i) => (
                  <Entrada key={i} aria-label={`Número de serie ${i + 1}`} value={linea.series[i] ?? ""} onChange={(e) => onCambio({ ...linea, series: Array.from({ length: n }, (_, j) => (j === i ? e.target.value : (linea.series[j] ?? ""))) })} className="w-44 font-mono" autoCapitalize="characters" />
                ))}
              </div>
            </fieldset>
          )}
          {a.control === "l" && !!n && (
            <div className="grid max-w-md grid-cols-2 gap-3">
              <Campo nombre="Lote">{(id) => <Entrada id={id} value={linea.lote.numero} onChange={(e) => onCambio({ ...linea, lote: { ...linea.lote, numero: e.target.value } })} className="font-mono" autoCapitalize="characters" />}</Campo>
              <Campo nombre="Vence">{(id) => <Entrada id={id} type="date" value={linea.lote.vence} onChange={(e) => onCambio({ ...linea, lote: { ...linea.lote, vence: e.target.value } })} />}</Campo>
            </div>
          )}
          {espera && !!n && (
            <div className="rounded-lg border border-linea bg-hoja px-3.5 py-3">
              <Casilla marcada={linea.entregarA === espera.vale.id} onCambio={(si) => onCambio({ ...linea, entregarA: si ? espera.vale.id : undefined })}>
                <span className="font-medium">Entregarlo ahora al vale {espera.vale.numero}</span>
                <span className="block text-[15px] text-piedra">
                  {espera.vale.sector} lo espera para {elDestino(b, espera.vale.destino)}. Entra y sale en el mismo paso.
                </span>
              </Casilla>
            </div>
          )}
          {!!n && !linea.entregarA && (
            <p className="flex items-center gap-1.5 text-[15px] text-piedra">
              <ArrowRightLeft size={15} aria-hidden /> Se guarda en <Codigo className="text-tinta">{a.ubicacionId}</Codigo>
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function Reconocer({ linea, onElegir, onDejar }: { linea: LineaRecibida; onElegir: (a: Pick<Articulo, "id" | "unidad">) => void; onDejar?: () => void }) {
  const { b } = useStock();
  const { hacer, fallo } = useHacer();
  const [modo, setModo] = useState<"parecidos" | "buscar" | "nuevo">(linea.parecidos.length ? "parecidos" : "buscar");
  const [detalle, setDetalle] = useState(linea.texto);
  const [grupo, setGrupo] = useState<"D" | "I">("D");
  const [unidad, setUnidad] = useState(linea.unidad);
  const [lugar, setLugar] = useState(() => lugaresLibres(b)[0]?.id ?? "P-01-1");
  const parecidos = linea.parecidos.flatMap((id) => b.articulos.get(id) ?? []);
  const crear = () => {
    const r = hacer("solicitar", { tipo: "sin clasificar", detalle, grupo, unidad, ubicacionId: lugar }, { bien: (x) => `Quedó como ${x.codigo}`, detalle: `${grupo === "D" ? "Ingeniería" : "Administración"} le pone el código definitivo. Ya se puede usar.` });
    if (r?.articuloId) onElegir({ id: r.articuloId, unidad });
  };
  return (
    <div className="grid gap-3 rounded-lg border border-naranja/50 bg-hoja p-3.5">
      <p className="flex items-start gap-2 text-[15px] font-medium">
        <CircleHelp size={19} className="mt-0.5 shrink-0 text-naranja-texto" aria-hidden />
        {onDejar ? "¿Cuál es, entonces?" : parecidos.length ? "La app no conoce este nombre. ¿Es alguno de estos?" : "La app no conoce este nombre."}
      </p>
      {modo === "parecidos" && (
        <ul className="grid gap-2">
          {parecidos.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => onElegir(a)} className="w-full rounded-lg border border-linea-fuerte px-3 py-2 text-left hover:bg-fondo">
                <Ficha a={a} ruta={false} lado={38} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {modo === "buscar" && <BuscarArticulo onElegir={(e) => onElegir(e.articulo)} muestras={parecidos.map(muestraDe)} />}
      {modo === "nuevo" && (
        <div className="grid gap-3">
          <Campo nombre="Qué es" ayuda="Con las palabras de siempre. Después alguien le pone el código.">
            {(id) => <Entrada id={id} value={detalle} onChange={(e) => setDetalle(e.target.value)} />}
          </Campo>
          <div className="flex flex-wrap gap-3">
            <div>
              <p className="mb-1.5 text-[15px] font-medium">Para qué se usa</p>
              <Opciones nombre="Para qué se usa" valor={grupo} onCambio={setGrupo} opciones={[{ id: "D", nombre: "Va en la máquina" }, { id: "I", nombre: "Se gasta trabajando" }]} />
            </div>
            <Campo nombre="Se cuenta en" className="w-40">
              {(id) => (
                <Selector id={id} value={unidad} onChange={(e) => setUnidad(e.target.value)}>
                  {Object.entries(UNIDADES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v[1]}
                    </option>
                  ))}
                </Selector>
              )}
            </Campo>
          </div>
          <ElegirLugar valor={lugar} onCambio={setLugar} />
          {fallo && <Aviso tono="mal" accion={fallo.seguir}>{fallo.mensaje}</Aviso>}
          <Boton tono="tinta" className="justify-self-start" onClick={crear} disabled={!detalle.trim()}>
            Usarlo con un código provisorio
          </Boton>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {modo !== "buscar" && <Boton tam="sm" Icono={Search} onClick={() => setModo("buscar")}>Es otro, buscarlo</Boton>}
        {modo !== "nuevo" && <Boton tam="sm" Icono={Sparkles} onClick={() => setModo("nuevo")}>Es algo nuevo</Boton>}
        {modo !== "parecidos" && !!parecidos.length && <Boton tam="sm" tono="suave" onClick={() => setModo("parecidos")}>Ver los {plural(parecidos.length, "parecido", "parecidos")}</Boton>}
        {onDejar && <Boton tam="sm" tono="suave" onClick={onDejar}>Dejarlo como estaba</Boton>}
      </div>
    </div>
  );
}

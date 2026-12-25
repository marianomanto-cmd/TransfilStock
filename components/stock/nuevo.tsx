import { ArrowLeft, MessageSquareText } from "lucide-react";
import { useState } from "react";
import { Aviso } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, Opciones, Selector } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { UNIDADES } from "@/lib/catalogo";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { lugarSugerido } from "@/lib/motor/consultas";
import { quienAprueba } from "@/lib/motor/operaciones/articulos";
import { NOMBRE_ROL } from "@/lib/motor/permisos";
import type { Articulo } from "@/lib/motor/tipos";
import { BotonCrear, type Creado, DatosDeFamilia, DatosDePanol, ElegirFamilia, FallaArmador, Placa, Repetidos, comoSeControla, useArmador } from "./armador";
import { ElegirLugar } from "./elegir";
import { Frente } from "./figura";
import { Confirmar } from "./renglon-entrega";

/** Lo que no entra en ninguna familia se describe con palabras y entra con un código provisorio. */
export function useMisPalabras({ texto = "", unidad: inicial = "u", lugar: ya, onListo }: { texto?: string; unidad?: string; lugar?: string; onListo: (r: Creado) => void }) {
  const { b, yo } = useStock();
  const { hacer, fallo } = useHacer();
  const [detalle, setDetalle] = useState(texto);
  const [grupo, setGrupo] = useState<"D" | "I">("D");
  const [unidad, setUnidad] = useState(inicial);
  const [lugar, setLugar] = useState(() => ya ?? lugarSugerido(b, ""));
  const quien = NOMBRE_ROL[quienAprueba(b, { grupo, pedidaPor: yo.id })];
  const pedir = () => {
    const r = hacer("solicitar", { tipo: "sin clasificar", detalle, grupo, unidad, ubicacionId: lugar }, { bien: (x) => `Quedó como ${x.codigo}`, detalle: `${quien} le pone el código definitivo. Ya se puede usar.` });
    if (r?.articuloId) onListo({ articuloId: r.articuloId, codigo: r.codigo!, unidad, provisorio: true });
  };
  const cuerpo = (
    <div className="grid gap-5">
      <Campo nombre="Qué es" ayuda={`Con las palabras de siempre. Después ${quien} le pone el código.`}>
        {(id) => <Entrada id={id} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Soporte de goma para la bomba" />}
      </Campo>
      <div>
        <p className="mb-1.5 text-[15px] font-medium">Para qué se usa</p>
        <Opciones nombre="Para qué se usa" valor={grupo} onCambio={setGrupo} opciones={[{ id: "D", nombre: "Va en la máquina" }, { id: "I", nombre: "Se gasta trabajando" }]} />
      </div>
      <Campo nombre="Se cuenta en" className="w-44">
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
      <ElegirLugar valor={lugar} onCambio={setLugar} />
      {fallo && (
        <Aviso tono="mal" accion={fallo.seguir}>
          {fallo.mensaje}
        </Aviso>
      )}
    </div>
  );
  const boton = (
    <Confirmar falta={detalle.trim() ? "" : "Contá qué es"} onClick={pedir}>
      Usarlo con un código provisorio
    </Confirmar>
  );
  return { cuerpo, boton };
}

export const NoEncuentro = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="flex items-center gap-2 justify-self-start text-[15px] text-piedra underline underline-offset-3 hover:text-tinta">
    <MessageSquareText size={17} aria-hidden /> No encuentro la familia, lo cuento con mis palabras
  </button>
);

/** Crear un artículo sin salir de donde uno está, por ejemplo recibiendo. */
export function HojaNuevo({ texto, unidad, proveedorId, onCerrar, onListo, onUsar }: { texto: string; unidad: string; proveedorId?: string; onCerrar: () => void; onListo: (r: Creado) => void; onUsar: (a: Articulo) => void }) {
  const [palabras, setPalabras] = useState(false);
  const de = useArmador({ texto, proveedorId, onListo, onUsar });
  const mias = useMisPalabras({ texto, unidad, onListo });
  const volver = palabras ? () => setPalabras(false) : de.f ? () => de.elegir(undefined) : undefined;
  return (
    <Hoja abierta ancha onCerrar={onCerrar} titulo="Artículo nuevo" detalle={texto && <>El papel dice «{texto}»</>} pie={palabras ? mias.boton : de.f && <BotonCrear de={de} />}>
      {volver && (
        <Boton tam="sm" tono="suave" Icono={ArrowLeft} className="-ml-2 mb-3" onClick={volver}>
          Elegir la familia
        </Boton>
      )}
      {palabras ? (
        mias.cuerpo
      ) : !de.f ? (
        <ElegirFamilia texto={texto} onElegir={de.elegir} nada={<NoEncuentro onClick={() => setPalabras(true)} />} />
      ) : (
        <div className="grid gap-6">
          <Placa armado={de.armado!} familia={de.f.p} />
          <Repetidos de={de} />
          <DatosDeFamilia f={de.f} valores={de.valores} onCambio={de.setValores} nuevo={de.nuevo} onNuevo={de.setNuevo} prefijoId="hoja" />
          {!de.existente && <DatosDePanol de={de} />}
          <FallaArmador de={de} />
        </div>
      )}
    </Hoja>
  );
}

export function CabezaFamilia({ de }: { de: ReturnType<typeof useArmador> }) {
  const f = de.f!;
  return (
    <div className="mb-6 flex items-center gap-3.5 border-b border-linea pb-5">
      <Frente familia={f.p} rubro={f.rubro.id} lado={52} />
      <div className="min-w-0 flex-1">
        <p className="leading-snug font-semibold">{f.n}</p>
        <p className="text-sm text-piedra">
          {f.no && `${f.no}. `}
          {comoSeControla(f)}
        </p>
      </div>
      <Boton tam="sm" tono="suave" onClick={() => de.elegir(undefined)}>
        Cambiar
      </Boton>
    </div>
  );
}

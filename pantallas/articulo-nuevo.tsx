import { Copy, Printer } from "lucide-react";
import { useState } from "react";
import { BotonCrear, type Creado, DatosDeFamilia, DatosDePanol, ElegirFamilia, FallaArmador, Placa, Repetidos, useArmador } from "@/components/stock/armador";
import { CabezaFamilia, NoEncuentro, useMisPalabras } from "@/components/stock/nuevo";
import { Etiqueta } from "@/components/stock/qr";
import { Pie } from "@/components/stock/renglon-entrega";
import { Aviso, Panel, SinPermiso, Titulo } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Enlace } from "@/components/ui/enlace";
import type { Valor } from "@/lib/catalogo";
import { ir, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { quienAprueba } from "@/lib/motor/operaciones/articulos";
import { NOMBRE_ROL, quienes } from "@/lib/motor/permisos";

export default function ArticuloNuevo() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const [listo, setListo] = useState<Creado>();
  if (!puedo("articulos", "O")) return <SinPermiso quien={quienes(b, "articulos", "O")} />;
  if (listo)
    return (
      <Listo
        r={listo}
        onOtro={(como) => {
          setListo(undefined);
          ir(`/articulos/nuevo${como ? `?como=${como}` : ""}`, { reemplazar: true });
        }}
      />
    );
  const como = b.articulos.get(consulta.get("como"));
  return <Armar key={consulta.toString()} familia={como?.familia || (consulta.get("familia") ?? undefined)} valores={como?.familia ? como.valores : undefined} lugar={b.ubicaciones.get(consulta.get("lugar"))?.id} onListo={setListo} />;
}

function Armar({ familia, valores, lugar, onListo }: { familia?: string; valores?: Valor[]; lugar?: string; onListo: (r: Creado) => void }) {
  const { b, yo, puedo } = useStock();
  const [palabras, setPalabras] = useState(false);
  const de = useArmador({ familia, valores, lugar, onListo });
  const mias = useMisPalabras({ lugar, onListo });
  const tocar = (i: number) => {
    const caja = document.getElementById(`dato-${i}-caja`);
    caja?.scrollIntoView({ block: "center" });
    caja?.querySelector<HTMLElement>("input,select,button")?.focus({ preventScroll: true });
  };
  return (
    <>
      <Titulo atras={{ a: "/articulos", texto: "Artículos" }} detalle={de.f ? "Completá los datos y el código se arma solo." : "Nadie escribe códigos: se elige la familia, se completan sus datos y la app lo arma."}>
        Crear un artículo
      </Titulo>
      {palabras ? (
        <Panel titulo="Con mis palabras" accion={<Boton tam="sm" tono="suave" onClick={() => setPalabras(false)}>Elegir la familia</Boton>} className="max-w-2xl">
          {mias.cuerpo}
          <Pie className="md:mt-6">{mias.boton}</Pie>
        </Panel>
      ) : !de.f ? (
        <Panel className="max-w-3xl">
          <ElegirFamilia
            onElegir={de.elegir}
            nada={
              <div className="grid gap-2 border-t border-linea pt-4">
                <NoEncuentro onClick={() => setPalabras(true)} />
                {puedo("familias", "P") && (
                  <Enlace href="/familias/nueva" className="justify-self-start text-[15px] text-piedra underline underline-offset-3 hover:text-tinta">
                    Proponer una familia nueva
                  </Enlace>
                )}
              </div>
            }
          />
        </Panel>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="sticky top-14 z-10 -mx-4 bg-fondo px-4 py-2 lg:hidden">
            <Placa armado={de.armado!} familia={de.f.p} onTramo={tocar} />
          </div>
          <div className="grid min-w-0 gap-5">
            <Panel>
              <CabezaFamilia de={de} />
              <DatosDeFamilia f={de.f} valores={de.valores} onCambio={de.setValores} nuevo={de.nuevo} onNuevo={puedo("familias", "P") ? de.setNuevo : undefined} />
            </Panel>
            {!de.existente && (
              <Panel titulo="En el pañol">
                <DatosDePanol de={de} />
              </Panel>
            )}
          </div>
          <div className="grid min-w-0 gap-5 lg:sticky lg:top-22">
            <Placa armado={de.armado!} familia={de.f.p} onTramo={tocar} className="hidden lg:flex" />
            <Repetidos de={de} />
            {de.nuevo && (
              <Aviso tono="activo" titulo={`${NOMBRE_ROL[quienAprueba(b, { grupo: de.f.rubro.grupo, pedidaPor: yo.id })]} tiene que aprobar «${de.nuevo.texto}»`}>
                Mientras tanto entra con un código provisorio. Al aprobarse, toda su historia pasa a {de.armado!.codigo}.
              </Aviso>
            )}
            <FallaArmador de={de} />
            <Pie>
              <BotonCrear de={de} />
            </Pie>
          </div>
        </div>
      )}
    </>
  );
}

function Listo({ r, onOtro }: { r: Creado; onOtro: (como?: string) => void }) {
  const { b } = useStock();
  const a = b.articulos.de(r.articuloId);
  return (
    <>
      <Titulo atras={{ a: "/articulos", texto: "Artículos" }} detalle={r.provisorio ? "Ya se puede recibir y entregar. Cuando se apruebe, el código cambia solo y la etiqueta sigue sirviendo." : "Ya se puede recibir, reservar y pedir. Esta es la etiqueta para su cajón."}>
        {r.provisorio ? `Quedó como ${a.codigo}` : `Se creó ${a.codigo}`}
      </Titulo>
      <Panel className="max-w-xl">
        <Etiqueta id={a.id} titulo={a.codigo} detalle={a.descripcion} pie={a.ubicacionId} lado={132} className="gap-4 p-3 [&_p:first-child]:text-lg [&_p]:text-[15px]" />
        <div className="mt-5 flex flex-wrap gap-2">
          <BotonEnlace href={`/etiquetas?articulos=${a.id}`} tono="principal" Icono={Printer}>
            Imprimir la etiqueta
          </BotonEnlace>
          <BotonEnlace href={`/articulos/${a.id}`}>Ver la ficha</BotonEnlace>
          {!r.provisorio && (
            <Boton Icono={Copy} onClick={() => onOtro(a.id)}>
              Crear uno parecido
            </Boton>
          )}
          <Boton tono="suave" onClick={() => onOtro()}>
            Crear otro
          </Boton>
        </div>
      </Panel>
    </>
  );
}

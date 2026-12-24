import { Boxes, Plus } from "lucide-react";
import { Existencia, Ficha } from "@/components/stock/articulo";
import { Frente } from "@/components/stock/figura";
import { Muestras, Regla } from "@/components/stock/regla";
import { comoSeControla } from "@/components/stock/armador";
import { Panel, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Tabla } from "@/components/ui/tabla";
import { useStock } from "@/lib/estado/tienda";
import { catalogoDe } from "@/lib/motor/base";
import { quienes } from "@/lib/motor/permisos";

export default function FamiliaDetalle({ id }: { id?: string }) {
  const { b, puedo } = useStock();
  if (!puedo("articulos")) return <SinPermiso quien={quienes(b, "articulos", "V")} />;
  const f = catalogoDe(b).familia(id?.toUpperCase() ?? "");
  if (!f)
    return (
      <Panel>
        <Vacio titulo={`No hay una familia ${id}`} accion={<BotonEnlace href="/familias">Ver todas las familias</BotonEnlace>} />
      </Panel>
    );
  const articulos = b.articulos.por("familia", f.p).filter((a) => a.estado !== "unido");
  return (
    <>
      <Titulo
        atras={{ a: `/familias?${f.rubro.grupo === "I" ? "ver=I&" : ""}rubro=${f.rubro.id}`, texto: f.rubro.nombre }}
        antes={<Frente familia={f.p} rubro={f.rubro.id} lado={64} />}
        detalle={
          <>
            {f.no && `${f.no}. `}
            {comoSeControla(f)}
          </>
        }
        acciones={
          puedo("articulos", "O") && (
            <BotonEnlace href={`/articulos/nuevo?familia=${f.p}`} tono="principal" Icono={Plus}>
              Crear un artículo
            </BotonEnlace>
          )
        }
      >
        {f.n}
      </Titulo>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel titulo="Cómo se arma el código" pegado>
          <Regla f={f} />
        </Panel>
        <Panel titulo="Por ejemplo">
          <Muestras f={f} />
        </Panel>
        <Panel titulo="Artículos de esta familia" pegado className="lg:col-span-2">
          <Tabla
            filas={articulos}
            clave={(a) => a.id}
            ruta={(a) => `/articulos/${a.id}`}
            orden={["Artículo", 1]}
            vacio={<Vacio Icono={Boxes} titulo="Todavía no hay ninguno cargado" />}
            columnas={[
              { titulo: "Artículo", movil: "titulo", valor: (a) => a.codigo, celda: (a) => <Ficha a={a} /> },
              { titulo: "Lugar", movil: "detalle", valor: (a) => a.ubicacionId, celda: (a) => <span className="font-mono tracking-[-0.03em]">{a.ubicacionId}</span> },
              { titulo: "Existencia", movil: "extremo", numero: true, valor: (a) => a.existencia, celda: (a) => <Existencia a={a} /> },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}

import { ChevronRight, FolderPlus, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Confirmar } from "@/components/stock/renglon-entrega";
import { Frente } from "@/components/stock/figura";
import { Aviso, Codigo, Panel, Pestanas, SinPermiso, Titulo } from "@/components/ui/basicos";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Busqueda, Campo, Entrada, Opciones } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Hoja } from "@/components/ui/hoja";
import { type Familia, armar } from "@/lib/catalogo";
import { useHacer } from "@/lib/estado/hacer";
import { filtrar, useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { plural } from "@/lib/formato";
import { catalogoDe } from "@/lib/motor/base";
import { activos } from "@/lib/motor/consultas";
import { quienAprueba } from "@/lib/motor/operaciones/articulos";
import { NOMBRE_ROL, quienes } from "@/lib/motor/permisos";

export default function Familias() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  const [rubroNuevo, setRubroNuevo] = useState(false);
  const q = consulta.get("q") ?? "";
  const grupo = consulta.get("ver") === "I" ? "I" : "D";
  const abierto = consulta.get("rubro") ?? "";
  const cat = catalogoDe(b);
  const cargados = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of activos(b)) m.set(a.familia, (m.get(a.familia) ?? 0) + 1);
    return m;
  }, [b]);
  if (!puedo("articulos")) return <SinPermiso quien={quienes(b, "articulos", "V")} />;
  const hallados = q.trim() ? cat.buscar(q) : [];
  const rubros = cat.rubros.filter((r) => r.grupo === grupo);
  return (
    <>
      <Titulo
        detalle={`${cat.familias.size} familias en ${cat.rubros.length} rubros. Cada familia sabe qué datos pide y cómo se arma su código.`}
        acciones={
          <>
            {puedo("familias", "P") && (
              <BotonEnlace href="/familias/nueva" tono="principal" Icono={Plus}>
                Proponer una familia
              </BotonEnlace>
            )}
            {puedo("familias", "A") && (
              <Boton Icono={FolderPlus} onClick={() => setRubroNuevo(true)}>
                Proponer un rubro
              </Boton>
            )}
          </>
        }
      >
        Familias
      </Titulo>
      <Busqueda valor={q} onCambio={(v) => filtrar({ q: v })} placeholder="Buscar: tornillo, sello, cable, guante" className="mb-4 max-w-xl" />
      {q.trim() ? (
        <Panel pegado titulo={hallados.length ? plural(hallados.length, "familia", "familias") : "Ninguna familia se llama así"}>
          {hallados.length ? (
            <Lista familias={hallados} cargados={cargados} conRubro />
          ) : (
            <p className="px-4 py-4 text-[15px] text-piedra md:px-5">Probá con otra palabra. Si de verdad no está, se puede proponer.</p>
          )}
        </Panel>
      ) : (
        <>
          <Pestanas
            actual={grupo}
            opciones={[
              { id: "D", nombre: "Van en la máquina" },
              { id: "I", nombre: "Se gastan trabajando" },
            ]}
          />
          <ul className="grid gap-2.5">
            {rubros.map((r) => {
              const n = r.familias.reduce((s, f) => s + (cargados.get(f.p) ?? 0), 0);
              return (
                <li key={r.id} className="overflow-hidden rounded-xl border border-linea bg-hoja">
                  <button type="button" aria-expanded={r.id === abierto} onClick={() => filtrar({ rubro: r.id === abierto ? undefined : r.id })} className="flex w-full items-center gap-3.5 px-4 py-3 text-left hover:bg-fondo/60 md:px-5">
                    <Frente rubro={r.id} lado={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{r.nombre}</span>
                      <span className="block text-sm text-piedra">{r.detalle}</span>
                    </span>
                    <span className="hidden shrink-0 text-right text-sm text-piedra sm:block">
                      {plural(r.familias.length, "familia", "familias")}
                      <span className="block">{n ? plural(n, "artículo", "artículos") : "sin artículos"}</span>
                    </span>
                    <ChevronRight size={18} className={r.id === abierto ? "shrink-0 rotate-90 text-piedra transition-transform" : "shrink-0 text-piedra transition-transform"} aria-hidden />
                  </button>
                  {r.id === abierto && (
                    <div className="border-t border-linea">
                      {r.familias.length ? <Lista familias={r.familias} cargados={cargados} /> : <p className="px-5 py-4 text-[15px] text-piedra">Todavía no tiene familias. Proponé la primera.</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {rubroNuevo && <RubroNuevo grupo={grupo} onCerrar={() => setRubroNuevo(false)} />}
    </>
  );
}

function Lista({ familias, cargados, conRubro }: { familias: Familia[]; cargados: Map<string, number>; conRubro?: boolean }) {
  return (
    <ul className="divide-y divide-linea">
      {familias.map((f) => (
        <li key={f.p}>
          <Enlace href={`/familias/${f.p}`} className="flex items-center gap-3.5 px-4 py-2.5 hover:bg-fondo/60 md:px-5">
            <Frente familia={f.p} rubro={f.rubro.id} lado={38} />
            <span className="grid min-w-0 flex-1 gap-x-4 sm:grid-cols-[1fr_15rem] sm:items-center">
              <span className="min-w-0">
                <span className="block text-[15px] leading-snug font-medium">{f.n}</span>
                {(conRubro || f.no) && <span className="block text-sm text-piedra">{conRubro ? f.rubro.nombre : f.no}</span>}
              </span>
              <span className="flex flex-wrap items-baseline gap-x-3 text-sm text-piedra">
                <Codigo>{armar(f).codigo}</Codigo>
                {cargados.has(f.p) && <span className="sm:hidden">{plural(cargados.get(f.p)!, "artículo", "artículos")}</span>}
              </span>
            </span>
            <span className="hidden w-24 shrink-0 text-right text-sm text-piedra sm:block">{cargados.has(f.p) ? plural(cargados.get(f.p)!, "artículo", "artículos") : ""}</span>
          </Enlace>
        </li>
      ))}
    </ul>
  );
}

function RubroNuevo({ grupo: inicial, onCerrar }: { grupo: "D" | "I"; onCerrar: () => void }) {
  const { b, yo } = useStock();
  const { hacer, fallo } = useHacer();
  const [nombre, setNombre] = useState("");
  const [detalle, setDetalle] = useState("");
  const [grupo, setGrupo] = useState(inicial);
  const toca = NOMBRE_ROL[quienAprueba(b, { tipo: "rubro", grupo, pedidaPor: yo.id })];
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Proponer un rubro"
      detalle={`Un rubro junta familias y ordena la valuación. Lo aprueba ${toca}.`}
      pie={
        <Confirmar
          falta={!nombre.trim() ? "Falta el nombre" : !detalle.trim() ? "Contá qué incluye" : ""}
          onClick={() => hacer("solicitar", { tipo: "rubro", rubro: { id: "", nombre, grupo, detalle }, detalle: nombre }, { bien: (r) => `Solicitud ${r.numero} enviada`, detalle: `La tiene que aprobar ${toca}.`, ruta: (r) => `/solicitudes?ver=${r.solicitudId}` }) && onCerrar()}
        >
          Mandar a aprobar
        </Confirmar>
      }
    >
      <div className="grid gap-5">
        <Campo nombre="Nombre">{(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Iluminación" />}</Campo>
        <Campo nombre="Qué incluye">{(id) => <Entrada id={id} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Luminarias, tiras led, reflectores" />}</Campo>
        <div>
          <p className="mb-1.5 text-[15px] font-medium">Para qué se usa</p>
          <Opciones nombre="Para qué se usa" valor={grupo} onCambio={setGrupo} opciones={[{ id: "D", nombre: "Va en la máquina" }, { id: "I", nombre: "Se gasta trabajando" }]} />
        </div>
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

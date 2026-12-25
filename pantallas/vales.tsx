import { ClipboardList, Plus } from "lucide-react";
import { EstadoVale } from "@/components/stock/vale";
import { Panel, Pestanas, Titulo, Vacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/boton";
import { Principal, Tabla } from "@/components/ui/tabla";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { hace, hora, mismoDia } from "@/lib/fechas";
import { plural } from "@/lib/formato";
import { nombreDestino, paraCuando, valeVivo, valesSinStock } from "@/lib/motor/consultas";

export default function Vales() {
  const { b, hoy, yo, puedo } = useStock();
  const { consulta } = useRuta();
  const deTaller = yo.rol === "taller";
  const todos = b.vales.todas();
  const vivos = todos.filter(valeVivo);
  const ver = consulta.get("ver") ?? "pendientes";
  const filas = (ver === "pendientes" ? vivos : todos.filter((v) => !valeVivo(v))).slice().reverse();
  const faltan = new Map(valesSinStock(b).map((x) => [x.vale.id, x.faltan.length]));
  return (
    <>
      <Titulo
        detalle={deTaller ? "Lo que pediste para cada máquina, y cómo viene." : "Lo que pide el taller para cada máquina."}
        acciones={
          puedo("entregas", "P") && (
            <BotonEnlace href="/vales/nuevo" tono={deTaller ? "principal" : "normal"} Icono={Plus}>
              Pedir material
            </BotonEnlace>
          )
        }
      >
        Vales
      </Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "pendientes", nombre: "Pendientes", cuantos: vivos.length },
          { id: "entregados", nombre: "Entregados" },
        ]}
      />
      <Panel pegado>
        <Tabla
          filas={filas}
          clave={(v) => v.id}
          ruta={(v) => `/vales/${v.id}`}
          planilla="vales"
          vacio={
            <Vacio Icono={ClipboardList} titulo={ver === "pendientes" ? "No hay vales pendientes" : "Todavía no se entregó ninguno"}>
              Cuando el taller pida material va a aparecer acá.
            </Vacio>
          }
          columnas={[
            { titulo: "Vale", movil: "titulo", className: "whitespace-nowrap", valor: (v) => v.numero, celda: (v) => <Principal href={`/vales/${v.id}`}>Vale {v.numero}</Principal> },
            { titulo: "Para", movil: "detalle", valor: (v) => nombreDestino(b, v.destino), celda: (v) => nombreDestino(b, v.destino) },
            {
              titulo: "Lo pidió",
              movil: "detalle",
              valor: (v) => b.personas.de(v.personaId).nombre,
              celda: (v) => (
                <>
                  {b.personas.de(v.personaId).nombre} <span className="text-piedra max-md:hidden">en {v.sector}</span>
                </>
              ),
            },
            {
              titulo: "Renglones",
              valor: (v) => b.renglonesVale.por("valeId", v.id).length,
              celda: (v) => {
                const f = faltan.get(v.id);
                return (
                  <>
                    {plural(b.renglonesVale.por("valeId", v.id).length, "renglón", "renglones")}
                    {!!f && <span className="block text-sm text-ambar">{f} sin existencia</span>}
                  </>
                );
              },
              movil: "detalle",
            },
            { titulo: "Pedido", movil: "no", className: "whitespace-nowrap", valor: (v) => v.fecha, celda: (v) => (mismoDia(v.fecha, hoy) ? `Hoy ${hora(v.fecha)}` : hace(v.fecha, hoy)) },
            { titulo: "Lo necesita", movil: "no", valor: (v) => (valeVivo(v) ? paraCuando(v, hoy) : ""), celda: (v) => (valeVivo(v) ? paraCuando(v, hoy).replace("para ", "") : "") },
            { titulo: "Estado", movil: "extremo", valor: (v) => v.estado, celda: (v) => <EstadoVale v={v} /> },
          ]}
        />
      </Panel>
    </>
  );
}

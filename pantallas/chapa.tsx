import { FileCheck2, Layers } from "lucide-react";
import { useState } from "react";
import { Aviso, Estado, Panel, Pestanas, SinPermiso, Titulo, Vacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, EntradaPrecio } from "@/components/ui/campos";
import { Enlace } from "@/components/ui/enlace";
import { Hoja } from "@/components/ui/hoja";
import { Tabla } from "@/components/ui/tabla";
import { facturaDeChapaDeMuestra } from "@/lib/demo/documentos";
import { useHacer } from "@/lib/estado/hacer";
import { useRuta } from "@/lib/estado/ruta";
import { useStock } from "@/lib/estado/tienda";
import { fechaCorta, fechaLarga } from "@/lib/fechas";
import { cantidad as cant, conSigno, leerNumero, numero, pesos, plural, precio } from "@/lib/formato";
import { quienes } from "@/lib/motor/permisos";
import type { ConsumoChapa, IngresoChapa, Plancha } from "@/lib/motor/tipos";

const chapa = (x: { material: string; espesor: number }) => `${x.material} de ${numero(x.espesor)}\u00a0mm`;
const demas = (x: { kilos: number; kilosFacturados?: number }) => (x.kilosFacturados ?? x.kilos) - x.kilos;

export default function Chapa() {
  const { b, puedo } = useStock();
  const { consulta } = useRuta();
  if (!puedo("chapa")) return <SinPermiso quien={quienes(b, "chapa", "V")} />;
  const ver = consulta.get("ver") ?? "planchas";
  return (
    <>
      <Titulo detalle="La chapa se sigue manejando en Producción. Acá se la ve para cruzarla con las facturas del proveedor y para sumarla al costo de cada OC.">Chapa</Titulo>
      <Pestanas
        actual={ver}
        opciones={[
          { id: "planchas", nombre: "Planchas" },
          { id: "ingresos", nombre: "Ingresos y facturas", cuantos: b.ingresosChapa.todas().filter((x) => !x.factura).length },
          { id: "consumo", nombre: "Consumo" },
        ]}
      />
      {ver === "ingresos" ? <Ingresos /> : ver === "consumo" ? <Consumo /> : <Planchas />}
      <p className="mt-3 text-sm text-piedra">En la demo, los datos de Producción también son inventados.</p>
    </>
  );
}

/** Tantas líneas como planchas, y más gruesas cuanto más espesor. */
function Pila({ x }: { x: Plancha }) {
  const alto = Math.max(1.2, Math.min(4.6, x.espesor * 0.75));
  const n = Math.min(x.cantidad, Math.floor(30 / (alto + 1.2)));
  return (
    <svg viewBox="0 0 44 36" width={44} height={36} className="shrink-0" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={4 + (i % 2)} y={33 - (i + 1) * (alto + 1.2)} width={35} height={alto} rx={0.5} fill={x.material.startsWith("AISI") ? "#9fb2bd" : x.material.startsWith("Galv") ? "#c2bfae" : "#6d645d"} />
      ))}
    </svg>
  );
}

function Planchas() {
  const { b } = useStock();
  const filas = b.planchas.todas();
  return (
    <Panel pegado>
      <Tabla
        filas={filas}
        clave={(x) => x.id}
        planilla="Planchas"
        vacio={<Vacio Icono={Layers} titulo="No hay chapa" />}
        columnas={[
          {
            titulo: "Chapa",
            movil: "titulo",
            valor: (x) => `${x.material} ${String(x.espesor).padStart(5, "0")}`,
            planilla: (x) => chapa(x),
            celda: (x) => (
              <span className="flex items-center gap-3 font-medium">
                <Pila x={x} /> {chapa(x)}
              </span>
            ),
          },
          { titulo: "Medida", movil: "detalle", valor: (x) => x.medida, celda: (x) => `${x.medida} mm` },
          { titulo: "Planchas", movil: "extremo", numero: true, valor: (x) => x.cantidad, celda: (x) => <span className="font-medium">{plural(x.cantidad, "plancha", "planchas")}</span> },
          { titulo: "Peso", movil: "extremo", numero: true, valor: (x) => x.kilos, celda: (x) => <span className="text-piedra">{cant(x.kilos, "kg")}</span> },
        ]}
        pie={
          <tr>
            <td className="py-3 pl-5">Total</td>
            <td />
            <td className="px-3 py-3 text-right">{plural(filas.reduce((s, x) => s + x.cantidad, 0), "plancha", "planchas")}</td>
            <td className="py-3 pr-5 pl-3 text-right">{cant(filas.reduce((s, x) => s + x.kilos, 0), "kg")}</td>
          </tr>
        }
      />
    </Panel>
  );
}

function Ingresos() {
  const { b, puedo } = useStock();
  const [cruzando, setCruzando] = useState<IngresoChapa>();
  const precios = puedo("precios");
  const opera = puedo("chapa", "O");
  return (
    <>
      <Panel pegado>
        <Tabla
          filas={b.ingresosChapa.todas()}
          clave={(x) => x.id}
          orden={["Fecha", -1]}
          planilla="Ingresos de chapa"
          columnas={[
            {
              titulo: "Chapa",
              movil: "titulo",
              valor: (x) => chapa(x),
              celda: (x) => (
                <>
                  <span className="font-medium">{chapa(x)}</span>
                  <span className="block text-sm text-piedra">
                    {plural(x.cantidad, "plancha", "planchas")} de {x.medida}
                  </span>
                </>
              ),
            },
            { titulo: "Fecha", movil: "detalle", valor: (x) => x.fecha, planilla: (x) => fechaLarga(x.fecha), celda: (x) => fechaCorta(x.fecha) },
            {
              titulo: "Remito",
              movil: "detalle",
              valor: (x) => x.remito,
              celda: (x) => (
                <>
                  <span className="whitespace-nowrap tabular-nums">{x.remito}</span>
                  <span className="block text-sm text-piedra">{b.proveedores.de(x.proveedorId).nombre}</span>
                </>
              ),
            },
            { titulo: "Recibido", movil: "extremo", numero: true, valor: (x) => x.kilos, celda: (x) => <span className="font-medium">{cant(x.kilos, "kg")}</span> },
            {
              titulo: "Factura",
              movil: "pie",
              valor: (x) => x.factura ?? "",
              celda: (x) =>
                x.factura ? (
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
                    <span className="whitespace-nowrap text-piedra tabular-nums">{x.factura}</span>
                    {demas(x) ? <Estado tono="aviso">{`Facturó ${conSigno(demas(x), "kg")}`}</Estado> : <Estado tono="ok">Coincide</Estado>}
                  </span>
                ) : opera ? (
                  <Boton tam="sm" Icono={FileCheck2} onClick={() => setCruzando(x)}>
                    Cargar la factura
                  </Boton>
                ) : (
                  <Estado tono="aviso">Sin factura</Estado>
                ),
            },
            ...(precios ? [{ titulo: "Importe", movil: "extremo" as const, numero: true, valor: (x: IngresoChapa) => x.importe ?? null, planilla: (x: IngresoChapa) => (x.importe ?? 0) / 100, celda: (x: IngresoChapa) => <span className="text-piedra">{x.importe ? pesos(x.importe) : ""}</span> }] : []),
          ]}
        />
      </Panel>
      {cruzando && <Cruzar key={cruzando.id} x={cruzando} onCerrar={() => setCruzando(undefined)} />}
    </>
  );
}

function Cruzar({ x, onCerrar }: { x: IngresoChapa; onCerrar: () => void }) {
  const { hacer, fallo } = useHacer();
  const [factura, setFactura] = useState("");
  const [kilos, setKilos] = useState("");
  const [importe, setImporte] = useState(0);
  const kg = leerNumero(kilos) ?? 0;
  const dif = kg - x.kilos;
  const muestra = facturaDeChapaDeMuestra(x);
  const texto = dif ? `La factura cobra ${cant(Math.abs(dif), "kg")} ${dif > 0 ? "de más" : "de menos"} que lo recibido.` : "Los kilos coinciden con lo recibido.";
  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo="Cruzar con la factura"
      detalle={`Remito ${x.remito}: ${plural(x.cantidad, "plancha", "planchas")} de ${chapa(x)}, ${cant(x.kilos, "kg")}.`}
      pie={
        <Boton
          tono="principal"
          disabled={!factura.trim() || !kg || !importe}
          onClick={() => {
            if (hacer("cruzarChapa", { ingresoId: x.id, factura, kilos: kg, importe }, { bien: "Factura cruzada", detalle: texto })) onCerrar();
          }}
        >
          Cruzar la factura
        </Boton>
      }
    >
      <div className="grid gap-4">
        <Boton
          tam="sm"
          className="justify-self-start"
          onClick={() => {
            setFactura(muestra.numero);
            setKilos(numero(muestra.kilos));
            setImporte(muestra.importe);
          }}
        >
          Usar una factura de muestra
        </Boton>
        <Campo nombre="Número de factura">{(id) => <Entrada id={id} value={factura} onChange={(e) => setFactura(e.target.value)} placeholder="0005-00000000" inputMode="numeric" />}</Campo>
        <div className="grid grid-cols-2 gap-4">
          <Campo nombre="Kilos facturados">{(id) => <Entrada id={id} inputMode="decimal" value={kilos} onChange={(e) => setKilos(e.target.value)} placeholder={numero(x.kilos)} />}</Campo>
          <Campo nombre="Importe sin IVA">{(id) => <EntradaPrecio id={id} valor={importe} onCambio={setImporte} />}</Campo>
        </div>
        {!!kg && (
          <Aviso tono={dif ? "aviso" : "ok"}>
            {texto} {!!importe && `Sale ${precio(Math.round(importe / kg))} el kilo.`}
          </Aviso>
        )}
        {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
      </div>
    </Hoja>
  );
}

function Consumo() {
  const { b, puedo } = useStock();
  const costo = puedo("costo");
  const filas = b.consumosChapa.todas();
  return (
    <Panel pegado>
      <Tabla
        filas={filas}
        clave={(x) => x.id}
        orden={["Fecha", -1]}
        planilla="Consumo de chapa"
        columnas={[
          {
            titulo: "Orden de producción",
            movil: "titulo",
            valor: (x) => x.opi,
            celda: (x) => (
              <>
                <span className="font-medium">{x.opi}</span>
                <span className="block text-sm text-piedra md:hidden">{chapa(x)}</span>
              </>
            ),
          },
          { titulo: "Chapa", movil: "no", valor: (x) => chapa(x), celda: (x) => chapa(x) },
          { titulo: "Fecha", movil: "detalle", valor: (x) => x.fecha, planilla: (x) => fechaLarga(x.fecha), celda: (x) => fechaCorta(x.fecha) },
          {
            titulo: "Para",
            movil: "detalle",
            valor: (x) => (x.ocId ? `OC ${x.ocId}` : "Sin OC"),
            celda: (x) =>
              x.ocId ? (
                <Enlace href={`/oc/${x.ocId}`} className="underline decoration-piedra/50 underline-offset-3 hover:decoration-tinta">
                  OC {x.ocId}
                </Enlace>
              ) : (
                <Estado tono="aviso">Sin OC</Estado>
              ),
          },
          { titulo: "Usó", movil: "extremo", numero: true, valor: (x) => x.planchas, celda: (x) => <span className="font-medium">{plural(x.planchas, "plancha", "planchas")}</span> },
          { titulo: "Peso", movil: "extremo", numero: true, valor: (x) => x.kilos, celda: (x) => <span className="text-piedra">{cant(x.kilos, "kg")}</span> },
          ...(costo ? [{ titulo: "Costo", movil: "dato" as const, numero: true, valor: (x: ConsumoChapa) => x.importe, planilla: (x: ConsumoChapa) => x.importe / 100, celda: (x: ConsumoChapa) => pesos(x.importe) }] : []),
        ]}
      />
      {filas.some((x) => !x.ocId) && <p className="border-t border-linea px-4 py-3 text-sm text-piedra md:px-5">Lo que está sin OC no se suma al costo de ninguna hasta que Producción diga para cuál fue.</p>}
    </Panel>
  );
}

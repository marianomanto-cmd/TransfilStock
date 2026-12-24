import { Undo2 } from "lucide-react";
import { useState } from "react";
import { Aviso } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, Opciones } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { useHacer } from "@/lib/estado/hacer";
import { useStock } from "@/lib/estado/tienda";
import { contexto } from "@/lib/motor";
import { motivoParaNoAnular } from "@/lib/motor/operaciones/panol";

const MOTIVOS = ["Me equivoqué de cantidad", "Me equivoqué de artículo", "Me equivoqué de destino", "No se hizo"];

/** Anula una carga entera. No borra nada: escribe el movimiento contrario, con el motivo. */
export function BotonAnular({ grupo, que, texto = "Anular" }: { grupo: string; /** "la entrega", "el ingreso" */ que: string; texto?: string }) {
  const { b, yo, hoy, puedo } = useStock();
  const [abierta, setAbierta] = useState(false);
  const [motivo, setMotivo] = useState("");
  const { hacer, fallo, limpiar } = useHacer();
  if (!puedo("entregas", "O") && !puedo("ingresos", "O")) return null;
  const no = motivoParaNoAnular(contexto(b, yo.id, hoy), grupo);
  const cerrar = () => {
    setAbierta(false);
    limpiar();
  };
  return (
    <>
      <Boton tam="sm" tono="suave" Icono={Undo2} onClick={() => setAbierta(true)}>
        {texto}
      </Boton>
      <Hoja
        abierta={abierta}
        onCerrar={cerrar}
        titulo={`Anular ${que}`}
        pie={
          no ? (
            <Boton onClick={cerrar}>Entendido</Boton>
          ) : (
            <>
              <Boton onClick={cerrar}>Dejarlo como está</Boton>
              <Boton tono="peligro" disabled={!motivo.trim()} onClick={() => hacer("anular", { grupo, motivo }, { bien: "Quedó anulado", detalle: "El movimiento original sigue a la vista, con su anulación al lado." }) && cerrar()}>
                Anular
              </Boton>
            </>
          )
        }
      >
        {no ? (
          <Aviso tono="aviso" titulo="No se puede anular">
            {no}
          </Aviso>
        ) : (
          <div className="grid gap-4">
            <p className="text-[15px] leading-relaxed text-piedra">No se borra nada: se escribe el movimiento contrario y quedan los dos, con el motivo.</p>
            <Opciones nombre="Motivo" valor={motivo} onCambio={setMotivo} opciones={MOTIVOS.map((m) => ({ id: m, nombre: m }))} />
            <Campo nombre="O contalo con tus palabras">{(id) => <Entrada id={id} value={MOTIVOS.includes(motivo) ? "" : motivo} onChange={(e) => setMotivo(e.target.value)} />}</Campo>
            {fallo && <Aviso tono="mal">{fallo.mensaje}</Aviso>}
          </div>
        )}
      </Hoja>
    </>
  );
}

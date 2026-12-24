import { toast } from "sonner";
import { Boton } from "@/components/ui/boton";
import { Hoja } from "@/components/ui/hoja";
import { ir } from "@/lib/estado/ruta";
import { tienda } from "@/lib/estado/tienda";

/** Vuelve la demo al principio, después de avisar qué se pierde. */
export function Reiniciar({ abierta, onCerrar }: { abierta: boolean; onCerrar: () => void }) {
  return (
    <Hoja
      abierta={abierta}
      onCerrar={onCerrar}
      titulo="¿Empezar la demo de nuevo?"
      pie={
        <>
          <Boton onClick={onCerrar}>Seguir como está</Boton>
          <Boton
            tono="peligro"
            onClick={() => {
              tienda.reiniciar();
              onCerrar();
              ir("/");
              toast("La demo arrancó de nuevo", { description: "Los datos vuelven a ser los de esta mañana." });
            }}
          >
            Empezar de nuevo
          </Boton>
        </>
      }
    >
      <p className="text-[15px] leading-relaxed">Se borra lo que cargaste en este navegador y vuelven los datos inventados, con fecha de hoy. A las demás personas que estén probando no les cambia nada.</p>
    </Hoja>
  );
}

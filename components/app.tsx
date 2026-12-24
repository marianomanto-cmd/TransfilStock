"use client";

import { Suspense, useEffect } from "react";
import { Toaster } from "sonner";
import { Marca } from "@/components/cascaron/marca";
import { Cascaron } from "@/components/cascaron/cascaron";
import { Boton } from "@/components/ui/boton";
import { Aviso, Panel, Vacio } from "@/components/ui/basicos";
import { useRuta } from "@/lib/estado/ruta";
import { prepararSinRed } from "@/lib/estado/sin-red";
import { tienda, useDemo } from "@/lib/estado/tienda";
import { Entrada } from "@/pantallas/entrada";
import { PANTALLAS, cualPantalla, precargar } from "@/pantallas";

/** Mientras se arman los datos: el fondo y la marca, sin que salte nada. */
function Espera() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Preparando los datos de la demo">
      <Marca lado={52} className="motion-safe:animate-pulse" />
    </div>
  );
}

export function App() {
  const { estado, persona, aviso } = useDemo();
  useEffect(() => {
    tienda.abrir();
  }, []);
  useEffect(() => {
    if (estado === "lista") void precargar().then(prepararSinRed);
  }, [estado]);
  if (estado === "inicial") return <Espera />;
  if (!persona) return <Entrada />;
  if (estado !== "lista") return <Espera />;
  return (
    <>
      <Cascaron>
        {aviso && (
          <div className="mb-5">
            <Aviso tono="aviso">
              {aviso}{" "}
              <button type="button" onClick={tienda.callar} className="font-semibold underline underline-offset-3">
                Entendido
              </button>
            </Aviso>
          </div>
        )}
        <Pantalla />
      </Cascaron>
      <Toaster position="bottom-right" mobileOffset={{ bottom: 84, left: 12, right: 12 }} toastOptions={{ classNames: { toast: "!rounded-xl !border-0 !bg-tinta !text-white !text-[15px] !shadow-hoja !font-sans", description: "!text-white/75 !text-sm", actionButton: "!h-9 !rounded-lg !bg-white !px-3 !text-sm !font-semibold !text-tinta", icon: "hidden" } }} />
    </>
  );
}

function Pantalla() {
  const { camino, partes } = useRuta();
  const P = PANTALLAS[cualPantalla(partes)];
  return (
    <Suspense fallback={<div className="h-96" />}>
      {P ? (
        <P key={camino} id={partes[1]} />
      ) : (
        <Panel>
          <Vacio titulo="Esa pantalla no existe" accion={<Boton onClick={() => history.back()}>Volver</Boton>}>
            Puede ser un enlace viejo o mal copiado.
          </Vacio>
        </Panel>
      )}
    </Suspense>
  );
}

import { Camera, CameraOff, Keyboard, ScanLine } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Boton } from "@/components/ui/boton";
import { Entrada } from "@/components/ui/campos";
import { Hoja } from "@/components/ui/hoja";
import { useLector } from "@/lib/estado/lector";
import { sonar } from "@/lib/sonido";
import { cn } from "@/lib/estilo";
import { Etiqueta } from "./qr";

const CLAVE = "transfilstock.camara";
const FORMATOS = ["qr_code", "code_128", "ean_13"] as const;
type Estado = "apagada" | "pidiendo" | "lista" | "sin permiso" | "no hay";

/** La cámara mirando hasta encontrar una etiqueta. El código se lee en el propio equipo. */
export function Camara({ alLeer, className }: { alLeer: (texto: string) => void; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const avisar = useRef(alLeer);
  useEffect(() => {
    avisar.current = alLeer;
  });
  // La primera vez se pide permiso con un botón; después arranca sola.
  const [estado, setEstado] = useState<Estado>(() => (localStorage.getItem(CLAVE) ? "pidiendo" : "apagada"));
  const prendida = estado === "pidiendo" || estado === "lista";
  useEffect(() => {
    if (!prendida) return;
    let vivo = true;
    let flujo: MediaStream | undefined;
    let reloj: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } });
        const v = video.current;
        if (!vivo || !v) return flujo.getTracks().forEach((t) => t.stop());
        v.srcObject = flujo;
        await v.play();
        localStorage.setItem(CLAVE, "1");
        setEstado("lista");
        const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
        prepareZXingModule({ overrides: { locateFile: (p: string, desde: string) => (p.endsWith(".wasm") ? "/zxing_reader.wasm" : desde + p) } });
        const lector = new BarcodeDetector({ formats: [...FORMATOS] });
        let anterior = "";
        let cuando = 0;
        const mirar = async () => {
          if (!vivo) return;
          const [r] = await lector.detect(v).catch(() => []);
          if (vivo && r && (r.rawValue !== anterior || Date.now() - cuando > 2500)) {
            anterior = r.rawValue;
            cuando = Date.now();
            avisar.current(r.rawValue);
          }
          reloj = setTimeout(mirar, 150);
        };
        await mirar();
      } catch (e) {
        if (vivo) {
          localStorage.removeItem(CLAVE);
          setEstado((e as Error).name === "NotAllowedError" ? "sin permiso" : "no hay");
        }
      }
    })();
    return () => {
      vivo = false;
      clearTimeout(reloj);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [prendida]);

  return (
    <div className={cn("relative grid aspect-[4/3] w-full md:aspect-video place-items-center overflow-hidden rounded-xl bg-tinta text-white", className)}>
      <video ref={video} muted playsInline className={cn("absolute inset-0 size-full object-cover", estado !== "lista" && "invisible")} />
      {estado === "lista" ? (
        <>
          <svg viewBox="0 0 100 100" className="relative w-1/2 max-w-56 fill-none stroke-naranja" strokeWidth="3" strokeLinecap="round" aria-hidden>
            <path d="M4 26V10q0-6 6-6h16M74 4h16q6 0 6 6v16M96 74v16q0 6-6 6H74M26 96H10q-6 0-6-6V74" />
          </svg>
          <p className="absolute inset-x-0 bottom-3 text-center text-sm font-medium [text-shadow:0_1px_3px_#000]">Apuntá a la etiqueta</p>
        </>
      ) : (
        <div className="relative flex max-w-[34ch] flex-col items-center gap-3 px-6 text-center text-[15px]">
          {estado === "pidiendo" ? (
            <p>Abriendo la cámara</p>
          ) : estado === "apagada" ? (
            <Boton tono="principal" tam="lg" Icono={Camera} onClick={() => setEstado("pidiendo")}>
              Usar la cámara
            </Boton>
          ) : (
            <>
              <CameraOff size={26} aria-hidden />
              <p>{estado === "sin permiso" ? "El navegador no tiene permiso para usar la cámara. Se cambia desde el candado de la dirección." : "Este equipo no tiene una cámara disponible."}</p>
              <Boton tam="sm" onClick={() => setEstado("pidiendo")}>
                Probar de nuevo
              </Boton>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export interface Muestra {
  id: string;
  titulo: string;
  detalle: string;
}

/** Todas las maneras de dar un código: cámara, lector de mano, a mano o tocando una etiqueta de muestra. */
export function Lectura({ alLeer, muestras, aviso }: { alLeer: (texto: string) => void; muestras: Muestra[]; aviso?: ReactNode }) {
  const [escrito, setEscrito] = useState("");
  const leer = (t: string) => {
    sonar("leido");
    alLeer(t);
  };
  useLector(leer);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (escrito.trim()) leer(escrito.trim());
    setEscrito("");
  };
  return (
    <div className="grid gap-5">
      <Camara alLeer={leer} />
      {aviso}
      <form onSubmit={enviar} className="flex gap-2">
        <Entrada value={escrito} onChange={(e) => setEscrito(e.target.value)} placeholder="O escribí el código" aria-label="Código" autoComplete="off" autoCapitalize="characters" className="font-mono" />
        <Boton type="submit" className="h-11" Icono={Keyboard} disabled={!escrito.trim()}>
          Leer
        </Boton>
      </form>
      {!!muestras.length && (
        <div>
          <p className="mb-2 text-[15px]">¿No tenés etiquetas a mano? Tocá una y hacé de cuenta que la escaneaste.</p>
          <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
            {muestras.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => leer(m.id)} className="block w-full rounded-[3px] transition-transform active:scale-[0.98]">
                  <Etiqueta id={m.id} titulo={m.titulo} detalle={m.detalle} lado={60} className="h-20 hover:border-tinta" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** El botón que abre la lectura arriba de la pantalla en la que se está. */
export function BotonEscanear({ alLeer, muestras, aviso, titulo = "Escanear", className, compacto }: { alLeer: (texto: string) => boolean | void; muestras: Muestra[]; aviso?: ReactNode; titulo?: string; className?: string; compacto?: boolean }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Boton tono="tinta" Icono={ScanLine} onClick={() => setAbierta(true)} className={cn("h-11", className)} aria-label={compacto ? titulo : undefined}>
        {compacto ? undefined : titulo}
      </Boton>
      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo={titulo}>
        <Lectura
          muestras={muestras}
          aviso={aviso}
          alLeer={(t) => {
            if (alLeer(t) !== false) setAbierta(false);
          }}
        />
      </Hoja>
    </>
  );
}

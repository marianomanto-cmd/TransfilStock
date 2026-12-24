import { cn } from "@/lib/estilo";
import { CATALOGO } from "@/lib/catalogo";
import { FIGURAS, type Figura as Clave } from "./figuras";

const POR_RUBRO: Record<string, Clave> = {
  bul: "toh", cha: "chr", rod: "rod", tra: "eng", lin: "lin", reso: "reso", mot: "mot", bom: "bom", sol: "cod", ros: "ros", val: "vesf", man: "man",
  neu: "neu", hid: "hid", ele: "con", aut: "sen", com: "com", cab: "cab", fil: "pap", jun: "jun", pla: "pla", per: "per", her: "her", cal: "cal",
  pin: "pin", emb: "emb", std: "std", sold: "boq", abra: "dis", hcor: "mec", epp: "bar", qui: "aer", cpi: "cin", herr: "lla", lim: "rol", mto: "lla",
};
const DE: Partial<Record<Clave, string>> = {
  toac: "TOAC TOAB TOAF TOM TBCRUZ TOXB TOT TFCRUZ TAUP TCHA",
  tuh: "TUH TUB TUA TUM TUR KM MB",
  arp: "ARP ARB ARG ARD ARN CAN SEGE SEGI SEGR ARGO BAU BUJ OR ESE",
  sop: "SOB SOA",
  cad: "CAD-ASA CAD-DOB CAD-ARR CAD-EST CAD-UNI",
  bri: "BR BR-WN BR-C BR-R J-SLIP-ON ANVI POL ACE ACC",
  red: "NMRV RHE MRD SRV-PLA",
  mot: "SRV-MOT VEN TRB",
  tub: "CANO EJE BAR-NYL BAR-APM BRE BHX BCU TES PLN SOL-VAR SOL-ELE SOL-TUN VR ESPA HID-LIN",
  man: "TUB-PU TUB-TEC TUB-GT",
  hid: "CIL CIL-ACC EVN",
  con: "PLC HMI MEX PCI RDI SRV-DRV GAB RIEL BOR TRM CAJ",
  pg: "PG CON-M12 CON-RJ",
  ima: "IMAN",
  cin: "CIN-APM CIN-TEF CIN-AIS",
  ala: "SOL-ALA SOL-TUB",
  gas: "SOL-GAS",
  aer: "SOL-QUI LIM-DET",
  pap: "ABS-LIJ ABS-BAN CPI-PAP LAT",
  gua: "EPP-GUA",
  zap: "EPP-CAL",
  pin: "CPI-VAS",
  boq: "MTO-LAS MTO-PLA MTO-CNC",
  lla: "HER-MAN",
};
const POR_FAMILIA = new Map(Object.entries(DE).flatMap(([k, v]) => v.split(" ").map((p) => [p, k as Clave] as const)));

export const claveDe = (familia: string, rubro = CATALOGO.familia(familia)?.rubro.id): Clave => POR_FAMILIA.get(familia) ?? POR_RUBRO[rubro ?? ""] ?? "emb";

/** El dibujo de una familia. Es decorativo: al lado siempre está el nombre. */
export function Figura({ familia = "", rubro, clave, lado = 40, className }: { familia?: string; rubro?: string; clave?: Clave; lado?: number; className?: string }) {
  return <svg viewBox="0 0 64 64" width={lado} height={lado} className={cn("figura shrink-0", className)} aria-hidden dangerouslySetInnerHTML={{ __html: FIGURAS[clave ?? claveDe(familia, rubro)] }} />;
}
/** El dibujo sobre el frente de un cajón. */
export function Frente({ lado = 44, className, ...p }: Parameters<typeof Figura>[0]) {
  return (
    <span className={cn("cajon grid shrink-0 place-items-center", className)} style={{ width: lado, height: lado }}>
      <Figura lado={Math.round(lado * 0.68)} {...p} />
    </span>
  );
}

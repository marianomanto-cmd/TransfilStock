/**
 * Dos meses de trabajo inventados, terminados esta mañana.
 *
 * Nada se escribe a mano: cada ingreso, entrega, factura y conteo pasa por las
 * mismas operaciones que usa la app, con la persona a la que le toca. Con la
 * misma fecha de base sale siempre la misma historia.
 */
import { CATALOGO } from "@/lib/catalogo";
import { esHabil, mes, sumarDias, sumarHabiles, sumarMeses } from "@/lib/fechas";
import { type Args, Base, type Nombre, type Resultado, ejecutar } from "@/lib/motor";
import { aReponer, cotizacion, disponible, faltaLlegar, sinFactura } from "@/lib/motor/consultas";
import { envasesDe } from "@/lib/motor/operaciones/gestion";
import { sinFacturar } from "@/lib/motor/operaciones/compras";
import { MATRIZ, ROLES } from "@/lib/motor/permisos";
import type { Articulo, Destino, Funcion, Nivel, Vale } from "@/lib/motor/tipos";
import { FICHAS, type Ficha } from "./articulos";
import { CONSUMOS_CHAPA, type Cuando, INGRESOS_CHAPA, OCS, PERSONAS, PLANCHAS, PROVEEDORES, SECTORES, UBICACIONES } from "./maestros";

/* ---------- el plan de cada OC ---------- */

const LISTAS: { oc: string; cuando: Cuando; reserva?: boolean; lista: string }[] = [
  {
    oc: "1038",
    cuando: 0.02,
    reserva: true,
    lista:
      "MTA-071-B14-0050-4P 1, NMRV-050-I0030-071B14 1, IMAN-FER-150-100-25 12, SOA-025-UCP205 2, EJE-025-1045 1.2, RE-SL-025-040-07 2, CHR-08-07-040 2, TOAC-M08-025 60, TUA-M08 60, ARP-08 120, VESF-2-0100 1, TUB-GT-0508-ASP 2.5, I-ABR-060 4, PAT-M16-100 4, GMO-SIE-3RV2011-1BA10 1, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 12, PG-11 4, PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1",
  },
  {
    oc: "1039",
    cuando: 0.03,
    reserva: true,
    lista:
      "STD-GM-0033-I0600-P1 1, CAD-ARR-0381-REF 14, CAD-ASA-050-1 2, CAD-UNI-050-UN 2, ENG-ASA-050-17-25 1, ENG-ASA-050-30-30 1, SOB-025-UCF205 4, EJE-025-1045 1.6, TOAC-M10-030 60, TUH-M10 60, ARG-10 60, ARP-10 60, TOH-M12-050 24, TUA-M12 24, ARP-13 48, PAT-M16-100 4, RU-100-032-FRE 4, GMO-SIE-3RV2011-1BA10 1, SIN-IFM-IGS204 1, CAB-SEN-M12-C-05 1, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 15, PG-11 6, PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL2004-004L 4, PIN-CAT-EPO-001L 1, EMB-FIL-STR-500 1",
  },
  {
    oc: "1040",
    cuando: 0.15,
    reserva: true,
    lista:
      "HID-BOM-P30-080 1, MTA-132M-B35-1000-4P 1, HID-LIN-303-101B 1, HID-ACO-ADA12-17-MAZ 1, HID-VAL-LIM-080LPM 1, HID-FIL-SUC-SC3-040 1, IN-NIVEL-127-TER 1, MAN-HID-0050-1200-R2 4, MNO-063-010-0025-VER 1, PRS-FES-PEV-1-4-B 1, VESF-2-0100 2, BR-0200 2, J-SLIP-ON-0200 2, CANO-0603-039 3, CANO-0334-034 4, CRL-90-0200 2, CRL-90-0100 4, TOH-M16-060 16, TUH-M16 16, ARP-17 32, QUI-ACE-HID-ISO46-020L 60, PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1",
  },
  {
    oc: "1041",
    cuando: 0.3,
    reserva: true,
    lista:
      "PAP-FIL-0700-030 2, BOC-PED-CP620-0100 1, MTA-071-B14-0050-4P 1, NMRV-050-I0030-071B14 1, ACR-BRA-050 1, SOA-025-UCP205 4, EJE-025-1045 2.4, ROD-6205-2RS 6, SFO-IFM-O5D100 1, BOY-110-LAT 2, VESF-2-0100 3, CANO-0334-034 6, CRL-90-0100 6, UDR-0100 2, BURL-2HON-L 8, TOH-M10-030 80, TUA-M10 80, ARP-10 160, PLA-ACR-PC-05-CRI 0.5, MAN-PLA-120 4, BIS-POM-050-070 4, QSL-0025-06 20, TUB-PU-06-04 12, GMO-SIE-3RV2011-1BA10 2, CTT-SIE-3RT2015-1BB41 2, RIN-PHO-2966171 4, PUL-SIE-3SU1100-0AB40-1BA0 2, PIL-SCH-XB7EV03BP 2, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 20, PG-16 8, PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1",
  },
  {
    oc: "1042",
    cuando: 0.5,
    reserva: true,
    lista:
      "STD-GM-0033-I0600-P1 3, CAD-ARR-0381-REF 42, CAD-ASA-050-1 6, CAD-UNI-050-UN 6, ENG-ASA-050-17-25 3, ENG-ASA-050-30-30 3, SOB-025-UCF205 12, EJE-025-1045 4.8, TOAC-M06-040 360, TOAC-M10-030 180, TUH-M10 180, ARG-10 180, ARP-10 180, TUA-M10 120, TOH-M12-050 72, TUA-M12 72, ARP-13 144, PAT-M16-100 12, GMO-SIE-3RV2011-1BA10 3, CTT-SIE-3RT2015-1BB41 3, SIN-IFM-IGS204 3, CAB-SEN-M12-C-05 3, PEM-SIE-3SU1100-1HB20-1CG0 3, CAB-TAL-04-0150 45, PG-11 18, PLA-APM-010 1.5, PIN-ANT-EPO-GRIS-004L 12, PIN-EPO-RAL7035-004L 12, PIN-CAT-EPO-001L 3",
  },
  {
    oc: "1043",
    cuando: -22,
    reserva: true,
    lista:
      "BOV-GRU-MTH2-110-0150 1, RES-VER-CIR-0500-G3 3, I-INY-PLA-8008-0025 24, BOL-FIL-2-050 4, BOY-110-LAT 2, MNO-063-010-0025-VER 2, VSO-JEF-0050-024C 2, I-FIL-Y-0050 1, STE-IFM-TR2439 1, PLC-SIE-6ES7212-1AE40-0XB0 1, MEX-SIE-6ES7223-1BL32-0XB0 1, HMI-SIE-6AV2123-2DB03-0AX0 1, GAB-0600-0800-250-1 1, VFD-SIE-6SL3210-5BE21-5UV0 1, FTE-SIE-6EP1332-2BA20 1, TMG-SCH-1-006-C 6, TMG-SCH-3-016-C 2, DIF-SCH-4-040-030 1, RIN-PHO-2966171 8, BOR-0250-PAS 60, BOR-0250-TIE 10, TRM-0250-PUN 200, RIEL-35 2, CCA-040-060 4, PUL-SIE-3SU1100-0AB40-1BA0 4, PIL-SCH-XB7EV03BP 4, SEL-SCH-XB5AD21 2, PEM-SIE-3SU1100-1HB20-1CG0 1, BAL-SCH-XVGB3SW 1, CAB-UNI-0100-ROJ 80, CAB-UNI-0250-NEG 40, CANO-0603-039 9, CRL-90-0200 8, TE-0200 2, VMA-0200 2, BR-0200 4, J-SLIP-ON-0200 4, BURL-2HON-L 10, MAN-PLA-120 4, CIE-CR12L 2, BIS-POM-050-070 6, PIN-ANT-EPO-GRIS-004L 8, PIN-EPO-RAL7035-004L 8, PIN-CAT-EPO-001L 2",
  },
  {
    oc: "1044",
    cuando: -16,
    reserva: true,
    lista:
      "VEN-SOP-450-0300 2, CART-325-0660-001 2, FIL-AIR-MET-0600-0600-050 2, AMO-GOM-A40 8, GMO-SIE-3RV2021-4AA10 2, CTT-SIE-3RT2026-1BB40 2, RU-100-032-FRE 8, TOAC-M08-020 48, TUA-M08 48, ARP-08 96, BURL-2HON-L 6, CIE-CR12L 4, PIL-SCH-XB7EV03BP 2, PUL-SIE-3SU1100-0AB40-1BA0 4, CAB-TAL-04-0150 24, PG-16 4, PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1",
  },
  {
    oc: "1045",
    cuando: -9,
    reserva: true,
    lista:
      "STD-GM-0033-I0600-P1 1, IMAN-FER-150-100-25 48, PLA-APM-010 2, SOA-025-UCP205 2, SOB-025-UCF205 2, EJE-025-1045 3, CAD-ASA-050-1 8, ENG-ASA-050-17-25 2, TOH-M10-030 90, TUA-M10 90, ARP-10 180, GMO-SIE-3RV2011-1BA10 1, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 18, PG-11 6, PIN-ANT-EPO-GRIS-004L 8, PIN-EPO-RAL2004-004L 8, PIN-CAT-EPO-001L 2",
  },
  {
    oc: "1046",
    cuando: -1,
    lista:
      "IMAN-FER-150-100-25 60, NMRV-050-I0030-071B14 1, MTA-071-B14-0050-4P 1, SOA-025-UCP205 4, SOB-025-UCF205 4, EJE-025-1045 4, BAR-NYL-050 2, ROD-6205-2RS 12, TOAC-M08-025 120, TUA-M08 120, ARP-08 240, PAT-M16-100 4, GMO-SIE-3RV2011-1BA10 1, CTT-SIE-3RT2015-1BB41 1, PEM-SIE-3SU1100-1HB20-1CG0 1, SIN-IFM-IGS204 1, CAB-SEN-M12-C-05 1, CAB-TAL-04-0150 15, PG-11 6, PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1",
  },
];

interface Entrega {
  cuando: Cuando;
  oc: string;
  maquina: string;
  quien: string;
  lleva: string;
  /** lo que pidió en el vale y no había */
  falta?: string;
}
const ENTREGAS: Entrega[] = [
  { cuando: 0.07, oc: "1038", maquina: "Separador", quien: "tadeo", lleva: "MTA-071-B14-0050-4P 1, NMRV-050-I0030-071B14 1, IMAN-FER-150-100-25 12, SOA-025-UCP205 2, EJE-025-1045 1.2, RE-SL-025-040-07 2, CHR-08-07-040 2, TOAC-M08-025 60, TUA-M08 60, ARP-08 120, VESF-2-0100 1, TUB-GT-0508-ASP 2.5, I-ABR-060 4, PAT-M16-100 4" },
  { cuando: 0.15, oc: "1039", maquina: "Transportador", quien: "tadeo", lleva: "TOAC-M10-030 60, TUH-M10 60, ARG-10 60, ARP-10 60, TOH-M12-050 24, TUA-M12 32, ARP-13 48, PAT-M16-100 4, RU-100-032-FRE 4" },
  { cuando: 0.2, oc: "1038", maquina: "Separador", quien: "mirko", lleva: "GMO-SIE-3RV2011-1BA10 1, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 14, PG-11 4" },
  { cuando: 0.3, oc: "1038", maquina: "Separador", quien: "gino", lleva: "PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1" },
  { cuando: 0.55, oc: "1039", maquina: "Transportador", quien: "tadeo", lleva: "STD-GM-0033-I0600-P1 1, CAD-ARR-0381-REF 14, CAD-ASA-050-1 2, CAD-UNI-050-UN 2, ENG-ASA-050-17-25 1, ENG-ASA-050-30-30 1, SOB-025-UCF205 4, EJE-025-1045 1.6" },
  { cuando: 0.64, oc: "1040", maquina: "Central", quien: "tadeo", lleva: "HID-BOM-P30-080 1, MTA-132M-B35-1000-4P 1, HID-LIN-303-101B 1, HID-ACO-ADA12-17-MAZ 1, HID-VAL-LIM-080LPM 1, HID-FIL-SUC-SC3-040 1, BR-0200 2, J-SLIP-ON-0200 2, CANO-0603-039 3, CANO-0334-034 4, CRL-90-0200 2, CRL-90-0100 4, TOH-M16-060 16, TUH-M16 16, ARP-17 32" },
  { cuando: 0.7, oc: "1039", maquina: "Transportador", quien: "mirko", lleva: "GMO-SIE-3RV2011-1BA10 1, SIN-IFM-IGS204 1, CAB-SEN-M12-C-05 1, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 15, PG-11 6" },
  { cuando: 0.78, oc: "1041", maquina: "Filtro", quien: "tadeo", lleva: "BOC-PED-CP620-0100 1, MTA-071-B14-0050-4P 1, NMRV-050-I0030-071B14 1, ACR-BRA-050 1, SOA-025-UCP205 4, EJE-025-1045 2.4, ROD-6205-2RS 6, VESF-2-0100 3, CANO-0334-034 6, CRL-90-0100 6, UDR-0100 2, TOH-M10-030 80, TUA-M10 80, ARP-10 160" },
  { cuando: 0.82, oc: "1040", maquina: "Central", quien: "tadeo", lleva: "IN-NIVEL-127-TER 1, MAN-HID-0050-1200-R2 4, MNO-063-010-0025-VER 1, PRS-FES-PEV-1-4-B 1, VESF-2-0100 2, QUI-ACE-HID-ISO46-020L 60" },
  { cuando: 0.86, oc: "1039", maquina: "Transportador", quien: "gino", lleva: "PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL2004-004L 4, PIN-CAT-EPO-001L 1" },
  { cuando: 0.95, oc: "1041", maquina: "Filtro", quien: "mirko", lleva: "SFO-IFM-O5D100 1, BOY-110-LAT 2, GMO-SIE-3RV2011-1BA10 2, CTT-SIE-3RT2015-1BB41 2, RIN-PHO-2966171 4, PUL-SIE-3SU1100-0AB40-1BA0 2, PIL-SCH-XB7EV03BP 2, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 20, PG-16 8" },
  { cuando: 0.97, oc: "1040", maquina: "Central", quien: "gino", lleva: "PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1" },
  { cuando: -17, oc: "1042", maquina: "Transportador 1", quien: "tadeo", lleva: "TOAC-M10-030 60, TUH-M10 60, ARG-10 60, ARP-10 60, TOH-M12-050 24, TUA-M12 24, ARP-13 48, PAT-M16-100 4" },
  { cuando: -16, oc: "1039", maquina: "Transportador", quien: "tadeo", lleva: "EMB-FIL-STR-500 1" },
  { cuando: -15, oc: "1041", maquina: "Filtro", quien: "tadeo", lleva: "PAP-FIL-0700-030 2, BURL-2HON-L 8, PLA-ACR-PC-05-CRI 0.5, MAN-PLA-120 4, BIS-POM-050-070 4, QSL-0025-06 20, TUB-PU-06-04 12" },
  { cuando: -13, oc: "1042", maquina: "Transportador 1", quien: "tadeo", lleva: "CAD-ARR-0381-REF 14, CAD-ASA-050-1 2, CAD-UNI-050-UN 2, ENG-ASA-050-17-25 1, ENG-ASA-050-30-30 1, SOB-025-UCF205 4, EJE-025-1045 1.6, PLA-APM-010 0.5" },
  { cuando: -11, oc: "1043", maquina: "Lavadora", quien: "tadeo", lleva: "CANO-0603-039 9, CRL-90-0200 8, TE-0200 2, VMA-0200 2, BR-0200 4, J-SLIP-ON-0200 4" },
  { cuando: -9, oc: "1041", maquina: "Filtro", quien: "gino", lleva: "PIN-ANT-EPO-GRIS-004L 4, PIN-EPO-RAL7035-004L 4, PIN-CAT-EPO-001L 1" },
  { cuando: -8, oc: "1042", maquina: "Transportador 1", quien: "tadeo", lleva: "TOAC-M06-040 120, TUA-M10 40, STD-GM-0033-I0600-P1 1" },
  { cuando: -7, oc: "1043", maquina: "Lavadora", quien: "mirko", lleva: "GAB-0600-0800-250-1 1, PLC-SIE-6ES7212-1AE40-0XB0 1, MEX-SIE-6ES7223-1BL32-0XB0 1, VFD-SIE-6SL3210-5BE21-5UV0 1, FTE-SIE-6EP1332-2BA20 1, TMG-SCH-1-006-C 6, TMG-SCH-3-016-C 2, DIF-SCH-4-040-030 1, RIN-PHO-2966171 8, BOR-0250-PAS 60, BOR-0250-TIE 10, RIEL-35 2, CCA-040-060 4, CAB-UNI-0100-ROJ 80, CAB-UNI-0250-NEG 40, TRM-0250-PUN 200" },
  { cuando: -6, oc: "1042", maquina: "Transportador 1", quien: "mirko", lleva: "GMO-SIE-3RV2011-1BA10 1, CTT-SIE-3RT2015-1BB41 1, SIN-IFM-IGS204 1, CAB-SEN-M12-C-05 1, PEM-SIE-3SU1100-1HB20-1CG0 1, CAB-TAL-04-0150 15, PG-11 6" },
  { cuando: -5, oc: "1044", maquina: "Aspirador 1", quien: "tadeo", lleva: "VEN-SOP-450-0300 1, AMO-GOM-A40 4, TOAC-M08-020 24, TUA-M08 24, ARP-08 48, RU-100-032-FRE 4" },
  { cuando: -4, oc: "1043", maquina: "Lavadora", quien: "tadeo", lleva: "BOV-GRU-MTH2-110-0150 1, I-INY-PLA-8008-0025 24, VSO-JEF-0050-024C 2, I-FIL-Y-0050 1, BOY-110-LAT 2, MNO-063-010-0025-VER 2, STE-IFM-TR2439 1, BOL-FIL-2-050 4" },
  { cuando: -3, oc: "1042", maquina: "Transportador 2", quien: "tadeo", lleva: "TOAC-M10-030 60, TUH-M10 60, ARG-10 60, TOH-M12-050 24, TUA-M12 24, ARP-13 48" },
  { cuando: -2, oc: "1043", maquina: "Lavadora", quien: "mirko", lleva: "BAL-SCH-XVGB3SW 1, PUL-SIE-3SU1100-0AB40-1BA0 4, PIL-SCH-XB7EV03BP 4, SEL-SCH-XB5AD21 2, PEM-SIE-3SU1100-1HB20-1CG0 1", falta: "HMI-SIE-6AV2123-2DB03-0AX0 1" },
  { cuando: -2, oc: "1044", maquina: "Aspirador 1", quien: "mirko", lleva: "GMO-SIE-3RV2021-4AA10 1, CTT-SIE-3RT2026-1BB40 1, PIL-SCH-XB7EV03BP 1, PUL-SIE-3SU1100-0AB40-1BA0 2, CAB-TAL-04-0150 12" },
  { cuando: -1, oc: "1045", maquina: "Elevador", quien: "tadeo", lleva: "TOH-M10-030 40, TUA-M10 40, ARP-10 80, SOA-025-UCP205 2" },
];

/** Los vales que están esperando esta mañana, del más viejo al más nuevo. */
const PENDIENTES: { cuando: Cuando; hora: string; oc: string; maquina: string; quien: string; para: Vale["para"]; comentario?: string; pide: string }[] = [
  { cuando: -1, hora: "16:20", oc: "1044", maquina: "Aspirador 1", quien: "tadeo", para: "hoy", comentario: "Para cerrar el gabinete", pide: "CART-325-0660-001 1, FIL-AIR-MET-0600-0600-050 1, BURL-2HON-L 3, CIE-CR12L 2" },
  { cuando: 0, hora: "07:42", oc: "1042", maquina: "Transportador 2", quien: "tadeo", para: "hoy", pide: "TOAC-M06-040 120, TUA-M10 40, ARP-10 60, SOB-025-UCF205 4, CAD-ARR-0381-REF 14, STD-GM-0033-I0600-P1 1" },
];
const ULTIMO_VALE = 231;

/* ---------- lo que se retira por mostrador ---------- */

/** quién y para qué sector | código, desde, hasta, qué tan seguido */
const MOSTRADOR: Record<string, string> = {
  "tobias soldadura":
    "SOL-ALA-ER70-090-15K 5 15 5, SOL-PIC-M06-090 10 10 4, SOL-QUI-ANT-400ML 1 1 2, ABS-COR-115-10-AC 3 8 5, ABS-FLA-115-060 2 4 4, ABS-DES-115-64 1 3 2, SOL-TOB-MB36-16 1 1 1, SOL-TUN-CER-240 1 2 1, SOL-VAR-308L-160 1 1 1, SOL-ALA-308L-090-15K 5 5 1, SOL-GAS-MEZ-010 1 1 3, SOL-GAS-ARG-010 1 1 1",
  "tadeo armado":
    "ABS-COR-115-10-AC 2 4 3, HCO-MEC-HSS-0850 1 2 2, HCO-MEC-HSS-0500 1 2 2, QUI-TRA-243-050ML 1 1 1, QUI-SIL-SIL-280ML 1 2 2, QUI-AER-LUB-400ML 1 1 2, LIM-TRA-TRAPO-COLOR 1 2 3, PRE-200-48 100 100 1, CIN-TEF-0075 1 2 2, REM-40-012-AL 100 100 1",
  "benicio corte": "ABS-COR-230-19-AC 1 3 3, HCO-SIE-2950-27-4-6 1 1 1, MTO-PLA-ELE-T80-01 1 2 3, MTO-LAS-LEN-D28-15 1 1 2, MTO-LAS-BOQ-D28-20 1 1 2, SOL-GAS-OXI-006 1 1 1",
  "benicio mecanizado": "HCO-INS-CNMG120408 1 3 4, HCO-MEC-HSS-0850 1 2 2, HCO-MAC-M08-MAQ 1 1 1, LIM-TRA-TRAPO-COLOR 1 1 2, QUI-AER-LUB-400ML 1 1 1",
  "gino pintura": "QUI-SOL-THINNER-020L 3 6 4, CPI-CIN-24 1 3 4, CPI-VAS-0600 5 10 3, PIN-DIL-EPO-020L 2 4 3, CPI-PAP-450 1 1 1, LIM-TRA-TRAPO-COLOR 1 2 2",
  "mirko tableros": "TRM-0250-PUN 100 100 2, CIN-AIS-19-NEG 1 1 3, PRE-200-48 100 100 2, CAB-UNI-0100-ROJ 5 15 2",
  "benicio mantenimiento": "QUI-GRA-EP2-016K 1 2 2, LIM-PAP-BOB 1 2 3, LIM-DET-LIM-004L 1 2 2, LIM-BOL-090-120 10 20 3, MTO-LUZ-LED-HIGHBAY-150 1 1 1, QUI-ACE-RED-ISO220-020L 2 4 1",
};
const PROTECCION = "EPP-GUA-DES-10 1 1 5, EPP-GUA-NIT-09 1 2 5, EPP-BAR-N95 2 5 4, EPP-ANT-CLA 1 1 2, EPP-AUD-END 2 4 3, EPP-GUA-SOL-10 1 1 1, EPP-CAL-BOT-42 1 1 1";

/** No entran en la reposición automática: tienen su propia historia. */
const APARTE = new Set(["TOAC-M06-040", "ARG-10", "ROD-6205-2RS", "QSL-0025-06"]);
/** Se compran en dólares. */
const EN_DOLARES = new Set(["PLC", "HMI", "MEX", "VFD", "SFO", "STE"]);
/** Pedidos que el proveedor todavía no mandó. */
const DEMORADOS = new Set(["CART-325-0660-001", "HMI-SIE-6AV2123-2DB03-0AX0"]);

/** Punto de venta, número que llevaba hace diez días y cuántos hace por día. */
export const NUMERACION: Record<string, { remito: [string, number, number]; factura: [string, number, number] }> = {
  QUE: { remito: ["0003", 12345, 4], factura: ["0003", 4391, 16] },
  ALG: { remito: ["0002", 8120, 5], factura: ["0002", 6204, 5] },
  CAL: { remito: ["0004", 3310, 3], factura: ["0004", 2987, 3] },
  OMB: { remito: ["0001", 1544, 3], factura: ["0001", 1320, 3] },
  LAP: { remito: ["0006", 21870, 9], factura: ["0006", 15022, 8] },
  JAC: { remito: ["0002", 8790, 4], factura: ["0002", 7311, 4] },
  CEI: { remito: ["0010", 40215, 21], factura: ["0010", 33870, 19] },
  CHA: { remito: ["0001", 2965, 3], factura: ["0001", 2411, 3] },
  TAL: { remito: ["0003", 9730, 6], factura: ["0003", 8841, 6] },
  ESP: { remito: ["0007", 18402, 7], factura: ["0007", 9120, 6] },
  MIS: { remito: ["0002", 5516, 4], factura: ["0002", 4870, 4] },
  ARO: { remito: ["0005", 11283, 5], factura: ["0005", 10066, 5] },
  PIQ: { remito: ["0001", 610, 1], factura: ["0001", 742, 1] },
};

/** Azar con semilla: la misma historia para la misma semilla. */
function dado(semilla: number) {
  let a = semilla;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const partir = (t: string) =>
  t.split(", ").map((x) => {
    const [codigo, ...n] = x.split(" ");
    return { codigo, n: n.map(Number) };
  });
const valoresDe = (f: Ficha) => CATALOGO.familia(f.familia)!.s.map((s, i) => (s.o || s.t ? (f.valores[i] ?? "") : Number(f.valores[i])));

/** La base como está hoy a la mañana. */
export function sembrar(hoy: string): Base {
  const b = new Base();
  const azar = dado(1042);
  const entre = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1));

  /* ---------- calendario ---------- */

  let inicio = `${sumarMeses(mes(hoy), -2)}-01`;
  while (!esHabil(inicio)) inicio = sumarDias(inicio, 1);
  const habiles: string[] = [];
  for (let d = inicio; d < hoy; d = sumarDias(d, 1)) if (esHabil(d)) habiles.push(d);
  const N = habiles.length;
  const RECIENTE = 18;
  const indice = (c: Cuando) => (c > 0 ? Math.max(1, Math.round(c * (N - RECIENTE))) : N + c);
  const fechaDe = (c: Cuando) => (c === 0 ? hoy : habiles[indice(c)]);

  const agenda: { f: string; n: number; hacer: () => void }[] = [];
  let turno = 0;
  /** Anota algo para un día y una hora. Se hace todo junto al final, en orden. */
  const agendar = (dia: string | undefined, hora: string, hacer: () => void) => {
    if (dia && dia <= hoy) agenda.push({ f: `${dia}T${hora}`, n: ++turno, hacer });
  };
  /** Tantos días hábiles después; undefined si todavía no llegó. */
  const despues = (dia: string, n: number) => {
    const d = sumarHabiles(dia, n);
    return d < hoy ? d : undefined;
  };
  let ahora = inicio;
  const estaFecha = () => ahora.slice(0, 10);
  let operaciones = 0;
  const hacer = <M extends Nombre>(quien: string, nombre: M, args: Args<M>): Resultado<M> =>
    ejecutar(b, nombre, args, { id: `s${++operaciones}`, usuarioId: quien, fecha: ahora });

  /* ---------- maestros ---------- */

  for (const x of PERSONAS) b.personas.agregar(x);
  ROLES.forEach((r, i) => {
    for (const f of Object.keys(MATRIZ) as Funcion[]) b.permisos.agregar({ id: `${r.id}.${f}`, rol: r.id, funcion: f, nivel: MATRIZ[f][i] as Nivel });
  });
  for (const x of SECTORES) b.sectores.agregar(x);
  for (const x of PROVEEDORES) b.proveedores.agregar(x);
  for (const x of UBICACIONES) b.ubicaciones.agregar(x);
  [1440, 1470, 1500].forEach((valor, i) => b.cotizaciones.agregar({ id: sumarMeses(mes(hoy), i - 2), valor }));
  for (const { terminada, pedida, entregaEn, externos, ...o } of OCS)
    b.ocs.agregar({
      ...o,
      estado: "abierta",
      fecha: pedida > 0 ? sumarHabiles(inicio, Math.round((pedida - 0.35) * 60)) : fechaDe(pedida),
      entrega: sumarHabiles(hoy, entregaEn),
      externos: externos.map(({ cuando, importe, ...x }) => ({ ...x, fecha: fechaDe(cuando), importe: importe * 100 })),
    });
  for (const x of PLANCHAS) b.planchas.agregar(x);
  INGRESOS_CHAPA.forEach(({ cuando, ...x }, i) => b.ingresosChapa.agregar({ ...x, id: `IC${i + 1}`, fecha: fechaDe(cuando), proveedorId: "NAN" }));
  CONSUMOS_CHAPA.forEach(({ cuando, oc, importe, ...x }, i) => b.consumosChapa.agregar({ ...x, id: `CC${i + 1}`, ocId: oc, fecha: fechaDe(cuando), importe: importe * 100 }));
  b.numerar("vale", ULTIMO_VALE + 1 - ENTREGAS.length - PENDIENTES.length);
  b.numerar("nota", 6930);
  b.numerar("solicitud", 120);
  b.numerar("conteo", 48);

  const art = (codigo: string): Articulo => {
    const a = b.articulos.por("codigo", codigo)[0];
    if (!a) throw new Error(`No existe ${codigo} en la demo`);
    return a;
  };
  const enStock = (a: Articulo) => b.series.por("articuloId", a.id).filter((s) => s.estado === "stock");
  /** Un renglón para entregar: si lleva serie, elige las primeras que haya. */
  const saca = (codigo: string, cantidad: number) => {
    const a = art(codigo);
    return { articuloId: a.id, cantidad, series: a.control === "s" ? enStock(a).slice(0, cantidad).map((s) => s.id) : undefined };
  };
  const serie = (proveedor: string) => `${proveedor}-${entre(10, 99)}${entre(1000, 9999)}`;

  /* ---------- artículos e inventario del primer día ---------- */

  const minuto = (n: number, desde = 8) => `${String(desde + Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  FICHAS.forEach((f, i) => {
    const grupo = CATALOGO.familia(f.familia)!.rubro.grupo;
    agendar(inicio, minuto(Math.floor(i / 5), 7), () => {
      const { articuloId, codigo } = hacer(grupo === "D" ? "irina" : "olga", "crearArticulo", {
        familia: f.familia,
        valores: valoresDe(f),
        ubicacionId: f.lugar,
        minimo: f.minimo,
        pedir: f.pedir,
        presentacion: f.presentacion,
        proveedorId: f.proveedor,
      });
      lista.set(codigo, f.precio * 100);
      if (f.texto)
        b.alias.agregar({ id: `AS${i + 1}`, articuloId, texto: f.texto, origen: b.proveedores.de(f.proveedor!).nombre, proveedorId: f.proveedor });
    });
    if (f.hay)
      agendar(inicio, minuto(i * 2), () => {
        const a = b.articulos.por("familia", f.familia).find((x) => x.ubicacionId === f.lugar)!;
        hacer("lino", "cargarInicial", {
          articuloId: a.id,
          cantidad: f.hay,
          precio: f.precio * 100,
          series: a.control === "s" ? Array.from({ length: f.hay }, () => serie(f.proveedor ?? "P")) : undefined,
          lotes: a.control === "l" ? lotesIniciales(a, f.hay) : undefined,
        });
      });
  });
  function lotesIniciales(a: Articulo, hay: number) {
    const viejo = Math.ceil(hay * 0.66);
    // Un lote de catalizador ya venció y uno de silicona está por vencer.
    const vence = a.familia === "PIN-CAT" ? -6 : a.familia === "QUI-SIL" ? 19 : entre(120, 260);
    return [
      { numero: `L${entre(2100, 2499)}`, vence: sumarDias(hoy, vence), cantidad: viejo },
      { numero: `L${entre(2500, 2899)}`, vence: sumarDias(hoy, entre(280, 420)), cantidad: hay - viejo },
    ].filter((l) => l.cantidad > 0);
  }

  /* ---------- listas de materiales y entregas ---------- */

  for (const l of LISTAS)
    agendar(fechaDe(l.cuando), "09:10", () => {
      const renglones = partir(l.lista).map((x) => ({ articuloId: art(x.codigo).id, cantidad: x.n[0], codigo: x.codigo }));
      hacer("irina", "cargarLista", { ocId: l.oc, renglones });
      if (l.reserva) hacer("irina", "reservar", { ocId: l.oc, renglones: renglones.filter((r) => !APARTE.has(r.codigo)) });
    });
  const sectorDe = (quien: string) => PERSONAS.find((x) => x.id === quien)!.sector;
  ENTREGAS.forEach((e, i) => {
    const dia = fechaDe(e.cuando);
    const destino: Destino = { tipo: "oc", id: e.oc, maquina: e.maquina };
    const pide = partir(e.falta ? `${e.lleva}, ${e.falta}` : e.lleva);
    let valeId = "";
    agendar(sumarHabiles(dia, -1) < inicio ? dia : sumarHabiles(dia, -1), `15:${String(10 + i).padStart(2, "0")}`, () => {
      ({ valeId } = hacer("tadeo", "pedirVale", {
        destino,
        personaId: e.quien,
        sector: sectorDe(e.quien),
        para: "mañana",
        renglones: pide.map((x) => ({ articuloId: art(x.codigo).id, cantidad: x.n[0] })),
      }));
    });
    agendar(dia, `08:${String(20 + (i % 30)).padStart(2, "0")}`, () => hacer("lino", "prepararVale", { valeId }));
    agendar(dia, `09:${String(20 + (i % 30)).padStart(2, "0")}`, () =>
      hacer("lino", "entregar", { destino, personaId: e.quien, valeId, renglones: partir(e.lleva).map((x) => saca(x.codigo, x.n[0])) }),
    );
  });
  for (const v of PENDIENTES)
    agendar(fechaDe(v.cuando), v.hora, () =>
      hacer("tadeo", "pedirVale", {
        destino: { tipo: "oc", id: v.oc, maquina: v.maquina },
        personaId: v.quien,
        sector: sectorDe(v.quien),
        para: v.para,
        comentario: v.comentario,
        renglones: partir(v.pide).map((x) => ({ articuloId: art(x.codigo).id, cantidad: x.n[0] })),
      }),
    );

  /* ---------- compras ---------- */

  // Los tres papeles de la historia del tornillo ya tienen su número.
  const usados = new Set(["QUEremito0003-00012345", "QUEfactura0003-00004310", "QUEfactura0003-00004521"]);
  const papelDe = (proveedorId: string, tipo: "remito" | "factura") => {
    const [punto, base, porDia] = NUMERACION[proveedorId][tipo];
    let n = base + (habiles.indexOf(estaFecha()) - N + 10) * porDia;
    const numero = () => `${punto}-${String(n).padStart(8, "0")}`;
    while (usados.has(proveedorId + tipo + numero())) n++;
    usados.add(proveedorId + tipo + numero());
    return numero();
  };
  /** La nota de pedido que se hizo en dólares, con su tipo de cambio. */
  const enDolares = new Map<string, number>();
  const redondo = (centavos: number) => (centavos > 1e6 ? Math.round(centavos / 1e4) * 1e4 : centavos > 1e5 ? Math.round(centavos / 1e3) * 1e3 : Math.round(centavos / 100) * 100);
  const lista = new Map([["CAB-UNI-0100-BLA", 62_000]]);
  const precioDeHoy = (a: Articulo) => {
    const hoyVale = cotizacion(b, ahora);
    // Lo que nunca se compró sale del precio de lista.
    const usd = (a.ultimoPrecio ?? lista.get(a.codigo)!) / cotizacion(b, a.ultimaCompra ?? inicio);
    return EN_DOLARES.has(a.familia) ? Math.round(usd) * hoyVale : redondo(usd * hoyVale * (0.995 + azar() * 0.02));
  };

  /** Arma la nota de pedido y la hace andar hasta donde llegue la fecha. */
  const pedir = (proveedorId: string, renglones: { codigo: string; cantidad: number; precio?: number }[], op: { demora?: number; hasta?: "borrador" | "para aprobar" | "aprobada" | "enviada"; comentario?: string } = {}) => {
    const { notaId } = hacer("brenda", "crearNota", {
      proveedorId,
      comentario: op.comentario,
      renglones: renglones.map((r) => ({ articuloId: art(r.codigo).id, cantidad: r.cantidad, precio: r.precio ?? precioDeHoy(art(r.codigo)) })),
    });
    if (renglones.every((r) => EN_DOLARES.has(art(r.codigo).familia))) enDolares.set(notaId, cotizacion(b, ahora));
    if (op.hasta === "borrador") return notaId;
    hacer("brenda", "avanzarNota", { notaId, a: "para aprobar" });
    if (op.hasta === "para aprobar") return notaId;
    agendar(estaFecha(), "15:30", () => {
      hacer("olga", "avanzarNota", { notaId, a: "aprobada" });
      if (op.hasta !== "aprobada") hacer("brenda", "avanzarNota", { notaId, a: "enviada" });
    });
    if (!op.hasta) agendar(despues(estaFecha(), op.demora ?? entre(3, 6)), `10:${entre(10, 55)}`, () => llegar(notaId));
    return notaId;
  };

  /** Llega el pedido, con remito, y días después la factura. */
  const llegar = (notaId: string) => {
    const nota = b.notas.de(notaId);
    const vienen = b.renglonesNota.por("notaId", notaId).filter((r) => faltaLlegar(r) && !DEMORADOS.has(b.articulos.de(r.articuloId).codigo));
    if (!vienen.length) return;
    const resta = N - habiles.indexOf(estaFecha());
    // Cada tanto llega menos de lo que dice el papel.
    const corto = resta > 8 && azar() < 0.09 ? vienen.find((r) => r.cantidad >= 20 && b.articulos.de(r.articuloId).unidad === "u") : undefined;
    const { recepcionId } = hacer("lino", "recibir", {
      proveedorId: nota.proveedorId,
      tipo: "remito",
      documento: papelDe(nota.proveedorId, "remito"),
      fechaDocumento: estaFecha(),
      notaId,
      renglones: vienen.map((r) => {
        const a = b.articulos.de(r.articuloId);
        return {
          texto: nombreEnPapel(a, nota.proveedorId),
          articuloId: a.id,
          segunPapel: r.cantidad,
          cantidad: r === corto ? r.cantidad - Math.max(1, Math.round(r.cantidad * 0.1)) : r.cantidad,
          series: a.control === "s" ? Array.from({ length: r.cantidad }, () => serie(nota.proveedorId)) : undefined,
          lote: a.control === "l" ? { numero: `L${entre(2900, 3400)}`, vence: sumarDias(hoy, entre(300, 540)) } : undefined,
        };
      }),
    });
    if (nota.proveedorId === "ESP") {
      // Con cada carga de gas vuelven los tubos vacíos.
      for (const r of vienen) {
        const vacios = b.articulos.de(r.articuloId).control === "e" ? Math.min(r.cantidad, envasesDe({ b }, r.articuloId).afuera) : 0;
        if (vacios > 0) hacer("lino", "devolverEnvase", { articuloId: r.articuloId, proveedorId: "ESP", cantidad: vacios, remito: `0001-${String(2200 + b.envases.cantidad).padStart(8, "0")}` });
      }
      return; // Factura una vez por semana, varios remitos juntos.
    }
    // Los últimos remitos todavía esperan su factura.
    agendar(despues(estaFecha(), resta <= 5 ? 9 : entre(1, 4)), `12:${entre(10, 55)}`, () => facturar(nota.proveedorId, [recepcionId], notaId));
  };
  const nombreEnPapel = (a: Articulo, proveedorId: string) => b.alias.por("articuloId", a.id).find((x) => x.proveedorId === proveedorId)?.texto ?? a.descripcion;

  const facturar = (proveedorId: string, recepciones: string[], notaId?: string) => {
    const dolar = notaId ? enDolares.get(notaId) : undefined;
    const resta = N - habiles.indexOf(estaFecha());
    const rs = recepciones.flatMap((id) => b.renglonesRecepcion.por("recepcionId", id)).filter((r) => sinFacturar(r) > 0);
    if (!rs.length) return;
    const falto = rs.some((r) => r.cantidad < r.segunPapel);
    const caro = resta > 5 && !dolar && !falto && azar() < 0.16 ? entre(0, rs.length - 1) : -1;
    const { facturaId, estado } = hacer("olga", "cargarFactura", {
      proveedorId,
      numero: papelDe(proveedorId, "factura"),
      fecha: estaFecha(),
      moneda: dolar ? "USD" : "ARS",
      cotizacion: dolar ?? 1,
      notaId,
      renglones: rs.map((r, i) => ({
        texto: r.texto,
        articuloId: r.articuloId,
        cantidad: r.segunPapel,
        precio: dolar ? r.precioProvisorio / dolar : i === caro ? redondo(r.precioProvisorio * (1.03 + azar() * 0.06)) : r.precioProvisorio,
        tratamiento: "stock" as const,
      })),
    });
    if (estado !== "con diferencias") return;
    agendar(despues(estaFecha(), 1), "10:15", () => {
      for (const rf of b.renglonesFactura.por("facturaId", facturaId)) {
        if (rf.estado !== "diferencia") continue;
        if (rf.motivo === "cantidad") hacer("brenda", "resolverCruce", { decisiones: [{ renglonId: rf.id, decision: "reclamar faltante" }] });
        else hacer("olga", "resolverCruce", { decisiones: [{ renglonId: rf.id, decision: azar() < 0.6 ? "aprobar" : "reclamar precio" }] });
      }
      const reclamos = b.reclamos.todas().filter((r) => r.estado === "pendiente" && b.renglonesFactura.get(r.renglonFacturaId)?.facturaId === facturaId);
      for (const r of reclamos)
        agendar(despues(estaFecha(), entre(5, 9)), "12:05", () =>
          hacer("brenda", "resolverReclamo", { reclamoId: r.id, resultado: "nota de crédito", numero: `${NUMERACION[proveedorId].factura[0]}-${String(300 + entre(0, 80)).padStart(8, "0")}` }),
        );
    });
  };

  // Lunes, miércoles y viernes Compras repone lo que está bajo el mínimo o le falta a una OC.
  habiles.forEach((dia, i) => {
    const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
    if (i > 0 && i < N - 5 && semana % 2 === 1)
      agendar(dia, "10:20", () => {
        const grupos = new Map<string, { codigo: string; cantidad: number; urgente: boolean }[]>();
        for (const x of aReponer(b)) {
          const a = x.articulo;
          if (!a.proveedorId || APARTE.has(a.codigo)) continue;
          const k = a.proveedorId + (EN_DOLARES.has(a.familia) ? ":usd" : "");
          grupos.set(k, [...(grupos.get(k) ?? []), { codigo: a.codigo, cantidad: x.sugerido, urgente: x.urgente }]);
        }
        for (const [k, xs] of grupos) if (xs.length > 1 || xs[0].urgente || azar() < 0.4) pedir(k.slice(0, 3), xs);
      });
    // Los viernes llega una sola factura por todos los remitos de la semana.
    if (semana === 5 && i < N - 1)
      agendar(dia, "12:40", () => {
        const rs = sinFactura(b).filter((r) => r.proveedorId === "ESP" && r.fecha.slice(0, 10) < dia);
        if (rs.length) facturar("ESP", rs.map((r) => r.id));
      });
  });

  // El faltante de los motores con freno para los tres transportadores, y los tres grupos que se arman acá.
  agendar(fechaDe(0.05), "10:40", () => pedir("CAL", [{ codigo: "MTF-063-B14-0033-4P", cantidad: 2 }, { codigo: "NMRV-030-063-I0600-063B14", cantidad: 2 }], { demora: 4 }));
  agendar(fechaDe(0.6), "10:40", () => pedir("CAL", [{ codigo: "MTF-063-B14-0033-4P", cantidad: 3 }, { codigo: "NMRV-030-063-I0600-063B14", cantidad: 3 }], { demora: 5, comentario: "Grupos motrices de la OC 1042" }));
  for (const c of [0.5, -9, -1])
    agendar(fechaDe(c), "13:30", () => {
      const materiales = ["MTF-063-B14-0033-4P", "NMRV-030-063-I0600-063B14", "STD-LC-008"].map((x) => saca(x, 1));
      hacer("lino", "armar", { articuloId: art("STD-GM-0033-I0600-P1").id, cantidad: 1, materiales });
    });

  /* ---------- todos los días: mostrador, protección personal y conteos ---------- */

  const retira = (lista: string, personaId: string, destino: Destino, cuantos: number) => {
    const opciones = partir(lista).flatMap((x) => Array<typeof x>(x.n[2]).fill(x));
    const elegidos = new Map<string, number>();
    for (let i = 0; i < cuantos; i++) {
      const x = opciones[entre(0, opciones.length - 1)];
      const q = x.n[0] >= 100 ? x.n[0] : entre(x.n[0], x.n[1]);
      if (!elegidos.has(x.codigo) && disponible(b, art(x.codigo)) >= q) elegidos.set(x.codigo, q);
    }
    if (elegidos.size) hacer("lino", "entregar", { destino, personaId, renglones: [...elegidos].map(([c, q]) => saca(c, q)) });
  };
  /** Las columnas de cajones que tienen algo, para contar una distinta cada vez. */
  const contables = () => {
    const con = new Set(b.existencias.todas().map((e) => e.ubicacionId.slice(0, 4)));
    return [...new Set(UBICACIONES.filter((u) => u.tipo === "cajon").map((u) => u.id.slice(0, 4)))].filter((c) => con.has(c) && c !== "D-01");
  };
  let columna = 0;
  habiles.forEach((dia, i) => {
    if (i === 0) return;
    const sectores = Object.keys(MOSTRADOR);
    for (let k = entre(2, 4); k > 0; k--) {
      const s = sectores[entre(0, sectores.length - 1)];
      const [quien, sector] = s.split(" ");
      agendar(dia, `${10 + k * 2 - 2}:${entre(10, 58)}`, () => retira(MOSTRADOR[s], quien, { tipo: "sector", id: sector }, entre(1, 3)));
    }
    if (azar() < 0.55) {
      const quien = ["tobias", "mirko", "benicio", "gino", "tadeo"][entre(0, 4)];
      agendar(dia, `07:${entre(35, 58)}`, () => retira(PROTECCION, quien, { tipo: "persona", id: quien }, entre(1, 2)));
    }
    const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
    if (semana % 2 === 0 && i < N - 4) {
      const n = columna++;
      agendar(dia, "14:40", () => {
        const c = contables();
        contar(c[n % c.length]);
      });
    }
  });
  const contar = (donde: string, diferencias?: Record<string, number>) => {
    const hay = b.existencias.todas().filter((e) => e.ubicacionId.startsWith(donde) && b.articulos.de(e.articuloId).control !== "s");
    if (!hay.length) return;
    const { conteoId } = hacer("lino", "abrirConteo", { motivo: `Estantería ${donde[0]}, columna ${Number(donde.slice(2))}`, renglones: hay.map((e) => ({ articuloId: e.articuloId, ubicacionId: e.ubicacionId })) });
    const contado: Record<string, number> = {};
    for (const r of b.renglonesConteo.por("conteoId", conteoId)) {
      const a = b.articulos.de(r.articuloId);
      const sistema = b.existencias.de(`${a.id}|${r.ubicacionId}`).cantidad;
      const falla = !diferencias && !APARTE.has(a.codigo) && a.unidad === "u" && sistema > 3 && azar() < 0.09;
      contado[r.id] = Math.max(0, sistema + (diferencias?.[a.codigo] ?? (falla ? (azar() < 0.7 ? -1 : 1) * Math.max(1, Math.round(sistema * 0.03)) : 0)));
    }
    const { conDiferencia } = hacer("lino", "cargarConteo", { conteoId, contado });
    if (conDiferencia && !diferencias) agendar(despues(estaFecha(), 1), "11:30", () => hacer("olga", "resolverConteo", { conteoId, decisiones: {} }));
  };
  agendar(fechaDe(-1), "14:20", () => contar("D-01", { "GMO-SIE-3RV2011-1BA10": -1, "AEL-SIE-3RV2901-1E": 1 }));

  /* ---------- el tornillo que explica todo ---------- */

  const nombre = "BULON ALLEN 6X40 NEGRO";
  agendar(fechaDe(-15), "09:35", () =>
    hacer("lino", "recibir", {
      proveedorId: "QUE",
      tipo: "factura",
      documento: "0003-00004310",
      fechaDocumento: estaFecha(),
      renglones: [{ texto: nombre, articuloId: art("TOAC-M06-040").id, segunPapel: 100, cantidad: 100, precio: 20_000 }],
    }),
  );
  let nota7001 = "";
  agendar(fechaDe(-12), "09:15", () => {
    b.numerar("nota", 7001);
    nota7001 = pedir("QUE", [
      { codigo: "TOAC-M06-040", cantidad: 200, precio: 23_000 },
      { codigo: "ROD-6205-2RS", cantidad: 10, precio: 410_000 },
      { codigo: "QSL-0025-06", cantidad: 50, precio: 89_000 },
    ], { hasta: "enviada" });
  });
  const tres = () =>
    (
      [
        ["TOAC-M06-040", nombre, 200, 200],
        ["ROD-6205-2RS", "RULEMAN 6205 2RS", 10, 10],
        ["QSL-0025-06", "RACOR CODO 1/4 X 6", 50, 40],
      ] as const
    ).map(([codigo, texto, segunPapel, cantidad]) => ({ texto, articuloId: art(codigo).id, segunPapel, cantidad }));
  agendar(fechaDe(-10), "10:05", () =>
    hacer("lino", "recibir", { proveedorId: "QUE", tipo: "remito", documento: "0003-00012345", fechaDocumento: estaFecha(), notaId: nota7001, renglones: tres() }),
  );
  agendar(fechaDe(-2), "11:20", () =>
    hacer("olga", "cargarFactura", {
      proveedorId: "QUE",
      numero: "0003-00004521",
      fecha: fechaDe(-3),
      moneda: "ARS",
      cotizacion: 1,
      notaId: nota7001,
      renglones: tres().map((r, i) => ({ texto: r.texto, articuloId: r.articuloId, cantidad: r.segunPapel, precio: [24_500, 410_000, 89_000][i], tratamiento: "stock" as const })),
    }),
  );

  /* ---------- pedidos en cada estado ---------- */

  agendar(fechaDe(-5), "11:40", () =>
    pedir("JAC", [{ codigo: "TUB-PU-06-04", cantidad: 100 }, { codigo: "QS-0025-06", cantidad: 50 }, { codigo: "SIL-0025", cantidad: 16 }, { codigo: "EVN-FES-VUVG-L10-M52", cantidad: 2 }], { hasta: "enviada" }),
  );
  agendar(fechaDe(-4), "11:40", () => pedir("CAL", [{ codigo: "MTA-071-B14-0050-4P", cantidad: 2 }, { codigo: "NMRV-050-I0030-071B14", cantidad: 1 }], { hasta: "enviada" }));
  agendar(fechaDe(-2), "11:10", () => pedir("ARO", [{ codigo: "EPP-GUA-DES-10", cantidad: 20 }, { codigo: "EPP-BAR-N95", cantidad: 60 }, { codigo: "LIM-PAP-BOB", cantidad: 8 }], { hasta: "aprobada" }));
  agendar(fechaDe(-1), "11:10", () => pedir("MIS", [{ codigo: "HCO-INS-CNMG120408", cantidad: 10 }, { codigo: "ABS-COR-115-10-AC", cantidad: 50 }, { codigo: "HCO-MEC-HSS-0850", cantidad: 10 }], { hasta: "para aprobar" }));
  agendar(fechaDe(-1), "16:40", () => pedir("QUE", [{ codigo: "TUA-M08", cantidad: 400 }, { codigo: "TOAC-M10-030", cantidad: 200 }], { hasta: "borrador", comentario: "Falta confirmar el precio de la tuerca" }));

  /* ---------- lo que se sale de lo común ---------- */

  // La factura llegó antes que los cartuchos.
  agendar(fechaDe(-3), "12:30", () => {
    const a = art("CART-325-0660-001");
    const pedida = b.renglonesNota.por("articuloId", a.id).at(-1);
    hacer("olga", "cargarFactura", {
      proveedorId: "CHA",
      numero: papelDe("CHA", "factura"),
      fecha: estaFecha(),
      moneda: "ARS",
      cotizacion: 1,
      notaId: pedida?.notaId,
      renglones: [{ texto: "CARTUCHO D325 X 660", articuloId: a.id, cantidad: 2, precio: pedida?.precio ?? a.ultimoPrecio ?? 19_600_000, tratamiento: "stock" }],
    });
  });
  // Un servicio que no pasa por el pañol va derecho a la OC.
  agendar(fechaDe(-9), "12:20", () =>
    hacer("olga", "cargarFactura", {
      proveedorId: "PIQ",
      numero: papelDe("PIQ", "factura"),
      fecha: estaFecha(),
      moneda: "ARS",
      cotizacion: 1,
      renglones: [{ texto: "Zincado de tres cadenas de arrastre", cantidad: 1, precio: 64_000_000, tratamiento: "servicio", ocId: "1042" }],
    }),
  );
  agendar(fechaDe(0.6), "13:20", () =>
    hacer("lino", "devolver", { destino: { tipo: "oc", id: "1039", maquina: "Transportador" }, personaId: "tadeo", renglones: [{ articuloId: art("TUA-M12").id, cantidad: 8 }] }),
  );
  agendar(fechaDe(-6), "13:20", () =>
    hacer("lino", "devolver", { destino: { tipo: "oc", id: "1042", maquina: "Transportador 1" }, personaId: "tadeo", renglones: [{ articuloId: art("ARP-13").id, cantidad: 6 }] }),
  );
  agendar(fechaDe(0.4), "13:40", () => hacer("lino", "trasladar", { articuloId: art("ARP-08").id, desdeId: "B-02-6", haciaId: "A-06-4", cantidad: 500 }));
  // Una entrega cargada dos veces, y anulada en el momento.
  agendar(fechaDe(0.66), "15:05", () => hacer("lino", "entregar", { destino: { tipo: "sector", id: "mecanizado" }, personaId: "benicio", renglones: [{ articuloId: art("TOH-M08-025").id, cantidad: 40 }] }));
  agendar(fechaDe(0.66), "15:06", () => {
    const { grupo } = hacer("lino", "entregar", { destino: { tipo: "sector", id: "mecanizado" }, personaId: "benicio", renglones: [{ articuloId: art("TOH-M08-025").id, cantidad: 40 }] });
    agendar(estaFecha(), "15:09", () => hacer("lino", "anular", { grupo, motivo: "Se cargó dos veces" }));
  });
  // Bajas: una aprobada hace tiempo y otra que espera.
  agendar(fechaDe(0.45), "16:10", () => {
    const { bajaId } = hacer("lino", "pedirBaja", { articuloId: art("EPP-ANT-CLA").id, cantidad: 2, motivo: "Rotura", detalle: "Se rayaron en la estantería", conFoto: true });
    agendar(despues(estaFecha(), 1), "11:40", () => hacer("olga", "resolverBaja", { bajaId, aprobar: true }));
  });
  agendar(fechaDe(-1), "15:20", () => {
    const a = art("PIN-CAT-EPO-001L");
    const lote = b.lotes.por("articuloId", a.id).find((l) => l.vence < hoy && l.saldo > 0);
    if (lote) hacer("lino", "pedirBaja", { articuloId: a.id, cantidad: Math.min(2, lote.saldo), loteId: lote.id, motivo: "Vencido", detalle: "Latas endurecidas del lote viejo", conFoto: true });
  });
  // Herramientas prestadas: algunas volvieron, una está pasada de fecha.
  const prestamo = (cuando: Cuando, codigo: string, personaId: string, vuelve: number | null, plazo: number) =>
    agendar(fechaDe(cuando), "08:05", () => {
      const a = art(codigo);
      const { prestamoId } = hacer("lino", "prestar", { articuloId: a.id, personaId, cantidad: 1, serieId: a.control === "s" ? enStock(a)[0].id : undefined, vence: sumarHabiles(estaFecha(), plazo) });
      if (vuelve != null) agendar(despues(estaFecha(), vuelve), "16:30", () => hacer("lino", "devolverPrestamo", { prestamoId }));
    });
  prestamo(0.3, "HER-MAN-EXTRACTOR-3-PATAS", "tadeo", 2, 2);
  prestamo(0.5, "HER-MAN-LLAVE-COMB-17", "benicio", 1, 1);
  prestamo(0.8, "HER-MAN-TORQUIMETRO-200NM", "tadeo", 3, 2);
  prestamo(-9, "HER-MAN-TORQUIMETRO-200NM", "mirko", null, 5);
  prestamo(-3, "HER-ELE-AMOLADORA-115", "tobias", null, 5);
  prestamo(-1, "HER-MAN-LLAVE-COMB-17", "tadeo", null, 3);

  /* ---------- catálogo: lo que alguien pidió ---------- */

  agendar(fechaDe(0.35), "10:50", () => {
    const { solicitudId } = hacer("lino", "solicitar", { tipo: "sin clasificar", detalle: "Bulón allen 8 x 25 que mandó la bulonera de muestra", grupo: "D", unidad: "u", ubicacionId: "A-06-2" });
    agendar(despues(estaFecha(), 1), "09:40", () =>
      hacer("irina", "resolverSolicitud", { solicitudId, accion: "unir", unirA: art("TOAC-M08-025").id, respuesta: "Es el mismo tornillo, ya tenía código." }),
    );
  });
  agendar(fechaDe(0.6), "11:50", () => {
    const { solicitudId } = hacer("lino", "solicitar", { tipo: "valor", familia: "CAB-UNI", valores: ["0100", "BLA"], dato: "Color", clave: "BLA", texto: "blanco", ubicacionId: "R-06-6", minimo: 100, pedir: 100, proveedorId: "CEI" });
    agendar(despues(estaFecha(), 1), "09:45", () => hacer("irina", "resolverSolicitud", { solicitudId, accion: "aprobar" }));
  });
  agendar(fechaDe(-4), "12:15", () =>
    hacer("brenda", "solicitar", {
      tipo: "familia",
      detalle: "Compramos dos por año y hoy no tienen dónde entrar",
      familia: {
        id: "SOL-REG",
        nombre: "Regulador de gas",
        rubroId: "sold",
        unidad: "u",
        control: "q",
        tramos: [
          { l: "Gas", o: [["ARG", "argón"], ["OXI", "oxígeno"], ["ACE", "acetileno"]], x: "ARG" },
          { l: "Caudal", p: 2, x: 25, u: "l/min" },
        ],
      },
    }),
  );
  agendar(fechaDe(-2), "15:40", () => {
    const { articuloId } = hacer("lino", "solicitar", { tipo: "sin clasificar", detalle: "Visor de caudal de 1\" con aletas", grupo: "D", unidad: "u", ubicacionId: "A-06-5", proveedorId: "LAP" });
    hacer("lino", "recibir", {
      proveedorId: "LAP",
      tipo: "interno",
      documento: "",
      fechaDocumento: estaFecha(),
      motivo: "El chofer no trajo el remito",
      renglones: [{ texto: "Visor de caudal de 1\" con aletas", articuloId: articuloId!, segunPapel: 2, cantidad: 2 }],
    });
  });

  /* ---------- cierre ---------- */

  const mesPasado = sumarMeses(mes(hoy), -1);
  agendar(habiles.filter((d) => mes(d) === mesPasado)[3], "16:50", () => hacer("olga", "cerrarMes", { mes: sumarMeses(mesPasado, -1) }));
  for (const o of OCS) if (o.terminada) agendar(fechaDe(-1), "17:00", () => b.ocs.cambiar(o.id, { estado: "terminada" }));

  /* ---------- a correr ---------- */

  while (agenda.length) {
    let i = 0;
    for (let k = 1; k < agenda.length; k++) if (agenda[k].f < agenda[i].f || (agenda[k].f === agenda[i].f && agenda[k].n < agenda[i].n)) i = k;
    const [paso] = agenda.splice(i, 1);
    ahora = paso.f;
    paso.hacer();
  }
  return b;
}

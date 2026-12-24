/**
 * Papeles de muestra para probar la carga con foto. La lectura está simulada:
 * devuelve estos datos, que ya se conocen, en vez de pedírselos a una IA.
 */
import type { Base } from "@/lib/motor";
import type { IngresoChapa, Tratamiento } from "@/lib/motor/tipos";
import { NUMERACION } from "./semillas";

export interface RenglonPapel {
  texto: string;
  cantidad: number;
  unidad: string;
  /** centavos por unidad, sin IVA. Solo en las facturas. */
  precio?: number;
  series?: string[];
  tratamiento?: Tratamiento;
}
export interface PapelDeMuestra {
  id: string;
  /** qué se ve al probar con este */
  prueba: string;
  tipo: "remito" | "factura";
  proveedorId: string;
  numero: string;
  fecha: string;
  notaId?: string;
  renglones: RenglonPapel[];
  /** escrito a mano al pie */
  aMano?: string;
}

/** Los papeles que podrían llegar hoy. `desde` es el día en que arranca la demo. */
export function papelesDeMuestra(b: Base, desde: string): PapelDeMuestra[] {
  const nota = (proveedorId: string, codigo: string) =>
    b.notas
      .todas()
      .filter((n) => n.proveedorId === proveedorId && n.fecha.slice(0, 10) < desde && b.renglonesNota.por("notaId", n.id).some((r) => b.articulos.de(r.articuloId).codigo === codigo))
      .at(-1)!;
  const precio = (notaId: string, codigo: string) => b.renglonesNota.por("notaId", notaId).find((r) => b.articulos.de(r.articuloId).codigo === codigo)!.precio;
  /** El número que le tocaría hoy a ese proveedor. */
  const sigue = (proveedorId: string, tipo: "remito" | "factura") => {
    const [punto, base, porDia] = NUMERACION[proveedorId][tipo];
    return `${punto}-${String(base + 10 * porDia + 2).padStart(8, "0")}`;
  };
  const deJacaranda = nota("JAC", "EVN-FES-VUVG-L10-M52");
  const deCalden = nota("CAL", "MTA-071-B14-0050-4P");
  const deCeibo = nota("CEI", "HMI-SIE-6AV2123-2DB03-0AX0");
  const repetido = b.recepciones.todas().find((r) => r.proveedorId === "QUE" && r.documento === "0003-00012345")!;
  return [
    {
      id: "jacaranda",
      prueba: "Trae menos silenciadores que los pedidos y una pieza que la app no conoce.",
      tipo: "remito",
      proveedorId: "JAC",
      numero: sigue("JAC", "remito"),
      fecha: desde,
      notaId: deJacaranda.id,
      renglones: [
        { texto: "TUBO PU 6X4 AZUL", cantidad: 100, unidad: "m" },
        { texto: "RACOR RECTO 1/4 X 6", cantidad: 50, unidad: "u" },
        { texto: "SILENCIADOR ROSCA 1/4", cantidad: 12, unidad: "u" },
        { texto: "ELECTROVALV 5/2 24V", cantidad: 2, unidad: "u" },
        { texto: "RACOR T ROSCA 1/4 X 6", cantidad: 10, unidad: "u" },
      ],
      aMano: "Quedan 4 silenc. pendientes",
    },
    {
      id: "calden",
      prueba: "Son motores: cada uno entra con su número de serie. Vino la factura y se cruza sola.",
      tipo: "factura",
      proveedorId: "CAL",
      numero: sigue("CAL", "factura"),
      fecha: desde,
      notaId: deCalden.id,
      renglones: [
        { texto: "MOTOR 1/2 HP 4P B14", cantidad: 2, unidad: "u", precio: precio(deCalden.id, "MTA-071-B14-0050-4P"), series: ["7104-22618", "7104-22619"] },
        { texto: "REDUCTOR 50 I=30 PAM71", cantidad: 1, unidad: "u", precio: precio(deCalden.id, "NMRV-050-I0030-071B14"), series: ["2611-05572"] },
      ],
    },
    {
      id: "ceibo",
      prueba: "Un vale lo está esperando: entra y sale en el mismo paso.",
      tipo: "remito",
      proveedorId: "CEI",
      numero: sigue("CEI", "remito"),
      fecha: desde,
      notaId: deCeibo.id,
      renglones: [{ texto: "PANEL KTP400", cantidad: 1, unidad: "u", series: ["K7X42816"] }],
    },
    {
      id: "repetido",
      prueba: "Ya se cargó hace unos días. La app avisa y no lo suma otra vez.",
      tipo: "remito",
      proveedorId: "QUE",
      numero: repetido.documento,
      fecha: repetido.fechaDocumento,
      notaId: repetido.notaId,
      renglones: b.renglonesRecepcion.por("recepcionId", repetido.id).map((r) => ({ texto: r.texto, cantidad: r.segunPapel, unidad: b.articulos.de(r.articuloId).unidad })),
    },
  ];
}

/** Una factura para probar el cruce de la chapa. La galvanizada viene con kilos de más. */
export function facturaDeChapaDeMuestra(x: IngresoChapa) {
  const galvanizada = x.material.startsWith("Galv");
  const kilos = galvanizada ? x.kilos + 12 : x.kilos;
  const porKilo = galvanizada ? 265_000 : x.material.startsWith("AISI") ? 930_000 : 195_000;
  return { numero: `0005-000${19_000 + (Number(x.remito.slice(-3)) % 1000)}`, kilos, importe: kilos * porKilo };
}

/** Personas, proveedores, lugares y órdenes de compra de la demo. Todo inventado. */
import type { CostoExterno, IngresoChapa, Oc, Persona, Plancha, Proveedor, Sector, Ubicacion } from "@/lib/motor/tipos";

export const PERSONAS: Persona[] = [
  { id: "lino", nombre: "Lino Barrera", rol: "panol", sector: "Pañol", usuario: true },
  { id: "tadeo", nombre: "Tadeo Ochoa", rol: "taller", sector: "Armado", usuario: true },
  { id: "irina", nombre: "Irina Salcedo", rol: "ingenieria", sector: "Ingeniería", usuario: true },
  { id: "brenda", nombre: "Brenda Luque", rol: "compras", sector: "Compras", usuario: true },
  { id: "olga", nombre: "Olga Maidana", rol: "administracion", sector: "Administración", usuario: true },
  { id: "fermin", nombre: "Fermín Cisterna", rol: "direccion", sector: "Dirección", usuario: true },
  { id: "tobias", nombre: "Tobías Lascano", rol: "taller", sector: "Soldadura", usuario: false },
  { id: "mirko", nombre: "Mirko Belmonte", rol: "taller", sector: "Tableros", usuario: false },
  { id: "benicio", nombre: "Benicio Roldán", rol: "taller", sector: "Mecanizado", usuario: false },
  { id: "gino", nombre: "Gino Peralta", rol: "taller", sector: "Pintura", usuario: false },
];

export const SECTORES: Sector[] = [
  { id: "armado", nombre: "Armado" },
  { id: "soldadura", nombre: "Soldadura" },
  { id: "tableros", nombre: "Tableros" },
  { id: "mecanizado", nombre: "Mecanizado" },
  { id: "corte", nombre: "Corte y plegado" },
  { id: "pintura", nombre: "Pintura" },
  { id: "mantenimiento", nombre: "Mantenimiento" },
];

export const PROVEEDORES: Proveedor[] = [
  { id: "QUE", nombre: "Bulonera Quebracho", detalle: "Bulonería, herrajes y accesorios" },
  { id: "ALG", nombre: "Rodamientos Algarrobo", detalle: "Rodamientos, transmisión y plásticos técnicos" },
  { id: "CAL", nombre: "Motores Caldén", detalle: "Motores, reductores y ventiladores" },
  { id: "OMB", nombre: "Bombas Ombú", detalle: "Bombas, sellos e hidráulica" },
  { id: "LAP", nombre: "Cañerías Lapacho", detalle: "Caños, accesorios, válvulas y barras" },
  { id: "JAC", nombre: "Neumática Jacarandá", detalle: "Racores, cilindros y electroválvulas" },
  { id: "CEI", nombre: "Eléctrica Ceibo", detalle: "Tableros, automatización y cables" },
  { id: "CHA", nombre: "Filtros Chañar", detalle: "Filtración e imanes" },
  { id: "TAL", nombre: "Pinturas Tala", detalle: "Pinturas, diluyentes y enmascarado" },
  { id: "ESP", nombre: "Soldadura Espinillo", detalle: "Gases, alambres y consumibles de corte" },
  { id: "MIS", nombre: "Herramientas Mistol", detalle: "Abrasivos, herramientas de corte y de mano" },
  { id: "ARO", nombre: "Seguridad Aromito", detalle: "Protección personal, químicos y limpieza" },
  { id: "NAN", nombre: "Chapas Ñandubay", detalle: "Chapa en planchas" },
  { id: "PIQ", nombre: "Zincados Piquillín", detalle: "Tratamientos de superficie" },
  { id: "MOL", nombre: "Fletes Molle", detalle: "Transporte" },
];

export interface Estante {
  id: string;
  guarda: string;
  tipo: Ubicacion["tipo"];
  columnas: number;
  niveles: number;
}
export const ESTANTES: Estante[] = [
  { id: "A", guarda: "Tornillos y herrajes", tipo: "cajon", columnas: 6, niveles: 6 },
  { id: "B", guarda: "Tuercas, arandelas y remaches", tipo: "cajon", columnas: 5, niveles: 6 },
  { id: "C", guarda: "Rodamientos y transmisión", tipo: "cajon", columnas: 5, niveles: 6 },
  { id: "D", guarda: "Eléctrico y sensores", tipo: "cajon", columnas: 7, niveles: 6 },
  { id: "E", guarda: "Cañería, válvulas y neumática", tipo: "cajon", columnas: 6, niveles: 6 },
  { id: "F", guarda: "Soldadura, abrasivos y protección", tipo: "cajon", columnas: 6, niveles: 6 },
  { id: "G", guarda: "Motores, reductores y bombas", tipo: "estante", columnas: 5, niveles: 5 },
  { id: "H", guarda: "Pintura, químicos y limpieza", tipo: "estante", columnas: 5, niveles: 6 },
  { id: "T", guarda: "Herramientas que se prestan", tipo: "estante", columnas: 2, niveles: 6 },
  { id: "R", guarda: "Barras, caños, mangueras y cables", tipo: "rack", columnas: 6, niveles: 6 },
  { id: "J", guarda: "Tubos de gas", tipo: "jaula", columnas: 1, niveles: 4 },
  { id: "P", guarda: "Pallets y bultos grandes", tipo: "piso", columnas: 1, niveles: 6 },
];
export const UBICACIONES: Ubicacion[] = ESTANTES.flatMap((e) =>
  Array.from({ length: e.columnas * e.niveles }, (_, i) => {
    const columna = Math.floor(i / e.niveles) + 1;
    const nivel = (i % e.niveles) + 1;
    return { id: `${e.id}-${String(columna).padStart(2, "0")}-${nivel}`, estante: e.id, columna, nivel, tipo: e.tipo };
  }),
);

const p = (n: number) => n * 100;
/** Días hábiles contados desde hoy; los que van entre 0 y 1 son una fracción de los dos meses de historia. */
export type Cuando = number;

type OcDemo = Omit<Oc, "estado" | "fecha" | "entrega" | "externos"> & {
  terminada?: boolean;
  /** días hábiles antes de que empiece la historia, o desde hoy */
  pedida: Cuando;
  entregaEn: number;
  externos: (Omit<CostoExterno, "fecha" | "importe"> & { cuando: Cuando; importe: number })[];
};
export const OCS: OcDemo[] = [
  {
    id: "1038",
    cliente: "Fundición Tero",
    trabajo: "Separador magnético para refrigerante",
    maquinas: ["Separador"],
    terminada: true,
    pedida: 0.01,
    entregaEn: -28,
    importe: p(9_800_000),
    externos: [
      { parte: "manoObra", detalle: "Horas de taller, 112 h", respaldo: "Parte de horas", cuando: 0.5, importe: 1_344_000 },
      { parte: "directas", detalle: "Tina de acero inoxidable a medida", respaldo: "Factura 0002-00001877", cuando: 0.2, importe: 720_000 },
      { parte: "terceros", detalle: "Rectificado del tambor", respaldo: "Factura 0001-00000932", cuando: 0.25, importe: 385_000 },
    ],
  },
  {
    id: "1039",
    cliente: "Ejes Chajá",
    trabajo: "Transportador de virutas a cadena",
    maquinas: ["Transportador"],
    terminada: true,
    pedida: 0.01,
    entregaEn: -12,
    importe: p(12_600_000),
    externos: [
      { parte: "manoObra", detalle: "Horas de taller, 156 h", respaldo: "Parte de horas", cuando: 0.95, importe: 1_872_000 },
      { parte: "terceros", detalle: "Flete a planta del cliente", respaldo: "Factura 0003-00002210", cuando: -13, importe: 290_000 },
    ],
  },
  {
    id: "1040",
    cliente: "Mecanizados Martineta",
    trabajo: "Central hidráulica de 80 litros",
    maquinas: ["Central"],
    pedida: 0.1,
    entregaEn: 4,
    importe: p(14_900_000),
    externos: [
      { parte: "manoObra", detalle: "Horas de taller, 98 h", respaldo: "Parte de horas", cuando: -2, importe: 1_176_000 },
      { parte: "directas", detalle: "Bloque de válvulas a medida", respaldo: "Factura 0002-00001904", cuando: 0.8, importe: 1_150_000 },
    ],
  },
  {
    id: "1041",
    cliente: "Engranajes Benteveo",
    trabajo: "Filtro de papel para rectificadora",
    maquinas: ["Filtro"],
    pedida: 0.2,
    entregaEn: 9,
    importe: p(11_200_000),
    externos: [{ parte: "manoObra", detalle: "Horas de taller, 121 h", respaldo: "Parte de horas", cuando: -2, importe: 1_452_000 }],
  },
  {
    id: "1042",
    cliente: "Mecanizados Calandria",
    trabajo: "Tres transportadores de virutas",
    maquinas: ["Transportador 1", "Transportador 2", "Transportador 3"],
    pedida: 0.4,
    entregaEn: 22,
    importe: p(38_500_000),
    externos: [
      { parte: "manoObra", detalle: "Horas de taller, 405 h", respaldo: "Parte de horas", cuando: -2, importe: 4_870_000 },
      { parte: "directas", detalle: "Tres tableros armados afuera", respaldo: "Factura 0002-00001951", cuando: -10, importe: 2_260_000 },
      { parte: "terceros", detalle: "Fletes de las cadenas", respaldo: "Factura 0003-00002288", cuando: -14, importe: 460_000 },
    ],
  },
  {
    id: "1043",
    cliente: "Autopartes Hornero",
    trabajo: "Lavadora de piezas de una cámara",
    maquinas: ["Lavadora"],
    pedida: 0.7,
    entregaEn: 26,
    importe: p(31_700_000),
    externos: [{ parte: "manoObra", detalle: "Horas de taller, 164 h", respaldo: "Parte de horas", cuando: -2, importe: 1_968_000 }],
  },
  {
    id: "1044",
    cliente: "Tornería Cardenal",
    trabajo: "Dos aspiradores de niebla",
    maquinas: ["Aspirador 1", "Aspirador 2"],
    pedida: -18,
    entregaEn: 15,
    importe: p(12_300_000),
    externos: [{ parte: "manoObra", detalle: "Horas de taller, 47 h", respaldo: "Parte de horas", cuando: -2, importe: 564_000 }],
  },
  { id: "1045", cliente: "Autopartes Hornero", trabajo: "Elevador magnético de virutas", maquinas: ["Elevador"], pedida: -11, entregaEn: 34, importe: p(18_400_000), externos: [] },
  { id: "1046", cliente: "Fundición Tero", trabajo: "Transportador a banda magnética", maquinas: ["Transportador"], pedida: -2, entregaEn: 45, importe: p(16_900_000), externos: [] },
];

/* ---------- chapa: en la versión real se lee de Producción ---------- */

export const PLANCHAS: Plancha[] = [
  ["SAE 1010", 1.6, "1500 × 3000", 14, 56.5],
  ["SAE 1010", 2, "1500 × 3000", 11, 70.7],
  ["SAE 1010", 3.2, "1500 × 3000", 9, 113],
  ["SAE 1010", 4.75, "1500 × 3000", 4, 167.8],
  ["SAE 1010", 6.35, "1500 × 3000", 2, 224.3],
  ["AISI 304", 1.5, "1250 × 2500", 5, 37.5],
  ["AISI 304", 2, "1250 × 2500", 3, 50],
  ["Galvanizada", 1.25, "1220 × 2440", 6, 29.8],
].map(([material, espesor, medida, cantidad, kilos], i) => ({
  id: `PL${i + 1}`,
  material: material as string,
  espesor: espesor as number,
  medida: medida as string,
  cantidad: cantidad as number,
  kilos: Math.round((cantidad as number) * (kilos as number)),
}));

export const INGRESOS_CHAPA: (Omit<IngresoChapa, "id" | "fecha" | "proveedorId"> & { cuando: Cuando })[] = [
  { cuando: 0.1, remito: "0005-00033102", factura: "0005-00018220", material: "SAE 1010", espesor: 3.2, medida: "1500 × 3000", cantidad: 12, kilos: 1356, kilosFacturados: 1356, importe: p(2_508_600) },
  { cuando: 0.35, remito: "0005-00033341", factura: "0005-00018391", material: "SAE 1010", espesor: 2, medida: "1500 × 3000", cantidad: 15, kilos: 1061, kilosFacturados: 1061, importe: p(1_984_070) },
  { cuando: 0.6, remito: "0005-00033598", factura: "0005-00018544", material: "AISI 304", espesor: 1.5, medida: "1250 × 2500", cantidad: 10, kilos: 375, kilosFacturados: 375, importe: p(3_487_500) },
  { cuando: 0.85, remito: "0005-00033790", factura: "0005-00018702", material: "SAE 1010", espesor: 1.6, medida: "1500 × 3000", cantidad: 20, kilos: 1130, kilosFacturados: 1210, importe: p(2_323_200) },
  { cuando: -13, remito: "0005-00033914", factura: "0005-00018815", material: "SAE 1010", espesor: 3.2, medida: "1500 × 3000", cantidad: 10, kilos: 1130, kilosFacturados: 1130, importe: p(2_203_500) },
  { cuando: -5, remito: "0005-00034077", material: "SAE 1010", espesor: 4.75, medida: "1500 × 3000", cantidad: 4, kilos: 671 },
  { cuando: -2, remito: "0005-00034112", material: "Galvanizada", espesor: 1.25, medida: "1220 × 2440", cantidad: 8, kilos: 238 },
];

export const CONSUMOS_CHAPA: { cuando: Cuando; oc?: string; opi: string; material: string; espesor: number; planchas: number; kilos: number; importe: number }[] = [
  { cuando: 0.12, oc: "1038", opi: "OPI 2214", material: "SAE 1010", espesor: 3.2, planchas: 4, kilos: 452, importe: 836_200 },
  { cuando: 0.3, oc: "1039", opi: "OPI 2219", material: "SAE 1010", espesor: 3.2, planchas: 6, kilos: 678, importe: 1_254_300 },
  { cuando: 0.55, oc: "1040", opi: "OPI 2226", material: "SAE 1010", espesor: 4.75, planchas: 2, kilos: 336, importe: 638_400 },
  { cuando: 0.7, oc: "1041", opi: "OPI 2231", material: "SAE 1010", espesor: 2, planchas: 7, kilos: 495, importe: 925_650 },
  { cuando: 0.9, oc: "1042", opi: "OPI 2237", material: "SAE 1010", espesor: 3.2, planchas: 9, kilos: 1017, importe: 1_983_150 },
  { cuando: -12, oc: "1042", opi: "OPI 2241", material: "SAE 1010", espesor: 1.6, planchas: 11, kilos: 608, importe: 1_166_850 },
  { cuando: -10, oc: "1043", opi: "OPI 2244", material: "AISI 304", espesor: 1.5, planchas: 5, kilos: 188, importe: 1_748_400 },
  { cuando: -7, oc: "1043", opi: "OPI 2247", material: "AISI 304", espesor: 2, planchas: 2, kilos: 100, importe: 930_000 },
  { cuando: -4, oc: "1044", opi: "OPI 2252", material: "SAE 1010", espesor: 1.6, planchas: 5, kilos: 283, importe: 543_360 },
  { cuando: -3, opi: "OPI 2254", material: "SAE 1010", espesor: 2, planchas: 1, kilos: 71, importe: 132_770 },
];

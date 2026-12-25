import type { Control, Grupo, Tramo, Valor } from "@/lib/catalogo";

/* ---------- personas y permisos ---------- */

export type Rol = "panol" | "taller" | "administracion" | "direccion";
/** - ninguno, V ve, P pide, O opera, A aprueba. Cada nivel incluye a los anteriores. */
export type Nivel = "-" | "V" | "P" | "O" | "A";
export type Funcion =
  | "ingresos"
  | "entregas"
  | "conteos"
  | "articulos"
  | "familias"
  | "listas"
  | "notas"
  | "cruce"
  | "chapa"
  | "consumo"
  | "precios"
  | "costo"
  | "cierre"
  | "importe"
  | "usuarios";

export interface Persona {
  id: string;
  nombre: string;
  rol: Rol;
  sector: string;
  /** entra a la app con su usuario; el resto solo retira material */
  usuario: boolean;
}

export interface Permiso {
  id: string;
  rol: Rol;
  funcion: Funcion;
  nivel: Nivel;
}

/* ---------- maestros ---------- */

export interface Proveedor {
  id: string;
  nombre: string;
  detalle: string;
}

export interface Ubicacion {
  id: string;
  estante: string;
  columna: number;
  nivel: number;
  tipo: "cajon" | "estante" | "rack" | "jaula" | "piso";
}

export interface Sector {
  id: string;
  nombre: string;
}

export interface RenglonLista {
  articuloId: string;
  cantidad: number;
}

/** Costos de la OC que no pasan por el pañol. Los informan las otras apps. */
export interface CostoExterno {
  parte: "manoObra" | "chapa" | "directas" | "terceros";
  detalle: string;
  respaldo: string;
  fecha: string;
  importe: number;
}

export interface Oc {
  id: string;
  cliente: string;
  trabajo: string;
  maquinas: string[];
  estado: "abierta" | "terminada";
  fecha: string;
  entrega: string;
  importe: number;
  externos: CostoExterno[];
}

export interface ListaMateriales {
  id: string;
  ocId: string;
  renglones: RenglonLista[];
  autorId: string;
  fecha: string;
}

/* ---------- artículos ---------- */

export interface Presentacion {
  nombre: string;
  contenido: number;
}

export interface Articulo {
  /** el que lleva la etiqueta QR: no cambia nunca */
  id: string;
  codigo: string;
  descripcion: string;
  /** vacía mientras el código es provisorio */
  familia: string;
  valores: Valor[];
  rubro: string;
  grupo: Grupo;
  unidad: string;
  control: Control;
  ubicacionId: string;
  minimo: number;
  /** cuánto se pide cuando baja del mínimo */
  pedir: number;
  presentacion?: Presentacion;
  proveedorId?: string;
  estado: "activo" | "provisorio" | "unido";
  unidoA?: string;
  alta: string;
  altaPor: string;

  /* Lo que sigue lo calcula el motor a partir de los movimientos. */
  existencia: number;
  /** valor del stock, en centavos */
  valor: number;
  /** centavos por unidad; null si nunca tuvo costo */
  promedio: number | null;
  ultimoPrecio: number | null;
  /** cuándo se pagó ese precio */
  ultimaCompra: string | null;
  /** parte del valor que viene del inventario del primer día */
  deInicial: number;
  /** parte del valor que todavía no tiene factura */
  provisorio: number;
}

export interface Alias {
  id: string;
  articuloId: string;
  texto: string;
  origen: string;
  proveedorId?: string;
}

export interface Existencia {
  id: string;
  articuloId: string;
  ubicacionId: string;
  cantidad: number;
}

export interface Serie {
  id: string;
  articuloId: string;
  /** el número grabado en la chapita */
  numero: string;
  estado: "stock" | "entregada" | "baja" | "devuelta" | "anulada";
  ubicacionId?: string;
  destino?: Destino;
  valor: number;
}

export interface Lote {
  id: string;
  articuloId: string;
  numero: string;
  vence: string;
  saldo: number;
}

/* ---------- movimientos ---------- */

export type TipoMovimiento =
  | "inicial"
  | "ingreso"
  | "entrega"
  | "devolucion"
  | "traslado"
  | "conteo"
  | "baja"
  | "a_proveedor"
  | "armado_sale"
  | "armado_entra"
  | "anulacion";

export interface Destino {
  tipo: "oc" | "sector" | "persona";
  id: string;
  maquina?: string;
}

export interface Movimiento {
  id: string;
  orden: number;
  /** operación que lo escribió; reúne los renglones que se cargaron juntos */
  grupo: string;
  fecha: string;
  tipo: TipoMovimiento;
  articuloId: string;
  /** + entra, − sale. En un traslado, lo que cambió de lugar. */
  cantidad: number;
  ubicacionId: string;
  haciaId?: string;
  destino?: Destino;
  personaId?: string;
  usuarioId: string;
  serieId?: string;
  loteId?: string;
  /** renglón de la recepción que le da el precio */
  renglonId?: string;
  /** la entrega que se está devolviendo */
  origenId?: string;
  valeId?: string;
  conteoId?: string;
  bajaId?: string;
  detalle?: string;
  /** efecto sobre el valor del stock, en centavos: como se escribió ese día */
  valorInicial: number;
  /** el mismo efecto con los ajustes de precio que llegaron después */
  valor: number;
  deInicial: number;
  /** todavía depende de un precio sin factura */
  provisorio: boolean;
  anuladoPor?: string;
  anulaA?: string;
}

/** Un cambio de precio posterior. No toca el movimiento original. */
export interface Ajuste {
  id: string;
  orden: number;
  fecha: string;
  grupo: string;
  movimientoId: string;
  articuloId: string;
  importe: number;
  motivo: string;
}

/* ---------- comprobantes ---------- */

export type TipoDocumento = "remito" | "factura" | "interno";

export interface Recepcion {
  id: string;
  numero: string;
  proveedorId: string;
  tipo: TipoDocumento;
  documento: string;
  fechaDocumento: string;
  fecha: string;
  usuarioId: string;
  notaId?: string;
  motivo?: string;
  estado: "confirmada" | "facturada en parte" | "facturada" | "anulada";
}

export interface RenglonRecepcion {
  id: string;
  recepcionId: string;
  /** como lo escribió el proveedor */
  texto: string;
  articuloId: string;
  /** lo que dice el papel y lo que se contó */
  segunPapel: number;
  cantidad: number;
  /** centavos por unidad, hasta que llega la factura */
  precioProvisorio: number;
  origenPrecio: "nota" | "último" | "factura" | "sin precio";
  facturado: number;
  importeFacturado: number;
  renglonNotaId?: string;
  devuelto: number;
}

export interface Factura {
  id: string;
  numero: string;
  proveedorId: string;
  fecha: string;
  cargada: string;
  moneda: "ARS" | "USD";
  cotizacion: number;
  notaId?: string;
  estado: "con diferencias" | "espera el material" | "cruzada";
}

/** Cada renglón va por un solo camino, y solo «stock» suma existencia. */
export type Tratamiento = "stock" | "directo" | "servicio" | "chapa";

export interface RenglonFactura {
  id: string;
  facturaId: string;
  texto: string;
  articuloId?: string;
  cantidad: number;
  /** centavos de peso por unidad, sin IVA */
  precio: number;
  /** por unidad, en la moneda de la factura cuando no es pesos */
  precioOrigen?: number;
  tratamiento: Tratamiento;
  ocId?: string;
  /** lo que ya se emparejó con material recibido */
  cruzada: number;
  /** lo que se reclamó porque no llegó */
  reclamada: number;
  estado: "coincide" | "diferencia" | "sin recibir" | "aprobado" | "reclamado";
  /** qué es lo que no cierra */
  motivo?: "precio" | "cantidad" | "precio y cantidad";
  resueltoPor?: string;
}

/** Une un renglón de la factura con uno de lo recibido. Una factura puede juntar varios remitos. */
export interface Cruce {
  id: string;
  renglonFacturaId: string;
  renglonRecepcionId: string;
  cantidad: number;
  /** centavos por unidad con los que quedó valuado */
  precio: number;
  anulado?: boolean;
}

export interface NotaPedido {
  id: string;
  numero: string;
  proveedorId: string;
  fecha: string;
  estado: "borrador" | "para aprobar" | "aprobada" | "enviada" | "recibida en parte" | "recibida" | "anulada";
  pedidaPor: string;
  aprobadaPor?: string;
  ocId?: string;
  comentario?: string;
}

export interface RenglonNota {
  id: string;
  notaId: string;
  articuloId: string;
  cantidad: number;
  precio: number;
  recibida: number;
  /** lo que el proveedor ya no va a mandar */
  cancelada?: number;
}

export interface Reclamo {
  id: string;
  tipo: "faltante" | "precio" | "devolución";
  proveedorId: string;
  articuloId: string;
  cantidad: number;
  importe: number;
  detalle: string;
  fecha: string;
  renglonFacturaId?: string;
  estado: "pendiente" | "resuelto";
  respuesta?: string;
}

/* ---------- taller ---------- */

export interface Vale {
  id: string;
  numero: string;
  destino: Destino;
  /** quién lo va a retirar */
  personaId: string;
  /** quién lo cargó en la app */
  pedidoPor: string;
  sector: string;
  fecha: string;
  para: "hoy" | "mañana" | "esta semana";
  comentario?: string;
  estado: "pedido" | "en preparación" | "entregado en parte" | "entregado" | "anulado";
}

export interface RenglonVale {
  id: string;
  valeId: string;
  articuloId: string;
  cantidad: number;
  entregada: number;
}

export interface Reserva {
  id: string;
  articuloId: string;
  ocId: string;
  cantidad: number;
  entregada: number;
  estado: "activa" | "cumplida" | "liberada";
}

export interface Prestamo {
  id: string;
  articuloId: string;
  serieId?: string;
  personaId: string;
  cantidad: number;
  fecha: string;
  vence: string;
  devuelto?: string;
  comentario?: string;
}

/* ---------- control ---------- */

export interface Conteo {
  id: string;
  numero: string;
  motivo: string;
  fecha: string;
  creadoPor: string;
  estado: "abierto" | "para aprobar" | "aprobado";
  contadoPor?: string;
  contadoEl?: string;
  aprobadoPor?: string;
}

export interface RenglonConteo {
  id: string;
  conteoId: string;
  articuloId: string;
  ubicacionId: string;
  /** lo que decía el sistema al contar; quien cuenta no lo ve */
  sistema?: number;
  contado?: number;
  vuelta: number;
  estado: "sin contar" | "contado" | "recontar" | "coincide" | "ajustado" | "sin ajustar";
}

export interface Baja {
  id: string;
  numero: string;
  articuloId: string;
  serieId?: string;
  loteId?: string;
  ubicacionId: string;
  cantidad: number;
  motivo: string;
  detalle: string;
  conFoto: boolean;
  fecha: string;
  pedidaPor: string;
  estado: "para aprobar" | "aprobada" | "rechazada";
  resueltaPor?: string;
}

/* ---------- catálogo que crece ---------- */

/** Un valor que se agregó a una lista después de aprobarlo. */
export interface ValorNuevo {
  id: string;
  /** nombre de la lista compartida, o "FAMILIA:dato" si es de una sola familia */
  lista: string;
  clave: string;
  texto: string;
}
export interface FamiliaNueva {
  /** el prefijo */
  id: string;
  nombre: string;
  rubroId: string;
  unidad: string;
  control: Control;
  norma?: string;
  tramos: Tramo[];
}
export interface RubroNuevo {
  id: string;
  grupo: Grupo;
  nombre: string;
  detalle: string;
}

export interface Solicitud {
  id: string;
  numero: string;
  /** sin clasificar: llegó algo y nadie sabe qué familia es */
  tipo: "sin clasificar" | "valor" | "familia" | "rubro";
  detalle: string;
  grupo: Grupo;
  /** el artículo provisorio, que ya se puede usar */
  articuloId?: string;
  /** para un valor nuevo: a qué familia, con qué datos y cuál es el que falta */
  familia?: string;
  valores?: Valor[];
  valorNuevo?: ValorNuevo;
  familiaNueva?: FamiliaNueva;
  rubroNuevo?: RubroNuevo;
  fecha: string;
  pedidaPor: string;
  estado: "para aprobar" | "aprobada" | "unida" | "rechazada";
  resueltaPor?: string;
  resueltaEl?: string;
  respuesta?: string;
}

export interface CierreRubro {
  inicial: number;
  compras: number;
  consumos: number;
  ajustes: number;
  final: number;
}

export interface Cierre {
  /** 2026-11 */
  id: string;
  fecha: string;
  usuarioId: string;
  rubros: Record<string, CierreRubro>;
  total: CierreRubro;
}

/** Tubos y otros envases que volvieron vacíos al proveedor. */
export interface EnvaseDevuelto {
  id: string;
  articuloId: string;
  proveedorId: string;
  cantidad: number;
  remito: string;
  fecha: string;
  usuarioId: string;
}

/** Pesos por dólar de cada mes. Inventada. */
export interface Cotizacion {
  /** 2026-12 */
  id: string;
  valor: number;
}

/* ---------- chapa: copia de lectura de Producción ---------- */

export interface Plancha {
  id: string;
  material: string;
  espesor: number;
  medida: string;
  cantidad: number;
  kilos: number;
}

export interface IngresoChapa {
  id: string;
  fecha: string;
  proveedorId: string;
  remito: string;
  factura?: string;
  material: string;
  espesor: number;
  medida: string;
  cantidad: number;
  kilos: number;
  kilosFacturados?: number;
  importe?: number;
}

export interface ConsumoChapa {
  id: string;
  fecha: string;
  ocId?: string;
  opi: string;
  material: string;
  espesor: number;
  planchas: number;
  kilos: number;
  importe: number;
}

/* ---------- registro de operaciones ---------- */

export interface OperacionHecha {
  id: string;
  nombre: string;
  usuarioId: string;
  fecha: string;
  resultado: unknown;
}

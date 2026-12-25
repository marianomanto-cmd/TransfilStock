/** Lo que vale la pena probar, con quién y dónde. La demo marca sola lo que ya hiciste. */
import type { Base } from "@/lib/motor";
import type { Rol } from "@/lib/motor/tipos";

/** Las operaciones de las semillas se llaman s1, s2, s3… */
export const propias = (b: Base, nombre?: string) => b.operaciones.todas().filter((o) => !/^s\d/.test(o.id) && (!nombre || o.nombre === nombre));

export interface Prueba {
  id: string;
  rol: Rol;
  titulo: string;
  hacer: string;
  /** qué parte del modelo se ve */
  muestra: string;
  ruta: (b: Base) => string;
  hecha: (b: Base, vistas: Set<string>) => boolean;
}

const articulo = (b: Base, codigo: string) => b.articulos.por("codigo", codigo)[0]?.id ?? "";
const hizo = (...nombres: string[]) => (b: Base) => nombres.some((n) => propias(b, n).length > 0);
export const FACTURA_DEL_TORNILLO = "0003-00004521";
const factura = (b: Base) => b.facturas.todas().find((f) => f.numero === FACTURA_DEL_TORNILLO);

export const PRUEBAS: Prueba[] = [
  {
    id: "vale",
    rol: "panol",
    titulo: "Preparar y entregar un vale",
    hacer: "Armado pidió seis cosas para la OC 1042. Prepará el vale 0231 y entregalo. Podés cambiar una cantidad.",
    muestra: "Cada entrega resta existencia y queda cargada a la OC y a la máquina.",
    ruta: () => "/vales/V0231",
    hecha: (b) => b.vales.get("V0231")?.estado.startsWith("entregado") ?? false,
  },
  {
    id: "recibir",
    rol: "panol",
    titulo: "Recibir un remito con una foto",
    hacer: "Elegí el remito de Neumática Jacarandá. La lectura ya viene hecha: contá lo que llegó y confirmá.",
    muestra: "El pañol cuenta, la app compara con el papel y con la nota de pedido.",
    ruta: () => "/recibir",
    hecha: hizo("recibir"),
  },
  {
    id: "rojo",
    rol: "panol",
    titulo: "Contar un cajón que quedó en rojo",
    hacer: "El sistema dice que hay −12 arandelas grower. Contalas y mandá la diferencia a aprobar.",
    muestra: "Se puede entregar aunque el saldo no cierre: la app lo marca y pide el conteo del día.",
    ruta: (b) => `/contar?articulo=${articulo(b, "ARG-10")}`,
    hecha: hizo("cargarConteo"),
  },
  {
    id: "mostrador",
    rol: "panol",
    titulo: "Entregar en el mostrador",
    hacer: "Alguien de Soldadura viene a buscar discos de corte. Escaneá la etiqueta o buscalos por el nombre.",
    muestra: "Los insumos se cargan al sector; la protección personal, a cada persona.",
    ruta: () => "/entregar",
    hecha: (b) => {
      const mias = new Set(propias(b, "entregar").map((o) => o.id));
      return b.movimientos.todas().some((m) => m.tipo === "entrega" && !m.valeId && mias.has(m.grupo));
    },
  },
  {
    id: "pedir",
    rol: "taller",
    titulo: "Pedir material desde el taller",
    hacer: "Armá un vale para una de las máquinas en curso. Podés partir de lo que falta entregar de su lista.",
    muestra: "El pedido aparece en la pantalla del pañol, y lo que no haya queda entre lo que hay que comprar.",
    ruta: () => "/vales/nuevo",
    hecha: hizo("pedirVale"),
  },
  {
    id: "crear",
    rol: "taller",
    titulo: "Crear un artículo",
    hacer: "Creá un tornillo allen M8 de 40. Se eligen los datos y el código se arma solo.",
    muestra: "Nadie escribe códigos: salen de la familia, y la app muestra los parecidos antes de crear.",
    ruta: () => "/articulos/nuevo?familia=TOAC",
    hecha: hizo("crearArticulo"),
  },
  {
    id: "familia",
    rol: "taller",
    titulo: "Proponer una familia nueva",
    hacer: "Pensá en algo que hoy no tenga familia, elegí sus datos y mirá cómo quedarían los códigos.",
    muestra: "El catálogo crece con las mismas reglas, y siempre lo aprueba otra persona.",
    ruta: () => "/familias/nueva",
    hecha: (b) => b.solicitudes.todas().some((s) => s.tipo === "familia" && propias(b, "solicitar").some((o) => (o.resultado as { solicitudId?: string }).solicitudId === s.id)),
  },
  {
    id: "reservar",
    rol: "taller",
    titulo: "Reservar la lista de una OC",
    hacer: "La OC 1046 tiene su lista de materiales. Mirá qué hay y qué falta, y reservá.",
    muestra: "Lo reservado deja de estar disponible para otras OC, y lo que falta pasa a la lista para reponer.",
    ruta: () => "/oc/1046?ver=lista",
    hecha: hizo("reservar"),
  },
  {
    id: "reponer",
    rol: "panol",
    titulo: "Armar una nota de pedido",
    hacer: "Mirá qué falta y por qué. Elegí renglones de un proveedor y armá el pedido.",
    muestra: "La app propone cuánto pedir según el mínimo, lo reservado y lo que ya está en camino.",
    ruta: () => "/reposicion",
    hecha: hizo("crearNota"),
  },
  {
    id: "cruce",
    rol: "administracion",
    titulo: "Resolver una factura que no coincide",
    hacer: "Bulonera Quebracho facturó el tornillo a $ 245 y se había pactado a $ 230. Aprobá el precio o reclamalo.",
    muestra: "Se comparan lo pedido, lo recibido y lo facturado. Al aprobar, cambian el valor del stock y el costo de la OC.",
    ruta: (b) => `/cruce/${factura(b)?.id ?? ""}`,
    hecha: (b) => {
      const f = factura(b);
      return !!f && b.renglonesFactura.por("facturaId", f.id).some((r) => r.estado !== "diferencia" && r.articuloId === articulo(b, "TOAC-M06-040"));
    },
  },
  {
    id: "conteo",
    rol: "administracion",
    titulo: "Aprobar la diferencia de un conteo",
    hacer: "El pañol contó la columna 1 de la estantería D y hay dos diferencias. Ajustá, dejalas o pedí que recuenten.",
    muestra: "Quien cuenta no ve lo que dice el sistema, y quien cuenta no aprueba.",
    ruta: (b) => `/conteos/${b.conteos.todas().filter((k) => k.motivo.startsWith("Estantería D, columna 1")).at(-1)?.id ?? ""}`,
    hecha: hizo("resolverConteo"),
  },
  {
    id: "costo",
    rol: "direccion",
    titulo: "Ver cuánto costó una OC",
    hacer: "Abrí la OC 1042 y seguí un peso hasta la factura que lo originó.",
    muestra: "Materiales de pañol, chapa, horas, compras directas y terceros, en una sola cuenta.",
    ruta: () => "/oc/1042",
    hecha: (_, vistas) => vistas.has("/oc/1042:costo"),
  },
  {
    id: "valor",
    rol: "direccion",
    titulo: "Ver cuánto vale el stock",
    hacer: "Mirá el valor por rubro, cuánto es provisorio y cuánto costaría reponerlo hoy.",
    muestra: "El valor sale de las facturas, artículo por artículo.",
    ruta: () => "/valuacion",
    hecha: (_, vistas) => vistas.has("/valuacion"),
  },
  {
    id: "cierre",
    rol: "administracion",
    titulo: "Cerrar el mes",
    hacer: "Revisá la cuenta del mes y los avisos, y cerralo. Después no se puede tocar.",
    muestra: "Lo que había, más compras, menos consumos y ajustes, tiene que dar lo que quedó.",
    ruta: () => "/cierre",
    hecha: hizo("cerrarMes"),
  },
  {
    id: "sinsenal",
    rol: "panol",
    titulo: "Trabajar sin señal",
    hacer: "Apagá la señal con el botón de arriba, entregá algo y volvé a prenderla.",
    muestra: "Lo cargado espera en el celular y sube después, una sola vez.",
    ruta: () => "/entregar",
    hecha: (_, vistas) => vistas.has("subida"),
  },
];

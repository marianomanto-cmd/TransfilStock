import { encode } from "uqr";

/** La etiqueta lleva la dirección del artículo: con la cámara común del celular también se abre. */
export const direccionQr = (id: string) => `${typeof location === "undefined" ? "" : location.origin}/q/${id}`;

/** El dibujo del QR como un solo trazo, en módulos. */
export function trazoQr(texto: string) {
  const { data, size } = encode(texto, { ecc: "M", border: 0 });
  let d = "";
  data.forEach((fila, y) => {
    for (let x = 0; x < size; x++) {
      if (!fila[x]) continue;
      const x0 = x;
      while (x + 1 < size && fila[x + 1]) x++;
      d += `M${x0} ${y}h${x - x0 + 1}v1h-${x - x0 + 1}z`;
    }
  });
  return { d, lado: size };
}

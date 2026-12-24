import { plano } from "@/lib/catalogo";

/** Cómo se dicen las mismas cosas en el taller y en los papeles. */
export const SINONIMOS: Record<string, string[]> = {
  bulon: ["tornillo"],
  bulones: ["tornillo"],
  tornillos: ["tornillo"],
  tornillo: ["bulon"],
  ruleman: ["rodamiento"],
  rulemanes: ["rodamiento"],
  rulman: ["rodamiento"],
  grower: ["grover", "muelle"],
  corona: ["engranaje"],
  pinon: ["engranaje"],
  prisionero: ["gusanillo"],
  precintos: ["precinto"],
  guantes: ["guante"],
  careta: ["mascara"],
  tubo: ["cano"],
  llave: ["valvula"],
  bornera: ["borne"],
  termica: ["termomagnetica"],
  disyuntor: ["diferencial"],
  plc: ["controlador"],
  fotocelula: ["fotoelectrico"],
  hex: ["hexagonal"],
  oring: ["o-ring"],
  t: ["te"],
  y: ["ye"],
};
const FRACCIONES: Record<string, string> = { "¼": "1/4", "½": "1/2", "¾": "3/4", "⅓": "1/3", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8" };
/** "Bulón Allen 6x40" → bulon, allen, 6, 40. Una pulgada se puede escribir ¼" o 1/4. */
export const palabras = (t: string) =>
  plano(t)
    .replace(/[¼½¾⅓⅛⅜⅝]/g, (f) => ` ${FRACCIONES[f]} `)
    .replace(/([\d/])\s*[x×*]\s*(?=\d)/g, "$1 ")
    .replace(/[^a-z0-9.,/-]+/g, " ")
    .replace(/(\d),(\d)/g, "$1.$2")
    .split(/\s+/)
    .filter((p) => p && p !== "de" && p !== "para" && p !== "con" && p !== "mm");

/**
 * Fechas en hora de Argentina, guardadas como texto: "2026-12-09T14:05".
 * Se comparan y se ordenan como texto, sin zonas horarias de por medio.
 */
const ZONA = "America/Argentina/Buenos_Aires";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const reloj = new Intl.DateTimeFormat("sv-SE", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
export const ahora = (d = new Date()) => reloj.format(d).replace(" ", "T");

export const dia = (f: string) => f.slice(0, 10);
export const mes = (f: string) => f.slice(0, 7);
export const mismoDia = (a: string, b: string) => dia(a) === dia(b);

const utc = (f: string) => new Date(`${dia(f)}T12:00:00Z`);
const texto = (d: Date) => d.toISOString().slice(0, 10);

export function sumarDias(f: string, n: number) {
  const d = utc(f);
  d.setUTCDate(d.getUTCDate() + n);
  return texto(d);
}
export const diasEntre = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 864e5);
export const esHabil = (f: string) => ![0, 6].includes(utc(f).getUTCDay());
/** Cuenta días hábiles, para adelante o para atrás. */
export function sumarHabiles(f: string, n: number) {
  let d = dia(f);
  let falta = Math.abs(n);
  while (falta > 0) {
    d = sumarDias(d, Math.sign(n));
    if (esHabil(d)) falta--;
  }
  while (!esHabil(d)) d = sumarDias(d, n > 0 ? 1 : -1);
  return d;
}
export function sumarMeses(m: string, n: number) {
  const [a, b] = m.split("-").map(Number);
  const t = a * 12 + b - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/** 09/12 */
export const fechaCorta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
/** 09/12/2026 */
export const fechaLarga = (f: string) => `${fechaCorta(f)}/${f.slice(0, 4)}`;
export const hora = (f: string) => f.slice(11, 16);
/** 9 de diciembre */
export const diaCorto = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
/** diciembre de 2026 */
export const nombreMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
export const mesCorto = (m: string) => MESES[Number(m.slice(5, 7)) - 1].slice(0, 3);
export const diaSemana = (f: string) => DIAS[utc(f).getUTCDay()];

/** hoy, ayer, hace 3 días, 9 de diciembre */
export function hace(f: string, hoy: string) {
  const n = diasEntre(f, hoy);
  if (n <= 0) return n === 0 ? "hoy" : n === -1 ? "mañana" : `en ${-n} días`;
  return n === 1 ? "ayer" : n < 8 ? `hace ${n} días` : `el ${diaCorto(f)}`;
}

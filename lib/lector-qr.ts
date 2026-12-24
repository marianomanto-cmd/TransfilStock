/** El que entiende los códigos. Corre en el propio equipo, con señal o sin ella. */
export const LECTOR_WASM = new URL("./lector-qr.wasm", import.meta.url).href;

export async function abrirLectorQr() {
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  prepareZXingModule({ overrides: { locateFile: (p: string, desde: string) => (p.endsWith(".wasm") ? LECTOR_WASM : desde + p) } });
  return new BarcodeDetector({ formats: ["qr_code", "code_128", "ean_13"] });
}

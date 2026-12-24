/** Un tono corto y una vibración, para no tener que mirar la pantalla en el mostrador. */
let audio: AudioContext | undefined;

function tono(hz: number, desde: number, dura: number) {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, audio.currentTime + desde);
  g.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + desde + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + desde + dura);
  o.connect(g).connect(audio.destination);
  o.start(audio.currentTime + desde);
  o.stop(audio.currentTime + desde + dura);
}
export function sonar(como: "leido" | "bien" | "mal") {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    if (como === "leido") tono(1320, 0, 0.09);
    else if (como === "bien") {
      tono(880, 0, 0.09);
      tono(1320, 0.09, 0.14);
    } else tono(220, 0, 0.28);
    navigator.vibrate?.(como === "mal" ? [90, 60, 90] : 40);
  } catch {
    // Sin sonido se sigue igual.
  }
}

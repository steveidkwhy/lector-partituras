// Sonido de piano sencillo, generado en el navegador (sin archivos de audio).

import { midiAFrecuencia } from '../nucleo/notas.js';

let contexto = null;

/** Un único "motor de audio" para toda la app. */
export function contextoAudio() {
  if (!contexto) contexto = new (window.AudioContext || window.webkitAudioContext)();
  if (contexto.state === 'suspended') contexto.resume();
  return contexto;
}

export class Sintetizador {
  constructor(bus) {
    this.bus = bus;
  }

  /** Toca una nota. Devuelve false si estaba silenciado por la regla anti-eco. */
  tocar(midi, duracion = 1.2) {
    if (!this.bus.puedeSonar()) return false;
    const ctx = contextoAudio();
    const ahora = ctx.currentTime;
    const f = midiAFrecuencia(midi);
    // Las notas agudas se apagan antes, como en un piano real.
    const dur = Math.max(0.4, duracion * Math.min(1.5, 220 / f + 0.5));

    const salida = ctx.createGain();
    salida.gain.setValueAtTime(0.0001, ahora);
    salida.gain.exponentialRampToValueAtTime(0.35, ahora + 0.005);
    salida.gain.exponentialRampToValueAtTime(0.0001, ahora + dur);
    salida.connect(ctx.destination);

    // Mezcla de armónicos: da un timbre parecido a una cuerda golpeada.
    const armonicos = [1, 0.5, 0.25, 0.15, 0.08, 0.04];
    armonicos.forEach((volumen, i) => {
      const h = i + 1;
      if (f * h > 8000) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = f * h * Math.sqrt(1 + 0.0004 * h * h);
      g.gain.setValueAtTime(volumen, ahora);
      g.gain.exponentialRampToValueAtTime(0.0001, ahora + dur / h ** 0.5);
      osc.connect(g).connect(salida);
      osc.start(ahora);
      osc.stop(ahora + dur);
    });

    this.bus.avisarSonido(dur * 1000);
    return true;
  }
}

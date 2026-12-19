// Genera sonidos "parecidos a un piano" para probar el detector sin micrófono.
import { midiAFrecuencia } from '../js/nucleo/notas.js';

let semilla = 12345;
export function fijarSemilla(s) { semilla = s; }
export function aleatorio() {
  semilla = (semilla * 1103515245 + 12345) & 0x7fffffff;
  return semilla / 0x7fffffff;
}

/**
 * Añade una nota a `buffer` empezando en `inicio` (segundos).
 * Armónicos con inarmonicidad y caída exponencial, como una cuerda real.
 * En las notas graves el fundamental es débil (como en un piano real).
 */
export function agregarNota(buffer, sr, midi, inicio, duracion, volumen = 0.3, la = 440) {
  const f = midiAFrecuencia(midi, la);
  const pesos = midi < 50 ? [0.4, 1, 0.8, 0.5, 0.35, 0.2, 0.12] : [1, 0.6, 0.35, 0.2, 0.12, 0.06];
  const desde = Math.floor(inicio * sr);
  const hasta = Math.min(buffer.length, Math.floor((inicio + duracion) * sr));
  const fases = pesos.map(() => aleatorio() * 2 * Math.PI);
  for (let i = desde; i < hasta; i++) {
    const t = (i - desde) / sr;
    const ataque = Math.min(1, t / 0.004);
    let v = 0;
    pesos.forEach((p, k) => {
      const h = k + 1;
      const fh = f * h * Math.sqrt(1 + 0.0004 * h * h);
      if (fh > sr / 2) return;
      v += p * Math.exp(-t * (1.2 + 0.6 * h)) * Math.sin(2 * Math.PI * fh * t + fases[k]);
    });
    buffer[i] += volumen * ataque * v;
  }
}

export function agregarRuido(buffer, sr, inicio, duracion, volumen) {
  const desde = Math.floor(inicio * sr);
  const hasta = Math.min(buffer.length, Math.floor((inicio + duracion) * sr));
  for (let i = desde; i < hasta; i++) buffer[i] += volumen * (aleatorio() * 2 - 1);
}

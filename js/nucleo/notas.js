// Utilidades para nombrar notas y convertir entre frecuencia (Hz) y número MIDI.
//
// Número MIDI: cada tecla del piano tiene un número. El Do central es 60,
// el La de afinación (440 Hz) es 69. Subir un semitono suma 1.
// Usamos la numeración científica de octavas: Do central = Do4.

export const NOMBRES_SOSTENIDOS = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
export const NOMBRES_BEMOLES = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

const clase = (midi) => ((midi % 12) + 12) % 12;

/** "Do4", "Fa♯3"... */
export function nombreNota(midi, { bemoles = false } = {}) {
  const nombres = bemoles ? NOMBRES_BEMOLES : NOMBRES_SOSTENIDOS;
  const octava = Math.floor(midi / 12) - 1;
  return `${nombres[clase(midi)]}${octava}`;
}

/** Solo el nombre sin octava: "Do", "Re"... */
export function nombreSinOctava(midi, opciones) {
  return nombreNota(midi, opciones).replace(/-?\d+$/, '');
}

export function esTeclaNegra(midi) {
  return [1, 3, 6, 8, 10].includes(clase(midi));
}

/** Frecuencia → número MIDI con decimales (69.0 = La exacto). */
export function frecuenciaAMidi(frecuencia, laReferencia = 440) {
  return 69 + 12 * Math.log2(frecuencia / laReferencia);
}

export function midiAFrecuencia(midi, laReferencia = 440) {
  return laReferencia * 2 ** ((midi - 69) / 12);
}

/**
 * Nota más cercana a una frecuencia y cuánto se desvía.
 * "cents" = centésimas de semitono. 0 = afinado, +50 = medio semitono alto.
 */
export function notaMasCercana(frecuencia, laReferencia = 440) {
  const exacto = frecuenciaAMidi(frecuencia, laReferencia);
  const midi = Math.round(exacto);
  return { midi, cents: Math.round((exacto - midi) * 100) };
}

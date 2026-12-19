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

// ---------- Notas escritas (como aparecen en la partitura) ----------
// En la partitura no es lo mismo Re♯ que Mi♭, aunque sean la misma tecla.
// Por eso las lecciones guardan las notas por su nombre escrito: "Mi♭4".

const LETRAS = {
  Do: { semitono: 0, vexflow: 'c' },
  Re: { semitono: 2, vexflow: 'd' },
  Mi: { semitono: 4, vexflow: 'e' },
  Fa: { semitono: 5, vexflow: 'f' },
  Sol: { semitono: 7, vexflow: 'g' },
  La: { semitono: 9, vexflow: 'a' },
  Si: { semitono: 11, vexflow: 'b' },
};

/**
 * Lee un nombre como "Do4", "Mi♭4", "Fa♯3" (también "Mib4" o "Fa#3").
 * @returns {{nombre:string, letra:string, alteracion:-1|0|1, octava:number, midi:number, vexflow:string}}
 */
export function leerNota(texto) {
  const partes = /^(Do|Re|Mi|Fa|Sol|La|Si)(♯|#|♭|b)?(-?\d)$/.exec(texto.trim());
  if (!partes) throw new Error(`Nota no válida: "${texto}"`);
  const [, letra, signo, octavaTexto] = partes;
  const alteracion = signo === '♯' || signo === '#' ? 1 : signo ? -1 : 0;
  const octava = Number(octavaTexto);
  const simbolo = alteracion === 1 ? '♯' : alteracion === -1 ? '♭' : '';
  return {
    nombre: `${letra}${simbolo}${octava}`,
    letra,
    alteracion,
    octava,
    midi: (octava + 1) * 12 + LETRAS[letra].semitono + alteracion,
    vexflow: `${LETRAS[letra].vexflow}${alteracion === 1 ? '#' : alteracion === -1 ? 'b' : ''}/${octava}`,
  };
}

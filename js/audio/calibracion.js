// Calibración del micrófono: volumen mínimo y afinación de referencia.

/** Escucha el silencio y propone un volumen mínimo un poco por encima del ruido. */
export function medirSilencio(microfono, ms = 3000) {
  return new Promise((resolver) => {
    const niveles = [];
    const cancelar = microfono.alAnalizar((a) => {
      if (Number.isFinite(a.nivelDb)) niveles.push(a.nivelDb);
    });
    setTimeout(() => {
      cancelar();
      niveles.sort((a, b) => a - b);
      // Nivel que el ruido casi nunca supera (percentil 95) + 10 dB de margen.
      const ruido = niveles.length ? niveles[Math.floor(niveles.length * 0.95)] : -70;
      const umbral = Math.round(Math.min(-20, Math.max(-75, ruido + 10)));
      resolver({ umbral, ruido: Math.round(ruido) });
    }, ms);
  });
}

/**
 * Escucha un La (de cualquier octava) y calcula la afinación del piano.
 * Ejemplo: si tu La4 suena a 437 Hz, la referencia pasa a ser 437 Hz.
 */
export function afinarConLa(microfono, ms = 2000) {
  return new Promise((resolver, rechazar) => {
    const frecuencias = [];
    const cancelar = microfono.alAnalizar((a) => {
      if (a.frecuencia && a.claridad > 0.9 && a.nivelDb > microfono.seguidor.opciones.umbralDb) {
        frecuencias.push(a.frecuencia);
      }
    });
    setTimeout(() => {
      cancelar();
      if (frecuencias.length < 10) {
        rechazar(new Error('No se escuchó una nota clara. Toca un La más fuerte y mantenlo.'));
        return;
      }
      frecuencias.sort((a, b) => a - b);
      const mediana = frecuencias[Math.floor(frecuencias.length / 2)];
      const semitonos = 12 * Math.log2(mediana / 440);
      const octavas = Math.round(semitonos / 12);
      if (Math.abs(semitonos - 12 * octavas) > 0.75) {
        rechazar(new Error('Esa nota no parece un La. Prueba otra vez con un La.'));
        return;
      }
      const la = Math.round((mediana / 2 ** octavas) * 2) / 2; // pasos de 0,5 Hz
      resolver(Math.min(450, Math.max(430, la)));
    }, ms);
  });
}

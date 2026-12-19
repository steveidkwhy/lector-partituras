// Ajustes del usuario, guardados en el navegador (localStorage).
// No salen del dispositivo.

const CLAVE = 'lectorPartituras.config.v1';

export const CONFIG_INICIAL = {
  laReferencia: 440,          // afinación de referencia en Hz (430–450)
  umbralDb: -50,              // volumen mínimo para escuchar una nota (dB)
  desplazamientoOctavaMidi: 0, // corrige teclados MIDI con la octava corrida (-2 a +2)
  midiPreferido: null,        // nombre del último teclado MIDI elegido
  rango: { min: 48, max: 84 }, // teclas disponibles (se ajusta en la Etapa 2)
};

export function cargarConfig() {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    return { ...CONFIG_INICIAL, ...guardada };
  } catch {
    return { ...CONFIG_INICIAL };
  }
}

export function guardarConfig(config) {
  localStorage.setItem(CLAVE, JSON.stringify(config));
}

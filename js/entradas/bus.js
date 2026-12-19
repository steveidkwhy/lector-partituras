// El "bus de entradas": el punto único por donde pasan TODAS las notas,
// vengan del micrófono, de un teclado MIDI o del piano en pantalla.
//
// Cada entrada llama a bus.emitir({ nota, fuente, ... }) y el bus entrega
// a quien escuche un evento con siempre el mismo formato:
//
//   { nota: 60, nombre: 'Do4', fuente: 'microfono' | 'midi' | 'pantalla',
//     momento: 1234.5, velocidad?: 0-127, frecuencia?: Hz, cents?: número }
//
// Así los ejercicios no necesitan saber de qué entrada vino la nota.

import { nombreNota } from '../nucleo/notas.js';

export class BusEntradas {
  constructor() {
    this.oyentesNota = new Set();
    this.oyentesSonido = new Set();
    // true mientras un ejercicio espera que toques algo.
    this.esperandoRespuesta = false;
    // true mientras el micrófono está escuchando.
    this.microfonoActivo = false;
  }

  /** Suscribirse a las notas. Devuelve una función para cancelar. */
  alRecibirNota(funcion) {
    this.oyentesNota.add(funcion);
    return () => this.oyentesNota.delete(funcion);
  }

  emitir({ nota, fuente, ...extra }) {
    const evento = {
      nota,
      nombre: nombreNota(nota),
      fuente,
      momento: performance.now(),
      ...extra,
    };
    for (const oyente of this.oyentesNota) oyente(evento);
  }

  /**
   * Regla anti-eco: si el micrófono escucha y un ejercicio espera respuesta,
   * la app NO suena (si sonara, el micrófono se escucharía a sí mismo).
   */
  puedeSonar() {
    return !(this.microfonoActivo && this.esperandoRespuesta);
  }

  /** La app avisa que va a sonar durante `ms` milisegundos. */
  avisarSonido(ms) {
    for (const oyente of this.oyentesSonido) oyente(ms);
  }

  alSonarLaApp(funcion) {
    this.oyentesSonido.add(funcion);
    return () => this.oyentesSonido.delete(funcion);
  }
}

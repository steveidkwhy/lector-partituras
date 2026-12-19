// Seguidor de notas: recibe un análisis cada ~40 ms (volumen, frecuencia,
// claridad) y decide CUÁNDO empieza una nota nueva.
//
// Reglas:
//  1. Silencio o ruido débil (por debajo del umbral): se ignora.
//  2. Una nota se acepta solo si se mantiene igual varios análisis seguidos
//     (evita reaccionar a ruidos sueltos).
//  3. Una nota sostenida cuenta UNA vez, aunque suene varios segundos.
//  4. Si vuelves a tocar la misma tecla, se detecta por el "ataque":
//     el volumen sube de golpe. Entonces sí cuenta otra vez.
//  5. Tocar otra tecla cuenta como nota nueva. Un cambio de octava solo
//     cuenta si hubo ataque: así un armónico del piano no se confunde con
//     una nota nueva.
//
// Es lógica pura (sin navegador), así que se puede probar en Node.

import { notaMasCercana } from '../nucleo/notas.js';

export class SeguidorNotas {
  constructor(opciones = {}) {
    this.opciones = {
      umbralDb: -50,        // volumen mínimo
      histeresisDb: 6,      // margen para dar la nota por terminada
      claridadMin: 0.85,    // qué tan "musical" debe ser el sonido
      cuadrosEstables: 3,   // análisis iguales seguidos para aceptar
      subidaAtaqueDb: 6,    // subida de volumen que cuenta como ataque
      vigenciaAtaqueMs: 300,
      refractarioMs: 120,   // tiempo mínimo entre dos notas
      laReferencia: 440,
      ...opciones,
    };
    this.reiniciar();
  }

  configurar(cambios) {
    Object.assign(this.opciones, cambios);
  }

  reiniciar() {
    this.notaActual = null;
    this.candidato = null;
    this.envolventeMin = -Infinity;
    this.ataqueEn = -Infinity;
    this.ultimaEmision = -Infinity;
  }

  /**
   * @param {{tiempo:number, nivelDb:number, nivelCortoDb?:number, frecuencia?:number, claridad?:number}} cuadro
   *   nivelDb: volumen de la ventana completa (~85 ms)
   *   nivelCortoDb: nivelAtaqueDb() de los últimos ~20 ms (detecta los golpes)
   * @returns {{midi:number, frecuencia:number, cents:number} | null} nota nueva o null
   */
  procesar({ tiempo, nivelDb, nivelCortoDb = nivelDb, frecuencia, claridad }) {
    const o = this.opciones;

    // Silencio: la nota anterior terminó.
    if (nivelDb < o.umbralDb - o.histeresisDb) {
      this.notaActual = null;
      this.candidato = null;
      this.envolventeMin = nivelCortoDb;
      return null;
    }

    // ¿Hubo un ataque (subida brusca de volumen)?
    if (nivelCortoDb - this.envolventeMin >= o.subidaAtaqueDb) {
      this.ataqueEn = tiempo;
      this.envolventeMin = nivelCortoDb;
      this.candidato = null; // la nota nueva debe confirmarse desde cero
    }
    this.envolventeMin = Math.min(this.envolventeMin, nivelCortoDb);

    // Zona intermedia: no empezamos notas nuevas, pero tampoco cortamos.
    if (nivelDb < o.umbralDb) return null;

    if (!frecuencia || !(claridad >= o.claridadMin)) {
      this.candidato = null;
      return null;
    }

    const { midi, cents } = notaMasCercana(frecuencia, o.laReferencia);
    if (this.candidato && this.candidato.midi === midi) this.candidato.cuenta++;
    else this.candidato = { midi, cuenta: 1 };
    if (this.candidato.cuenta < o.cuadrosEstables) return null;
    if (tiempo - this.ultimaEmision < o.refractarioMs) return null;

    const hayAtaque = tiempo - this.ataqueEn <= o.vigenciaAtaqueMs;
    let emitir = false;
    if (this.notaActual === null) {
      emitir = true;
    } else if (midi === this.notaActual) {
      emitir = hayAtaque; // misma tecla tocada otra vez
    } else {
      const esOctava = Math.abs(midi - this.notaActual) % 12 === 0;
      emitir = hayAtaque || (!esOctava && this.candidato.cuenta >= o.cuadrosEstables + 1);
    }
    if (!emitir) return null;

    this.notaActual = midi;
    this.ataqueEn = -Infinity;
    this.ultimaEmision = tiempo;
    return { midi, frecuencia, cents };
  }
}

// Una sesión de práctica: elige notas, recibe respuestas y mide resultados.
// No sabe nada de pantallas ni de entradas: solo números MIDI y tiempos.
// Por eso funciona igual con piano en pantalla, micrófono o MIDI.

import { leerNota } from '../nucleo/notas.js';

/**
 * Convierte una unidad del JSON en la lista de notas a practicar.
 * @returns {{nombre, midi, vexflow, alteracion, clave:'sol'|'fa'}[]}
 */
export function notasDeUnidad(unidad) {
  const lista = [];
  for (const [clave, nombres] of Object.entries(unidad.notas)) {
    for (const nombre of nombres) lista.push({ ...leerNota(nombre), clave });
  }
  return lista;
}

export class SesionPractica {
  /**
   * @param {Array} notas  lista de notasDeUnidad()
   * @param {{total?:number, aleatorio?:() => number}} opciones
   */
  constructor(notas, { total = 20, aleatorio = Math.random } = {}) {
    if (!notas.length) throw new Error('La unidad no tiene notas');
    this.notas = notas;
    this.total = total;
    this.aleatorio = aleatorio;
    this.preguntas = []; // historial: { nota, inicio, intentos, tiempoMs, acierto }
    this.actual = null;
  }

  get terminada() {
    return this.preguntas.length >= this.total && !this.actual;
  }

  get numero() {
    return this.preguntas.length + (this.actual ? 1 : 0);
  }

  /** Elige la siguiente nota (nunca la misma dos veces seguidas). */
  siguiente(ahora) {
    if (this.preguntas.length >= this.total) return null;
    const anterior = this.preguntas.at(-1)?.nota;
    let candidatas = this.notas.filter((n) => !anterior || n.nombre !== anterior.nombre || n.clave !== anterior.clave);
    if (!candidatas.length) candidatas = this.notas;
    const nota = candidatas[Math.floor(this.aleatorio() * candidatas.length)];
    this.actual = { nota, inicio: ahora, intentos: 0, tiempoMs: null, acierto: null };
    return nota;
  }

  /**
   * Registra una tecla tocada.
   * Lo que cuenta para la precisión es el PRIMER intento.
   * Si fallas, puedes seguir intentando hasta acertar.
   * @returns {{correcto:boolean, intentos:number, tiempoMs:number}}
   */
  responder(midi, ahora) {
    const p = this.actual;
    if (!p) return null;
    p.intentos++;
    const correcto = midi === p.nota.midi;
    if (p.intentos === 1) {
      p.tiempoMs = Math.round(ahora - p.inicio);
      p.acierto = correcto;
    }
    if (correcto) {
      this.preguntas.push(p);
      this.actual = null;
    }
    return { correcto, intentos: p.intentos, tiempoMs: Math.round(ahora - p.inicio) };
  }

  resumen() {
    const hechas = this.preguntas;
    const aciertos = hechas.filter((p) => p.acierto).length;
    const tiemposAcertados = hechas.filter((p) => p.acierto).map((p) => p.tiempoMs);
    const porNota = {};
    for (const p of hechas) {
      const clave = `${p.nota.nombre}|${p.nota.clave}`;
      porNota[clave] ??= { nombre: p.nota.nombre, clave: p.nota.clave, veces: 0, fallos: 0 };
      porNota[clave].veces++;
      if (!p.acierto) porNota[clave].fallos++;
    }
    return {
      total: hechas.length,
      aciertos,
      precision: hechas.length ? Math.round((aciertos / hechas.length) * 100) : 0,
      tiempoMedioMs: tiemposAcertados.length
        ? Math.round(tiemposAcertados.reduce((a, b) => a + b, 0) / tiemposAcertados.length)
        : null,
      falladas: Object.values(porNota).filter((n) => n.fallos > 0).sort((a, b) => b.fallos - a.fallos),
    };
  }
}

// Entrada por MICRÓFONO.
//
// Privacidad: el audio se analiza en memoria, en tu dispositivo, cada 40 ms
// y se descarta. No se graba ni se envía a ninguna parte.

import { contextoAudio } from '../audio/sintetizador.js';
import { detectarTono, diezmar, nivelDb, nivelAtaqueDb } from '../audio/detector-tono.js';
import { SeguidorNotas } from '../audio/seguidor-notas.js';
import { notaMasCercana } from '../nucleo/notas.js';

const TAMANO_VENTANA = 4096; // ~85 ms de audio: suficiente para notas graves
const CADA_MS = 40;

export class EntradaMicrofono {
  constructor(bus, config) {
    this.bus = bus;
    this.seguidor = new SeguidorNotas({ umbralDb: config.umbralDb, laReferencia: config.laReferencia });
    this.ignorarHasta = 0;
    this.oyentesAnalisis = new Set();
    // Si la app suena, el micrófono deja de escuchar mientras dura el sonido.
    bus.alSonarLaApp((ms) => {
      this.ignorarHasta = Math.max(this.ignorarHasta, performance.now() + ms + 250);
      this.seguidor.reiniciar();
    });
  }

  static disponible() {
    return !!navigator.mediaDevices?.getUserMedia;
  }

  get activo() {
    return !!this.flujo;
  }

  configurar({ umbralDb, laReferencia }) {
    this.seguidor.configurar({
      ...(umbralDb !== undefined && { umbralDb }),
      ...(laReferencia !== undefined && { laReferencia }),
    });
  }

  /** Recibe cada análisis (para medidores y calibración). */
  alAnalizar(funcion) {
    this.oyentesAnalisis.add(funcion);
    return () => this.oyentesAnalisis.delete(funcion);
  }

  async iniciar() {
    if (this.activo) return;
    // Desactivamos los "arreglos" de voz del navegador: deforman la música.
    this.flujo = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const ctx = contextoAudio();
    this.fuente = ctx.createMediaStreamSource(this.flujo);
    this.analizador = ctx.createAnalyser();
    this.analizador.fftSize = TAMANO_VENTANA;
    this.fuente.connect(this.analizador); // no se conecta a los altavoces
    this.muestras = new Float32Array(TAMANO_VENTANA);
    this.frecuenciaMuestreo = ctx.sampleRate;
    this.seguidor.reiniciar();
    this.temporizador = setInterval(() => this.analizar(), CADA_MS);
    this.bus.microfonoActivo = true;
  }

  detener() {
    clearInterval(this.temporizador);
    this.fuente?.disconnect();
    this.flujo?.getTracks().forEach((pista) => pista.stop());
    this.flujo = null;
    this.bus.microfonoActivo = false;
  }

  analizar() {
    const ahora = performance.now();
    this.analizador.getFloatTimeDomainData(this.muestras);
    const db = nivelDb(this.muestras);
    const corto = nivelAtaqueDb(this.muestras.subarray(TAMANO_VENTANA - 1024));

    let tono = null;
    if (db > this.seguidor.opciones.umbralDb - 10) {
      // Con 44.1/48 kHz reducimos a la mitad: igual de preciso y 4 veces más rápido.
      const diezmado = this.frecuenciaMuestreo >= 32000;
      tono = detectarTono(
        diezmado ? diezmar(this.muestras) : this.muestras,
        diezmado ? this.frecuenciaMuestreo / 2 : this.frecuenciaMuestreo,
      );
    }

    const ignorando = ahora < this.ignorarHasta;
    const analisis = {
      nivelDb: db,
      frecuencia: tono?.frecuencia ?? null,
      claridad: tono?.claridad ?? 0,
      ignorando,
      ...(tono && notaMasCercana(tono.frecuencia, this.seguidor.opciones.laReferencia)),
    };
    for (const oyente of this.oyentesAnalisis) oyente(analisis);
    if (ignorando) return;

    const nota = this.seguidor.procesar({
      tiempo: ahora, nivelDb: db, nivelCortoDb: corto,
      frecuencia: tono?.frecuencia, claridad: tono?.claridad,
    });
    if (nota) {
      this.bus.emitir({ nota: nota.midi, fuente: 'microfono', frecuencia: nota.frecuencia, cents: nota.cents });
    }
  }
}

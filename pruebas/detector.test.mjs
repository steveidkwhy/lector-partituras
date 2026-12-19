// Pruebas automáticas del detector y del seguidor de notas.
// Ejecutar con:  node --test pruebas/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectarTono, diezmar, nivelDb, nivelAtaqueDb } from '../js/audio/detector-tono.js';
import { SeguidorNotas } from '../js/audio/seguidor-notas.js';
import { notaMasCercana, nombreNota } from '../js/nucleo/notas.js';
import { agregarNota, agregarRuido, fijarSemilla } from './senal-piano.mjs';
import { beforeEach } from 'node:test';

beforeEach(() => fijarSemilla(12345));

const SR = 48000;
const TAM = 4096; // igual que en el navegador
const PASO = 0.04; // un análisis cada 40 ms

/** Analiza un buffer completo como lo haría la app y devuelve las notas detectadas. */
function analizar(buffer, opcionesSeguidor = {}) {
  const seguidor = new SeguidorNotas({ umbralDb: -45, ...opcionesSeguidor });
  const notas = [];
  for (let fin = TAM; fin <= buffer.length; fin += Math.round(PASO * SR)) {
    const trozo = buffer.subarray(fin - TAM, fin);
    const db = nivelDb(trozo);
    const corto = nivelAtaqueDb(trozo.subarray(TAM - 1024));
    const r = db > -70 ? detectarTono(diezmar(trozo), SR / 2) : null;
    const nota = seguidor.procesar({ tiempo: (fin / SR) * 1000, nivelDb: db, nivelCortoDb: corto, frecuencia: r?.frecuencia, claridad: r?.claridad });
    if (nota) notas.push(nombreNota(nota.midi));
  }
  return notas;
}

test('detecta cada nota de Fa2 a Do6 con la octava correcta', () => {
  const errores = [];
  for (let midi = 41; midi <= 84; midi++) {
    const b = new Float32Array(TAM * 2);
    agregarNota(b, SR, midi, 0, 1);
    const r = detectarTono(diezmar(b.subarray(TAM / 2, TAM / 2 + TAM)), SR / 2);
    const detectada = r && notaMasCercana(r.frecuencia).midi;
    if (detectada !== midi) errores.push(`${nombreNota(midi)} → ${detectada ? nombreNota(detectada) : 'nada'}`);
  }
  assert.deepEqual(errores, []);
});

test('el ruido no tiene claridad suficiente', () => {
  const b = new Float32Array(TAM);
  agregarRuido(b, SR, 0, 1, 0.3);
  const r = detectarTono(diezmar(b), SR / 2);
  assert.ok(!r || r.claridad < 0.85, `claridad ${r?.claridad}`);
});

test('una nota sostenida cuenta una sola vez', () => {
  const b = new Float32Array(SR * 3);
  agregarNota(b, SR, 60, 0.2, 2.5);
  assert.deepEqual(analizar(b), ['Do4']);
});

test('una nota grave sostenida cuenta una sola vez', () => {
  const b = new Float32Array(SR * 4);
  agregarNota(b, SR, 41, 0.2, 3.5); // Fa2
  assert.deepEqual(analizar(b), ['Fa2']);
});

test('tocar dos veces la misma tecla cuenta dos veces', () => {
  const b = new Float32Array(SR * 3);
  agregarNota(b, SR, 64, 0.2, 0.9);
  agregarNota(b, SR, 64, 1.1, 1.2); // vuelve a tocar sin silencio intermedio
  assert.deepEqual(analizar(b), ['Mi4', 'Mi4']);
});

test('una melodía con notas ligadas se detecta en orden', () => {
  const melodia = [64, 64, 65, 67, 67, 65, 64, 62, 60]; // Himno a la alegría
  const b = new Float32Array(SR * 6);
  melodia.forEach((m, i) => agregarNota(b, SR, m, 0.2 + i * 0.5, 0.8));
  assert.deepEqual(analizar(b), melodia.map((m) => nombreNota(m)));
});

test('notas graves y agudas, y ruido débil ignorado', () => {
  const b = new Float32Array(SR * 4);
  agregarRuido(b, SR, 0, 4, 0.002); // ruido de fondo del cuarto
  agregarNota(b, SR, 41, 0.3, 1.2); // Fa2
  agregarNota(b, SR, 84, 2.0, 1.2); // Do6
  assert.deepEqual(analizar(b), ['Fa2', 'Do6']);
});

test('con piano desafinado y referencia ajustada sigue acertando', () => {
  const b = new Float32Array(SR * 2);
  agregarNota(b, SR, 69, 0.2, 1.5, 0.3, 432); // La afinado a 432 Hz
  // Sin ajustar: 432 Hz está a -31 cents de La4, sigue siendo La4.
  assert.deepEqual(analizar(b, { laReferencia: 432 }), ['La4']);
});

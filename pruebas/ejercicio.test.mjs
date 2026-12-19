// Pruebas de las lecciones y de la lógica del ejercicio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerNota } from '../js/nucleo/notas.js';
import { SesionPractica, notasDeUnidad } from '../js/ejercicio/sesion.js';

const nivel1 = JSON.parse(readFileSync(new URL('../niveles/nivel1.json', import.meta.url)));

test('leerNota entiende nombres con y sin alteración', () => {
  assert.deepEqual(
    [leerNota('Do4').midi, leerNota('Fa2').midi, leerNota('Sol5').midi, leerNota('Mi♭4').midi, leerNota('Fa#3').midi],
    [60, 41, 79, 63, 54],
  );
  assert.equal(leerNota('Si♭3').vexflow, 'bb/3');
  assert.equal(leerNota('Mib4').nombre, 'Mi♭4');
  assert.throws(() => leerNota('H4'));
});

test('todas las notas del nivel 1 son válidas y están en su rango', () => {
  for (const unidad of nivel1.unidades) {
    for (const nota of notasDeUnidad(unidad)) {
      assert.ok(nota.midi >= 41 && nota.midi <= 79, `${unidad.id}: ${nota.nombre}`);
      if (unidad.pentagrama !== 'piano') assert.equal(nota.clave, unidad.pentagrama);
    }
  }
});

test('nunca repite la misma nota dos veces seguidas', () => {
  const sesion = new SesionPractica(notasDeUnidad(nivel1.unidades[0]), { total: 200 });
  let anterior = null;
  for (let i = 0; i < 200; i++) {
    const nota = sesion.siguiente(0);
    assert.notEqual(nota.nombre, anterior);
    anterior = nota.nombre;
    sesion.responder(nota.midi, 0);
  }
  assert.ok(sesion.terminada);
});

test('la octava cuenta: Do5 no vale por Do4', () => {
  const sesion = new SesionPractica([{ ...leerNota('Do4'), clave: 'sol' }], { total: 1 });
  sesion.siguiente(0);
  assert.equal(sesion.responder(72, 1000).correcto, false);
  assert.equal(sesion.responder(60, 2500).correcto, true);
});

test('precisión y tiempo se miden en el primer intento', () => {
  const notas = notasDeUnidad(nivel1.unidades[0]);
  const sesion = new SesionPractica(notas, { total: 4 });
  // 1: acierta en 1 s · 2: falla y luego acierta · 3: acierta en 3 s · 4: acierta en 2 s
  let n = sesion.siguiente(0); sesion.responder(n.midi, 1000);
  n = sesion.siguiente(0); sesion.responder(n.midi + 1, 500); sesion.responder(n.midi, 900);
  n = sesion.siguiente(0); sesion.responder(n.midi, 3000);
  n = sesion.siguiente(0); sesion.responder(n.midi, 2000);
  assert.equal(sesion.siguiente(0), null);
  const r = sesion.resumen();
  assert.equal(r.total, 4);
  assert.equal(r.aciertos, 3);
  assert.equal(r.precision, 75);
  assert.equal(r.tiempoMedioMs, 2000);
  assert.equal(r.falladas.length, 1);
});

test('una tecla negra equivalente cuenta como correcta (Re♯ = Mi♭)', () => {
  const sesion = new SesionPractica([{ ...leerNota('Mi♭4'), clave: 'sol' }], { total: 1 });
  sesion.siguiente(0);
  assert.equal(sesion.responder(63, 100).correcto, true);
});

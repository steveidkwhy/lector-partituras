// Pruebas del cancionero: leer, transportar y convertir acordes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  leerAcorde, escribirAcorde, escribirTextoAcordes, leerTono, nombreTono, listaTonos,
  esLineaDeAcordes, unirAcordesYLetra, acordesEncimaAInline, textoACancion, leerEncabezado,
  acordesDelTono, distancia, adivinarTono, lineaASegmentos,
} from '../cancionero/js/acordes.js';

const t = (acorde, op) => escribirTextoAcordes(acorde, op);

test('lee acordes en notación latina y americana', () => {
  assert.equal(leerAcorde('Sol').raiz, 7);
  assert.equal(leerAcorde('G').raiz, 7);
  assert.equal(leerAcorde('Mib').raiz, 3);
  assert.equal(leerAcorde('Bb').raiz, 10);
  assert.equal(leerAcorde('Fa#m7').sufijo, 'm7');
  assert.equal(leerAcorde('D/F#').bajo, 6);
  assert.equal(leerAcorde('Fadd9').raiz, 5);    // F + add9, no "Fa" + "dd9"
  assert.equal(leerAcorde('Fadd9').sufijo, 'add9');
  assert.equal(leerAcorde('SOL').raiz, 7);
  for (const no of ['Hola', 'Dios', 'la', 'x2', '', 'Señor']) assert.equal(leerAcorde(no), null, no);
});

test('transporta respetando sostenidos o bemoles según el tono', () => {
  const sol = leerTono('Sol');
  assert.equal(t('Sol', { semitonos: 2, tono: sol }), 'La');
  assert.equal(t('Re/Fa#', { semitonos: 2, tono: sol }), 'Mi/Sol♯');
  assert.equal(t('Mim7', { semitonos: -2, tono: sol }), 'Rem7');
  assert.equal(t('Do', { semitonos: 3, tono: sol }), 'Mi♭');       // Sol → Si♭ usa bemoles
  assert.equal(t('G D/F# Em', { semitonos: 2, notacion: 'americano', tono: leerTono('G') }), 'A E/G♯ F♯m');
  assert.equal(t('Mib', {}), 'Mi♭');                               // sin transportar respeta lo escrito
  assert.equal(t('Re#', {}), 'Re♯');
  assert.equal(t('N.C.', { semitonos: 2 }), 'N.C.');
});

test('números (grados) no cambian al transportar', () => {
  const op = { notacion: 'numeros', tono: leerTono('Sol') };
  assert.equal(t('Sol', op), '1');
  assert.equal(t('Mim', op), '6m');
  assert.equal(t('Re/Fa#', op), '5/7');
  assert.equal(t('Fa', op), '♭7');
  assert.equal(t('Sol', { ...op, semitonos: 5 }), '1');
});

test('tonos mayores y menores', () => {
  assert.deepEqual(leerTono('Mim'), { raiz: 4, menor: true, bemol: false });
  assert.equal(leerTono('La menor').menor, true);
  assert.equal(leerTono('Sol mayor').menor, false);
  assert.equal(nombreTono(leerTono('Sol'), { semitonos: 3 }), 'Si♭');
  assert.equal(nombreTono(leerTono('Mim'), { semitonos: 2, notacion: 'americano' }), 'F♯m');
  assert.equal(listaTonos(true).length, 12);
  assert.equal(distancia(7, 9), 2);
  assert.equal(distancia(7, 2), -5);
  const nombres = (tono) => acordesDelTono(leerTono(tono)).map((a) => escribirAcorde(a));
  assert.deepEqual(nombres('Sol'), ['Sol', 'Lam', 'Sim', 'Do', 'Re', 'Re7', 'Mim', 'Fa♯dim']);
  assert.deepEqual(nombres('Fa'), ['Fa', 'Solm', 'Lam', 'Si♭', 'Do', 'Do7', 'Rem', 'Midim']);
  assert.deepEqual(nombres('Lam').slice(0, 5), ['Lam', 'Sidim', 'Do', 'Rem', 'Mi']);
});

test('detecta líneas de acordes', () => {
  assert.ok(esLineaDeAcordes('G      D/F#     Em    C'));
  assert.ok(esLineaDeAcordes('Sol  Re  Mim  Do  (x2)'));
  assert.ok(!esLineaDeAcordes('Mi Dios es fiel'));
  assert.ok(!esLineaDeAcordes('   '));
});

test('une acordes de arriba con la letra', () => {
  assert.equal(unirAcordesYLetra('G         C', 'Cuán grande es Él'), '[G]Cuán grand[C]e es Él');
  assert.equal(unirAcordesYLetra('Sol              Re', 'Hola'), '[Sol]Hola' + ' '.repeat(13) + '[Re]');
});

test('convierte una línea de acordes encima sin perder la columna', () => {
  const r = acordesEncimaAInline('Sol       Re\nPrimera línea');
  assert.equal(r, '[Sol]Primera lí[Re]nea');
  assert.equal(r.replace(/\[[^\]]*\]/g, ''), 'Primera línea');
  assert.equal(r.indexOf('[Re]'), 'Primera lí'.length + '[Sol]'.length);
  assert.equal(acordesEncimaAInline('Mim  Do\n\nletra'), '[Mim] [Do]\n\nletra');
});

test('reconoce títulos de sección', () => {
  assert.equal(leerEncabezado('CORO:').tipo, 'coro');
  assert.equal(leerEncabezado('[Estrofa 2]').etiqueta, 'Estrofa 2');
  assert.equal(leerEncabezado('Pre-coro').tipo, 'precoro');
  assert.equal(leerEncabezado('Pre coro').tipo, 'precoro');
  assert.equal(leerEncabezado('Coro x2').etiqueta, 'Coro x2');
  assert.deepEqual(leerEncabezado('Intro: G D Em C'), { tipo: 'intro', etiqueta: '', resto: 'G D Em C' });
  assert.equal(leerEncabezado('Interludio').tipo, 'interludio');
  assert.equal(leerEncabezado('Final').tipo, 'final');
  assert.equal(leerEncabezado('Cuán grande es Él'), null);
  assert.equal(leerEncabezado('[Sol]Santo'), null);
});

test('una canción pegada se separa en secciones', () => {
  const pegada = `INTRO: G  D  Em  C

ESTROFA 1
G              D
Tu fidelidad es grande
Em            C
Tu fidelidad incomparable es

PRECORO
C        D
Nadie como tú

CORO
G   D
Santo
FINAL
G`;
  const c = textoACancion(pegada);
  assert.deepEqual(c.secciones.map((s) => s.tipo), ['intro', 'estrofa', 'precoro', 'coro', 'final']);
  assert.equal(c.secciones[0].texto, '[G] [D] [Em] [C]');
  assert.equal(c.secciones[1].etiqueta, 'Estrofa 1');
  assert.ok(c.secciones[1].texto.startsWith('[G]Tu fidelidad es[D] grande'));
  assert.equal(adivinarTono(c.secciones), 'Sol');
});

test('entiende archivos ChordPro', () => {
  const c = textoACancion('{title: Mi canción}\n{artist: Grupo}\n{key: Am}\n{soc}\n[Am]Coro [G]aquí\n{eoc}');
  assert.equal(c.titulo, 'Mi canción');
  assert.equal(c.artista, 'Grupo');
  assert.equal(c.tono, 'Am');
  assert.equal(c.secciones[0].tipo, 'coro');
  assert.deepEqual(lineaASegmentos('[Am]Coro [G]aquí'), [{ acorde: 'Am', texto: 'Coro ' }, { acorde: 'G', texto: 'aquí' }]);
});

test('todas las canciones del repertorio son válidas', () => {
  const { canciones } = JSON.parse(readFileSync(new URL('../cancionero/canciones.json', import.meta.url)));
  const ids = new Set();
  for (const c of canciones) {
    assert.ok(c.id && c.titulo, 'falta id o título');
    assert.ok(!ids.has(c.id), `id repetido: ${c.id}`);
    ids.add(c.id);
    assert.ok(leerTono(c.tono), `${c.id}: tono inválido`);
    for (const s of c.secciones) {
      for (const m of s.texto.matchAll(/\[([^\]]*)\]/g)) {
        for (const parte of m[1].split(/\s+/)) assert.ok(leerAcorde(parte), `${c.id}: acorde raro «${parte}»`);
      }
    }
  }
});

// Dibuja las secciones de una canción con los acordes encima de la letra.
// Lo usan la pantalla de la canción y la vista previa del editor.

import { TIPOS_SECCION, escribirTextoAcordes, lineaASegmentos } from './acordes.js';

export const escapar = (t) => String(t)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function nombreSeccion(seccion) {
  return seccion.etiqueta || TIPOS_SECCION.find((t) => t.tipo === seccion.tipo)?.nombre || 'Sección';
}

/** Agrupa los trozos por palabra para que una palabra con acorde en medio no se corte. */
function segmentosAPalabras(segmentos) {
  const palabras = [];
  let actual = [];
  for (const { acorde, texto } of segmentos) {
    texto.split(' ').forEach((pedazo, j) => {
      if (j > 0) {
        if (actual.length) palabras.push(actual);
        actual = [];
      }
      const a = j === 0 ? acorde : null;
      if (a !== null || pedazo) actual.push({ acorde: a, texto: pedazo });
    });
  }
  if (actual.length) palabras.push(actual);
  return palabras;
}

function dibujarLinea(linea, op) {
  if (linea.trim() === '') return '<div class="vacia"></div>';
  const segmentos = lineaASegmentos(linea);
  const hayAcordes = segmentos.some((s) => s.acorde !== null);
  if (!hayAcordes) return `<div class="linea sin-acordes"><span class="le">${escapar(linea)}</span></div>`;

  const acorde = (a) => `<span class="ac">${escapar(escribirTextoAcordes(a, op))}</span>`;
  const soloAcordes = segmentos.every((s) => /^[\s()x\d|/.%*–-]*$/i.test(s.texto));
  if (soloAcordes) {
    const partes = segmentos.map((s) => (s.acorde !== null ? acorde(s.acorde) : '')
      + (s.texto.trim() ? `<span class="marca">${escapar(s.texto.trim())}</span>` : ''));
    return `<div class="linea fila-acordes">${partes.join('')}</div>`;
  }

  const html = segmentosAPalabras(segmentos).map((palabra) => {
    const conAcorde = palabra.some((p) => p.acorde !== null);
    const trozos = palabra.map((p) => `<span class="seg">${p.acorde !== null ? acorde(p.acorde) : '<span class="ac"></span>'}<span class="le">${escapar(p.texto) || '&nbsp;'}</span></span>`);
    return `<span class="palabra${conAcorde ? '' : ' sin-acorde'}">${trozos.join('')}</span>`;
  });
  return `<div class="linea">${html.join('')}</div>`;
}

/**
 * HTML de una sección.
 * op = { semitonos, notacion, tono } (ver escribirAcorde en acordes.js)
 */
export function dibujarSeccion(seccion, op, indice = 0) {
  const lineas = String(seccion.texto || '').split('\n').map((l) => dibujarLinea(l, op)).join('');
  return `<section class="seccion seccion-${escapar(seccion.tipo)}" id="seccion-${indice}">
    <h2 class="seccion-titulo">${escapar(nombreSeccion(seccion))}</h2>
    <div class="seccion-cuerpo">${lineas}</div>
  </section>`;
}

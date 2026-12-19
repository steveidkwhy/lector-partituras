// Dibuja una nota en el pentagrama con VexFlow.
// VexFlow se carga antes con <script src="lib/vexflow-4.2.5-bravura.js">
// y queda disponible como la variable global `Vex`.

const COLORES = {
  normal: '#1b1b1b',
  correcto: '#1e7a3c',
  error: '#b3261e',
};

const ANCHO = 230; // unidades internas; el dibujo se escala al ancho de la pantalla

/**
 * @param {HTMLElement} contenedor
 * @param {{vexflow:string, alteracion:number, clave:'sol'|'fa'}} nota
 * @param {{pentagrama:'sol'|'fa'|'piano', estado?:'normal'|'correcto'|'error'}} opciones
 */
export function dibujarNota(contenedor, nota, { pentagrama, estado = 'normal' }) {
  const VF = Vex.Flow;
  contenedor.innerHTML = '';
  const alto = pentagrama === 'piano' ? 230 : 140;

  const renderer = new VF.Renderer(contenedor, VF.Renderer.Backends.SVG);
  renderer.resize(ANCHO, alto);
  const ctx = renderer.getContext();

  // Pentagramas
  const pentagramas = {};
  if (pentagrama === 'piano') {
    pentagramas.sol = new VF.Stave(22, 10, ANCHO - 30).addClef('treble');
    pentagramas.fa = new VF.Stave(22, 110, ANCHO - 30).addClef('bass');
  } else {
    pentagramas[pentagrama] = new VF.Stave(8, 20, ANCHO - 16)
      .addClef(pentagrama === 'sol' ? 'treble' : 'bass');
  }
  for (const p of Object.values(pentagramas)) p.setContext(ctx).draw();
  if (pentagrama === 'piano') {
    // La llave y la línea que unen los dos pentagramas del piano
    new VF.StaveConnector(pentagramas.sol, pentagramas.fa).setType('brace').setContext(ctx).draw();
    new VF.StaveConnector(pentagramas.sol, pentagramas.fa).setType('singleLeft').setContext(ctx).draw();
  }

  // La nota (redonda), en su pentagrama
  const pentagramaNota = pentagramas[nota.clave] ?? Object.values(pentagramas)[0];
  const figura = new VF.StaveNote({
    clef: nota.clave === 'fa' ? 'bass' : 'treble',
    keys: [nota.vexflow],
    duration: 'w',
  });
  if (nota.alteracion) figura.addModifier(new VF.Accidental(nota.alteracion > 0 ? '#' : 'b'), 0);
  const color = COLORES[estado];
  figura.setStyle({ fillStyle: color, strokeStyle: color });
  figura.setLedgerLineStyle({ fillStyle: color, strokeStyle: color });

  const voz = new VF.Voice({ num_beats: 4, beat_value: 4 }).addTickables([figura]);
  new VF.Formatter().joinVoices([voz]).format([voz], ANCHO - 120);
  voz.draw(ctx, pentagramaNota);

  // Hacer el dibujo "elástico" y recortar el espacio vacío de arriba y abajo.
  // (VexFlow deja mucho margen; estos números dejan sitio a las líneas adicionales.)
  const svg = contenedor.querySelector('svg');
  const recorte = pentagrama === 'piano' ? `0 16 ${ANCHO} 196` : `0 24 ${ANCHO} 104`;
  svg.setAttribute('viewBox', recorte);
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.width = '100%';
  svg.style.height = 'auto';
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Nota en el pentagrama');
}

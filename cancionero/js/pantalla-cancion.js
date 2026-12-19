// Pantalla de una canción: secciones, cambio de tono y opciones de lectura.

import {
  leerTono, listaTonos, nombreTono, distancia, escribirTextoAcordes,
} from './acordes.js';
import {
  buscarCancion, guardarCancion, preferencias, guardarPreferencias, aplicarTema,
} from './almacen.js';
import { dibujarSeccion, nombreSeccion, escapar } from './vista.js';

aplicarTema();

const id = new URLSearchParams(location.search).get('id');
const cancion = await buscarCancion(id);
const $ = (sel) => document.getElementById(sel);

if (!cancion) {
  $('titulo').textContent = 'Canción no encontrada';
  $('barra').hidden = true;
  $('cancion').innerHTML = '<p class="estado alerta">No existe esta canción. Vuelve al repertorio.</p>';
  throw new Error('Canción no encontrada');
}

document.title = `${cancion.titulo} · Cancionero`;
$('titulo').textContent = cancion.titulo;
$('editar').href = `editor.html?id=${encodeURIComponent(cancion.id)}`;
$('detalle').textContent = [cancion.artista, cancion.bpm && `${cancion.bpm} BPM`, cancion.compas]
  .filter(Boolean).join(' · ');

const tono = leerTono(cancion.tono);
let prefs = preferencias();
let semitonos = prefs.tonos[cancion.id] || 0;

function notacionTonos() {
  return prefs.notacion === 'americano' ? 'americano' : 'latino';
}

function dibujarSelectorTono() {
  const sel = $('tono');
  if (!tono) {
    sel.innerHTML = `<option>${semitonos > 0 ? '+' : ''}${semitonos} semitonos</option>`;
    return;
  }
  sel.innerHTML = listaTonos(tono.menor, notacionTonos()).map((t) => {
    const d = distancia(tono.raiz, t.raiz);
    const marca = d === 0 ? ' (original)' : '';
    return `<option value="${d}">${escapar(t.nombre)}${marca}</option>`;
  }).join('');
  sel.value = String(distancia(0, semitonos));
}

function dibujar() {
  const op = { semitonos, notacion: prefs.notacion, tono };
  $('cancion').innerHTML = (cancion.secciones || []).map((s, i) => dibujarSeccion(s, op, i)).join('');
  $('cancion').style.setProperty('--escala', prefs.tamano);
  $('cancion').classList.toggle('modo-solo-acordes', prefs.soloAcordes);

  $('saltos').innerHTML = (cancion.secciones || [])
    .map((s, i) => `<a href="#seccion-${i}" class="salto salto-${escapar(s.tipo)}">${escapar(nombreSeccion(s))}</a>`).join('');

  if (tono) {
    const original = nombreTono(tono, { notacion: notacionTonos() });
    const ahora = nombreTono(tono, { semitonos, notacion: notacionTonos() });
    const modo = tono.menor ? 'menor' : 'mayor';
    $('tono-info').innerHTML = semitonos === 0
      ? `Tono: <strong>${escapar(ahora)}</strong> (${modo})`
      : `Tono: <strong>${escapar(ahora)}</strong> (${modo}) · original ${escapar(original)} · ${semitonos > 0 ? '+' : ''}${semitonos} <button type="button" id="restablecer" class="enlace">volver al original</button>`;
    $('restablecer')?.addEventListener('click', () => cambiarTono(0));
  } else {
    $('tono-info').textContent = 'Esta canción no tiene tono definido. Puedes ponerlo en Editar.';
  }
  $('fijar-tono').hidden = semitonos === 0 || !tono;

  document.querySelectorAll('[data-notacion]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.notacion === prefs.notacion)));
  $('solo-acordes').checked = prefs.soloAcordes;
  $('oscuro').checked = prefs.oscuro;
  $('notas').textContent = cancion.notas || '';
  dibujarSelectorTono();
}

function cambiarTono(nuevo) {
  semitonos = distancia(0, nuevo);
  prefs = guardarPreferencias({ tonos: { ...preferencias().tonos, [cancion.id]: semitonos } });
  dibujar();
}

$('subir').addEventListener('click', () => cambiarTono(semitonos + 1));
$('bajar').addEventListener('click', () => cambiarTono(semitonos - 1));
$('tono').addEventListener('change', (e) => cambiarTono(Number(e.target.value)));

$('mas').addEventListener('click', () => {
  const abierto = $('opciones').hidden;
  $('opciones').hidden = !abierto;
  $('mas').setAttribute('aria-expanded', String(abierto));
});
document.querySelectorAll('[data-notacion]').forEach((b) => b.addEventListener('click', () => {
  prefs = guardarPreferencias({ notacion: b.dataset.notacion });
  dibujar();
}));
const cambiarTamano = (paso) => {
  prefs = guardarPreferencias({ tamano: Math.min(2, Math.max(0.7, Math.round((prefs.tamano + paso) * 10) / 10)) });
  dibujar();
};
$('menos-letra').addEventListener('click', () => cambiarTamano(-0.1));
$('mas-letra').addEventListener('click', () => cambiarTamano(0.1));
$('solo-acordes').addEventListener('change', (e) => { prefs = guardarPreferencias({ soloAcordes: e.target.checked }); dibujar(); });
$('oscuro').addEventListener('change', (e) => { prefs = guardarPreferencias({ oscuro: e.target.checked }); aplicarTema(); });

// Reescribe los acordes guardados en el tono actual (por ejemplo, si el grupo siempre la toca en La).
$('fijar-tono').addEventListener('click', async () => {
  const notacion = prefs.notacion === 'numeros' ? 'latino' : prefs.notacion;
  const op = { semitonos, notacion, tono };
  const nueva = {
    ...cancion,
    tono: nombreTono(tono, { semitonos, notacion }),
    secciones: cancion.secciones.map((s) => ({
      ...s,
      texto: s.texto.replace(/\[([^\]]*)\]/g, (_, a) => `[${escribirTextoAcordes(a, op)}]`),
    })),
  };
  await guardarCancion(nueva);
  prefs = guardarPreferencias({ tonos: { ...preferencias().tonos, [cancion.id]: 0 } });
  location.reload();
});

// Mantener la pantalla encendida mientras se toca (si el navegador lo permite).
async function pantallaEncendida() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ }
}
pantallaEncendida();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pantallaEncendida(); });

dibujar();

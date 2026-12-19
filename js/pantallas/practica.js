// Pantalla de práctica: aparece una nota, la tocas, y la app te dice si acertaste.

import { crearEntradas } from '../entradas/gestor.js';
import { EntradaMidi } from '../entradas/midi.js';
import { PianoPantalla } from '../entradas/piano-pantalla.js';
import { SesionPractica, notasDeUnidad } from '../ejercicio/sesion.js';
import { dibujarNota } from '../partitura/pentagrama.js';
import { nombreNota } from '../nucleo/notas.js';
import { guardarConfig } from '../nucleo/config.js';
import { registrarSesion } from '../nucleo/progreso.js';

const $ = (id) => document.getElementById(id);
const NOTAS_POR_SESION = 20;
const PAUSA_TRAS_ACIERTO_MS = 900;

const { config, bus, sintetizador, microfono, midi } = crearEntradas();

function mensaje(texto, tipo = '') {
  $('mensaje').textContent = texto;
  $('mensaje').className = `mensaje ${tipo}`;
}

// ---------- Cargar la unidad ----------
const idUnidad = new URLSearchParams(location.search).get('unidad') ?? 'sol';
let unidad;
try {
  const nivel = await (await fetch('niveles/nivel1.json')).json();
  unidad = nivel.unidades.find((u) => u.id === idUnidad) ?? nivel.unidades[0];
} catch {
  mensaje('No se pudieron cargar las lecciones. Recarga la página.', 'error');
  throw new Error('Lecciones no disponibles');
}
const notas = notasDeUnidad(unidad);
$('titulo').textContent = unidad.titulo;
$('otra-vez').href = location.href;

// ---------- Piano en pantalla (de Do a Do, cubriendo todas las notas de la unidad) ----------
const midis = notas.map((n) => n.midi);
const desde = Math.min(...midis) - (Math.min(...midis) % 12);
const hasta = Math.max(...midis) + (12 - (Math.max(...midis) % 12)) % 12;
const piano = new PianoPantalla($('piano'), bus, sintetizador, { desde, hasta });
// Empezar mostrando la octava del Do central (o la más cercana dentro del teclado).
requestAnimationFrame(() => piano.mostrarDesde(Math.max(desde, Math.min(60, hasta - 12))));

const nombresGuardados = config.nombresEnTeclas ?? true;
$('nombres-teclas').checked = nombresGuardados;
piano.mostrarNombres(nombresGuardados);
$('nombres-teclas').addEventListener('change', (e) => {
  piano.mostrarNombres(e.target.checked);
  config.nombresEnTeclas = e.target.checked;
  guardarConfig(config);
});

// ---------- El ejercicio ----------
const sesion = new SesionPractica(notas, { total: NOTAS_POR_SESION });
let esperando = false; // true mientras se espera respuesta

function dibujar(nota, estado = 'normal') {
  dibujarNota($('pentagrama'), nota, { pentagrama: unidad.pentagrama, estado });
}

function nuevaPregunta() {
  const nota = sesion.siguiente(performance.now());
  if (!nota) {
    terminar();
    return;
  }
  dibujar(nota);
  $('pentagrama').dataset.midi = nota.midi; // (para las pruebas automáticas)
  piano.quitarPista();
  mensaje('¿Qué nota es? Tócala.');
  $('progreso').textContent = `Nota ${sesion.numero} de ${sesion.total}`;
  $('barra').style.width = `${((sesion.numero - 1) / sesion.total) * 100}%`;
  esperando = true;
  bus.esperandoRespuesta = true; // regla anti-eco: la app no suena si el micrófono escucha
}

bus.alRecibirNota((evento) => {
  if (!esperando) return;
  const nota = sesion.actual.nota;
  const r = sesion.responder(evento.nota, evento.momento);

  if (r.correcto) {
    esperando = false;
    bus.esperandoRespuesta = false;
    dibujar(nota, 'correcto');
    piano.quitarPista();
    piano.resaltar(evento.nota, 'bien', PAUSA_TRAS_ACIERTO_MS);
    const segundos = (r.tiempoMs / 1000).toFixed(1).replace('.', ',');
    mensaje(r.intentos === 1 ? `¡Bien! Es ${nota.nombre} · ${segundos} s` : `Eso es: ${nota.nombre}`, 'correcto');
    setTimeout(nuevaPregunta, PAUSA_TRAS_ACIERTO_MS);
    return;
  }

  piano.resaltar(evento.nota, 'mal', 600);
  const tocada = nombreNota(evento.nota, { bemoles: nota.alteracion < 0 });
  if (r.intentos >= 2) {
    piano.mostrarPista(nota.midi);
    mensaje(`Tocaste ${tocada}. Pista: es ${nota.nombre} (tecla marcada).`, 'error');
  } else {
    mensaje(`Tocaste ${tocada}. Prueba otra vez.`, 'error');
  }
});

function terminar() {
  esperando = false;
  bus.esperandoRespuesta = false;
  if (microfono.activo) microfono.detener();
  const r = sesion.resumen();
  registrarSesion({ unidad: unidad.id, ...r });

  $('progreso').textContent = 'Terminado';
  $('barra').style.width = '100%';
  $('zona-ejercicio').hidden = true;
  $('zona-piano').hidden = true;
  $('resumen').hidden = false;
  $('r-precision').textContent = `${r.precision} %`;
  $('r-tiempo').textContent = r.tiempoMedioMs === null
    ? '—'
    : `${(r.tiempoMedioMs / 1000).toFixed(1).replace('.', ',')} s`;
  $('r-falladas').textContent = r.falladas.length
    ? `Para repasar: ${r.falladas
      .map((f) => (unidad.pentagrama === 'piano' ? `${f.nombre} (clave de ${f.clave})` : f.nombre))
      .join(', ')}`
    : '¡Sin errores! 🎉';
}

// ---------- Entradas opcionales: micrófono y MIDI ----------
function estadoEntrada(texto) {
  $('entrada-estado').textContent = texto;
}

$('usar-mic').addEventListener('click', async () => {
  if (microfono.activo) {
    microfono.detener();
    $('usar-mic').textContent = '🎤 Responder con el micrófono';
    estadoEntrada('');
    return;
  }
  try {
    await microfono.iniciar();
    $('usar-mic').textContent = '🎤 Apagar micrófono';
    estadoEntrada('Escuchando tu piano. Mientras espera tu respuesta, la app no suena (para no escucharse a sí misma). Para calibrar, usa "Micrófono y teclado MIDI" en el inicio.');
  } catch (error) {
    estadoEntrada(error.name === 'NotAllowedError'
      ? 'Permiso de micrófono denegado. Puedes seguir con el piano en pantalla.'
      : `No se pudo abrir el micrófono: ${error.message}`);
  }
});

if (EntradaMidi.disponible()) {
  $('usar-midi').hidden = false;
  $('usar-midi').addEventListener('click', async () => {
    try {
      await midi.iniciar();
      estadoEntrada(midi.elegido
        ? `Teclado MIDI: ${midi.elegido.name}`
        : 'No hay teclados MIDI conectados. Puedes seguir con el piano en pantalla.');
    } catch (error) {
      estadoEntrada(`No se pudo acceder a MIDI: ${error.message}`);
    }
  });
  midi.alCambiar((aviso) => {
    if (aviso.tipo === 'desconectado') estadoEntrada(`⚠️ Se desconectó «${aviso.nombre}». Tu sesión sigue: reconéctalo o usa el piano en pantalla.`);
    if (aviso.tipo === 'conectado') estadoEntrada(`Teclado MIDI conectado de nuevo: ${aviso.nombre}`);
  });
}

nuevaPregunta();

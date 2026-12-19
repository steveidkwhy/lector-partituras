// Pantalla de la Etapa 1: conecta las tres entradas al bus y muestra
// la nota recibida, sin importar de dónde venga.

import { BusEntradas } from '../entradas/bus.js';
import { EntradaMicrofono } from '../entradas/microfono.js';
import { EntradaMidi } from '../entradas/midi.js';
import { PianoPantalla } from '../entradas/piano-pantalla.js';
import { Sintetizador } from '../audio/sintetizador.js';
import { medirSilencio, afinarConLa } from '../audio/calibracion.js';
import { cargarConfig, guardarConfig } from '../nucleo/config.js';
import { nombreNota } from '../nucleo/notas.js';

const $ = (id) => document.getElementById(id);
const config = cargarConfig();
const bus = new BusEntradas();
const sintetizador = new Sintetizador(bus);
const microfono = new EntradaMicrofono(bus, config);
const midi = new EntradaMidi(bus, config);
const piano = new PianoPantalla($('piano'), bus, sintetizador, { desde: 48, hasta: 72 });

const NOMBRE_FUENTE = { microfono: 'micrófono', midi: 'teclado MIDI', pantalla: 'piano en pantalla' };

function mostrarEstado(elemento, texto, tipo = '') {
  elemento.textContent = texto;
  elemento.className = `estado ${tipo}`;
}

// ---------- Nota recibida (igual para las tres entradas) ----------
bus.alRecibirNota((evento) => {
  const grande = $('nota-grande');
  grande.textContent = evento.nombre;
  grande.classList.add('pulso');
  setTimeout(() => grande.classList.remove('pulso'), 120);

  let detalle = `por ${NOMBRE_FUENTE[evento.fuente]}`;
  if (evento.fuente === 'microfono') {
    const signo = evento.cents > 0 ? '+' : '';
    detalle += ` · ${evento.frecuencia.toFixed(1)} Hz · ${signo}${evento.cents} cents`;
  }
  if (evento.fuente === 'midi' && evento.notaOriginal !== evento.nota) {
    detalle += ` · el teclado envió ${nombreNota(evento.notaOriginal)}`;
  }
  $('nota-detalle').textContent = detalle;

  const item = document.createElement('li');
  item.textContent = evento.nombre;
  item.title = NOMBRE_FUENTE[evento.fuente];
  $('historial').prepend(item);
  while ($('historial').children.length > 12) $('historial').lastChild.remove();

  piano.resaltar(evento.nota);
});

// ---------- Micrófono ----------
function actualizarUmbral() {
  $('umbral').value = config.umbralDb;
  $('umbral-valor').textContent = config.umbralDb;
  $('mic-umbral-marca').style.left = `${((config.umbralDb + 80) / 80) * 100}%`;
}
function actualizarLa() {
  $('la').value = config.laReferencia;
  $('la-valor').textContent = config.laReferencia.toFixed(1);
}
actualizarUmbral();
actualizarLa();

if (!EntradaMicrofono.disponible()) {
  mostrarEstado($('mic-estado'), window.isSecureContext
    ? 'Este navegador no permite usar el micrófono.'
    : 'El micrófono necesita una dirección segura (https:// o localhost).', 'alerta');
  $('mic-boton').disabled = true;
}

$('mic-boton').addEventListener('click', async () => {
  if (microfono.activo) {
    microfono.detener();
    $('mic-boton').textContent = 'Activar micrófono';
    $('mic-panel').hidden = true;
    mostrarEstado($('mic-estado'), 'Apagado.');
    actualizarAvisoPiano();
    return;
  }
  try {
    mostrarEstado($('mic-estado'), 'Pidiendo permiso…');
    await microfono.iniciar();
    $('mic-boton').textContent = 'Apagar micrófono';
    $('mic-panel').hidden = false;
    mostrarEstado($('mic-estado'), 'Escuchando. Toca una nota y suéltala.', 'ok');
  } catch (error) {
    const texto = error.name === 'NotAllowedError'
      ? 'Permiso denegado. Actívalo en la configuración del navegador (icono del candado).'
      : `No se pudo abrir el micrófono: ${error.message}`;
    mostrarEstado($('mic-estado'), texto, 'alerta');
  }
  actualizarAvisoPiano();
});

microfono.alAnalizar((a) => {
  const porcentaje = Math.max(0, Math.min(100, ((a.nivelDb + 80) / 80) * 100));
  $('mic-nivel').style.width = `${porcentaje}%`;
  $('mic-nivel').classList.toggle('bajo', a.nivelDb < config.umbralDb);
  if (a.ignorando) {
    $('mic-lectura').textContent = 'Pausa: la app está sonando';
  } else if (a.frecuencia && a.nivelDb >= config.umbralDb) {
    const signo = a.cents > 0 ? '+' : '';
    $('mic-lectura').textContent =
      `Oigo ${nombreNota(a.midi)} · ${a.frecuencia.toFixed(1)} Hz · ${signo}${a.cents} cents · claridad ${Math.round(a.claridad * 100)} %`;
  } else {
    $('mic-lectura').textContent = `Silencio (${Number.isFinite(a.nivelDb) ? Math.round(a.nivelDb) : '−∞'} dB)`;
  }
});

$('umbral').addEventListener('input', (e) => {
  config.umbralDb = Number(e.target.value);
  microfono.configurar({ umbralDb: config.umbralDb });
  actualizarUmbral();
  guardarConfig(config);
});

$('la').addEventListener('input', (e) => {
  config.laReferencia = Number(e.target.value);
  microfono.configurar({ laReferencia: config.laReferencia });
  actualizarLa();
  guardarConfig(config);
});

async function conBotonOcupado(boton, tarea) {
  document.querySelectorAll('#mic-panel .boton').forEach((b) => { b.disabled = true; });
  const textoOriginal = boton.textContent;
  boton.textContent = 'Escuchando…';
  try {
    await tarea();
  } finally {
    boton.textContent = textoOriginal;
    document.querySelectorAll('#mic-panel .boton').forEach((b) => { b.disabled = false; });
  }
}

$('medir-silencio').addEventListener('click', () => conBotonOcupado($('medir-silencio'), async () => {
  mostrarEstado($('calibracion-mensaje'), 'Silencio, por favor…');
  const { umbral, ruido } = await medirSilencio(microfono);
  config.umbralDb = umbral;
  microfono.configurar({ umbralDb: umbral });
  actualizarUmbral();
  guardarConfig(config);
  mostrarEstado($('calibracion-mensaje'), `Ruido del cuarto: ${ruido} dB. Volumen mínimo ajustado a ${umbral} dB.`, 'ok');
}));

$('afinar-la').addEventListener('click', () => conBotonOcupado($('afinar-la'), async () => {
  mostrarEstado($('calibracion-mensaje'), 'Toca un La y mantenlo…');
  try {
    const la = await afinarConLa(microfono);
    config.laReferencia = la;
    microfono.configurar({ laReferencia: la });
    actualizarLa();
    guardarConfig(config);
    mostrarEstado($('calibracion-mensaje'), `Tu piano está afinado con La = ${la.toFixed(1)} Hz. Ajustado.`, 'ok');
  } catch (error) {
    mostrarEstado($('calibracion-mensaje'), error.message, 'alerta');
  }
}));

$('esperando').addEventListener('change', (e) => {
  bus.esperandoRespuesta = e.target.checked;
  actualizarAvisoPiano();
});

// ---------- Piano en pantalla ----------
function actualizarAvisoPiano() {
  const silenciado = !bus.puedeSonar();
  mostrarEstado($('piano-aviso'), silenciado
    ? '🔇 Sin sonido: el micrófono está esperando tu respuesta (evita que se escuche a sí mismo).'
    : 'Toca las teclas. Desliza a los lados para ver más.', silenciado ? 'alerta' : '');
}
actualizarAvisoPiano();

// ---------- MIDI ----------
let avisoDesconexion = null; // se mantiene visible hasta reconectar

function actualizarListaMidi() {
  const teclados = midi.listar();
  const lista = $('midi-lista');
  lista.innerHTML = '';
  if (teclados.length === 0) {
    lista.innerHTML = '<option value="">(ninguno conectado)</option>';
    if (avisoDesconexion) mostrarEstado($('midi-estado'), avisoDesconexion, 'alerta');
    else mostrarEstado($('midi-estado'), 'No hay teclados conectados. Conecta uno por USB o Bluetooth; aparecerá solo.');
    return;
  }
  for (const t of teclados) {
    const opcion = new Option(t.nombre, t.id);
    opcion.selected = midi.elegido?.id === t.id;
    lista.add(opcion);
  }
  if (midi.elegido) mostrarEstado($('midi-estado'), `Usando: ${midi.elegido.name}`, 'ok');
  else if (avisoDesconexion) mostrarEstado($('midi-estado'), avisoDesconexion, 'alerta');
}

$('octava').value = String(config.desplazamientoOctavaMidi);
$('octava').addEventListener('change', (e) => {
  config.desplazamientoOctavaMidi = Number(e.target.value);
  guardarConfig(config);
});

if (!EntradaMidi.disponible()) {
  mostrarEstado($('midi-estado'),
    'Este navegador no admite MIDI (pasa con Safari en iPhone, iPad y Mac). Usa Chrome o Edge, o el micrófono.', 'alerta');
  $('midi-boton').disabled = true;
} else {
  mostrarEstado($('midi-estado'), 'Conecta tu teclado y pulsa el botón.');
}

$('midi-boton').addEventListener('click', async () => {
  try {
    await midi.iniciar();
    $('midi-boton').hidden = true;
    $('midi-panel').hidden = false;
    actualizarListaMidi();
  } catch (error) {
    mostrarEstado($('midi-estado'), `No se pudo acceder a MIDI: ${error.message}`, 'alerta');
  }
});

$('midi-lista').addEventListener('change', (e) => {
  midi.elegir(e.target.value);
  avisoDesconexion = null;
  guardarConfig(config);
  actualizarListaMidi();
});

midi.alCambiar((aviso) => {
  if (aviso.tipo === 'desconectado') {
    avisoDesconexion = `⚠️ Se desconectó «${aviso.nombre}». Reconéctalo: seguirás donde ibas.`;
  }
  if (aviso.tipo === 'conectado') {
    avisoDesconexion = null;
    guardarConfig(config);
  }
  actualizarListaMidi();
});

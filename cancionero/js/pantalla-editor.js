// Editor de canciones: datos, secciones y acordes.

import {
  TIPOS_SECCION, acordesDelTono, acordesUsados, acordesEncimaAInline, adivinarTono, escribirAcorde,
  esLineaDeAcordes, leerTono, listaTonos, nombreTono, textoACancion,
} from './acordes.js';
import {
  borrarCancion, guardarCancion, preferencias, restaurarOriginal, todasLasCanciones, aplicarTema,
} from './almacen.js';
import { dibujarSeccion, escapar } from './vista.js';

aplicarTema();

const $ = (id) => document.getElementById(id);
const id = new URLSearchParams(location.search).get('id');
const todas = await todasLasCanciones();
const original = id ? todas.find((c) => c.id === id) : null;

let secciones = original
  ? structuredClone(original.secciones || [])
  : [{ tipo: 'intro', etiqueta: '', texto: '' }, { tipo: 'estrofa', etiqueta: '', texto: '' }, { tipo: 'coro', etiqueta: '', texto: '' }];
let ultimoTexto = null; // último cuadro de texto usado, para insertar acordes

// Los botones de acordes usan la notación en que ya está escrita la canción (C D E o Do Re Mi).
function notacionDeLaCancion() {
  const primero = secciones.flatMap((s) => acordesUsados(s.texto))[0];
  if (primero) return /^[A-G]/.test(primero) ? 'americano' : 'latino';
  return preferencias().notacion === 'americano' ? 'americano' : 'latino';
}
let notacion = notacionDeLaCancion();

// ---------- Datos generales ----------

$('artistas').innerHTML = [...new Set(todas.map((c) => c.artista).filter(Boolean))]
  .sort().map((a) => `<option value="${escapar(a)}">`).join('');

function llenarTonos() {
  const menor = $('tono-modo').value === 'menor';
  const actual = $('tono-raiz').value;
  $('tono-raiz').innerHTML = '<option value="">—</option>'
    + listaTonos(menor, notacion).map((t) => `<option value="${t.raiz}">${escapar(t.nombre.replace(/m$/, ''))}</option>`).join('');
  $('tono-raiz').value = actual;
}

function tonoElegido() {
  const raiz = $('tono-raiz').value;
  if (raiz === '') return null;
  return { raiz: Number(raiz), menor: $('tono-modo').value === 'menor' };
}

function ponerTono(textoTono) {
  const t = leerTono(textoTono);
  $('tono-modo').value = t?.menor ? 'menor' : 'mayor';
  llenarTonos();
  $('tono-raiz').value = t ? String(t.raiz) : '';
}

if (original) {
  $('encabezado').textContent = 'Editar canción';
  $('volver').href = `cancion.html?id=${encodeURIComponent(original.id)}`;
  $('titulo').value = original.titulo || '';
  $('artista').value = original.artista || '';
  $('bpm').value = original.bpm || '';
  $('compas').value = original.compas || '';
  $('notas').value = original.notas || '';
  $('zona-peligro').hidden = false;
  $('restaurar').hidden = original.origen !== 'editada';
} else {
  $('pegar-caja').open = true;
}
ponerTono(original?.tono);

$('tono-modo').addEventListener('change', () => { llenarTonos(); dibujarPaleta(); dibujarPrevia(); });
$('tono-raiz').addEventListener('change', () => { dibujarPaleta(); dibujarPrevia(); });

// ---------- Paleta de acordes ----------

function insertarAcorde(nombre) {
  const caja = ultimoTexto && document.body.contains(ultimoTexto)
    ? ultimoTexto
    : [...document.querySelectorAll('.secciones-editor textarea')].pop();
  if (!caja) return;
  const inicio = caja.selectionStart ?? caja.value.length;
  const fin = caja.selectionEnd ?? inicio;
  const marca = `[${nombre}]`;
  caja.value = caja.value.slice(0, inicio) + marca + caja.value.slice(fin);
  caja.focus();
  caja.setSelectionRange(inicio + marca.length, inicio + marca.length);
  caja.dispatchEvent(new Event('input'));
}

function dibujarPaleta() {
  const tono = tonoElegido();
  if (!tono) {
    $('paleta').innerHTML = '<p class="ayuda">Elige el tono arriba para ver sus acordes.</p>';
    return;
  }
  $('paleta').innerHTML = acordesDelTono(tono)
    .map((a) => escribirAcorde(a, { notacion }))
    .map((n) => `<button type="button" class="chip-acorde">${escapar(n)}</button>`).join('');
}
$('paleta').addEventListener('pointerdown', (e) => e.preventDefault()); // no quitar el foco del texto
$('paleta').addEventListener('click', (e) => {
  if (e.target.matches('.chip-acorde')) insertarAcorde(e.target.textContent);
});
$('poner-libre').addEventListener('pointerdown', (e) => e.preventDefault());
$('poner-libre').addEventListener('click', () => {
  const v = $('acorde-libre').value.trim();
  if (v) insertarAcorde(v);
});

// ---------- Secciones ----------

const opcionesTipo = (tipo) => TIPOS_SECCION
  .map((t) => `<option value="${t.tipo}"${t.tipo === tipo ? ' selected' : ''}>${t.nombre}</option>`).join('');

function dibujarSecciones() {
  $('secciones').innerHTML = secciones.map((s, i) => `
    <div class="tarjeta seccion-editor seccion-${escapar(s.tipo)}" data-i="${i}">
      <div class="fila-campos fila-seccion">
        <select data-campo="tipo" aria-label="Tipo de sección">${opcionesTipo(s.tipo)}</select>
        <input data-campo="etiqueta" type="text" value="${escapar(s.etiqueta || '')}" placeholder="Nombre (opcional): Estrofa 2" aria-label="Nombre de la sección">
      </div>
      <textarea data-campo="texto" class="texto-cancion" rows="${Math.max(3, s.texto.split('\n').length + 1)}" spellcheck="false"
        placeholder="[Sol]Letra con [Re]acordes entre corchetes, o acordes en la línea de arriba">${escapar(s.texto)}</textarea>
      <div class="botones-seccion">
        <button type="button" data-accion="subir" aria-label="Subir sección" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" data-accion="bajar" aria-label="Bajar sección" ${i === secciones.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" data-accion="duplicar">Duplicar</button>
        <button type="button" data-accion="quitar" class="peligro">Quitar</button>
      </div>
    </div>`).join('') || '<p class="ayuda">Sin secciones. Agrega una abajo.</p>';
}

$('agregar').innerHTML = TIPOS_SECCION
  .map((t) => `<button type="button" class="chip-seccion seccion-${t.tipo}" data-tipo="${t.tipo}">＋ ${t.nombre}</button>`).join('');
$('agregar').addEventListener('click', (e) => {
  const tipo = e.target.dataset?.tipo;
  if (!tipo) return;
  secciones.push({ tipo, etiqueta: '', texto: '' });
  dibujarSecciones();
  const cajas = document.querySelectorAll('.secciones-editor textarea');
  cajas[cajas.length - 1]?.focus();
});

$('secciones').addEventListener('input', (e) => {
  const caja = e.target.closest('[data-i]');
  if (!caja || !e.target.dataset.campo) return;
  secciones[Number(caja.dataset.i)][e.target.dataset.campo] = e.target.value;
  if (e.target.dataset.campo === 'tipo') caja.className = `tarjeta seccion-editor seccion-${e.target.value}`;
  dibujarPrevia();
});
$('secciones').addEventListener('focusin', (e) => { if (e.target.tagName === 'TEXTAREA') ultimoTexto = e.target; });

// Al salir del cuadro, los acordes escritos "encima de la letra" pasan a corchetes.
$('secciones').addEventListener('focusout', (e) => {
  if (e.target.tagName !== 'TEXTAREA') return;
  const lineas = e.target.value.split('\n');
  if (!lineas.some((l) => !l.includes('[') && esLineaDeAcordes(l))) return;
  const nuevo = acordesEncimaAInline(e.target.value);
  const i = Number(e.target.closest('[data-i]').dataset.i);
  secciones[i].texto = nuevo;
  e.target.value = nuevo;
  dibujarPrevia();
});

$('secciones').addEventListener('click', (e) => {
  const accion = e.target.dataset?.accion;
  if (!accion) return;
  const i = Number(e.target.closest('[data-i]').dataset.i);
  if (accion === 'subir') [secciones[i - 1], secciones[i]] = [secciones[i], secciones[i - 1]];
  if (accion === 'bajar') [secciones[i + 1], secciones[i]] = [secciones[i], secciones[i + 1]];
  if (accion === 'duplicar') secciones.splice(i + 1, 0, { ...secciones[i] });
  if (accion === 'quitar') {
    if (secciones[i].texto.trim() && !confirm('¿Quitar esta sección?')) return;
    secciones.splice(i, 1);
  }
  dibujarSecciones();
  dibujarPrevia();
});

// ---------- Pegar canción completa ----------

$('convertir').addEventListener('click', () => {
  const texto = $('pegar').value;
  const estado = $('estado-pegar');
  if (!texto.trim()) { estado.textContent = 'Primero pega la canción en el cuadro.'; return; }
  const resultado = textoACancion(texto);
  if (!resultado.secciones.length) { estado.textContent = 'No se encontró contenido.'; return; }
  const hayAlgo = secciones.some((s) => s.texto.trim());
  if (hayAlgo && !confirm('Esto reemplaza las secciones que ya tienes. ¿Continuar?')) return;

  secciones = resultado.secciones;
  if (resultado.titulo && !$('titulo').value) $('titulo').value = resultado.titulo;
  if (resultado.artista && !$('artista').value) $('artista').value = resultado.artista;
  if (resultado.bpm && !$('bpm').value) $('bpm').value = resultado.bpm;
  notacion = notacionDeLaCancion();
  if (!tonoElegido()) ponerTono(resultado.tono || adivinarTono(secciones));
  dibujarSecciones();
  dibujarPaleta();
  dibujarPrevia();
  $('pegar-caja').open = false;
  estado.className = 'estado ok';
  estado.textContent = `Listo: ${secciones.length} secciones. Revisa abajo y corrige lo que haga falta.`;
  $('previa-caja').open = true;
  $('secciones').scrollIntoView({ behavior: 'smooth' });
});

// ---------- Vista previa y guardar ----------

function dibujarPrevia() {
  if (!$('previa-caja').open) return;
  const op = { semitonos: 0, notacion: preferencias().notacion, tono: tonoElegido() };
  $('previa').innerHTML = secciones.map((s, i) => dibujarSeccion(s, op, `previa-${i}`)).join('');
}
$('previa-caja').addEventListener('toggle', dibujarPrevia);

$('guardar').addEventListener('click', async () => {
  const estado = $('estado');
  const titulo = $('titulo').value.trim();
  if (!titulo) {
    estado.className = 'estado alerta';
    estado.textContent = 'Falta el título.';
    $('titulo').focus();
    return;
  }
  const tono = tonoElegido();
  const cancion = {
    ...(original ? (({ origen, ...c }) => c)(original) : {}),
    titulo,
    artista: $('artista').value.trim(),
    tono: tono ? nombreTono(tono, { notacion }) : '',
    bpm: Number($('bpm').value) || undefined,
    compas: $('compas').value.trim() || undefined,
    notas: $('notas').value.trim() || undefined,
    secciones: secciones
      .map((s) => ({ tipo: s.tipo, ...(s.etiqueta?.trim() ? { etiqueta: s.etiqueta.trim() } : {}), texto: acordesEncimaAInline(s.texto).replace(/\s+$/, '') }))
      .filter((s) => s.texto.trim()),
  };
  const nuevoId = await guardarCancion(cancion);
  location.href = `cancion.html?id=${encodeURIComponent(nuevoId)}`;
});

$('borrar').addEventListener('click', async () => {
  if (!confirm(`¿Borrar «${original.titulo}» de este dispositivo?`)) return;
  await borrarCancion(original.id);
  location.href = 'index.html';
});
$('restaurar').addEventListener('click', () => {
  if (!confirm('Se perderán los cambios que hiciste en esta canción. ¿Continuar?')) return;
  restaurarOriginal(original.id);
  location.href = `cancion.html?id=${encodeURIComponent(original.id)}`;
});

dibujarSecciones();
dibujarPaleta();

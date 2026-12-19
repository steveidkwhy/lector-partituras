// Pantalla principal: repertorio ordenado por letra, artista o tono.

import { leerTono, nombreTonoLargo, nombreTono } from './acordes.js';
import {
  todasLasCanciones, exportar, importar, preferencias, guardarPreferencias, aplicarTema,
} from './almacen.js';
import { escapar } from './vista.js';

aplicarTema();

const lista = document.getElementById('lista');
const indice = document.getElementById('indice');
const buscar = document.getElementById('buscar');
const estado = { vista: 'letra', modo: 'todas', texto: '' };
let canciones = [];

const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function inicial(titulo) {
  const limpio = String(titulo).replace(/^[^\p{L}\p{N}]+/u, '');
  const letra = limpio.charAt(0).toUpperCase();
  if (letra === 'Ñ') return 'Ñ';
  const base = sinAcentos(letra).toUpperCase();
  return /[A-Z]/.test(base) ? base : '#';
}

function textoBuscable(c) {
  const letra = (c.secciones || []).map((s) => s.texto.replace(/\[[^\]]*\]/g, '')).join(' ');
  return sinAcentos(`${c.titulo} ${c.artista} ${letra}`);
}

function grupos(lista) {
  const notacion = preferencias().notacion === 'americano' ? 'americano' : 'latino';
  const mapa = new Map();
  const agregar = (clave, orden, c) => {
    if (!mapa.has(clave)) mapa.set(clave, { titulo: clave, orden, canciones: [] });
    mapa.get(clave).canciones.push(c);
  };
  for (const c of lista) {
    if (estado.vista === 'letra') {
      const l = inicial(c.titulo);
      agregar(l, l === '#' ? '~' : l === 'Ñ' ? 'N~' : l, c);
    } else if (estado.vista === 'artista') {
      const a = c.artista?.trim() || 'Sin artista';
      agregar(a, sinAcentos(a), c);
    } else {
      const t = c._tono;
      if (t) agregar(nombreTonoLargo(t, { notacion }), String(t.raiz).padStart(2, '0') + (t.menor ? 'b' : 'a'), c);
      else agregar('Sin tono', 'zz', c);
    }
  }
  return [...mapa.values()].sort((a, b) => a.orden.localeCompare(b.orden, 'es'));
}

function dibujar() {
  const texto = sinAcentos(estado.texto.trim());
  const filtradas = canciones
    .filter((c) => estado.modo === 'todas' || (c._tono && (estado.modo === 'menor') === c._tono.menor))
    .filter((c) => !texto || c._buscable.includes(texto))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));

  const notacion = preferencias().notacion === 'americano' ? 'americano' : 'latino';
  const lista_ = grupos(filtradas);

  indice.innerHTML = lista_.length > 3
    ? lista_.map((g, i) => `<a href="#grupo-${i}">${escapar(estado.vista === 'artista' ? g.titulo.split(' ')[0] : g.titulo)}</a>`).join('')
    : '';

  if (!filtradas.length) {
    lista.innerHTML = `<p class="estado vacio">${canciones.length ? 'No hay canciones que coincidan.' : 'Aún no hay canciones. Agrega la primera.'}</p>`;
    return;
  }

  lista.innerHTML = lista_.map((g, i) => `
    <div class="grupo" id="grupo-${i}">
      <h2 class="grupo-titulo">${escapar(g.titulo)} <span class="cuenta">${g.canciones.length}</span></h2>
      <ul>${g.canciones.map((c) => `
        <li><a class="cancion-item" href="cancion.html?id=${encodeURIComponent(c.id)}">
          <span class="item-texto">
            <strong>${escapar(c.titulo)}</strong>
            <span class="ayuda">${escapar(c.artista || 'Sin artista')}${c.origen !== 'repertorio' ? ' · <em>en este dispositivo</em>' : ''}</span>
          </span>
          ${c._tono ? `<span class="insignia ${c._tono.menor ? 'menor' : 'mayor'}">${escapar(nombreTono(c._tono, { notacion }))}</span>` : ''}
        </a></li>`).join('')}
      </ul>
    </div>`).join('');
}

function marcar(selector, atributo, valor, aria) {
  document.querySelectorAll(selector).forEach((b) => b.setAttribute(aria, String(b.dataset[atributo] === valor)));
}

document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => {
  estado.vista = b.dataset.vista;
  marcar('[data-vista]', 'vista', estado.vista, 'aria-selected');
  dibujar();
}));
document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => {
  estado.modo = b.dataset.modo;
  marcar('[data-modo]', 'modo', estado.modo, 'aria-pressed');
  dibujar();
}));
buscar.addEventListener('input', () => { estado.texto = buscar.value; dibujar(); });

document.getElementById('tema').addEventListener('click', () => {
  guardarPreferencias({ oscuro: !preferencias().oscuro });
  aplicarTema();
});

const estadoArchivo = document.getElementById('estado-archivo');
document.getElementById('exportar').addEventListener('click', async () => {
  const blob = new Blob([await exportar()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `canciones-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  estadoArchivo.textContent = 'Archivo descargado.';
  estadoArchivo.className = 'estado ok';
});
document.getElementById('importar').addEventListener('change', async (e) => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  try {
    const n = await importar(await archivo.text());
    estadoArchivo.textContent = `Se importaron ${n} canciones.`;
    estadoArchivo.className = 'estado ok';
    await cargar();
  } catch (error) {
    estadoArchivo.textContent = `No se pudo importar: ${error.message}`;
    estadoArchivo.className = 'estado alerta';
  }
  e.target.value = '';
});

async function cargar() {
  canciones = (await todasLasCanciones()).map((c) => ({ ...c, _tono: leerTono(c.tono), _buscable: textoBuscable(c) }));
  const menores = canciones.filter((c) => c._tono?.menor).length;
  document.getElementById('resumen').textContent =
    `${canciones.length} canciones · ${canciones.length - menores} en mayor · ${menores} en menor`;
  dibujar();
}

await cargar();

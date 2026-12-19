// Dónde viven las canciones.
//
// 1. canciones.json  → repertorio compartido (lo ven todos los que abren la app).
// 2. localStorage    → canciones nuevas o editadas en ESTE dispositivo.
//
// Para pasar las canciones de un celular a otro: Exportar (archivo .json) e Importar.
// Para que todos las vean siempre: copiar ese archivo encima de canciones.json.

const CLAVE_CANCIONES = 'cancionero.canciones.v1';
const CLAVE_BORRADAS = 'cancionero.borradas.v1';
const CLAVE_PREFS = 'cancionero.preferencias.v1';

const leerJSON = (clave, inicial) => {
  try { return JSON.parse(localStorage.getItem(clave)) ?? inicial; } catch { return inicial; }
};
const escribirJSON = (clave, valor) => localStorage.setItem(clave, JSON.stringify(valor));

let base = null;

async function cargarBase() {
  if (base) return base;
  try {
    const r = await fetch(new URL('../canciones.json', import.meta.url));
    base = (await r.json()).canciones || [];
  } catch (error) {
    console.error('No se pudo leer canciones.json', error);
    base = [];
  }
  return base;
}

/** Todas las canciones: las del repertorio más las del dispositivo (estas mandan). */
export async function todasLasCanciones() {
  const repertorio = await cargarBase();
  const locales = leerJSON(CLAVE_CANCIONES, {});
  const borradas = new Set(leerJSON(CLAVE_BORRADAS, []));
  const porId = new Map();
  for (const c of repertorio) if (!borradas.has(c.id)) porId.set(c.id, { ...c, origen: 'repertorio' });
  for (const c of Object.values(locales)) porId.set(c.id, { ...c, origen: porId.has(c.id) ? 'editada' : 'local' });
  return [...porId.values()];
}

export async function buscarCancion(id) {
  return (await todasLasCanciones()).find((c) => c.id === id) || null;
}

function quitarAcentos(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function crearId(cancion, existentes = []) {
  const raiz = quitarAcentos(`${cancion.titulo || 'cancion'}-${cancion.artista || ''}`)
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cancion';
  let id = raiz;
  for (let n = 2; existentes.includes(id); n++) id = `${raiz}-${n}`;
  return id;
}

function limpiar(cancion) {
  const { origen, ...resto } = cancion;
  return { ...resto, actualizada: new Date().toISOString() };
}

export async function guardarCancion(cancion) {
  const locales = leerJSON(CLAVE_CANCIONES, {});
  if (!cancion.id) {
    const ids = (await todasLasCanciones()).map((c) => c.id);
    cancion.id = crearId(cancion, ids);
  }
  locales[cancion.id] = limpiar(cancion);
  escribirJSON(CLAVE_CANCIONES, locales);
  const borradas = leerJSON(CLAVE_BORRADAS, []).filter((id) => id !== cancion.id);
  escribirJSON(CLAVE_BORRADAS, borradas);
  return cancion.id;
}

export async function borrarCancion(id) {
  const locales = leerJSON(CLAVE_CANCIONES, {});
  delete locales[id];
  escribirJSON(CLAVE_CANCIONES, locales);
  if ((await cargarBase()).some((c) => c.id === id)) {
    escribirJSON(CLAVE_BORRADAS, [...new Set([...leerJSON(CLAVE_BORRADAS, []), id])]);
  }
}

/** Deshace los cambios locales de una canción del repertorio. */
export function restaurarOriginal(id) {
  const locales = leerJSON(CLAVE_CANCIONES, {});
  delete locales[id];
  escribirJSON(CLAVE_CANCIONES, locales);
}

/** Archivo con TODO el repertorio actual, en el mismo formato que canciones.json. */
export async function exportar() {
  const canciones = (await todasLasCanciones())
    .map(({ origen, ...c }) => c)
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
  return JSON.stringify({ version: 1, canciones }, null, 2);
}

/** Lee un archivo exportado. Las canciones con el mismo id se reemplazan. */
export async function importar(textoJSON) {
  const datos = JSON.parse(textoJSON);
  const lista = Array.isArray(datos) ? datos : datos.canciones;
  if (!Array.isArray(lista)) throw new Error('El archivo no tiene canciones.');
  let n = 0;
  for (const c of lista) {
    if (!c || !c.titulo || !Array.isArray(c.secciones)) continue;
    await guardarCancion({ ...c });
    n++;
  }
  return n;
}

// ---------- Preferencias ----------

const PREFS_INICIALES = {
  notacion: 'latino',  // 'latino' | 'americano' | 'numeros'
  tamano: 1,           // escala de la letra
  soloAcordes: false,
  oscuro: false,
  tonos: {},           // id de canción → semitonos transportados
};

export function preferencias() {
  return { ...PREFS_INICIALES, ...leerJSON(CLAVE_PREFS, {}) };
}

export function guardarPreferencias(cambios) {
  const prefs = { ...preferencias(), ...cambios };
  escribirJSON(CLAVE_PREFS, prefs);
  return prefs;
}

export function aplicarTema() {
  document.documentElement.classList.toggle('oscuro', preferencias().oscuro);
}

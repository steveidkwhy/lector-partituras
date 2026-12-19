// Acordes: leerlos, transportarlos y escribirlos en tres notaciones:
//   latino     → Do, Rem, Sol/Si
//   americano  → C, Dm, G/B
//   numeros    → 1, 2m, 5/7 (grados respecto al tono; no cambian al transportar)
//
// Todo el módulo es lógica pura (sin pantalla), para poder probarlo con `npm test`.

const NOMBRES = {
  latino: {
    sost: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
    bem: ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
  },
  americano: {
    sost: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
    bem: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'],
  },
};
const GRADOS = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];

const LETRAS = {
  do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11,
  c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11,
};

// Qué tonos se escriben con bemoles (el resto con sostenidos).
const BEMOLES_MAYOR = [false, true, false, true, false, true, false, false, true, false, true, false];
const BEMOLES_MENOR = [true, false, true, true, false, true, false, true, false, false, true, false];

const RAIZ = '(Do|Re|Mi|Fa|Sol|La|Si|DO|RE|MI|FA|SOL|LA|SI|[A-G])';
const ALT = '([#♯b♭]?)';
const SUFIJO = '((?:maj|min|m|M|dim|aug|sus|add|no|º|°|ø|\\+|-|\\d|\\(|\\)|[#b♯♭]|,)*)';
const RE_ACORDE = new RegExp(`^${RAIZ}${ALT}${SUFIJO}(?:/${RAIZ}${ALT})?$`);

// Cosas que pueden aparecer en una línea de acordes sin ser acordes.
const RE_MARCA = /^(\||\/|-|–|\.+|%|\*|x\d+|\(x?\d+\)|\(|\)|N\.?C\.?)$/i;

const mod12 = (n) => ((n % 12) + 12) % 12;
const esBemol = (alt) => alt === 'b' || alt === '♭';

function semitono(raiz, alt) {
  let s = LETRAS[raiz.toLowerCase()];
  if (alt === '#' || alt === '♯') s += 1;
  if (esBemol(alt)) s -= 1;
  return mod12(s);
}

/** "Sol", "Mim7", "D/F#", "Si♭sus4" → objeto, o null si no es un acorde. */
export function leerAcorde(texto) {
  const m = RE_ACORDE.exec(String(texto).trim());
  if (!m) return null;
  return {
    raiz: semitono(m[1], m[2]),
    bemol: esBemol(m[2]),
    sufijo: m[3],
    bajo: m[4] ? semitono(m[4], m[5]) : null,
    bajoBemol: esBemol(m[5]),
  };
}

export const esAcorde = (texto) => leerAcorde(texto) !== null;

export function esMenor(acorde) {
  return /^(m(?!aj)|min|-)/.test(acorde.sufijo);
}

/** Nombre de una nota (0–11) en la notación pedida. */
export function nombreNota(semi, { notacion = 'latino', bemoles = false } = {}) {
  const tabla = NOMBRES[notacion === 'americano' ? 'americano' : 'latino'];
  return (bemoles ? tabla.bem : tabla.sost)[mod12(semi)];
}

export function prefiereBemoles(raiz, menor) {
  return (menor ? BEMOLES_MENOR : BEMOLES_MAYOR)[mod12(raiz)];
}

/**
 * Escribe un acorde.
 * - semitonos: cuánto transportar.
 * - notacion: 'latino' | 'americano' | 'numeros'.
 * - tono: { raiz, menor } del tono ORIGINAL de la canción (para elegir ♯/♭ y para los números).
 * Si no se transporta, se respeta cómo lo escribió el autor (Re♯ o Mi♭).
 */
export function escribirAcorde(acorde, { semitonos = 0, notacion = 'latino', tono = null } = {}) {
  const sufijo = acorde.sufijo.replace(/#/g, '♯').replace(/b/g, '♭');

  if (notacion === 'numeros' && tono) {
    const grado = GRADOS[mod12(acorde.raiz - tono.raiz)];
    const bajo = acorde.bajo === null ? '' : `/${GRADOS[mod12(acorde.bajo - tono.raiz)]}`;
    return grado + sufijo + bajo;
  }

  let bemoles = acorde.bemol;
  let bajoBemoles = acorde.bajoBemol;
  if (semitonos !== 0) {
    bemoles = tono ? prefiereBemoles(tono.raiz + semitonos, tono.menor) : acorde.bemol;
    bajoBemoles = bemoles;
  }
  const op = { notacion };
  const raiz = nombreNota(acorde.raiz + semitonos, { ...op, bemoles });
  const bajo = acorde.bajo === null ? '' : `/${nombreNota(acorde.bajo + semitonos, { ...op, bemoles: bajoBemoles })}`;
  return raiz + sufijo + bajo;
}

/** Transporta un texto que puede tener varios acordes ("G D/F#"). Lo que no es acorde queda igual. */
export function escribirTextoAcordes(texto, opciones) {
  return String(texto)
    .split(/(\s+)/)
    .map((trozo) => {
      const acorde = leerAcorde(trozo);
      return acorde ? escribirAcorde(acorde, opciones) : trozo;
    })
    .join('');
}

// ---------- Tonos ----------

/** "Sol", "Mim", "Mi menor", "Em", "La mayor" → { raiz, menor }, o null. */
export function leerTono(texto) {
  if (!texto) return null;
  let t = String(texto).trim();
  let menor = false;
  if (/\s*menor$/i.test(t)) { menor = true; t = t.replace(/\s*menor$/i, ''); }
  t = t.replace(/\s*mayor$/i, '');
  const acorde = leerAcorde(t);
  if (!acorde) return null;
  return { raiz: acorde.raiz, menor: menor || esMenor(acorde), bemol: acorde.bemol };
}

/** Nombre corto del tono: "Sol", "Mim", "F♯m". */
export function nombreTono(tono, { semitonos = 0, notacion = 'latino' } = {}) {
  const raiz = tono.raiz + semitonos;
  const bemoles = (semitonos === 0 && tono.bemol) || prefiereBemoles(raiz, tono.menor);
  const n = nombreNota(raiz, { notacion: notacion === 'americano' ? 'americano' : 'latino', bemoles });
  return n + (tono.menor ? 'm' : '');
}

/** Nombre largo: "Sol mayor", "Mi menor". */
export function nombreTonoLargo(tono, opciones) {
  return nombreTono(tono, opciones).replace(/m$/, '') + (tono.menor ? ' menor' : ' mayor');
}

/** Los 12 tonos (mayores o menores) para un selector. */
export function listaTonos(menor, notacion = 'latino') {
  return Array.from({ length: 12 }, (_, raiz) => ({
    raiz,
    nombre: nombreTono({ raiz, menor }, { notacion }),
  }));
}

/** Acordes propios del tono, para insertarlos rápido en el editor. */
export function acordesDelTono(tono) {
  const grados = tono.menor
    ? [[0, 'm'], [2, 'dim'], [3, ''], [5, 'm'], [7, ''], [7, '7'], [8, ''], [10, '']]
    : [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [7, '7'], [9, 'm'], [11, 'dim']];
  return grados.map(([intervalo, sufijo]) => ({
    raiz: mod12(tono.raiz + intervalo),
    bemol: prefiereBemoles(tono.raiz, tono.menor),
    sufijo,
    bajo: null,
    bajoBemol: false,
  }));
}

/** Semitonos para ir de un tono a otro (camino más corto: entre -5 y +6). */
export function distancia(desde, hasta) {
  const d = mod12(hasta - desde);
  return d > 6 ? d - 12 : d;
}

// ---------- Líneas con acordes ----------

/** ¿Es una línea solo de acordes? ("G   D/F#   Em   C") */
export function esLineaDeAcordes(linea) {
  const trozos = linea.trim().split(/\s+/).filter(Boolean);
  if (!trozos.length) return false;
  let hayAcorde = false;
  for (const t of trozos) {
    if (esAcorde(t)) hayAcorde = true;
    else if (!RE_MARCA.test(t)) return false;
  }
  return hayAcorde;
}

/** Une una línea de acordes con la letra de abajo: "G    C" + "Hola mundo" → "[G]Hola [C]mundo". */
export function unirAcordesYLetra(lineaAcordes, letra) {
  const posiciones = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(lineaAcordes))) posiciones.push({ col: m.index, texto: m[0] });

  let resultado = letra.replace(/\s+$/, '');
  const largo = Math.max(...posiciones.map((p) => p.col)) + 1;
  if (resultado.length < largo) resultado = resultado.padEnd(largo, ' ');
  for (let i = posiciones.length - 1; i >= 0; i--) {
    const { col, texto } = posiciones[i];
    resultado = `${resultado.slice(0, col)}[${texto}]${resultado.slice(col)}`;
  }
  return resultado.replace(/\s+$/, '');
}

/** Una línea de solo acordes → "[G] [D] [Em] [C]" (las marcas como x2 quedan como texto). */
function lineaDeAcordesAInline(linea) {
  return linea
    .trim()
    .split(/\s+/)
    .map((t) => (esAcorde(t) ? `[${t}]` : t))
    .join(' ');
}

const tieneCorchetes = (linea) => /\[[^\]]+\]/.test(linea);

/**
 * Convierte "acordes encima de la letra" (como se suelen escribir) al formato
 * interno con acordes entre corchetes. Las líneas que ya usan corchetes no se tocan.
 */
export function acordesEncimaAInline(texto) {
  const lineas = String(texto).replace(/\t/g, '    ').split(/\r?\n/);
  const salida = [];
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    if (!tieneCorchetes(linea) && esLineaDeAcordes(linea)) {
      const siguiente = lineas[i + 1];
      const siguienteEsLetra = siguiente !== undefined && siguiente.trim() !== ''
        && !esLineaDeAcordes(siguiente) && !tieneCorchetes(siguiente) && !leerEncabezado(siguiente);
      if (siguienteEsLetra) {
        salida.push(unirAcordesYLetra(linea, siguiente));
        i++;
      } else {
        salida.push(lineaDeAcordesAInline(linea));
      }
    } else {
      salida.push(linea.replace(/\s+$/, ''));
    }
  }
  return salida.join('\n');
}

/** Separa una línea en trozos { acorde, texto }. */
export function lineaASegmentos(linea) {
  const partes = linea.split(/\[([^\]]*)\]/);
  const segmentos = [];
  if (partes[0]) segmentos.push({ acorde: null, texto: partes[0] });
  for (let i = 1; i < partes.length; i += 2) {
    segmentos.push({ acorde: partes[i], texto: partes[i + 1] || '' });
  }
  return segmentos;
}

/** Todos los acordes distintos de un texto, en orden de aparición. */
export function acordesUsados(texto) {
  const vistos = new Set();
  for (const m of String(texto).matchAll(/\[([^\]]*)\]/g)) {
    for (const t of m[1].split(/\s+/)) if (esAcorde(t)) vistos.add(t);
  }
  return [...vistos];
}

// ---------- Secciones de la canción ----------

export const TIPOS_SECCION = [
  { tipo: 'intro', nombre: 'Intro' },
  { tipo: 'estrofa', nombre: 'Estrofa' },
  { tipo: 'precoro', nombre: 'Precoro' },
  { tipo: 'coro', nombre: 'Coro' },
  { tipo: 'puente', nombre: 'Puente' },
  { tipo: 'interludio', nombre: 'Interludio' },
  { tipo: 'final', nombre: 'Final' },
];

const PALABRAS_SECCION = [
  [/^(intro|introducci[oó]n)$/, 'intro'],
  [/^(estrofa|verso|verse|parte)$/, 'estrofa'],
  [/^(pre-?coro|pre-?chorus|pre-?estribillo)$/, 'precoro'],
  [/^(coro|chorus|estribillo)$/, 'coro'],
  [/^(puente|bridge)$/, 'puente'],
  [/^(interludio|instrumental|solo|interlude)$/, 'interludio'],
  [/^(final|outro|fin|cierre|coda|ending)$/, 'final'],
];

/**
 * ¿La línea es el título de una sección? "CORO:", "[Estrofa 2]", "Intro: G D Em C".
 * Devuelve { tipo, etiqueta, resto } o null.
 */
export function leerEncabezado(linea) {
  const m = /^\s*[[(]?\s*([A-Za-zÁÉÍÓÚáéíóúñÑ-]+(?:\s+(?:coro|chorus|estribillo))?)\s*(\d+)?\s*[\])]?\s*(\(?x\d+\)?)?\s*(?::\s*(.*))?$/i.exec(linea);
  if (!m) return null;
  const palabra = m[1].toLowerCase().replace(/\s+/g, '-');
  const encontrado = PALABRAS_SECCION.find(([re]) => re.test(palabra) || re.test(palabra.replace(/-/g, '')));
  if (!encontrado) return null;
  const tipo = encontrado[1];
  const nombre = TIPOS_SECCION.find((t) => t.tipo === tipo).nombre;
  const etiqueta = m[2] || m[3] ? [nombre, m[2], m[3]].filter(Boolean).join(' ') : '';
  return { tipo, etiqueta, resto: (m[4] || '').trim() };
}

const DIRECTIVAS = {
  title: 'titulo', t: 'titulo', titulo: 'titulo',
  artist: 'artista', a: 'artista', artista: 'artista', subtitle: 'artista', st: 'artista',
  key: 'tono', k: 'tono', tono: 'tono',
  tempo: 'bpm', bpm: 'bpm',
};
const DIRECTIVAS_SECCION = {
  soc: 'coro', start_of_chorus: 'coro',
  sov: 'estrofa', start_of_verse: 'estrofa',
  sob: 'puente', start_of_bridge: 'puente',
};

/**
 * Convierte una canción pegada entera en secciones.
 * Entiende acordes encima de la letra, acordes entre corchetes y archivos ChordPro.
 */
export function textoACancion(texto) {
  const cancion = { secciones: [] };
  let actual = null;
  const nueva = (tipo, etiqueta = '') => {
    actual = { tipo, etiqueta, lineas: [] };
    cancion.secciones.push(actual);
  };

  for (const lineaOriginal of String(texto).split(/\r?\n/)) {
    const linea = lineaOriginal.replace(/\s+$/, '');

    const directiva = /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(linea);
    if (directiva) {
      const nombre = directiva[1].toLowerCase();
      if (DIRECTIVAS[nombre]) cancion[DIRECTIVAS[nombre]] = directiva[2] || '';
      else if (DIRECTIVAS_SECCION[nombre]) nueva(DIRECTIVAS_SECCION[nombre], directiva[2] || '');
      else if (nombre === 'c' || nombre === 'comment') {
        const enc = leerEncabezado(directiva[2] || '');
        if (enc) nueva(enc.tipo, enc.etiqueta);
      }
      continue;
    }

    const encabezado = leerEncabezado(linea);
    if (encabezado) {
      nueva(encabezado.tipo, encabezado.etiqueta);
      if (encabezado.resto) actual.lineas.push(encabezado.resto);
      continue;
    }

    if (!actual) {
      if (linea.trim() === '') continue;
      nueva('estrofa');
    }
    actual.lineas.push(linea);
  }

  cancion.secciones = cancion.secciones
    .map(({ tipo, etiqueta, lineas }) => ({
      tipo,
      etiqueta,
      texto: acordesEncimaAInline(lineas.join('\n')).replace(/^\s*\n+|\n\s*$/g, '').replace(/\n{3,}/g, '\n\n'),
    }))
    .filter((s) => s.texto.trim() !== '');

  if (cancion.bpm) cancion.bpm = Number.parseInt(cancion.bpm, 10) || undefined;
  return cancion;
}

/** Tono probable de una canción: el primer acorde que aparece. */
export function adivinarTono(secciones) {
  for (const s of secciones) {
    const [primero] = acordesUsados(s.texto);
    if (primero) {
      const a = leerAcorde(primero);
      return nombreTono({ raiz: a.raiz, menor: esMenor(a), bemol: a.bemol });
    }
  }
  return '';
}

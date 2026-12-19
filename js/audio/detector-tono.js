// Detección de tono (qué frecuencia está sonando) sin librerías externas.
//
// Usamos el "método de McLeod" (MPM): compara la señal consigo misma
// desplazada en el tiempo. Cuando el desplazamiento coincide con un ciclo
// completo de la onda, la similitud es máxima. Ese desplazamiento es el
// período, y frecuencia = 1 / período.
//
// También devuelve la "claridad" (0 a 1): qué tan "nota musical" es el
// sonido. Una tecla de piano da más de 0,9; la voz hablada o un golpe dan
// menos. Así ignoramos gran parte del ruido.
//
// Todo son cálculos puros: no usa el navegador y se puede probar en Node.

/** Volumen en decibelios (dB). 0 dB = máximo; el silencio da unos -70 dB. */
export function nivelDb(muestras) {
  let suma = 0;
  for (let i = 0; i < muestras.length; i++) suma += muestras[i] * muestras[i];
  const rms = Math.sqrt(suma / muestras.length);
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
}

/** Reduce a la mitad la cantidad de muestras (más rápido de analizar). */
export function diezmar(muestras) {
  const n = muestras.length >> 1;
  const salida = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = 2 * i;
    const a = j > 0 ? muestras[j - 1] : muestras[j];
    const c = j + 1 < muestras.length ? muestras[j + 1] : muestras[j];
    salida[i] = 0.25 * a + 0.5 * muestras[j] + 0.25 * c; // filtro suave
  }
  return salida;
}

/**
 * @param {Float32Array} muestras  señal de audio
 * @param {number} frecuenciaMuestreo  muestras por segundo
 * @returns {{frecuencia:number, claridad:number} | null}
 */
export function detectarTono(muestras, frecuenciaMuestreo, { frecMin = 60, frecMax = 2000, k = 0.9 } = {}) {
  const n = muestras.length;
  let media = 0;
  for (let i = 0; i < n; i++) media += muestras[i];
  media /= n;
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = muestras[i] - media;

  const tauMax = Math.min(Math.ceil(frecuenciaMuestreo / frecMin), Math.floor(n / 2));
  const tauMin = Math.max(2, Math.floor(frecuenciaMuestreo / frecMax));
  const ventana = n - tauMax;

  // Función de diferencia cuadrada normalizada (NSDF): valores de -1 a 1.
  const nsdf = new Float32Array(tauMax + 1);
  let energia0 = 0;
  for (let i = 0; i < ventana; i++) energia0 += x[i] * x[i];
  let energia1 = energia0;
  for (let tau = 0; tau <= tauMax; tau++) {
    if (tau > 0) {
      const sale = x[tau - 1];
      const entra = x[tau - 1 + ventana];
      energia1 += entra * entra - sale * sale;
    }
    let r = 0;
    for (let i = 0; i < ventana; i++) r += x[i] * x[i + tau];
    const total = energia0 + energia1;
    nsdf[tau] = total > 0 ? (2 * r) / total : 0;
  }

  // Buscar los picos (uno por cada tramo positivo, saltando el primero).
  const picos = [];
  let t = 1;
  while (t <= tauMax && nsdf[t] > 0) t++;
  while (t <= tauMax) {
    while (t <= tauMax && nsdf[t] <= 0) t++;
    let mejor = -Infinity;
    let mejorT = -1;
    while (t <= tauMax && nsdf[t] > 0) {
      if (nsdf[t] > mejor) { mejor = nsdf[t]; mejorT = t; }
      t++;
    }
    if (mejorT >= tauMin && mejorT > 0 && mejorT < tauMax) picos.push(mejorT);
  }
  if (picos.length === 0) return null;

  // Elegir el PRIMER pico que llega al 90 % del más alto.
  // (Elegir el más alto a secas provoca errores de octava.)
  let maximo = 0;
  for (const p of picos) maximo = Math.max(maximo, nsdf[p]);
  const elegido = picos.find((p) => nsdf[p] >= k * maximo);

  // Interpolación parabólica para más precisión.
  const a = nsdf[elegido - 1];
  const b = nsdf[elegido];
  const c = nsdf[elegido + 1];
  const denominador = a - 2 * b + c;
  const corrimiento = denominador !== 0 ? (0.5 * (a - c)) / denominador : 0;
  const periodo = elegido + corrimiento;
  const claridad = Math.min(1, b - 0.25 * (a - c) * corrimiento);

  return { frecuencia: frecuenciaMuestreo / periodo, claridad };
}

/**
 * Volumen de los cambios rápidos de la señal (sus agudos), en dB.
 * El golpe del martillo del piano produce muchos agudos de repente,
 * así que esta medida sube mucho al tocar una tecla, incluso si ya
 * sonaba la misma nota.
 */
export function nivelAtaqueDb(muestras) {
  let suma = 0;
  for (let i = 1; i < muestras.length; i++) {
    const d = muestras[i] - muestras[i - 1];
    suma += d * d;
  }
  const rms = Math.sqrt(suma / (muestras.length - 1));
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
}

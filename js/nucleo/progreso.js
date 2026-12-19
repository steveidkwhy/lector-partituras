// Historial de sesiones de práctica, guardado en el dispositivo.
// (En la Etapa 7 se podrá exportar e importar.)

const CLAVE = 'lectorPartituras.progreso.v1';

export function cargarProgreso() {
  try {
    return { sesiones: [], ...JSON.parse(localStorage.getItem(CLAVE) || '{}') };
  } catch {
    return { sesiones: [] };
  }
}

export function registrarSesion({ unidad, precision, tiempoMedioMs, total, falladas }) {
  const progreso = cargarProgreso();
  progreso.sesiones.push({
    unidad,
    fecha: new Date().toISOString(),
    precision,
    tiempoMedioMs,
    total,
    falladas: falladas.map((f) => f.nombre),
  });
  try {
    localStorage.setItem(CLAVE, JSON.stringify(progreso));
  } catch {
    // Sin espacio o almacenamiento bloqueado: la práctica sigue funcionando.
  }
}

/** Última sesión de una unidad, o null. */
export function ultimaSesion(unidad) {
  return cargarProgreso().sesiones.filter((s) => s.unidad === unidad).at(-1) ?? null;
}

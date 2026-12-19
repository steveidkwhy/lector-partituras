// Crea juntas todas las piezas de entrada, con la configuración guardada.
// Cada pantalla llama a crearEntradas() y recibe lo que necesita.

import { BusEntradas } from './bus.js';
import { EntradaMicrofono } from './microfono.js';
import { EntradaMidi } from './midi.js';
import { Sintetizador } from '../audio/sintetizador.js';
import { cargarConfig } from '../nucleo/config.js';

export function crearEntradas() {
  const config = cargarConfig();
  const bus = new BusEntradas();
  return {
    config,
    bus,
    sintetizador: new Sintetizador(bus),
    microfono: new EntradaMicrofono(bus, config),
    midi: new EntradaMidi(bus, config),
  };
}

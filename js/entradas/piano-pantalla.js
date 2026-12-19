// Piano en pantalla: teclas que se tocan con el dedo o el ratón.

import { esTeclaNegra, nombreSinOctava } from '../nucleo/notas.js';

export class PianoPantalla {
  constructor(contenedor, bus, sintetizador, { desde = 48, hasta = 72 } = {}) {
    this.contenedor = contenedor;
    this.bus = bus;
    this.sintetizador = sintetizador;
    this.dibujar(desde, hasta);
  }

  dibujar(desde, hasta) {
    this.contenedor.innerHTML = '';
    this.contenedor.classList.add('piano');
    const blancas = [];
    for (let m = desde; m <= hasta; m++) if (!esTeclaNegra(m)) blancas.push(m);
    const ancho = 100 / blancas.length;

    for (let m = desde; m <= hasta; m++) {
      const tecla = document.createElement('button');
      tecla.type = 'button';
      tecla.dataset.nota = m;
      if (esTeclaNegra(m)) {
        tecla.className = 'tecla negra';
        const izquierda = blancas.indexOf(m - 1) + 1;
        tecla.style.left = `calc(${izquierda * ancho}% - ${ancho * 0.3}%)`;
        tecla.style.width = `${ancho * 0.6}%`;
        tecla.setAttribute('aria-label', nombreSinOctava(m));
      } else {
        tecla.className = 'tecla blanca';
        tecla.style.width = `${ancho}%`;
        tecla.style.left = `${blancas.indexOf(m) * ancho}%`;
        tecla.textContent = nombreSinOctava(m);
        if (m % 12 === 0) tecla.textContent += Math.floor(m / 12) - 1; // "Do4"
      }
      tecla.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.tocar(m);
      });
      this.contenedor.appendChild(tecla);
    }
  }

  tocar(midi) {
    this.sintetizador.tocar(midi); // no suena si la regla anti-eco lo impide
    this.bus.emitir({ nota: midi, fuente: 'pantalla' });
  }

  /** Ilumina una tecla un momento (para mostrar qué nota llegó). */
  resaltar(midi, clase = 'resaltada') {
    const tecla = this.contenedor.querySelector(`[data-nota="${midi}"]`);
    if (!tecla) return;
    tecla.classList.add(clase);
    setTimeout(() => tecla.classList.remove(clase), 350);
  }
}

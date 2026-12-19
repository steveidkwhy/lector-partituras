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
    this.contenedor.style.minWidth = `${blancas.length * 40}px`; // teclas cómodas para el dedo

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

  tecla(midi) {
    return this.contenedor.querySelector(`[data-nota="${midi}"]`);
  }

  /** Ilumina una tecla un momento: 'resaltada', 'bien' o 'mal'. */
  resaltar(midi, clase = 'resaltada', ms = 350) {
    const tecla = this.tecla(midi);
    if (!tecla) return;
    tecla.classList.add(clase);
    setTimeout(() => tecla.classList.remove(clase), ms);
  }

  /** Marca la tecla correcta como pista hasta que se quite. */
  mostrarPista(midi) {
    this.quitarPista();
    this.tecla(midi)?.classList.add('pista');
  }

  quitarPista() {
    this.contenedor.querySelectorAll('.pista').forEach((t) => t.classList.remove('pista'));
  }

  /** Muestra u oculta los nombres (Do, Re, Mi…) en las teclas. */
  mostrarNombres(si) {
    this.contenedor.classList.toggle('sin-nombres', !si);
  }

  /** Desplaza el piano para que se vea su centro. */
  centrar() {
    const caja = this.contenedor.parentElement;
    caja.scrollLeft = (caja.scrollWidth - caja.clientWidth) / 2;
  }
}

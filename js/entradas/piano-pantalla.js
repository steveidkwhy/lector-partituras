// Piano en pantalla: teclas que se tocan con el dedo o el ratón.
//
// El teclado NO se desliza con el dedo (así nunca se toca una tecla sin
// querer). Se mueve con las flechas de arriba, una octava cada vez.

import { esTeclaNegra, nombreSinOctava, nombreNota } from '../nucleo/notas.js';

export class PianoPantalla {
  constructor(contenedor, bus, sintetizador, { desde = 48, hasta = 72 } = {}) {
    this.contenedor = contenedor;
    this.caja = contenedor.parentElement; // la "ventana" por donde se ve el teclado
    this.bus = bus;
    this.sintetizador = sintetizador;
    this.crearFlechas();
    this.dibujar(desde, hasta);
    this.caja.addEventListener('scroll', () => this.actualizarFlechas(), { passive: true });
    window.addEventListener('resize', () => this.actualizarFlechas());
  }

  crearFlechas() {
    const barra = document.createElement('div');
    barra.className = 'piano-flechas';
    barra.innerHTML = `
      <button type="button" class="flecha" data-dir="-1" aria-label="Mover el teclado a la izquierda (más grave)">◀ <span>Grave</span></button>
      <span class="piano-visible" aria-live="polite"></span>
      <button type="button" class="flecha" data-dir="1" aria-label="Mover el teclado a la derecha (más agudo)"><span>Agudo</span> ▶</button>`;
    this.caja.before(barra);
    this.flechaIzq = barra.querySelector('[data-dir="-1"]');
    this.flechaDer = barra.querySelector('[data-dir="1"]');
    this.textoVisible = barra.querySelector('.piano-visible');
    for (const flecha of [this.flechaIzq, this.flechaDer]) {
      flecha.addEventListener('click', () => this.moverOctava(Number(flecha.dataset.dir)));
    }
  }

  /** Ancho en píxeles de una tecla blanca. */
  anchoBlanca() {
    return this.contenedor.scrollWidth / this.blancas.length;
  }

  /** Mueve el teclado una octava (7 teclas blancas) a la izquierda (-1) o derecha (+1). */
  moverOctava(direccion) {
    const paso = 7 * this.anchoBlanca();
    // Alinear con el Do más cercano, para que siempre se vea "de Do a Do".
    const destino = Math.round((this.caja.scrollLeft + direccion * paso) / paso) * paso;
    this.caja.scrollTo({ left: destino, behavior: 'smooth' });
  }

  actualizarFlechas() {
    if (!this.blancas) return;
    const maximo = this.caja.scrollWidth - this.caja.clientWidth;
    this.flechaIzq.disabled = this.caja.scrollLeft <= 1;
    this.flechaDer.disabled = this.caja.scrollLeft >= maximo - 1;
    this.flechaIzq.parentElement.hidden = maximo <= 1; // todo cabe: sin flechas
    const ancho = this.anchoBlanca();
    const primera = Math.min(this.blancas.length - 1, Math.round(this.caja.scrollLeft / ancho));
    const ultima = Math.min(this.blancas.length - 1, Math.floor((this.caja.scrollLeft + this.caja.clientWidth) / ancho) - 1);
    this.textoVisible.textContent = `${nombreNota(this.blancas[primera])} – ${nombreNota(this.blancas[Math.max(primera, ultima)])}`;
  }

  dibujar(desde, hasta) {
    this.contenedor.innerHTML = '';
    this.contenedor.classList.add('piano');
    const blancas = [];
    this.blancas = blancas;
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
    requestAnimationFrame(() => this.actualizarFlechas());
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

  /** Muestra la zona del teclado que empieza en esa nota (ej.: 48 = Do3). */
  mostrarDesde(midi) {
    const indice = Math.max(0, this.blancas.indexOf(midi));
    this.caja.scrollLeft = indice * this.anchoBlanca();
    this.actualizarFlechas();
  }
}

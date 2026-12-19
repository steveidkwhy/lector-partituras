// Entrada por teclado MIDI (cable USB o Bluetooth).
//
// Funciona en Chrome, Edge y Opera (computador y Android).
// Safari (iPhone, iPad y Mac) NO tiene MIDI en el navegador.

export class EntradaMidi {
  constructor(bus, config) {
    this.bus = bus;
    this.config = config;
    this.acceso = null;
    this.elegido = null; // el teclado MIDI en uso
    this.oyentesCambio = new Set();
  }

  static disponible() {
    return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
  }

  /** Recibe avisos: { tipo: 'lista' | 'conectado' | 'desconectado', nombre? } */
  alCambiar(funcion) {
    this.oyentesCambio.add(funcion);
    return () => this.oyentesCambio.delete(funcion);
  }

  avisar(aviso) {
    for (const oyente of this.oyentesCambio) oyente(aviso);
  }

  async iniciar() {
    this.acceso = await navigator.requestMIDIAccess({ sysex: false });
    this.acceso.onstatechange = (e) => this.alCambiarEstado(e.port);
    // Si antes ya elegiste un teclado y está conectado, lo usamos otra vez.
    const anterior = this.listar().find((t) => t.nombre === this.config.midiPreferido);
    const primero = anterior ?? this.listar()[0];
    if (primero) this.elegir(primero.id);
    this.avisar({ tipo: 'lista' });
  }

  /** Teclados conectados: [{ id, nombre }] */
  listar() {
    if (!this.acceso) return [];
    return [...this.acceso.inputs.values()]
      .filter((p) => p.state === 'connected')
      .map((p) => ({ id: p.id, nombre: p.name || 'Teclado MIDI' }));
  }

  elegir(id) {
    if (this.elegido) this.elegido.onmidimessage = null;
    this.elegido = id ? this.acceso.inputs.get(id) ?? null : null;
    if (!this.elegido) return;
    this.elegido.onmidimessage = (e) => this.alRecibirMensaje(e.data);
    this.config.midiPreferido = this.elegido.name;
  }

  alRecibirMensaje([estado, nota, velocidad]) {
    const tipo = estado & 0xf0;
    // 0x90 = "tecla pulsada". Con velocidad 0 en realidad significa "soltada".
    if (tipo !== 0x90 || velocidad === 0) return;
    const corregida = nota + 12 * (this.config.desplazamientoOctavaMidi || 0);
    this.bus.emitir({ nota: corregida, fuente: 'midi', velocidad, notaOriginal: nota });
  }

  alCambiarEstado(puerto) {
    if (puerto.type !== 'input') return;
    const nombre = puerto.name || 'Teclado MIDI';
    if (puerto.state === 'disconnected' && this.elegido?.id === puerto.id) {
      this.elegido.onmidimessage = null;
      this.elegido = null;
      this.avisar({ tipo: 'desconectado', nombre });
    } else if (puerto.state === 'connected' && !this.elegido) {
      // Al reconectar el teclado lo retomamos solo, sin perder nada.
      this.elegir(puerto.id);
      this.avisar({ tipo: 'conectado', nombre });
    }
    this.avisar({ tipo: 'lista' });
  }
}

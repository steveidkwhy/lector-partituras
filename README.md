# Lector de partituras

App web personal para aprender a leer partituras en piano, desde cero.

**Estado:** Etapa 1, prototipo de las tres entradas (micrófono, MIDI y piano en pantalla).

## Cómo abrirla en tu computador

Los navegadores no dejan usar el micrófono ni cargar módulos JavaScript si
abres el archivo con doble clic. Hace falta un pequeño servidor local:

```bash
cd lector-partituras
python3 -m http.server 8000
```

Luego abre <http://localhost:8000> en Chrome o Edge.
`localhost` cuenta como dirección segura, así que el micrófono funciona.

## Pruebas automáticas

```bash
npm test
```

Comprueban el detector de notas con sonidos de piano simulados: octavas
correctas de Fa2 a Do6, notas sostenidas contadas una vez, notas
repetidas, ruido ignorado y piano desafinado.

## Estructura

```
index.html                 pantalla actual (prueba de entradas)
css/estilos.css            diseño (primero para celular)
js/nucleo/notas.js         nombres Do-Re-Mi, frecuencias, números MIDI
js/nucleo/config.js        ajustes guardados en el dispositivo
js/entradas/bus.js         punto único por donde pasan todas las notas
js/entradas/microfono.js   entrada por micrófono
js/entradas/midi.js        entrada por teclado MIDI (USB/Bluetooth)
js/entradas/piano-pantalla.js  piano táctil
js/audio/detector-tono.js  qué frecuencia suena (método de McLeod)
js/audio/seguidor-notas.js cuándo empieza una nota nueva
js/audio/calibracion.js    volumen mínimo y afinación de referencia
js/audio/sintetizador.js   sonido de piano
js/pantallas/              una carpeta por pantalla
pruebas/                   pruebas automáticas
```

## Privacidad

El audio del micrófono se analiza en memoria en tu dispositivo y se descarta.
No se graba ni se envía a ningún sitio.

# Lector de partituras

App web personal para aprender a leer partituras en piano, desde cero.

**Estado:** Etapa 3. Práctica con pentagrama en las 4 unidades del nivel 1. Se responde con el piano en pantalla y, de forma opcional, con micrófono o teclado MIDI.

## Cómo abrirla en tu computador

Los navegadores no dejan usar el micrófono ni cargar módulos JavaScript si
abres el archivo con doble clic. Hace falta un pequeño servidor local:

```bash
cd lector-partituras
python3 -m http.server 8000
```

Luego abre <http://localhost:8000> en Chrome o Edge.

Versión publicada: <https://steveidkwhy.github.io/lector-partituras/>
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
index.html                 inicio: lista de unidades
practica.html              ejercicio: nota en el pentagrama → tócala
entradas.html              prueba y calibración de micrófono y MIDI
niveles/nivel1.json        LECCIONES (separadas del código)
lib/                       VexFlow 4.2.5 (dibuja las partituras, licencia MIT)
js/partitura/pentagrama.js dibuja una nota con VexFlow
js/ejercicio/sesion.js     lógica del ejercicio: elegir notas, medir aciertos y tiempo
js/nucleo/progreso.js      historial de prácticas guardado en el dispositivo
js/entradas/gestor.js      crea juntas las tres entradas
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

## Cómo agregar o cambiar lecciones

Edita `niveles/nivel1.json`. Cada unidad tiene un `pentagrama` (`sol`, `fa`
o `piano`) y sus `notas` agrupadas por clave, escritas como `"Do4"`,
`"Mi♭4"` o `"Fa♯3"`. No hace falta tocar el código.

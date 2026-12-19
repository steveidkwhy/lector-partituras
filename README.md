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
`localhost` cuenta como dirección segura, así que el micrófono funciona.

Versión publicada: <https://steveidkwhy.github.io/lector-partituras/>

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
cancionero/                cancionero de acordes (ver abajo)
pruebas/                   pruebas automáticas
```

## Privacidad

El audio del micrófono se analiza en memoria en tu dispositivo y se descarta.
No se graba ni se envía a ningún sitio.

## Cómo agregar o cambiar lecciones

Edita `niveles/nivel1.json`. Cada unidad tiene un `pentagrama` (`sol`, `fa`
o `piano`) y sus `notas` agrupadas por clave, escritas como `"Do4"`,
`"Mi♭4"` o `"Fa♯3"`. No hace falta tocar el código.

## Cancionero (acordes del repertorio)

En `cancionero/` hay una segunda app para el grupo de alabanza:
<https://steveidkwhy.github.io/lector-partituras/cancionero/>

- Repertorio por **inicial (A–Z)**, por **artista** o por **tono**, y filtro **tono mayor / tono menor**.
- Cada canción va por **secciones**: intro, estrofa, precoro, coro, puente, interludio y final.
- **Cambiar de tono** con −½ / +½ o eligiendo el tono en la lista. Cada celular recuerda el tono de cada canción.
- Notación **Do Re Mi**, **C D E** o **números (1 2 3)**; tamaño de letra; modo **solo acordes**; tema oscuro.
  La pantalla no se apaga mientras la canción está abierta.
- **Editor**: botones con los acordes del tono para ponerlos donde está el cursor,
  y **“Pegar canción completa”**, que entiende acordes escritos encima de la letra, acordes
  entre corchetes y archivos ChordPro, y separa las secciones si dicen `CORO`, `ESTROFA`, etc.

### Formato de las canciones

Los acordes van entre corchetes justo antes de la sílaba donde cambian:

```
[Sol]Santo, santo es el [Re]Señor
```

Una línea solo con acordes (`[Sol] [Re] [Mim] [Do]`) se muestra como fila de acordes, útil para intro e interludios.

### Dónde se guardan

- `cancionero/canciones.json`: repertorio compartido, lo ve todo el que abre la app.
- Lo que se agrega o edita desde el celular queda **en ese celular**. Para compartirlo:
  *Compartir el repertorio → Exportar*, y el otro hace *Importar*.
  Para que quede para todos, se reemplaza `cancionero/canciones.json` por el archivo exportado.

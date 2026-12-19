// Pantalla de inicio: lista las unidades leídas del archivo de lecciones.

import { ultimaSesion } from '../nucleo/progreso.js';

const contenedor = document.getElementById('unidades');

try {
  const respuesta = await fetch('niveles/nivel1.json');
  const nivel = await respuesta.json();
  document.getElementById('nivel-titulo').textContent = nivel.titulo;
  contenedor.innerHTML = '';

  nivel.unidades.forEach((unidad, i) => {
    const ultima = ultimaSesion(unidad.id);
    const tarjeta = document.createElement('article');
    tarjeta.className = 'tarjeta unidad';
    tarjeta.innerHTML = `
      <p class="unidad-numero">Unidad ${i + 1}</p>
      <h2></h2>
      <p class="ayuda descripcion"></p>
      <p class="ultima"></p>
      <a class="boton principal" href="practica.html?unidad=${encodeURIComponent(unidad.id)}">Practicar</a>`;
    tarjeta.querySelector('h2').textContent = unidad.titulo;
    tarjeta.querySelector('.descripcion').textContent = unidad.descripcion;
    tarjeta.querySelector('.ultima').textContent = ultima
      ? `Última práctica: ${ultima.precision} % de aciertos`
      : 'Aún sin practicar';
    contenedor.appendChild(tarjeta);
  });
} catch (error) {
  contenedor.innerHTML = '<p class="estado alerta">No se pudieron cargar las lecciones. Revisa la conexión y recarga.</p>';
  console.error(error);
}

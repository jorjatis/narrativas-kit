/**
 * Buscador doble (Localización + Restaurantes) tipo combobox ARIA.
 * La búsqueda en sí está en logica.js; aquí solo la interfaz.
 */
import { buscar, resaltar, escaparHTML } from './logica';
import { svgDistincion, ICONO_LUGAR, ICONO_CUBIERTOS, NOMBRES } from './iconos';

export function crearBuscador(raiz, indice, { onLugar, onRestaurante }) {
  const input = raiz.querySelector('.v-mch__q');
  const lista = raiz.querySelector('.v-mch__res');
  const clr = raiz.querySelector('.v-mch__clr');
  let opciones = [];
  let activa = -1;

  const abrir = (si) => {
    lista.hidden = !si;
    input.setAttribute('aria-expanded', si ? 'true' : 'false');
    if (!si) { activa = -1; input.removeAttribute('aria-activedescendant'); }
  };

  // Tantas estrellas como tenga (Bib: una, azul), alineadas a la derecha
  const estrellas = (d) => `<span class="v-mch__opt-i" role="img" aria-label="${NOMBRES[d]}">${Array.from({ length: d === 'b' ? 1 : Number(d) }, () => svgDistincion(d, { size: 16 })).join('')}</span>`;

  function pintar() {
    const q = input.value;
    clr.hidden = !q;
    const { lugares, restaurantes } = buscar(indice, q);
    opciones = [...lugares, ...restaurantes];
    activa = -1;
    if (!opciones.length) {
      lista.innerHTML = q.trim().length >= 2 ? '<p class="v-mch__res-0">Sin resultados</p>' : '';
      abrir(q.trim().length >= 2);
      return;
    }
    let i = 0;
    // dcha: iconos a la derecha (estrellas del restaurante, tantas como tenga)
    const op = (it, dcha, sub) => `<li class="v-mch__opt" role="option" id="${lista.id}-opt-${i}" data-i="${i++}" aria-selected="false">
        <span class="v-mch__opt-t"><span class="v-mch__opt-n">${resaltar(it.nombre, q)}</span><span class="v-mch__opt-s">${escaparHTML(sub)}</span></span>${dcha}</li>`;
    let html = '';
    if (lugares.length) {
      html += `<div class="v-mch__grp" role="presentation"><p class="v-mch__grp-t" aria-hidden="true">${ICONO_LUGAR}Localización</p><ul role="group" aria-label="Localización">`;
      html += lugares.map((it) => op(it, '', it.tipo === 'provincia' ? 'Provincia' : it.sub)).join('');
      html += '</ul></div>';
    }
    if (restaurantes.length) {
      html += `<div class="v-mch__grp" role="presentation"><p class="v-mch__grp-t" aria-hidden="true">${ICONO_CUBIERTOS}Restaurantes</p><ul role="group" aria-label="Restaurantes">`;
      html += restaurantes.map((it) => op(it, estrellas(it.r.d), it.sub)).join('');
      html += '</ul></div>';
    }
    lista.innerHTML = html;
    abrir(true);
  }

  function marcar(i) {
    const els = lista.querySelectorAll('.v-mch__opt');
    els.forEach((el, j) => el.setAttribute('aria-selected', j === i ? 'true' : 'false'));
    activa = i;
    if (els[i]) {
      input.setAttribute('aria-activedescendant', els[i].id);
      els[i].scrollIntoView({ block: 'nearest' });
    }
  }

  function elegir(i) {
    const it = opciones[i];
    if (!it) return;
    input.value = it.nombre;
    clr.hidden = false;
    abrir(false);
    if (it.tipo === 'restaurante') onRestaurante(it.r);
    else onLugar(it);
  }

  input.addEventListener('input', pintar);
  input.addEventListener('focus', () => { if (input.value.trim().length >= 2) pintar(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (lista.hidden) pintar(); marcar(Math.min(activa + 1, opciones.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); marcar(Math.max(activa - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(activa >= 0 ? activa : 0); }
    else if (e.key === 'Escape') { if (!lista.hidden) abrir(false); else { input.value = ''; clr.hidden = true; } }
  });
  // mousedown para que no se pierda el foco antes del click
  lista.addEventListener('mousedown', (e) => {
    const li = e.target.closest('.v-mch__opt');
    if (!li) return;
    e.preventDefault();
    elegir(Number(li.dataset.i));
  });
  clr.addEventListener('click', () => { input.value = ''; clr.hidden = true; abrir(false); input.focus(); });
  raiz.querySelector('.v-mch__frm').addEventListener('submit', (e) => e.preventDefault());
  document.addEventListener('click', (e) => { if (!raiz.querySelector('.v-mch__frm').contains(e.target)) abrir(false); });
}

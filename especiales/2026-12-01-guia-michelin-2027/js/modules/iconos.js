/**
 * Iconos del mapa.
 * - Estrellas: fichero oficial de la Guía MICHELIN (assets/images/michelin/michelin-star.svg),
 *   teñido por categoría. Se carga una vez con cargarIconos().
 * - Bib Gourmand y Novedades: la misma estrella rellena, en azul y amarillo.
 * - Interfaz: iconos de línea propios (buscar, cerrar, lugar, cubiertos) y siluetas para el botón de Canarias.
 * Paleta del diseño (estrellas-michelin.svg): tokens Kraken $cp13 (3★), $cp9 (Bib), $cp17 (Novedades).
 */
export const COLORES = {
  3: '#fc3636', // $cp13
  2: '#fd8686',
  1: '#fed7d7',
  b: '#66baff', // $cp9
  n: '#ffd030', // $cp17 · Novedades
};

export const NOMBRES = { 3: 'Tres Estrellas', 2: 'Dos Estrellas', 1: 'Una Estrella', b: 'Bib Gourmand', n: 'Novedad' };
export const NOMBRES_CORTOS = { 3: '3 Estrellas', 2: '2 Estrellas', 1: '1 Estrella', b: 'Bib Gourmand' };

const FICHERO_ESTRELLA = 'images/michelin/michelin-star.svg';

const svgs = { estrella: '' };

/** Descarga la estrella oficial (se reutiliza para el DOM y para el mapa) */
export async function cargarIconos() {
  const r = await fetch(FICHERO_ESTRELLA);
  if (!r.ok) throw new Error(`${FICHERO_ESTRELLA}: HTTP ${r.status}`);
  svgs.estrella = (await r.text()).replace(/<\?xml[^>]*>/, '').trim();
}

/** Cambia width/height y añade accesibilidad a la etiqueta <svg> raíz */
function raiz(svg, size, titulo) {
  const a11y = titulo ? `role="img" aria-label="${titulo}"` : 'aria-hidden="true" focusable="false"';
  return svg.replace(/<svg\b([^>]*)>/, (m, attrs) => `<svg${attrs.replace(/\s(width|height)="[^"]*"/g, '')} width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" ${a11y}>`);
}

/** SVG de una distinción: una sola figura (estrella teñida con el color de su categoría, o Bib) */
export function svgDistincion(d, { size = 18, titulo = '' } = {}) {
  // Rellena (igual que en el mapa) en filtros, buscador y ficha
  return raiz(estrellaRellena(COLORES[d]), size, titulo);
}

/**
 * Estrella rellena: el icono oficial es un contorno (dos subtrazados, exterior e interior).
 * Se queda solo el exterior, pasado a coordenadas absolutas, para pintarla maciza en el mapa.
 */
function estrellaRellena(color) {
  const d = (svgs.estrella.match(/\sd="([^"]+)"/) || [])[1] || '';
  const partes = d.split(/z(?=m)/i);
  if (partes.length < 2) return svgs.estrella.replace(/fill="[^"]*"/g, `fill="${color}"`);
  const [x0, y0] = partes[0].match(/-?\d*\.?\d+/g).slice(0, 2).map(Number);
  const m = partes[1].match(/^m\s*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)/i);
  const abs = partes[1][0] === 'm' ? [x0 + Number(m[1]), y0 + Number(m[2])] : [Number(m[1]), Number(m[2])];
  const exterior = `M${abs[0].toFixed(3)} ${abs[1].toFixed(3)}${partes[1].slice(m[0].length)}`;
  const vb = (svgs.estrella.match(/viewBox="([^"]+)"/) || [, '0 0 26 29'])[1];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><path d="${exterior}" fill="${color}"/></svg>`;
}

/**
 * Imagen para el mapa (a 2x): estrella maciza del color de su categoría con contorno vectorial
 * (trazo SVG de verdad, uniforme y nítido): blanco por dentro y un hilo gris muy suave por fuera,
 * para que la estrella clara (1★) se vea sobre el mapa sin que el borde quede borroso.
 */
export async function imagenMapa(d, size = 22) {
  const px = size * 2;
  const base = estrellaRellena(COLORES[d]);
  const ruta = (base.match(/ d="([^"]+)"/) || [])[1] || '';
  const [vx, vy, vw, vh] = ((base.match(/viewBox="([^"]+)"/) || [])[1] || '0 0 26 29').split(/\s+/).map(Number);
  const m = 2.4; // margen del viewBox para que quepan los trazos
  const caja = `${vx - m} ${vy - m} ${vw + m * 2} ${vh + m * 2}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${caja}" preserveAspectRatio="xMidYMid meet">`
    + `<path d="${ruta}" fill="none" stroke="rgba(32,32,32,0.22)" stroke-width="4.2" stroke-linejoin="round"/>`
    + `<path d="${ruta}" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="${ruta}" fill="${COLORES[d]}"/>`
    + '</svg>';
  const img = new Image(px, px);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  const c = document.createElement('canvas');
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, px, px);
  return ctx.getImageData(0, 0, px, px);
}

export const ICONO_BUSCAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
export const ICONO_CERRAR = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
export const ICONO_LUGAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2.5a7 7 0 0 0-7 7c0 5.3 7 12 7 12s7-6.7 7-12a7 7 0 0 0-7-7Zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2Z" fill="currentColor"/></svg>';
export const ICONO_CUBIERTOS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 3v6a2 2 0 0 0 4 0V3M8 3v18"/><path d="M17 21V3c-2.2 1.2-3.3 3.8-3.3 7.2V13H17"/></g></svg>';

// Siluetas para el botón de cambio de vista (assets/images/siluetas/):
// Tenerife (ir a Canarias, recortada de freesvg.org/img/islas-canarias.png) y España (volver, svgsilh.com 1500646)
export const ICONO_CANARIAS = '<img src="images/siluetas/tenerife.png" alt="" width="26" height="21">';
export const ICONO_PENINSULA = '<img src="images/siluetas/espana.svg" alt="" width="28" height="28">';

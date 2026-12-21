/**
 * Comunidades autónomas para el mapa → assets/data/ccaa.json
 *   - comunidades: polígonos (para las fronteras)
 *   - etiquetas:   un punto por comunidad, dentro de su polígono más grande (para el nombre)
 *                  n = rótulo en castellano (mapa.hbs) · o = denominación oficial del Estatuto (mapa-2.hbs)
 *
 *   node ccaa.js        (fuente: scripts/fuentes/comunidades_autonomas.geojson)
 * Solo hay que volver a ejecutarlo si cambia el GeoJSON de origen.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FUENTE = path.join(DIR, 'fuentes', 'comunidades_autonomas.geojson');
const SALIDA = path.join(DIR, '..', 'assets', 'data', 'ccaa.json');

// Nombres cortos para el rótulo del mapa
const ROTULO = {
  'Comunidad Valenciana': 'C. Valenciana',
  'Comunidad de Madrid': 'Madrid',
  'Región de Murcia': 'Murcia',
  'Castilla-La Mancha': 'Castilla-La Mancha',
};

// Denominación oficial según el Estatuto de Autonomía, cuando no coincide con el rótulo en castellano
// (el resto de comunidades se llaman igual en las dos versiones)
const OFICIAL = {
  'Cataluña': 'Catalunya',
  'Comunidad Valenciana': 'Comunitat Valenciana',
  Baleares: 'Illes Balears',
  'País Vasco': 'Euskadi',
};

const poligonos = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const area = (anillo) => Math.abs(anillo.reduce((s, [x1, y1], i) => {
  const [x2, y2] = anillo[(i + 1) % anillo.length];
  return s + (x1 * y2 - x2 * y1);
}, 0) / 2);

function dentro([x, y], anillo) {
  let d = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

function distBorde([x, y], anillo) {
  let min = Infinity;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [x1, y1] = anillo[j];
    const [x2, y2] = anillo[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    min = Math.min(min, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)));
  }
  return min;
}

/** Punto interior más alejado del borde (búsqueda en rejilla, refinada) */
function puntoRotulo(anillo) {
  let xs = anillo.map((p) => p[0]);
  let ys = anillo.map((p) => p[1]);
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let mejor = null;
  for (let paso = 0; paso < 3; paso++) {
    const n = 30;
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n; j++) {
        const p = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * j) / n];
        if (!dentro(p, anillo)) continue;
        const d = distBorde(p, anillo);
        if (!mejor || d > mejor.d) mejor = { p, d };
      }
    }
    const w = (x1 - x0) / 6;
    const h = (y1 - y0) / 6;
    [x0, x1, y0, y1] = [mejor.p[0] - w, mejor.p[0] + w, mejor.p[1] - h, mejor.p[1] + h];
  }
  return mejor.p.map((v) => Math.round(v * 1000) / 1000);
}

const geo = JSON.parse(fs.readFileSync(FUENTE, 'utf8'));
const comunidades = [];
const etiquetas = [];
const huecos = [];

for (const f of geo.features) {
  const nombre = f.properties.nombre;
  const polis = poligonos(f.geometry);
  comunidades.push({ type: 'Feature', properties: { n: nombre }, geometry: f.geometry });
  polis.forEach((p) => huecos.push(p[0]));
  const mayor = polis.reduce((a, b) => (area(b[0]) > area(a[0]) ? b : a));
  const n = ROTULO[nombre] || nombre;
  etiquetas.push({ type: 'Feature', properties: { n, o: OFICIAL[nombre] || n }, geometry: { type: 'Point', coordinates: puntoRotulo(mayor[0]) } });
}

fs.writeFileSync(SALIDA, JSON.stringify({
  comunidades: { type: 'FeatureCollection', features: comunidades },
  etiquetas: { type: 'FeatureCollection', features: etiquetas },
}));
console.log(`💾 ${path.relative(process.cwd(), SALIDA)} · ${comunidades.length} comunidades · ${huecos.length} polígonos`);
etiquetas.forEach((e) => console.log(`   ${e.properties.n}${e.properties.o !== e.properties.n ? ` / ${e.properties.o}` : ''}: ${e.geometry.coordinates.join(', ')}`));

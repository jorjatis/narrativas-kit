/**
 * Lógica pura del mapa (sin DOM ni MapLibre).
 */

export const DISTINCIONES = ['3', '2', '1', 'b'];

/** Normaliza carácter a carácter (misma longitud que el original) para poder resaltar */
export function norm(s = '') {
  return Array.from(String(s), (c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()[0] || c).join('');
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc as escaparHTML };

/** "Donostia" + "do" → "<b>Do</b>nostia" (sin tildes ni mayúsculas, HTML escapado) */
export function resaltar(texto, consulta) {
  const q = norm(consulta.trim());
  const chars = Array.from(String(texto));
  const i = q ? chars.map((c) => norm(c)).join('').indexOf(q) : -1;
  if (i < 0) return esc(texto);
  return esc(chars.slice(0, i).join('')) + '<b>' + esc(chars.slice(i, i + q.length).join('')) + '</b>' + esc(chars.slice(i + q.length).join(''));
}

/** 0 empieza por · 1 empieza una palabra · 2 contiene · -1 no coincide */
export function puntuar(clave, q) {
  if (clave.startsWith(q)) return 0;
  const i = clave.indexOf(q);
  if (i < 0) return -1;
  return /[\s/\-(,.'’]/.test(clave[i - 1]) ? 1 : 2;
}

/** Clave de municipio para cruzar nombres INE con los de la guía ("Donostia/San Sebastián" ~ "Donostia / San Sebastián") */
export const claveMunicipio = (s) => norm(s).replace(/[^a-z0-9]/g, '');

/**
 * Índice del buscador.
 * restaurantes: [{id, n, d, m, p, lat, lng…}]
 * geo: { provincias: [[nombre, w, s, e, n]], municipios: [[nombre, iProv, lat, lng]] }
 */
export function crearIndice(restaurantes, geo) {
  const porMunicipio = new Map();
  restaurantes.forEach((r) => {
    const k = claveMunicipio(r.m) + '|' + r.p;
    porMunicipio.set(k, (porMunicipio.get(k) || 0) + 1);
  });
  const porProvincia = new Map();
  restaurantes.forEach((r) => porProvincia.set(r.p, (porProvincia.get(r.p) || 0) + 1));

  const lugares = [
    ...geo.provincias.map(([nombre, w, s, e, n]) => ({
      tipo: 'provincia', nombre, sub: 'Provincia', bbox: [[w, s], [e, n]], total: porProvincia.get(nombre) || 0, k: norm(nombre),
    })),
    ...geo.municipios.map(([nombre, ip, lat, lng]) => {
      const prov = geo.provincias[ip][0];
      return { tipo: 'municipio', nombre, sub: prov, lat, lng, total: porMunicipio.get(claveMunicipio(nombre) + '|' + prov) || 0, k: norm(nombre) };
    }),
  ];
  const rest = restaurantes.map((r) => ({ tipo: 'restaurante', nombre: r.n, sub: [r.m, r.p].filter(Boolean).join(', '), r, k: norm(r.n) }));
  return { lugares, restaurantes: rest };
}

const ORDEN_D = { 3: 0, 2: 1, 1: 2, b: 3 };

/** Busca en ambos grupos. Devuelve { lugares: [...], restaurantes: [...] } con máx. `max` cada uno */
export function buscar(indice, consulta, { max = 6, minimo = 2 } = {}) {
  const q = norm(consulta.trim());
  if (q.length < minimo) return { lugares: [], restaurantes: [] };
  const filtrar = (lista, desempate) => lista
    .map((it) => ({ it, s: puntuar(it.k, q) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || desempate(a.it, b.it) || a.it.nombre.length - b.it.nombre.length || a.it.nombre.localeCompare(b.it.nombre, 'es'))
    .slice(0, max)
    .map((x) => x.it);
  return {
    // provincias antes que municipios; luego los que tienen más restaurantes
    lugares: filtrar(indice.lugares, (a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'provincia' ? -1 : 1) || b.total - a.total),
    restaurantes: filtrar(indice.restaurantes, (a, b) => ORDEN_D[a.r.d] - ORDEN_D[b.r.d]),
  };
}

/** ¿Se ve este restaurante con el estado de filtros? */
// Filtros con checkboxes: se ve exactamente lo marcado. Al empezar, las estrellas sí y los Bib no.
export const POR_DEFECTO = ['3', '2', '1'];
export const estadoInicial = () => ({ distinciones: new Set(POR_DEFECTO), novedades: false });
const activas = (estado) => [...estado.distinciones];

// "Novedades" suma, no filtra: se ven las distinciones marcadas MÁS las novedades (pintadas en amarillo)
export function visible(r, estado) {
  return activas(estado).includes(r.d) || (estado.novedades && !!r.nv);
}

/** Expresión de filtro de MapLibre equivalente a visible() */
export function expresionFiltro(estado) {
  const porDistincion = ['in', ['get', 'd'], ['literal', activas(estado)]];
  return estado.novedades ? ['any', porDistincion, ['==', ['get', 'nv'], 1]] : ['all', porDistincion];
}

export function contar(restaurantes) {
  const c = { 3: 0, 2: 0, 1: 0, b: 0, novedades: 0 };
  restaurantes.forEach((r) => { c[r.d]++; if (r.nv) c.novedades++; });
  return c;
}

/** Enlace a Google Maps con el nombre y la dirección (abre la ficha del local, no solo un punto) */
export function urlGoogleMaps(r) {
  const q = [r.n, r.dir, [r.cp, r.m].filter(Boolean).join(' '), r.p].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Orden de pintado: los de más distinción encima */
export const claveOrden = (d) => ({ b: 0, 1: 1, 2: 2, 3: 3 }[d]);

/**
 * Al pinchar sobre varios puntos solapados: el de más distinción (3 → 2 → 1 → Bib),
 * que es además el que se pinta encima. Recibe las features de MapLibre (properties.o = claveOrden).
 */
export function masImportante(features = []) {
  return features.reduce((mejor, f) => (!mejor || f.properties.o > mejor.properties.o ? f : mejor), null);
}

/** GeoJSON para la fuente del mapa */
export function aGeoJSON(restaurantes) {
  return {
    type: 'FeatureCollection',
    features: restaurantes.map((r, i) => ({
      type: 'Feature',
      id: i,
      geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: { i, d: r.d, nv: r.nv ? 1 : 0, o: claveOrden(r.d) },
    })),
  };
}

export const ESPANA = { peninsula: [[-9.6, 35.75], [4.6, 43.9]], canarias: [[-18.25, 27.55], [-13.3, 29.45]] };

/** ¿El centro del mapa está en Canarias? */
export const enCanarias = ([lng, lat]) => lng < -12 && lat < 30.5;

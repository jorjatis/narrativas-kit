// Utilidades compartidas por los scrapers de la Guía Michelin (puppeteer).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { cpDeDireccion, provinciaDeCP, provinciaMasCercana } from './provincias.js';
import { csvAObjetos } from './csv.js';

export const DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const OUT = path.join(DIR, 'out');
export const CACHE = path.join(DIR, '.cache');

// Distinciones normalizadas: '3' | '2' | '1' | 'b' (Bib Gourmand) | 's' (seleccionado, no entra al mapa)
export const NOMBRE_DISTINCION = { 3: 'Tres Estrellas', 2: 'Dos Estrellas', 1: 'Una Estrella', b: 'Bib Gourmand', s: 'Seleccionado' };
export const EN_MAPA = ['3', '2', '1', 'b'];

/** --flag valor | --flag=valor | --flag ; el resto son posicionales */
export const args = (() => {
  const a = process.argv.slice(2);
  const flags = {};
  const pos = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith('--')) {
      const [k, v] = a[i].slice(2).split('=');
      flags[k] = v ?? (a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true);
    } else pos.push(a[i]);
  }
  return { flags, pos };
})();

/** URL comparable: sin query/hash ni barra final, en minúsculas y descodificada ("%28" = "(") */
export const normUrl = (u = '') => {
  let s = u.trim();
  try { s = decodeURIComponent(s); } catch (e) { /* URL con % sueltos: se deja tal cual */ }
  return s.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
};

export function escribir(fichero, datos) {
  fs.mkdirSync(path.dirname(fichero), { recursive: true });
  fs.writeFileSync(fichero, typeof datos === 'string' ? datos : JSON.stringify(datos, null, 2));
  console.log(`💾 ${path.relative(process.cwd(), fichero)}`);
}

export async function abrirNavegador({ ver = false } = {}) {
  const { default: puppeteer } = await import('puppeteer');
  return puppeteer.launch({ headless: !ver, protocolTimeout: 90000, defaultViewport: { width: 1280, height: 900 } });
}

export async function nuevaPagina(browser) {
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36');
  await page.setExtraHTTPHeaders({ 'Accept-Language': 'es-ES,es;q=0.9' });
  return page;
}

/** Tarjetas de una página del listado de la selección (se ejecuta en el navegador) */
export function extraerTarjetas() {
  return [...document.querySelectorAll('.restaurant__list-row.js-restaurant__list_items > div')].map((el) => {
    const card = el.querySelector('.card__menu');
    const url = el.querySelector('a.link')?.href || el.querySelector('h3 a')?.href || '';
    const awards = [...el.querySelectorAll('.michelin-award')].map((i) => i.getAttribute('src') || '');
    // Estrella: ".../michelin-star_XXXX.svg" (una imagen por estrella). Bib: "...symboleBibendum...svg".
    // Ojo: el index.js antiguo buscaba "1star" en el src y ya no existe → clasificaba las 1★ como Bib.
    const estrellas = awards.filter((s) => /star/i.test(s) && !/bib/i.test(s)).length;
    let distincion = 's';
    if (awards.some((s) => /bib/i.test(s))) distincion = 'b';
    else if (estrellas >= 3) distincion = '3';
    else if (estrellas === 2) distincion = '2';
    else if (estrellas === 1) distincion = '1';
    const scores = el.querySelectorAll('.card__menu-footer--score');
    const ciudad = scores[0]?.innerText.trim() || '';
    const [precio = '', cocina = ''] = (scores[1]?.innerText || '').split('·').map((s) => s.trim());
    return {
      id: card?.getAttribute('data-id') || '',
      url,
      nombre: el.querySelector('h3.card__menu-content--title a, h3 a')?.innerText.trim() || '',
      lat: parseFloat(card?.getAttribute('data-lat')) || null,
      lng: parseFloat(card?.getAttribute('data-lng')) || null,
      distincion,
      ciudad,
      ca: url.split('/')[5] || '',
      precio,
      cocina,
      hotel: el.querySelector('.card__menu-footer--badgelist a span')?.innerText.trim() || '',
      // Estrella Verde (gastronomía sostenible): atributo de la tarjeta o su icono
      estrellaVerde: !!el.querySelector('[data-green-star="true"], img[src*="gastronomie-durable"]'),
      // Etiqueta "Nuevo" que Michelin pone a los restaurantes recién añadidos a la guía
      nuevo: !!el.querySelector('.card__menu-content--newbadge, .card__menu-content--new'),
    };
  });
}

/** Ficha de un restaurante (se ejecuta en el navegador) */
export function extraerFicha() {
  const comp = document.querySelector('.restaurant-details__components');
  const bloques = comp ? comp.querySelectorAll('.data-sheet__block--text') : [];
  const enlaces = [...(document.querySelector('.filter-bar__container')?.querySelectorAll('a') || [])].map((a) => a.href);
  let lat = null;
  let lng = null;
  let nombre = '';
  const buscar = (o) => {
    if (!o || typeof o !== 'object') return;
    if (o.latitude != null && lat == null) { lat = parseFloat(o.latitude); lng = parseFloat(o.longitude); }
    if (o['@type'] === 'Restaurant' && o.name && !nombre) nombre = o.name;
    Object.values(o).forEach(buscar);
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { buscar(JSON.parse(s.textContent)); } catch (e) { /* JSON-LD roto */ }
  }
  // Fallback: mapa embebido de Google (q=lat,lng). No usar [data-lat]: en la ficha son tarjetas de OTROS restaurantes.
  // Se lee el src de los iframes (en innerHTML el & sale como &amp; y el patrón no casaba).
  if (lat == null) {
    const srcs = [...document.querySelectorAll('iframe[src*="google.com/maps"], iframe[data-src*="google.com/maps"]')]
      .map((f) => f.getAttribute('src') || f.getAttribute('data-src'));
    const m = srcs.join(' ').match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/)
      || document.documentElement.innerHTML.match(/google\.com\/maps\/embed[^"']*?(?:[?&]|&amp;)q=(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (m) { lat = parseFloat(m[1]); lng = parseFloat(m[2]); }
  }
  // Bloques: [dirección, "Cocina:", valor, "Precio:", valor, …] (formato 2026)
  // o el antiguo [dirección, "€€ · Cocina"]
  const textos = [...bloques].map((b) => b.innerText.replace(/\s+/g, ' ').trim());
  const valorDe = (etq) => { const i = textos.findIndex((t) => t.toLowerCase().startsWith(etq)); return i >= 0 ? textos[i + 1] || '' : ''; };
  let precio = valorDe('precio');
  let cocinaDetalle = valorDe('cocina');
  if (!precio && !cocinaDetalle && textos[1]?.includes('·')) {
    precio = textos[1].split('·')[0].trim();
    cocinaDetalle = textos[1].split('·').slice(1).join('·').trim();
  }
  return {
    nombre: nombre || document.querySelector('h1')?.innerText.trim() || '',
    direccion: textos[0] || '',
    precio,
    cocinaDetalle,
    descripcion: comp?.querySelector('.data-sheet__description')?.innerText.trim() || '',
    web: enlaces.find((h) => /^https?:/.test(h) && !/michelin/.test(h)) || '',
    telefono: enlaces.find((h) => h.startsWith('tel:'))?.replace('tel:', '') || '',
    // Formato 2026: dLayer['greenstar'] = 'True' en un script; antes, un bloque con clase .green
    estrellaVerde: !!document.querySelector('.restaurant-details__text-background.green, img[src*="gastronomie-durable"]')
      || [...document.scripts].some((s) => /dLayer\[['"]greenstar['"]\]\s*=\s*['"]true['"]/i.test(s.textContent)),
    lat,
    lng,
  };
}

const ficheroCache = (url) => path.join(CACHE, normUrl(url).replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '_') + '.json');

/** Visita una ficha con caché en disco (permite reanudar; --sin-cache para forzar) */
export async function ficha(page, url, { reintentos = 2, cache = true } = {}) {
  const f = ficheroCache(url);
  if (cache && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  for (let i = 0; i <= reintentos; i++) {
    try {
      const r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      // 202 = página de control anti-bots (Michelin limita tras muchas peticiones): no se insiste
      if (r?.status() === 202) { const e = new Error('bloqueado por Michelin (HTTP 202)'); e.bloqueado = true; throw e; }
      if (!r || r.status() >= 400) throw new Error(`HTTP ${r?.status()}`);
      const d = await page.evaluate(extraerFicha);
      // Una ficha sin dirección ni coordenadas no es válida: ni se devuelve ni se guarda en caché
      if (!d.direccion && d.lat == null) { const e = new Error('ficha vacía'); e.bloqueado = true; throw e; }
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(f, JSON.stringify(d));
      return d;
    } catch (e) {
      if (e.bloqueado || i === reintentos) { console.log(`🚫 ${url}: ${e.message}`); return null; }
      await new Promise((res) => setTimeout(res, 2000 * (i + 1)));
    }
  }
  return null;
}

/** Ejecuta fn(item, page) sobre items con n pestañas en paralelo */
export async function enParalelo(browser, items, n, fn) {
  let i = 0;
  let hechos = 0;
  const trabajador = async () => {
    const page = await nuevaPagina(browser);
    while (i < items.length) {
      const item = items[i++];
      await fn(item, page);
      if (++hechos % 25 === 0 || hechos === items.length) console.log(`   ${hechos}/${items.length}`);
    }
    await page.close();
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, trabajador));
}

/** Municipios de buscador.csv (filas "Municipio (Provincia)"; ojo: la cabecera tiene lat/lng cambiados) */
export function leerMunicipios() {
  const filas = csvAObjetos(fs.readFileSync(path.join(DIR, 'buscador.csv'), 'utf8'));
  return filas
    .filter((r) => !r.estrella && /\(.+\)\s*$/.test(r.nombre))
    .map((r) => {
      const [, nombre, provincia] = r.nombre.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
      // El CSV trae algún apóstrofo en Windows-1252 (\u0092): se cambia por el apóstrofo normal
      return { nombre: nombre.replace(/\u0092/g, "'"), provincia, lat: parseFloat(r.longitud), lng: parseFloat(r.latitud) };
    })
    .filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng));
}

/**
 * Calle de la dirección de la ficha: "Plaza Mayor 9, Ráfales, 44589, España" → "Plaza Mayor 9"
 * (formato de Michelin: calle…, municipio, CP, país). Sin CP, quita el municipio y el país si están.
 */
export function calleDeDireccion(dir = '', municipio = '') {
  const partes = String(dir).split(',').map((s) => s.trim()).filter(Boolean);
  if (/^espa(ñ|n)a$/i.test(partes[partes.length - 1] || '')) partes.pop();
  const iCP = partes.findIndex((p) => /^\d{5}$/.test(p));
  if (iCP >= 1) return partes.slice(0, iCP - 1).join(', ');
  const m = municipio.trim().toLowerCase();
  return partes.filter((p) => p.toLowerCase() !== m).join(', ');
}

/** Completa cp/municipio/provincia/ccaa a partir de la dirección (CP) y la ciudad de la tarjeta */
export function geolocalizar(r, municipios) {
  const cp = cpDeDireccion(r.direccion);
  let geo = provinciaDeCP(cp);
  if (!geo && r.lat != null) geo = provinciaMasCercana(r.lat, r.lng, municipios);
  const municipio = (r.ciudad || '').split(',')[0].trim() || geo?.municipio || '';
  return { ...r, cp, municipio, calle: calleDeDireccion(r.direccion, municipio), provincia: geo?.provincia || '', ccaa: geo?.ccaa || '' };
}

/** Distinción a partir de un texto ("Tres Estrellas MICHELIN", "Bib Gourmand", "Estrella Verde"…) */
export function distincionDeTexto(t = '') {
  t = t.toLowerCase();
  if (/bib/.test(t)) return 'b';
  if (/verde|green/.test(t)) return 'v';
  if (/\btres\b|\b3\b/.test(t)) return '3';
  if (/\bdos\b|\b2\b/.test(t)) return '2';
  if (/\buna\b|\b1\b|estrella/.test(t)) return '1';
  return '';
}

/** Artículo de la gala (se ejecuta en el navegador). Devuelve objetos planos (los nodos DOM se serializan vacíos). */
// Estructura (artículo 2026): h2 "Tres Estrellas MICHELIN" / "Dos…" / "Una…" → h3 de región (ESPAÑA, ANDORRA)
// → li "Municipio – <a>Restaurante</a> – <span style=background:red>NOVEDAD</span>".
// En 2025 la novedad iba en <b>. Se aceptan ambas.
export function extraerGala() {
  const items = [];
  let seccion = '';
  let region = '';
  const esDistincion = (t) => /^(tres|dos|una)\s+estrellas?|^bib\s+gourmand|^estrella\s+verde/i.test(t.trim());
  const nodos = document.querySelectorAll('.detail-page__content h2, .detail-page__content h3, .detail-page__content li');
  for (const n of nodos) {
    const t = n.innerText.trim();
    if (n.tagName === 'H2') { seccion = esDistincion(t) ? t : ''; region = ''; continue; }
    if (n.tagName === 'H3') { if (esDistincion(t)) { seccion = t; region = ''; } else region = t; continue; }
    if (!seccion || /andorra/i.test(region)) continue;
    const a = n.querySelector('a[href*="/restaurante/"]');
    if (!a) continue;
    const resto = t.replace(a.innerText, '');
    items.push({
      seccion,
      nombre: a.innerText.trim(),
      url: a.href,
      municipio: t.split(/\s[–-]\s/)[0].trim(),
      novedad: /novedad|\bnuevo\b|\bnew\b/i.test(resto) || !!n.querySelector('b, strong'),
    });
  }
  return items;
}


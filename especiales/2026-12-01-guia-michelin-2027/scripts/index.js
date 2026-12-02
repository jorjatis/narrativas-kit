/**
 * Scraper de la selección de la Guía Michelin en España → scripts/out/restaurantes.json (+ .csv)
 * Hace todo lo que antes necesitaba Apps Script: municipio, provincia y CCAA salen del código
 * postal de la ficha (fallback: municipio más cercano de buscador.csv).
 *
 *   node index.js                    selección completa, fichas de 1/2/3 estrellas y Bib
 *   node index.js --max-paginas 2    prueba corta
 *   node index.js --ver              con ventana de Chrome
 *   node index.js --pestanas 6       fichas en paralelo (por defecto 4)
 *   node index.js --sin-cache        vuelve a visitar fichas ya guardadas en .cache/
 *   node index.js --solo-listado     solo el listado (sin fichas) y lo cruza con el CSV del año anterior
 *
 * El listado se lee por distinción (/3-estrellas-michelin, /2-…, /1-estrella-michelin, /bib-gourmand).
 * NO se usa el listado general /restaurantes/page/N: su orden cambia entre páginas y se pierden y
 * repiten restaurantes (comprobado el 2026-12-01: faltaban Coque, Smoked Room, Aponiente…).
 */
import fs from 'fs';
import { aCSV, csvAObjetos } from './lib/csv.js';
import {
  args, DIR, OUT, NOMBRE_DISTINCION, escribir, abrirNavegador, nuevaPagina,
  extraerTarjetas, ficha, enParalelo, leerMunicipios, geolocalizar, normUrl,
} from './lib/michelin.js';
import path from 'path';

const BASE = 'https://guide.michelin.com/es/es/selection/spain/restaurantes';
export const FILTROS = [['3', '3-estrellas-michelin'], ['2', '2-estrellas-michelin'], ['1', '1-estrella-michelin'], ['b', 'bib-gourmand']];
const { flags } = args;
const maxPaginas = Number(flags['max-paginas']) || Infinity;
const pestanas = Number(flags.pestanas) || 4;

/**
 * Listado de una distinción. Ojo: aun filtrado, el orden de Michelin cambia entre páginas y en una
 * pasada se repiten restaurantes y se saltan otros (comprobado: 1★ daba 257 tarjetas pero 220 distintas).
 * Por eso se lee el total que anuncia la página ("1-48 de 257") y se repiten las páginas hasta tener
 * todos los restaurantes distintos (máximo 6 pasadas).
 */
async function listar(page, d, slug) {
  const unicos = new Map();
  let total = null;
  for (let pasada = 1; pasada <= 6; pasada++) {
    for (let n = 1; n <= maxPaginas; n++) {
      const url = `${BASE}/${slug}${n > 1 ? `/page/${n}` : ''}`;
      try {
        const r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        if (!r || r.status() >= 400) break; // 404 = no hay más páginas
        await page.waitForSelector('.restaurant__list-row', { timeout: 15000 }).catch(() => {});
        if (total == null) {
          const m = await page.evaluate(() => (document.body.innerText.match(/\d+\s*-\s*\d+\s+de\s+(\d+)/) || [])[1]);
          if (m) total = Number(m);
        }
        const items = await page.evaluate(extraerTarjetas);
        if (!items.length) break;
        // La distinción la marca el filtro de la URL (más fiable que contar iconos)
        items.forEach((t) => { if (!unicos.has(t.url)) unicos.set(t.url, { ...t, distincion: d }); });
      } catch (e) {
        console.log(`🚫 ${url}: ${e.message}`);
        break;
      }
    }
    if (total == null || unicos.size >= total || Number.isFinite(maxPaginas)) break;
    console.log(`   ${NOMBRE_DISTINCION[d]}: ${unicos.size} de ${total} tras la pasada ${pasada}; repitiendo…`);
    await new Promise((res) => setTimeout(res, 1500));
  }
  const completo = total == null || unicos.size >= total;
  console.log(`📄 ${NOMBRE_DISTINCION[d]}: ${unicos.size}${total ? ` de ${total}` : ''}${completo ? '' : ' ⚠️ INCOMPLETO'}`);
  return [...unicos.values()].map((t) => ({ ...t, listadoCompleto: completo }));
}

/** Cruza el listado actual con el CSV del año anterior (para explicar diferencias de totales) */
function compararConCSV(todos) {
  const D = { 'Tres Estrellas': '3', 'Dos Estrellas': '2', 'Una Estrella': '1', 'Bib Gourmand': 'b' };
  const csv = csvAObjetos(fs.readFileSync(path.join(DIR, 'test_articulo_michelin.csv'), 'utf8'))
    .map((r) => ({ url: normUrl(r.url), nombre: r.nombre, municipio: r.ciudad_2, d: D[r.estrellas] }));
  const web = new Map(todos.map((t) => [normUrl(t.url), t]));
  const ant = new Map(csv.map((c) => [c.url, c]));
  const res = {
    yaNoEstan: csv.filter((c) => !web.has(c.url)).map((c) => ({ nombre: c.nombre, municipio: c.municipio, tenia: NOMBRE_DISTINCION[c.d], url: c.url })),
    cambian: csv.filter((c) => web.has(c.url) && web.get(c.url).distincion !== c.d)
      .map((c) => ({ nombre: c.nombre, municipio: c.municipio, de: NOMBRE_DISTINCION[c.d], a: NOMBRE_DISTINCION[web.get(c.url).distincion] })),
    nuevos: todos.filter((t) => !ant.has(normUrl(t.url))).map((t) => ({ nombre: t.nombre, municipio: t.ciudad, distincion: NOMBRE_DISTINCION[t.distincion], url: t.url })),
  };
  escribir(path.join(OUT, 'comparacion-csv.json'), res);
  console.log(`\n🔎 Frente al CSV del año anterior: ${res.yaNoEstan.length} ya no están · ${res.cambian.length} cambian de distinción · ${res.nuevos.length} nuevos (o con URL distinta)`);
  return res;
}

async function main() {
  const browser = await abrirNavegador({ ver: !!flags.ver });
  const page = await nuevaPagina(browser);

  // === 1. Listado por distinción ===
  const tarjetas = [];
  for (const [d, slug] of FILTROS) tarjetas.push(...await listar(page, d, slug));
  await page.close();

  // Sin duplicados; si alguno saliera en dos filtros, se queda la distinción más alta (van en orden 3→Bib)
  const porUrl = new Map();
  for (const t of tarjetas) if (!porUrl.has(t.url)) porUrl.set(t.url, t);
  const aVisitar = [...porUrl.values()];
  escribir(path.join(OUT, 'listado.json'), aVisitar);
  compararConCSV(aVisitar);
  if (flags['solo-listado']) { await browser.close(); return; }
  console.log(`\n🔍 ${aVisitar.length} fichas por visitar`);

  // === 2. Fichas ===
  const municipios = leerMunicipios();
  const resultado = [];
  await enParalelo(browser, aVisitar, pestanas, async (t, p) => {
    const d = await ficha(p, t.url, { cache: !flags['sin-cache'] });
    if (!d) return;
    resultado.push(geolocalizar({
      id: t.id,
      url: t.url,
      nombre: t.nombre || d.nombre,
      distincion: t.distincion,
      estrellaVerde: t.estrellaVerde || d.estrellaVerde,
      lat: t.lat ?? d.lat,
      lng: t.lng ?? d.lng,
      ciudad: t.ciudad,
      direccion: d.direccion,
      ca: t.ca,
      precio: t.precio || d.precio,
      cocina: t.cocina,
      cocinaDetalle: d.cocinaDetalle,
      hotel: t.hotel,
      nuevo: t.nuevo,
      descripcion: d.descripcion,
      web: d.web,
      telefono: d.telefono,
    }, municipios));
  });
  await browser.close();

  // Mismo orden que la guía
  const orden = new Map(aVisitar.map((t, i) => [t.url, i]));
  resultado.sort((a, b) => orden.get(a.url) - orden.get(b.url));

  escribir(path.join(OUT, 'restaurantes.json'), resultado);
  escribir(path.join(OUT, 'restaurantes.csv'), aCSV(resultado));

  // === Resumen ===
  const cuenta = {};
  resultado.forEach((r) => { cuenta[r.distincion] = (cuenta[r.distincion] || 0) + 1; });
  console.log('\n📊 Resumen');
  Object.entries(NOMBRE_DISTINCION).forEach(([k, v]) => cuenta[k] && console.log(`   ${v}: ${cuenta[k]}`));
  const sinCoords = resultado.filter((r) => r.lat == null);
  const sinProv = resultado.filter((r) => !r.provincia);
  if (sinCoords.length) console.log(`⚠️ Sin coordenadas: ${sinCoords.map((r) => r.nombre).join(', ')}`);
  if (sinProv.length) console.log(`⚠️ Sin provincia: ${sinProv.map((r) => r.nombre).join(', ')}`);
  console.log(`   Fallidas: ${aVisitar.length - resultado.length}`);
  console.log('✅ Proceso completado. Siguiente: node build-data.js');
}

main();

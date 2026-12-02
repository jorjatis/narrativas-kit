/**
 * Genera los datos del mapa en assets/data/:
 *   restaurantes.json  ← out/restaurantes.json (index.js) + out/gala.json (index_gala2026.js, si existe)
 *   municipios.json    ← municipios de buscador.csv + encuadre de cada provincia
 *
 *   node build-data.js                 lo normal (después de index.js y/o index_gala2026.js)
 *   node build-data.js --desde-csv     base = test_articulo_michelin.csv (datos de la guía 2026)
 *   node build-data.js --sin-gala      ignora out/gala.json
 *   node build-data.js --no-quitar     no quita las estrellas que no aparecen en la gala
 *   node build-data.js --desde-csv --novedades-csv   (solo pruebas) usa la columna novedad del CSV
 *   node build-data.js --bib-del-listado   actualiza los Bib con out/listado.json (index.js --solo-listado)
 */
import fs from 'fs';
import path from 'path';
import { csvAObjetos } from './lib/csv.js';
import {
  args, DIR, OUT, EN_MAPA, NOMBRE_DISTINCION, normUrl, escribir, leerMunicipios, geolocalizar,
  abrirNavegador, enParalelo, ficha,
} from './lib/michelin.js';

const { flags } = args;
const DATA = path.join(DIR, '..', 'assets', 'data');
const municipios = leerMunicipios();

// ---------- Base ----------
const DIST_CSV = { 'Tres Estrellas': '3', 'Dos Estrellas': '2', 'Una Estrella': '1', 'Bib Gourmand': 'b' };

function baseDesdeCSV() {
  const filas = csvAObjetos(fs.readFileSync(path.join(DIR, 'test_articulo_michelin.csv'), 'utf8'));
  return filas.map((r) => geolocalizar({
    id: r.id.replace(/^id_/, ''),
    url: r.url,
    nombre: r.nombre,
    distincion: DIST_CSV[r.estrellas] || 's',
    estrellaVerde: !!r.estrellaVerde,
    lat: parseFloat(r['coordenadas/0']),
    lng: parseFloat(r['coordenadas/1']),
    ciudad: r.ciudad,
    direccion: r.localizacionDetalle,
    precio: r.precio,
    cocina: r.tipo_cocina,
    novedad: flags['novedades-csv'] ? r.novedad === 'si' : false,
  }, municipios));
}

function baseDesdeScrape() {
  const f = path.join(OUT, 'restaurantes.json');
  if (!fs.existsSync(f)) {
    console.log('🚫 No existe out/restaurantes.json. Ejecuta antes node index.js (o usa --desde-csv).');
    process.exit(1);
  }
  // Novedad = etiqueta "Nuevo" de la web de Michelin (la gala, si la hay, la completa después)
  return JSON.parse(fs.readFileSync(f, 'utf8')).map((r) => ({ ...r, novedad: !!r.nuevo }));
}

let restaurantes = (flags['desde-csv'] ? baseDesdeCSV() : baseDesdeScrape()).filter((r) => EN_MAPA.includes(r.distincion));
console.log(`📥 Base: ${restaurantes.length} restaurantes (${flags['desde-csv'] ? 'CSV' : 'scrape'})`);

// ---------- Gala ----------
const fGala = path.join(OUT, 'gala.json');
// URLs del artículo de la gala que apuntan a un restaurante renombrado → su URL actual en la guía.
// El Poblet (València) es ahora Flores Raras: mismo sitio (Calle de Correos 8), mismo 2★.
const URL_RENOMBRADOS = {
  'https://guide.michelin.com/es/es/comunidad-valenciana/valencia/restaurante/el-poblet':
    'https://guide.michelin.com/es/es/comunidad-valenciana/valencia/restaurante/flores-raras',
};
let hayGala = false;
// Lo que cambia con la gala, para el informe de verificación (out/informe.html)
const registro = { gala: null, cambios: [], perdidas: [], nuevos: [], sinDatos: [], mantienen: [], aproximados: [] };
const resumen = (r) => ({ nombre: r.nombre, municipio: r.municipio, provincia: r.provincia, url: r.url });

if (!flags['sin-gala'] && fs.existsSync(fGala)) {
  const gala = JSON.parse(fs.readFileSync(fGala, 'utf8'));
  hayGala = true;
  registro.gala = { url: gala.url, fecha: gala.fecha };
  console.log(`🎉 Gala: ${gala.items.length} entradas (${gala.url})`);
  const porUrl = new Map(restaurantes.map((r) => [normUrl(r.url), r]));
  const enGala = new Set();
  const nuevos = [];
  const cambios = [];

  for (const it of gala.items) {
    const k = URL_RENOMBRADOS[normUrl(it.url)] || normUrl(it.url);
    const r = porUrl.get(k);
    if (it.distincion === 'v') { if (r) r.estrellaVerde = true; continue; }
    enGala.add(k);
    if (r) {
      if (r.distincion !== it.distincion) {
        cambios.push(`${r.nombre}: ${NOMBRE_DISTINCION[r.distincion]} → ${NOMBRE_DISTINCION[it.distincion]}`);
        registro.cambios.push({ ...resumen(r), de: r.distincion, a: it.distincion });
      } else {
        registro.mantienen.push({ ...resumen(r), d: r.distincion });
      }
      r.distincion = it.distincion;
      r.novedad = r.novedad || it.novedad;
    } else {
      nuevos.push(it);
    }
  }

  // Estrellas que ya no están en la gala (solo para las categorías que el artículo lista)
  const categoriasGala = new Set(gala.items.map((i) => i.distincion));
  const perdidas = restaurantes.filter((r) => categoriasGala.has(r.distincion) && ['3', '2', '1'].includes(r.distincion) && !enGala.has(normUrl(r.url)));
  registro.perdidas = perdidas.map((r) => ({ ...resumen(r), de: r.distincion, quitado: !flags['no-quitar'] }));
  if (perdidas.length) {
    console.log(`⚠️ ${perdidas.length} con estrella que no aparecen en la gala${flags['no-quitar'] ? ' (se mantienen por --no-quitar)' : ' (se quitan)'}:`);
    perdidas.forEach((r) => console.log(`   - ${r.nombre} (${NOMBRE_DISTINCION[r.distincion]}, ${r.municipio})`));
    if (!flags['no-quitar']) {
      const fuera = new Set(perdidas);
      restaurantes = restaurantes.filter((r) => !fuera.has(r));
    }
  }
  if (cambios.length) { console.log(`🔁 Cambian de distinción (${cambios.length}):`); cambios.forEach((c) => console.log(`   - ${c}`)); }

  // Restaurantes de la gala que no estaban en la base: se visita su ficha.
  // Si Michelin bloquea (HTTP 202 / ficha vacía) se deja de insistir y se usa el centro del municipio
  // que trae el artículo (ubicación aproximada, marcada en el informe). Al volver a ejecutar build-data
  // más tarde, las fichas que ya carguen sustituyen la ubicación aproximada.
  if (nuevos.length) {
    console.log(`🆕 ${nuevos.length} restaurantes nuevos en la guía: visitando fichas…`);
    const clave = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const buscarMunicipio = (nombre = '') => {
      // Localidades del artículo que no son municipio (o con errata) → municipio al que pertenecen
      const ALIAS = {
        canyamel: 'capdepera',
        costacalma: 'pajara',
        sagaro: 'castelldaroplatjadaroisagaro',
        santaeularariadesriu: 'santaeulariadesriu',
        ventasdearmentia: 'condadodetrevino', // enclave de Burgos dentro de Álava (CP 09215)
      };
      const k = ALIAS[clave(nombre)] || clave(nombre);
      if (!k) return null;
      const variantes = (m) => m.nombre.split('/').map(clave);
      return municipios.find((m) => variantes(m).includes(k))
        || municipios.find((m) => variantes(m).some((v) => v.startsWith(k) || k.startsWith(v)));
    };
    let bloqueos = 0;
    const browser = await abrirNavegador({ ver: !!flags.ver });
    await enParalelo(browser, nuevos, 2, async (it, page) => {
      const d = bloqueos >= 3 ? null : await ficha(page, it.url);
      if (!d || d.lat == null) {
        if (!d) bloqueos++;
        const m = buscarMunicipio(it.municipio);
        if (m) {
          registro.aproximados.push({ nombre: it.nombre, municipio: it.municipio || '', url: it.url, a: it.distincion });
          restaurantes.push(geolocalizar({
            id: (it.url.match(/(\d+)$/) || [])[1] || normUrl(it.url),
            url: it.url,
            nombre: it.nombre,
            distincion: it.distincion,
            lat: m.lat,
            lng: m.lng,
            ciudad: m.nombre.split('/')[0],
            direccion: '',
            novedad: true,
            aprox: true,
          }, municipios));
          return;
        }
        console.log(`   🚫 Sin datos ni municipio reconocible: ${it.nombre} (${it.municipio}) → añadir a mano`);
        registro.sinDatos.push({ nombre: it.nombre, municipio: it.municipio || '', url: it.url, a: it.distincion });
        return;
      }
      registro.nuevos.push({ nombre: it.nombre || d.nombre, url: it.url, a: it.distincion });
      const partes = d.direccion.split(',').map((s) => s.trim());
      const iCP = partes.findIndex((s) => /^\d{5}$/.test(s));
      restaurantes.push(geolocalizar({
        id: (it.url.match(/(\d+)$/) || [])[1] || normUrl(it.url),
        url: it.url,
        nombre: it.nombre || d.nombre,
        distincion: it.distincion,
        estrellaVerde: d.estrellaVerde,
        lat: d.lat,
        lng: d.lng,
        ciudad: iCP > 0 ? partes[iCP - 1] : '',
        direccion: d.direccion,
        precio: d.precio,
        cocina: d.cocinaDetalle.split(',')[0]?.trim() || '',
        novedad: true,
      }, municipios));
    });
    await browser.close();
  }
}

// ---------- Ubicaciones puestas a mano ----------
// scripts/fuentes/manuales.csv: nombre, municipio, distincion, calle, cp, lat, lng, cocina, precio, url.
// Las filas con lat y lng sustituyen la ubicación (y la dirección) del restaurante con esa URL.
const fManuales = path.join(DIR, 'fuentes', 'manuales.csv');
registro.manuales = [];
if (fs.existsSync(fManuales)) {
  const porUrl = new Map(restaurantes.map((r) => [normUrl(r.url), r]));
  for (const m of csvAObjetos(fs.readFileSync(fManuales, 'utf8'))) {
    const lat = parseFloat(String(m.lat).replace(',', '.'));
    const lng = parseFloat(String(m.lng).replace(',', '.'));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const r = porUrl.get(normUrl(m.url));
    if (!r) { console.log(`⚠️ manuales.csv: no encuentro ${m.nombre} (${m.url})`); continue; }
    const cp = String(m.cp || '').trim();
    const muni = (m.municipio || r.municipio || '').trim();
    Object.assign(r, geolocalizar({
      ...r,
      lat,
      lng,
      ciudad: muni,
      direccion: [m.calle, muni, cp, 'España'].map((s) => String(s || '').trim()).filter(Boolean).join(', '),
      cocina: (m.cocina || '').trim() || r.cocina,
      precio: (m.precio || '').trim() || r.precio,
    }, municipios), { aprox: false });
    registro.manuales.push({ nombre: r.nombre, municipio: r.municipio, url: r.url });
  }
  if (registro.manuales.length) {
    const hechos = new Set(registro.manuales.map((x) => normUrl(x.url)));
    registro.aproximados = registro.aproximados.filter((x) => !hechos.has(normUrl(x.url)));
    console.log(`📍 Ubicaciones a mano (manuales.csv): ${registro.manuales.length}`);
  }
}

// ---------- Bib Gourmand desde el listado (--bib-del-listado) ----------
// El artículo de la gala no trae los Bib. Cuando la web de Michelin ya está actualizada,
// `node index.js --solo-listado` deja out/listado.json (no pide fichas): de ahí salen los Bib que
// entran (con las coordenadas, municipio, cocina y precio de su tarjeta; sin calle) y los que salen.
// Las estrellas solo se cruzan con el listado para avisar de diferencias, no se cambian.
registro.bibEntran = [];
registro.bibSalen = [];
registro.difEstrellas = [];
const fListado = path.join(OUT, 'listado.json');
if (flags['bib-del-listado'] && fs.existsSync(fListado)) {
  const listado = JSON.parse(fs.readFileSync(fListado, 'utf8'));
  const enListado = new Map(listado.map((t) => [normUrl(t.url), t]));
  const enDatos = new Map(restaurantes.map((r) => [normUrl(r.url), r]));

  // Bib que salen: los tenemos como Bib y el listado ya no los trae como Bib
  const salen = restaurantes.filter((r) => r.distincion === 'b' && enListado.get(normUrl(r.url))?.distincion !== 'b');
  registro.bibSalen = salen.map((r) => ({ ...resumen(r), ahora: enListado.get(normUrl(r.url))?.distincion || '' }));
  const fuera = new Set(salen);
  restaurantes = restaurantes.filter((r) => !fuera.has(r));

  // Bib que entran: el listado los trae como Bib y no los tenemos
  for (const t of listado.filter((x) => x.distincion === 'b' && !enDatos.has(normUrl(x.url)))) {
    if (t.lat == null || t.lng == null) { registro.sinDatos.push({ nombre: t.nombre, municipio: t.ciudad, url: t.url, a: 'b' }); continue; }
    const r = geolocalizar({
      id: t.id || normUrl(t.url),
      url: t.url,
      nombre: t.nombre,
      distincion: 'b',
      lat: t.lat,
      lng: t.lng,
      ciudad: t.ciudad,
      direccion: '',
      precio: t.precio,
      cocina: t.cocina,
      novedad: true,
    }, municipios);
    restaurantes.push(r);
    registro.bibEntran.push(resumen(r));
  }

  // Estrellas: solo aviso si el listado y nuestros datos no coinciden (y solo si el listado está completo)
  const completo = listado.every((t) => t.listadoCompleto !== false);
  if (!completo) console.log('⚠️ out/listado.json incompleto: no se cruzan las estrellas (repite index.js --solo-listado)');
  for (const r of restaurantes.filter((x) => completo && ['3', '2', '1'].includes(x.distincion))) {
    const t = enListado.get(normUrl(r.url));
    if (!t) registro.difEstrellas.push({ ...resumen(r), nota: `${NOMBRE_DISTINCION[r.distincion]} en el mapa, no está en el listado de Michelin` });
    else if (t.distincion !== r.distincion) registro.difEstrellas.push({ ...resumen(r), nota: `${NOMBRE_DISTINCION[r.distincion]} en el mapa, ${NOMBRE_DISTINCION[t.distincion]} en Michelin` });
  }
  for (const t of listado.filter((x) => completo && ['3', '2', '1'].includes(x.distincion) && !enDatos.has(normUrl(x.url)))) {
    registro.difEstrellas.push({ nombre: t.nombre, municipio: (t.ciudad || '').split(',')[0], url: t.url, nota: `${NOMBRE_DISTINCION[t.distincion]} en Michelin, no está en el mapa` });
  }
  console.log(`🍽️  Bib desde el listado: entran ${registro.bibEntran.length} · salen ${registro.bibSalen.length}`);
  if (registro.difEstrellas.length) {
    console.log(`⚠️ Estrellas que no cuadran con el listado (${registro.difEstrellas.length}):`);
    registro.difEstrellas.forEach((x) => console.log(`   - ${x.nombre} (${x.municipio}): ${x.nota}`));
  }
}

// ---------- Validación ----------
const cuenta = {};
restaurantes.forEach((r) => { cuenta[r.distincion] = (cuenta[r.distincion] || 0) + 1; });
const sinCoords = restaurantes.filter((r) => !Number.isFinite(r.lat) || !Number.isFinite(r.lng));
const sinProv = restaurantes.filter((r) => !r.provincia);
const canarias = restaurantes.filter((r) => r.ccaa === 'Canarias');
const novedades = restaurantes.filter((r) => r.novedad);

console.log('\n📊 Mapa');
EN_MAPA.forEach((k) => console.log(`   ${NOMBRE_DISTINCION[k]}: ${cuenta[k] || 0}`));
console.log(`   Novedades: ${novedades.length} · Canarias: ${canarias.length} · Estrella verde: ${restaurantes.filter((r) => r.estrellaVerde).length}`);
if (sinCoords.length) console.log(`⚠️ Sin coordenadas (no salen en el mapa): ${sinCoords.map((r) => r.nombre).join(', ')}`);
if (sinProv.length) console.log(`⚠️ Sin provincia: ${sinProv.map((r) => r.nombre).join(', ')}`);

// ---------- Salida compacta para el mapa ----------
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const ORDEN = { 3: 0, 2: 1, 1: 2, b: 3 };
const datosMapa = {
  actualizado: new Date().toISOString(),
  hayNovedades: hayGala || !!flags['novedades-csv'] || restaurantes.some((r) => r.novedad),
  restaurantes: restaurantes
    .filter((r) => !sinCoords.includes(r))
    .sort((a, b) => ORDEN[a.distincion] - ORDEN[b.distincion] || a.nombre.localeCompare(b.nombre, 'es'))
    .map((r) => ({
      id: String(r.id),
      n: r.nombre,
      d: r.distincion,
      lat: r5(r.lat),
      lng: r5(r.lng),
      m: r.municipio,
      p: r.provincia,
      c: r.cocina || '',
      pr: r.precio || '',
      ...(r.calle ? { dir: r.calle } : {}),
      ...(r.cp ? { cp: r.cp } : {}),
      u: r.url,
      ...(r.novedad ? { nv: 1 } : {}),
      ...(r.aprox ? { ap: 1 } : {}),
      ...(r.estrellaVerde ? { v: 1 } : {}),
    })),
};
escribir(path.join(DATA, 'restaurantes.json'), JSON.stringify(datosMapa));

// Municipios: [nombre, índice de provincia, lat, lng]; provincias: [nombre, oeste, sur, este, norte]
const provs = [...new Set(municipios.map((m) => m.provincia))].sort((a, b) => a.localeCompare(b, 'es'));
const iProv = new Map(provs.map((p, i) => [p, i]));
const bbox = provs.map((p) => {
  const ms = municipios.filter((m) => m.provincia === p);
  return [p, r5(Math.min(...ms.map((m) => m.lng))), r5(Math.min(...ms.map((m) => m.lat))), r5(Math.max(...ms.map((m) => m.lng))), r5(Math.max(...ms.map((m) => m.lat)))];
});
escribir(path.join(DATA, 'municipios.json'), JSON.stringify({
  provincias: bbox,
  municipios: municipios.map((m) => [m.nombre, iProv.get(m.provincia), r5(m.lat), r5(m.lng)]),
}));
console.log(`   Municipios: ${municipios.length} · Provincias: ${provs.length}`);
console.log('✅ Datos listos en assets/data/');

// Informe para verificar a mano: out/informe.html
escribir(path.join(OUT, 'registro.json'), registro);
const { generarInforme } = await import('./informe.js');
generarInforme();

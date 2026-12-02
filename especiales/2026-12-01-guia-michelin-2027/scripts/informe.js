/**
 * Informe para verificar los datos a mano → scripts/out/informe.html (+ informe.csv para Excel)
 * Lee lo mismo que pinta el mapa (assets/data/restaurantes.json) y, si hay gala, out/registro.json
 * (cambios de categoría, estrellas perdidas, nuevos). build-data.js lo genera solo al terminar.
 *
 *   node informe.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { aCSV, csvAObjetos } from './lib/csv.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));

// Igual que urlGoogleMaps de js/modules/logica.js (copiada para no importar el JS del mapa desde Node)
const urlGoogleMaps = (r) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([r.n, r.dir, [r.cp, r.m].filter(Boolean).join(' '), r.p].filter(Boolean).join(', '))}`;
const OUT = path.join(DIR, 'out');
const DATA = path.join(DIR, '..', 'assets', 'data', 'restaurantes.json');
// Novedades del año pasado (guía 2026): columna "novedad" del CSV enriquecido a mano (incluye los Bib nuevos)
const CSV_ANTERIOR = path.join(DIR, 'test_articulo_michelin.csv');
const normUrl = (u = '') => u.trim().replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();

function novedadesAnteriores(rs) {
  if (!fs.existsSync(CSV_ANTERIOR)) return [];
  const urls = new Set(csvAObjetos(fs.readFileSync(CSV_ANTERIOR, 'utf8')).filter((r) => r.novedad === 'si').map((r) => normUrl(r.url)));
  return rs.filter((r) => urls.has(normUrl(r.u)));
}

const NOMBRE = { 3: 'Tres Estrellas', 2: 'Dos Estrellas', 1: 'Una Estrella', b: 'Bib Gourmand' };
const ICONO = { 3: '★★★', 2: '★★', 1: '★', b: 'Bib' };
const COLOR = { 3: '#fc3636', 2: '#fd8686', 1: '#f7b5b5', b: '#66baff' }; // paleta del mapa (1★ algo más oscura para que se lea)

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ordenar = (a, b) => a.m.localeCompare(b.m, 'es') || a.n.localeCompare(b.n, 'es');
const enlace = (url, texto) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(texto)}</a>` : esc(texto));

function fila(r, i, { conDistincion = false } = {}) {
  return `<tr data-q="${esc(`${r.n} ${r.m} ${r.p} ${r.dir || ''} ${r.c}`.toLowerCase())}">
    <td class="n">${i + 1}</td>
    ${conDistincion ? `<td><span class="d" style="--c:${COLOR[r.d]}">${ICONO[r.d]}</span></td>` : ''}
    <td class="nom">${enlace(r.u, r.n)}${r.nv ? ' <span class="tag">Novedad</span>' : ''}${r.v ? ' <span class="tag v">Verde</span>' : ''}</td>
    <td>${esc(r.m)}</td>
    <td>${esc(r.p)}</td>
    <td>${enlace(urlGoogleMaps(r), [r.dir, [r.cp, r.m].filter(Boolean).join(' ')].filter(Boolean).join(', ') || '—')}</td>
    <td>${esc(r.c)}</td>
    <td>${esc(r.pr)}</td>
  </tr>`;
}

function tabla(id, titulo, lista, { conDistincion = false, color = '#202020', vacio = 'Ninguno.' } = {}) {
  const cab = `<tr><th>#</th>${conDistincion ? '<th>Distinción</th>' : ''}<th>Restaurante</th><th>Municipio</th><th>Provincia</th><th>Dirección (Google Maps)</th><th>Cocina</th><th>Precio</th></tr>`;
  return `<section id="${id}">
    <h2 style="--c:${color}">${esc(titulo)} <span class="cnt">${lista.length}</span></h2>
    ${lista.length ? `<table><thead>${cab}</thead><tbody>${lista.map((r, i) => fila(r, i, { conDistincion })).join('')}</tbody></table>` : `<p class="vacio">${esc(vacio)}</p>`}
  </section>`;
}

function listaSimple(id, titulo, items, texto, { color = '#202020', vacio = 'Ninguno.' } = {}) {
  return `<section id="${id}">
    <h2 style="--c:${color}">${esc(titulo)} <span class="cnt">${items.length}</span></h2>
    ${items.length ? `<ul class="simple">${items.map((x) => `<li>${texto(x)}</li>`).join('')}</ul>` : `<p class="vacio">${esc(vacio)}</p>`}
  </section>`;
}

export function generarInforme() {
  const datos = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const rs = datos.restaurantes;
  const fReg = path.join(OUT, 'registro.json');
  const reg = fs.existsSync(fReg) ? JSON.parse(fs.readFileSync(fReg, 'utf8')) : { gala: null, cambios: [], perdidas: [], nuevos: [], sinDatos: [] };

  const por = (d) => rs.filter((r) => r.d === d).sort(ordenar);
  const anteriores = novedadesAnteriores(rs).sort((a, b) => ['3', '2', '1', 'b'].indexOf(a.d) - ['3', '2', '1', 'b'].indexOf(b.d) || ordenar(a, b));
  const novedades = rs.filter((r) => r.nv).sort((a, b) => ['3', '2', '1', 'b'].indexOf(a.d) - ['3', '2', '1', 'b'].indexOf(b.d) || ordenar(a, b));
  const avisos = [
    ...rs.filter((r) => !r.dir).map((r) => `${esc(r.n)}: sin calle`),
    ...rs.filter((r) => !r.p).map((r) => `${esc(r.n)}: sin provincia`),
    ...rs.filter((r) => !r.m).map((r) => `${esc(r.n)}: sin municipio`),
  ];

  const resumen = ['3', '2', '1', 'b'].map((d) => `<a class="caja" href="#d${d}" style="--c:${COLOR[d]}"><b>${por(d).length}</b><span>${NOMBRE[d]}</span></a>`).join('')
    + `<a class="caja" href="#novedades" style="--c:#ffd030"><b>${reg.gala || novedades.length ? novedades.length : '—'}</b><span>Novedades</span></a>`
    + `<a class="caja" href="#anteriores" style="--c:#6b6b6b"><b>${anteriores.length}</b><span>Novedades año anterior</span></a>`;

  const nombreD = (d) => NOMBRE[d] || d;
  // Sin gala, las novedades pueden venir de la etiqueta "Nuevo" de la web de Michelin
  const mantienen = reg.mantienen || [];
  const aproximados = reg.aproximados || [];
  // Nuevos con ubicación puesta a mano (manuales.csv): la distinción se toma de los datos del mapa
  const porU = new Map(rs.map((r) => [r.u, r]));
  const aMano = (reg.manuales || []).map((x) => ({ ...x, a: porU.get(x.url)?.d })).filter((x) => x.a);
  const entran = (reg.nuevos || []).length + aproximados.length + (reg.sinDatos || []).length + aMano.length;
  // "Se mantienen": agrupados por distinción, en línea (son muchos)
  const secMantienen = () => {
    const grupos = ['3', '2', '1'].map((d) => [d, mantienen.filter((x) => x.d === d).sort((a, b) => a.municipio.localeCompare(b.municipio, 'es') || a.nombre.localeCompare(b.nombre, 'es'))]);
    return `<section id="mantienen"><h2 style="--c:#6b6b6b">Se mantienen <span class="cnt">${mantienen.length}</span></h2>
      ${grupos.filter(([, l]) => l.length).map(([d, l]) => `<p class="linea"><b style="color:${COLOR[d]}">${NOMBRE[d]} (${l.length}):</b> ${l.map((x) => `${enlace(x.url, x.nombre)} <span class="muni">(${esc(x.municipio)})</span>`).join(', ')}</p>`).join('')}
    </section>`;
  };
  const resumenGala = reg.gala ? `<section id="balance"><h2 style="--c:#0e3a6f">Balance de la gala</h2>
    <ul class="simple">
      <li><b>Entran:</b> ${entran} (nuevos en la guía con estrella)</li>
      <li><b>Salen:</b> ${(reg.perdidas || []).length} (pierden la estrella)</li>
      <li><b>Cambian de categoría:</b> ${(reg.cambios || []).length}</li>
      <li><b>Se mantienen:</b> ${mantienen.length}</li>
      <li><b>Novedades (estrellas y Bib nuevos):</b> ${novedades.length}</li>
      ${(reg.bibEntran || []).length || (reg.bibSalen || []).length ? `<li><b>Bib Gourmand:</b> entran ${(reg.bibEntran || []).length} · salen ${(reg.bibSalen || []).length} (según el listado de la web de Michelin)</li>` : ''}
      ${aproximados.length ? `<li><b>Con ubicación aproximada:</b> ${aproximados.length} (Michelin bloqueó la lectura de su ficha; están en el centro de su municipio)</li>` : ''}
    </ul></section>` : '';

  const secGala = reg.gala || novedades.length
    ? [
      resumenGala,
      tabla('novedades', 'Novedades', novedades, { conDistincion: true, color: '#ffd030' }),
      listaSimple('cambios', 'Cambian de categoría', reg.cambios, (x) => `${enlace(x.url, x.nombre)} · ${esc(x.municipio)} — ${nombreD(x.de)} → <b>${nombreD(x.a)}</b>`),
      listaSimple('nuevos', 'Entran: nuevos en la guía (ficha leída)', reg.nuevos, (x) => `${enlace(x.url, x.nombre)} — ${nombreD(x.a)}`),
      aMano.length ? listaSimple('amano', 'Entran: nuevos en la guía (ubicación puesta a mano)', aMano, (x) => `${enlace(x.url, x.nombre)} · ${esc(x.municipio)} — ${nombreD(x.a)}`) : '',
      listaSimple('aproximados', 'Entran con ubicación aproximada (centro del municipio): revisar', aproximados, (x) => `${enlace(x.url, x.nombre)} · ${esc(x.municipio)} — ${nombreD(x.a)}`, { color: '#e08a00' }),
      listaSimple('sindatos', 'Entran SIN datos: hay que añadirlos a mano', reg.sinDatos, (x) => `${enlace(x.url, x.nombre)} · ${esc(x.municipio)} — ${nombreD(x.a)}`, { color: '#cb0028' }),
      listaSimple('perdidas', 'Salen: pierden la estrella', reg.perdidas, (x) => `${enlace(x.url, x.nombre)} · ${esc(x.municipio)} — tenía ${nombreD(x.de)}${x.quitado ? '' : ' (se mantiene en el mapa por --no-quitar)'}`),
      mantienen.length ? secMantienen() : '',
      (reg.bibEntran || []).length ? listaSimple('bibentran', 'Bib Gourmand: entran', [...reg.bibEntran].sort((a, b) => a.municipio.localeCompare(b.municipio, 'es')), (x) => `${enlace(x.url, x.nombre)} · ${esc(x.municipio)}`, { color: COLOR.b }) : '',
      (reg.bibSalen || []).length ? listaSimple('bibsalen', 'Bib Gourmand: salen', [...reg.bibSalen].sort((a, b) => a.municipio.localeCompare(b.municipio, 'es')), (x) => `${enlace(x.url, x.nombre)} · ${esc(x.municipio)}${x.ahora && x.ahora !== 's' ? ` — ahora ${nombreD(x.ahora)}` : ''}`, { color: COLOR.b }) : '',
    ].join('')
    : `<section id="novedades"><h2 style="--c:#cb0028">Novedades</h2><p class="vacio">Pendiente de la gala: se rellena al ejecutar <code>node index_gala2026.js &lt;url&gt;</code> y <code>node build-data.js</code>.</p></section>`;

  const fecha = new Date(datos.actualizado).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' });
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Informe Guía Michelin — verificación</title>
<style>
  :root { --tinta: #202020; --gris: #6b6b6b; --linea: #e3e7ee; --fondo: #f6f7f9; --cab: 200px; }
  /* La cabecera es fija: al saltar a una sección se deja su altura de margen (--cab la mide el JS) */
  section { scroll-margin-top: calc(var(--cab) + 8px); }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--tinta); background: #fff; }
  header { position: sticky; top: 0; z-index: 2; padding: 16px 24px 12px; background: #fff; border-bottom: 1px solid var(--linea); }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .meta { margin: 0 0 12px; color: var(--gris); font-size: 13px; }
  .resumen { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .caja { display: flex; flex-direction: column; min-width: 120px; padding: 8px 12px; border: 1px solid var(--linea); border-left: 4px solid var(--c); border-radius: 4px; color: inherit; text-decoration: none; }
  .caja b { font-size: 22px; font-variant-numeric: tabular-nums; }
  .caja span { color: var(--gris); font-size: 12px; }
  input { width: min(420px, 100%); padding: 8px 10px; border: 1px solid #cfd8e2; border-radius: 4px; font: inherit; }
  main { padding: 8px 24px 48px; }
  h2 { display: flex; align-items: center; gap: 8px; margin: 32px 0 8px; padding-left: 10px; border-left: 4px solid var(--c); font-size: 17px; }
  .cnt { padding: 1px 8px; border-radius: 10px; background: var(--fondo); color: var(--gris); font-size: 13px; font-weight: 400; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { position: sticky; top: var(--cab); padding: 6px 8px; background: var(--fondo); text-align: left; font-weight: 600; white-space: nowrap; }
  td { padding: 6px 8px; border-bottom: 1px solid var(--linea); vertical-align: top; }
  td.n { width: 36px; color: var(--gris); font-variant-numeric: tabular-nums; }
  td.nom { font-weight: 600; }
  tr:hover td { background: #fafbfc; }
  a { color: #0e3a6f; }
  .d { color: var(--c); font-weight: 700; white-space: nowrap; }
  .tag { display: inline-block; margin-left: 4px; padding: 0 6px; border-radius: 2px; background: #cb0028; color: #fff; font-size: 10px; font-weight: 700; text-transform: uppercase; vertical-align: 1px; }
  .tag.v { background: #2e7d32; }
  .vacio { color: var(--gris); }
  .avisos { margin: 0; padding: 10px 14px; border-radius: 4px; background: #fff4e5; color: #8a4b00; }
  ul.simple { margin: 0; padding-left: 20px; }
  ul.simple li { margin: 3px 0; }
  p.linea { margin: 6px 0 10px; line-height: 1.7; }
  .muni { color: var(--gris); font-size: 12px; }
  .oculto { display: none; }
  @media print { header { position: static; } input { display: none; } th { position: static; } }
</style></head>
<body>
<header>
  <h1>Guía Michelin — informe de verificación</h1>
  <p class="meta">Datos del mapa generados el ${esc(fecha)} · ${rs.length} restaurantes${reg.gala ? ` · Gala: <a href="${esc(reg.gala.url)}" target="_blank" rel="noopener">artículo</a>` : ' · Sin datos de gala todavía'}</p>
  <div class="resumen">${resumen}</div>
  <input type="search" id="q" placeholder="Filtrar por restaurante, municipio, provincia, calle o cocina…" aria-label="Filtrar">
</header>
<main>
  ${avisos.length ? `<p class="avisos">⚠️ ${avisos.length} avisos: ${avisos.join(' · ')}</p>` : ''}
  ${secGala}
  ${tabla('anteriores', 'Novedades del año anterior (guía 2026)', anteriores, { conDistincion: true, color: '#6b6b6b', vacio: 'No se encuentra el CSV del año anterior.' })}
  ${tabla('d3', NOMBRE[3], por('3'), { color: COLOR[3] })}
  ${tabla('d2', NOMBRE[2], por('2'), { color: COLOR[2] })}
  ${tabla('d1', NOMBRE[1], por('1'), { color: COLOR[1] })}
  ${tabla('db', NOMBRE.b, por('b'), { color: COLOR.b })}
</main>
<script>
  const cab = document.querySelector('header');
  const medir = () => document.documentElement.style.setProperty('--cab', cab.offsetHeight + 'px');
  medir();
  new ResizeObserver(medir).observe(cab);

  const q = document.getElementById('q');
  q.addEventListener('input', () => {
    const t = q.value.trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
    document.querySelectorAll('tbody tr').forEach((tr) => {
      const txt = tr.dataset.q.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
      tr.classList.toggle('oculto', !!t && !txt.includes(t));
    });
  });
</script>
</body></html>`;

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'informe.html'), html);

  // Mismo contenido en CSV (Excel abre bien UTF-8 con BOM)
  const urlsAnteriores = new Set(anteriores.map((r) => r.u));
  const filas = [...rs].sort((a, b) => ['3', '2', '1', 'b'].indexOf(a.d) - ['3', '2', '1', 'b'].indexOf(b.d) || ordenar(a, b)).map((r) => ({
    distincion: NOMBRE[r.d],
    novedad: r.nv ? 'sí' : '',
    novedad_anio_anterior: urlsAnteriores.has(r.u) ? 'sí' : '',
    estrella_verde: r.v ? 'sí' : '',
    restaurante: r.n,
    calle: r.dir || '',
    cp: r.cp || '',
    municipio: r.m,
    provincia: r.p,
    cocina: r.c,
    precio: r.pr,
    guia_michelin: r.u,
    google_maps: urlGoogleMaps(r),
  }));
  fs.writeFileSync(path.join(OUT, 'informe.csv'), '﻿' + aCSV(filas));

  console.log(`📋 Informe: ${path.relative(process.cwd(), path.join(OUT, 'informe.html'))} (+ informe.csv)`);
}

// node informe.js
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) generarInforme();

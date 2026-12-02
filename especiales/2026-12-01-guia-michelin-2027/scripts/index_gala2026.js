/**
 * Artículo de la gala de la Guía Michelin → scripts/out/gala.json
 * Lista de restaurantes por distinción (según el h2 de cada bloque) y si son novedad (etiqueta NOVEDAD o negrita).
 *
 *   node index_gala2026.js <url-del-articulo>
 *   node index_gala2026.js https://guide.michelin.com/es/es/articulo/michelin-guide-ceremony/todos-los-restaurantes-con-estrellas-michelin-en-espana-2026   (prueba con la de 2026)
 *
 * Después: node build-data.js  (une gala.json con out/restaurantes.json y marca las novedades).
 */
import path from 'path';
import { args, OUT, NOMBRE_DISTINCION, escribir, abrirNavegador, nuevaPagina, distincionDeTexto, extraerGala } from './lib/michelin.js';

const url = args.pos[0];
if (!url) {
  console.log('Uso: node index_gala2026.js <url-del-articulo-de-la-gala>');
  process.exit(1);
}

async function main() {
  const browser = await abrirNavegador({ ver: !!args.flags.ver });
  const page = await nuevaPagina(browser);
  console.log(`📄 Visitando: ${url}`);
  const r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (!r || r.status() >= 400) { console.log(`🚫 HTTP ${r?.status()}`); await browser.close(); process.exit(1); }
  await page.waitForSelector('.detail-page__content', { timeout: 15000 }).catch(() => {});
  const crudo = await page.evaluate(extraerGala);
  await browser.close();

  const items = crudo
    .map((i) => ({ ...i, distincion: distincionDeTexto(i.seccion) }))
    .filter((i) => i.distincion && /guide\.michelin\.com\/.+\/restaurante\//.test(i.url));

  escribir(path.join(OUT, 'gala.json'), { url, fecha: new Date().toISOString(), items });

  const cuenta = {};
  items.forEach((i) => {
    const k = i.distincion;
    cuenta[k] = cuenta[k] || { total: 0, nuevos: 0 };
    cuenta[k].total++;
    if (i.novedad) cuenta[k].nuevos++;
  });
  console.log('\n📊 Gala');
  Object.entries(cuenta).forEach(([k, c]) => console.log(`   ${NOMBRE_DISTINCION[k] || 'Estrella Verde'}: ${c.total} (${c.nuevos} novedades)`));
  const descartados = crudo.length - items.length;
  if (descartados) console.log(`   (${descartados} enlaces descartados: sin sección reconocible o no son fichas)`);
  console.log('✅ Siguiente: node build-data.js');
}

main();

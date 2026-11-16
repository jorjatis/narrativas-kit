/**
 * Post-proceso del export: includes listos para el CMS, rutas absolutas, comprobaciones e includes-list.txt.
 * Basado en Visuales/elecciones-matriz/scripts/extraer-cms.js.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CARPETAS = '(?:images|videos|audio|lotties|fonts|data|vendors)';

/** Quita <!-- --> de HTML y comentarios // y /* *\/ dentro de los <script> en línea. */
function quitarComentarios(html) {
  return html
    .replace(/<!--(?!\s*#include)[\s\S]*?-->/g, '')
    .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g, (_, abre, js, cierra) => abre
      + js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}])\/\/[^\n]*/g, '$1').replace(/\n\s*\n/g, '\n')
      + cierra)
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n')
    .trim() + '\n';
}

/**
 * images/x.webp, ./images/x.webp, assets/images/x.webp → {base}/images/x.webp
 * (solo si van tras comilla, espacio, '(', '=' o ','; no toca URLs absolutas).
 */
function rutasAbsolutas(texto, base) {
  const re = new RegExp(`(^|[\\s"'\`(=,])(?:\\./)?(?:assets/)?(${CARPETAS}/)`, 'g');
  return texto.replace(re, `$1${base}/$2`);
}

/** En JS solo dentro de literales de cadena: 'images/…', "assets/lotties/…", `videos/…` */
function rutasAbsolutasJs(js, base) {
  const re = new RegExp(`(["'\`])(?:\\./)?(?:assets/)?(${CARPETAS}/)`, 'g');
  return js.replace(re, `$1${base}/$2`);
}

const RASTROS_DEV = /localhost|127\.0\.0\.1|0\.0\.0\.0|netlify\.app|webpack-dev-server|kit-sandbox/;

function comprobarInclude(nombre, html) {
  const errores = [];
  const avisos = [];
  if (/<!--(?!\s*#include)/.test(html)) errores.push(`${nombre}: lleva comentarios HTML`);
  if (RASTROS_DEV.test(html)) errores.push(`${nombre}: lleva rastros de desarrollo (${html.match(RASTROS_DEV)[0]})`);
  if (/\{\{|\}\}/.test(html)) avisos.push(`${nombre}: quedan llaves {{ }} sin procesar`);

  const relativas = [...html.matchAll(/\b(?:src|href|poster|data-src|data-poster)\s*=\s*"([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => !/^(?:https?:|\/\/|#|data:|mailto:|tel:|javascript:|\{)/i.test(u) && !u.startsWith('/'));
  if (relativas.length) errores.push(`${nombre}: rutas relativas sin resolver: ${[...new Set(relativas)].slice(0, 5).join(', ')}`);

  const usados = new Set([...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]));
  const definidos = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const fuera = [...usados].filter((id) => !definidos.has(id));
  if (fuera.length) avisos.push(`${nombre}: usa iconos/anclas que no define (deben existir en la página del medio): ${fuera.join(', ')}`);
  return { errores, avisos };
}

function hash(fichero) {
  try {
    return crypto.createHash('md5').update(fs.readFileSync(fichero)).digest('hex').slice(0, 8);
  } catch {
    return String(Date.now());
  }
}

function listarFicheros(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listarFicheros(p, base) : [path.relative(base, p).replace(/\\/g, '/')];
  }).sort();
}

/** Texto con todo lo necesario para subir y montar el especial en el CMS. */
function includesList({ titulo, medio, url, virtual, includes, vendorsScript, salida }) {
  const ficheros = listarFicheros(salida).filter((f) => !['includes-list.txt'].includes(f) && !f.endsWith('.LICENSE.txt'));
  const assets = ficheros.filter((f) => !/^(styles\.css|scripts\.js|include-[^/]+\.html|vendors\/)/.test(f) && !includes.includes(f));
  const vendors = ficheros.filter((f) => f.startsWith('vendors/'));
  const vCss = hash(path.join(salida, 'styles.css'));
  const vJs = hash(path.join(salida, 'scripts.js'));

  const bloques = [
    `# ${titulo} — ${medio.nombre}`,
    `# Sube el CONTENIDO de esta carpeta al FTP en: ${virtual}/`,
    `# Generado: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    '',
    `${url}/styles.css`,
    '',
    ...vendors.map((f) => `${url}/${f}`),
    `${url}/scripts.js`,
    '',
    ...includes.map((f) => `${url}/${f}`),
    '',
    ...assets.map((f) => `${url}/${f}`),
    '',
    '',
    '# Includes para el CMS',
    ...includes.map((f) => `<!-- #include virtual="${virtual}/${f}" -->`),
    '',
    '',
    '# CSS y JS (si no van ya en la plantilla del CMS). También en include-recursos.html',
    `<link rel="stylesheet" href="${url}/styles.css?v=${vCss}">`,
    ...vendorsScript.map((f) => `<script src="${url}/vendors/${f}" defer></script>`),
    `<script src="${url}/scripts.js?v=${vJs}" defer></script>`,
    '',
  ];
  return { texto: bloques.join('\n'), recursos: bloques.slice(bloques.indexOf(`<link rel="stylesheet" href="${url}/styles.css?v=${vCss}">`)).join('\n') };
}

module.exports = { quitarComentarios, rutasAbsolutas, rutasAbsolutasJs, comprobarInclude, includesList, listarFicheros, hash, RASTROS_DEV };

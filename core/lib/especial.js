/**
 * Localiza un especial, lee su especial.json y resuelve el medio y las rutas de FTP.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const ESPECIALES = path.join(RAIZ, 'especiales');
const CORE = path.join(RAIZ, 'core');

function cargarMedios() {
  const ruta = require.resolve(path.join(RAIZ, 'medios.js'));
  delete require.cache[ruta];
  return require(ruta);
}

function listarEspeciales() {
  if (!fs.existsSync(ESPECIALES)) return [];
  return fs.readdirSync(ESPECIALES, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(ESPECIALES, d.name, 'especial.json')))
    .map((d) => d.name)
    .sort();
}

/** Acepta el nombre de carpeta completo, el slug o un trozo único. Sin nombre: si solo hay uno, ese. */
function buscarEspecial(nombre) {
  const todos = listarEspeciales();
  if (!todos.length) throw new Error('No hay especiales. Crea uno con: npm run nuevo -- "Título del especial"');
  if (!nombre) {
    if (todos.length === 1) return path.join(ESPECIALES, todos[0]);
    throw new Error(`Indica el especial. Disponibles:\n  ${todos.join('\n  ')}`);
  }
  const n = nombre.toLowerCase();
  const exacto = todos.find((d) => d.toLowerCase() === n || d.toLowerCase().endsWith(`-${n}`));
  if (exacto) return path.join(ESPECIALES, exacto);
  const parciales = todos.filter((d) => d.toLowerCase().includes(n));
  if (parciales.length === 1) return path.join(ESPECIALES, parciales[0]);
  if (parciales.length > 1) throw new Error(`"${nombre}" es ambiguo:\n  ${parciales.join('\n  ')}`);
  throw new Error(`No existe el especial "${nombre}". Disponibles:\n  ${todos.join('\n  ')}`);
}

function leerEspecial(dir) {
  const fichero = path.join(dir, 'especial.json');
  const datos = JSON.parse(fs.readFileSync(fichero, 'utf8'));
  const medios = cargarMedios();
  const lista = datos.medios && datos.medios.length ? datos.medios : [datos.medio || 'abc'];
  for (const id of [datos.medio, ...lista].filter(Boolean)) {
    if (!medios[id]) throw new Error(`Medio "${id}" no está en medios.js (hay: ${Object.keys(medios).join(', ')})`);
  }
  return { dir, nombreCarpeta: path.basename(dir), datos, medios, listaMedios: lista };
}

/** Objeto medio listo para plantillas / scss / js. */
function resolverMedio(medios, id) {
  const m = medios[id];
  if (!m) throw new Error(`Medio "${id}" no está en medios.js (hay: ${Object.keys(medios).join(', ')})`);
  return { id, ...m, esAbc: m.grupo === 'abc', esPpll: m.grupo === 'ppll' };
}

/**
 * URL pública de la carpeta del especial en el FTP:
 *   {cdn}{rutaFtp}/AAAA/MM/DD/{carpeta}[/{medio} si se exportan varios]
 * especial.json → ftp.url la sobrescribe entera (por medio: ftp.urls[medio]).
 */
function urlFtp(especial, medio, { varios = false } = {}) {
  const ftp = especial.datos.ftp || {};
  if (ftp.urls && ftp.urls[medio.id]) return ftp.urls[medio.id].replace(/\/+$/, '');
  if (ftp.url) return (ftp.url.replace(/\/+$/, '') + (varios ? `/${medio.id}` : ''));
  const [a, m, d] = String(especial.datos.fecha || '').split('-');
  if (!a || !m || !d) throw new Error('especial.json necesita "fecha": "AAAA-MM-DD"');
  const carpeta = ftp.carpeta || especial.datos.slug;
  const ruta = `${medio.rutaFtp}/${a}/${m}/${d}/${carpeta}${varios ? `/${medio.id}` : ''}`;
  return { url: `${medio.cdn}${ruta}`, virtual: ruta };
}

function rutasFtp(especial, medio, opciones) {
  const r = urlFtp(especial, medio, opciones);
  if (typeof r === 'string') return { url: r, virtual: new URL(r).pathname };
  return r;
}

module.exports = { RAIZ, ESPECIALES, CORE, cargarMedios, listarEspeciales, buscarEspecial, leerEspecial, resolverMedio, rutasFtp };

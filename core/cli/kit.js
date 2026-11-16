#!/usr/bin/env node
/**
 * narrativas-kit — CLI
 *   npm run nuevo   -- "Título" [--fecha AAAA-MM-DD] [--medio abc] [--slug x]
 *   npm run dev     -- [especial] [--medio x] [--port 8080]
 *   npm run build   -- [especial] [--medio x]
 *   npm run export  -- [especial] [--medio x | --todos]
 *   npm run preview -- [especial] [--medio x]        (build + netlify deploy)
 *   npm run lista | medios | vendors
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { RAIZ, ESPECIALES, cargarMedios, listarEspeciales, buscarEspecial, leerEspecial, resolverMedio, rutasFtp } = require('../lib/especial');
const { listarVendors, resolverVendors } = require('../lib/vendors');

function args(argv) {
  const pos = [];
  const op = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) op[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith('--')) op[k] = argv[++i];
      else op[k] = true;
    } else pos.push(a);
  }
  return { pos, op };
}

const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const hoy = () => new Date().toISOString().slice(0, 10);

function medioDe(especial, op) {
  return op.medio || especial.datos.medio || especial.listaMedios[0];
}

function correrWebpack(config) {
  const webpack = require('webpack');
  return new Promise((ok, ko) => {
    webpack(config, (err, stats) => {
      if (err) return ko(err);
      const info = stats.toString({ colors: true, all: false, errors: true, warnings: true, errorDetails: true });
      if (info.trim()) console.log(info);
      if (stats.hasErrors()) return ko(new Error('webpack terminó con errores'));
      ok(stats);
    });
  });
}

// ---------------------------------------------------------------- nuevo
function nuevo({ pos, op }) {
  const titulo = pos.join(' ').trim();
  if (!titulo) throw new Error('Uso: npm run nuevo -- "Título del especial" [--fecha AAAA-MM-DD] [--medio abc]');
  const fecha = op.fecha || hoy();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('--fecha debe ser AAAA-MM-DD');
  const slug = op.slug || slugify(titulo);
  const medios = cargarMedios();
  const medio = op.medio || 'abc';
  if (!medios[medio]) throw new Error(`Medio "${medio}" no existe (hay: ${Object.keys(medios).join(', ')})`);

  const destino = path.join(ESPECIALES, `${fecha}-${slug}`);
  if (fs.existsSync(destino)) throw new Error(`Ya existe ${path.relative(RAIZ, destino)}`);
  fs.cpSync(path.join(RAIZ, '_plantilla'), destino, { recursive: true });

  const fichero = path.join(destino, 'especial.json');
  const datos = JSON.parse(fs.readFileSync(fichero, 'utf8'));
  Object.assign(datos, { titulo, slug, fecha, creado: new Date().toISOString(), medio, medios: [medio] });
  datos.ftp = { ...(datos.ftp || {}), carpeta: slug };
  datos.metadata.infoContainer.title = titulo;
  fs.writeFileSync(fichero, `${JSON.stringify(datos, null, 2)}\n`);

  const r = rutasFtp(leerEspecial(destino), resolverMedio(medios, medio));
  console.log(`\n✔ Creado especiales/${path.basename(destino)}`);
  console.log(`  FTP: ${r.virtual}/`);
  console.log(`\n  npm run dev -- ${slug}\n`);
}

// ---------------------------------------------------------------- dev
async function dev({ pos, op }) {
  const dir = buscarEspecial(pos[0]);
  const especial = leerEspecial(dir);
  const medioId = medioDe(especial, op);
  const { crearConfig } = require('../webpack/config');
  const Webpack = require('webpack');
  const Servidor = require('webpack-dev-server');
  const config = crearConfig({ dir, medioId, modo: 'dev', salida: path.join(dir, 'dist') });
  const port = Number(op.port || op.puerto || 8080);
  const servidor = new Servidor({
    port,
    host: 'localhost',
    open: op['no-open'] ? false : true,
    hot: false,
    liveReload: true,
    static: false,
    historyApiFallback: false,
    watchFiles: { paths: [path.join(dir, '**/*'), path.join(RAIZ, 'core/**/*'), path.join(RAIZ, 'medios.js')], options: { ignored: [/node_modules/, /[\\/]dist[\\/]/, /[\\/]export[\\/]/, /[\\/]\.kit[\\/]/] } },
    client: { overlay: { errors: true, warnings: false, runtimeErrors: false }, logging: 'warn' },
  }, Webpack(config));
  await servidor.start();
  console.log(`\n▶ ${especial.nombreCarpeta}  ·  medio: ${medioId}`);
  console.log(`  http://localhost:${port}/            página completa`);
  console.log(`  http://localhost:${port}/sandbox.html  solo los includes`);
  console.log(`  Otro medio: npm run dev -- ${especial.datos.slug} --medio ${Object.keys(especial.medios).find((m) => m !== medioId)}\n`);
}

// ---------------------------------------------------------------- build
async function build({ pos, op }) {
  const dir = buscarEspecial(pos[0]);
  const especial = leerEspecial(dir);
  const medioId = medioDe(especial, op);
  const { crearConfig } = require('../webpack/config');
  const salida = path.join(dir, 'dist');
  await correrWebpack(crearConfig({ dir, medioId, modo: 'build', salida }));
  console.log(`✔ Build (${medioId}) en ${path.relative(RAIZ, salida)}`);
  return { dir, salida };
}

// ---------------------------------------------------------------- export
async function exportar({ pos, op }) {
  const dir = buscarEspecial(pos[0]);
  const especial = leerEspecial(dir);
  const lista = op.todos ? especial.listaMedios : [op.medio || medioDe(especial, op)];
  const varios = especial.listaMedios.length > 1;
  const { crearConfig, crearContexto } = require('../webpack/config');
  const { renderParcial } = require('../lib/render');
  const X = require('../lib/exportar');
  let hayErrores = false;

  for (const medioId of lista) {
    const medio = resolverMedio(especial.medios, medioId);
    const { url, virtual } = rutasFtp(especial, medio, { varios });
    const salida = path.join(dir, 'export', medioId);
    console.log(`\n■ Export ${especial.nombreCarpeta} · ${medio.nombre}\n  → ${url}/`);

    await correrWebpack(crearConfig({ dir, medioId, modo: 'export', salida, base: url }));

    // JS: rutas de recursos dentro de cadenas → absolutas
    const js = path.join(salida, 'scripts.js');
    if (fs.existsSync(js)) fs.writeFileSync(js, X.rutasAbsolutasJs(fs.readFileSync(js, 'utf8'), url));
    else fs.writeFileSync(js, '');
    if (!fs.existsSync(path.join(salida, 'styles.css'))) fs.writeFileSync(path.join(salida, 'styles.css'), '');

    // Includes
    const vendors = resolverVendors(especial.datos.vendors);
    const ctx = crearContexto(especial, medio, { modo: 'export', base: url, vendors });
    const prefijo = especial.datos.includePrefijo ?? 'include-';
    const dirInc = path.join(dir, 'includes');
    const nombres = fs.existsSync(dirInc) ? fs.readdirSync(dirInc).filter((f) => f.endsWith('.hbs')).sort() : [];
    if (!nombres.length) console.warn('  ! No hay includes en includes/*.hbs');
    const includes = [];
    const errores = [];
    const avisos = [];
    for (const f of nombres) {
      const nombre = f.replace(/\.hbs$/, '');
      const fichero = `${prefijo}${nombre}.html`;
      let html = renderParcial(dir, `includes/${nombre}`, ctx);
      html = X.rutasAbsolutas(X.quitarComentarios(html), url);
      const r = X.comprobarInclude(fichero, html);
      errores.push(...r.errores);
      avisos.push(...r.avisos);
      fs.writeFileSync(path.join(salida, fichero), html);
      includes.push(fichero);
    }

    // Comprobaciones globales
    const jsTxt = fs.readFileSync(js, 'utf8');
    if (X.RASTROS_DEV.test(jsTxt)) errores.push(`scripts.js lleva rastros de desarrollo (${jsTxt.match(X.RASTROS_DEV)[0]})`);
    if (/^\s*import\s|\bexport\s+(default|function|const)\b/m.test(jsTxt)) errores.push('scripts.js tiene import/export sin empaquetar');
    const todo = Object.entries(medio).filter(([, v]) => v === 'TODO').map(([k]) => k);
    if (todo.length) avisos.push(`medios.js → ${medioId}: faltan datos (TODO): ${todo.join(', ')}`);

    const vendorsScript = vendors.filter((v) => v.conScript).map((v) => v.fichero);
    const { texto, recursos } = X.includesList({ titulo: especial.datos.titulo, medio, url, virtual, includes: [...includes, 'include-recursos.html'], vendorsScript, salida });
    fs.writeFileSync(path.join(salida, 'include-recursos.html'), `${recursos.trim()}\n`);
    fs.writeFileSync(path.join(salida, 'includes-list.txt'), texto);

    const kb = (f) => (fs.existsSync(path.join(salida, f)) ? `${Math.round(fs.statSync(path.join(salida, f)).size / 1024)} KB` : '-');
    console.log(`  styles.css ${kb('styles.css')} · scripts.js ${kb('scripts.js')} · ${includes.length} includes · ${vendors.length} vendors`);
    for (const a of avisos) console.warn(`  ! ${a}`);
    for (const e of errores) console.error(`  ✖ ${e}`);
    if (errores.length) hayErrores = true;
    else console.log(`  ✔ Listo para arrastrar: ${path.relative(RAIZ, salida)}  →  ${virtual}/`);
  }
  if (hayErrores) {
    console.error('\nEl export tiene errores: revísalos antes de subir.');
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------- preview
async function preview(a) {
  const { dir, salida } = await build(a);
  // netlify-cli no se instala con el kit (pesa mucho): se usa con npx
  const r = spawnSync('npx', ['--yes', 'netlify-cli', 'deploy', '--prod', `--dir=${salida}`], { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
  process.exitCode = r.status || 0;
}

// ---------------------------------------------------------------- info
function lista() {
  const todos = listarEspeciales();
  if (!todos.length) return console.log('No hay especiales todavía.');
  for (const d of todos) {
    const e = leerEspecial(path.join(ESPECIALES, d));
    console.log(`${d.padEnd(50)} ${e.listaMedios.join(', ')}`);
  }
}

function medios() {
  const m = cargarMedios();
  for (const [id, v] of Object.entries(m)) {
    console.log(`${id.padEnd(10)} ${String(v.nombre).padEnd(22)} ${v.grupo}${v.tema ? `/${v.tema}` : ''}  ${v.colores.primario}  ${v.css}`);
  }
}

function vendors() {
  for (const v of listarVendors()) {
    console.log(`${v.nombre.padEnd(30)} ${v.carpeta ? '(carpeta)' : `${String(v.kb).padStart(5)} KB`}  ${v.version}`);
  }
}

const COMANDOS = { nuevo, dev, build, export: exportar, preview, lista, medios, vendors };

(async () => {
  const [cmd, ...resto] = process.argv.slice(2);
  const fn = COMANDOS[cmd];
  if (!fn) {
    console.log(`Comandos: ${Object.keys(COMANDOS).join(', ')}`);
    process.exitCode = 1;
    return;
  }
  try {
    await fn(args(resto));
  } catch (e) {
    console.error(`\n✖ ${e.message}`);
    process.exitCode = 1;
  }
})();

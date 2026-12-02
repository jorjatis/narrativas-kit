#!/usr/bin/env node
/**
 * narrativas-kit — CLI
 *   npm run new     -- ["Título"] [--fecha AAAA-MM-DD] [--medio abc] [--plantilla visual|standard|foto-texto|esqueleto] [--slug x]
 *                      (asistente interactivo; lo que se pase sale como respuesta por defecto)
 *   npm start       -- [especial] [--medio x] [--plantilla visual|standard|foto-texto|esqueleto] [--port 8080]
 *   npm run build   -- [especial] [--medio x] [--plantilla visual|standard|foto-texto]
 *   npm run export  -- [especial] [--medio x | --todos]
 *   npm run netlify -- [especial] [--medio x] [--sitio nombre] [--borrador]   (build + netlify deploy a su sitio)
 *   npm run lista | medios | vendors
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { RAIZ, ESPECIALES, cargarMedios, listarEspeciales, buscarEspecial, leerEspecial, resolverMedio, rutasFtp, etiquetaMedio, ordenMedio } = require('../lib/especial');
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

/**
 * Especial con el que trabajar. Si no se indica y estamos en una terminal, se elige de una lista
 * (más nuevo primero) y, si el especial tiene varios medios y no se pasó --medio, también el medio.
 */
async function elegirEspecial({ pos, op }, { preguntarMedio = true } = {}) {
  const P = require('../lib/preguntas');
  const todos = listarEspeciales({ conDatos: true });
  const interactivo = !pos[0] && todos.length > 1 && process.stdin.isTTY && process.stdout.isTTY;
  try {
    let dir;
    if (interactivo) {
      // Solo se leen los especial.json para pintar la lista; se compila únicamente el elegido
      const opciones = todos.map(({ nombre, datos }) => ({
        value: path.join(ESPECIALES, nombre),
        label: `${nombre.slice(0, 10)}  ${datos.titulo || datos.slug || nombre.slice(11)}`,
        pista: `${(datos.medios && datos.medios.length ? datos.medios : [datos.medio || 'abc']).join(', ')} · ${datos.plantilla || 'visual'}`,
      }));
      dir = await P.elegir({ mensaje: 'Especial:', opciones, defecto: opciones[0].value });
    } else {
      dir = buscarEspecial(pos[0]);
    }

    const especial = leerEspecial(dir);
    if (preguntarMedio && !op.medio && especial.listaMedios.length > 1 && process.stdin.isTTY && process.stdout.isTTY) {
      op.medio = await P.elegir({
        mensaje: 'Medio:',
        opciones: especial.listaMedios.map((id) => ({ value: id, label: especial.medios[id].nombre, pista: id })),
        defecto: especial.datos.medio || especial.listaMedios[0],
      });
    }
    return dir;
  } catch (e) {
    if (e.cancelado) { console.log('\nCancelado.'); process.exit(0); }
    throw e;
  } finally {
    P.cerrar();
  }
}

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

// ---------------------------------------------------------------- new (crear especial)
const PLANTILLAS = ['visual', 'standard', 'foto-texto', 'esqueleto'];

function validarFecha(f) {
  return /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) ? null : 'La fecha debe ser AAAA-MM-DD';
}

function crearEspecial({ titulo, fecha, slug, medio, plantilla }) {
  const medios = cargarMedios();
  if (!medios[medio]) throw new Error(`Medio "${medio}" no existe (hay: ${Object.keys(medios).join(', ')})`);
  if (!PLANTILLAS.includes(plantilla)) throw new Error(`Plantilla "${plantilla}" no existe (hay: ${PLANTILLAS.join(', ')})`);

  const destino = path.join(ESPECIALES, `${fecha}-${slug}`);
  if (fs.existsSync(destino)) throw new Error(`Ya existe ${path.relative(RAIZ, destino)}`);
  fs.cpSync(path.join(RAIZ, '_plantilla'), destino, { recursive: true });

  const fichero = path.join(destino, 'especial.json');
  const datos = JSON.parse(fs.readFileSync(fichero, 'utf8'));
  Object.assign(datos, { titulo, slug, fecha, creado: new Date().toISOString(), medio, plantilla, medios: [medio] });
  datos.ftp = { ...(datos.ftp || {}), carpeta: slug };
  datos.metadata.infoContainer.title = titulo;
  // En la estándar la imagen va en la cabecera normal de la noticia: no se usa la del pre-article-header
  datos.metadata.img = { ...(datos.metadata.img || {}), exists: true, preArticleHeader: plantilla !== 'standard' };
  fs.writeFileSync(fichero, `${JSON.stringify(datos, null, 2)}\n`);

  const r = rutasFtp(leerEspecial(destino), resolverMedio(medios, medio));
  console.log(`\n✔ Creado especiales/${path.basename(destino)}`);
  console.log(`  Medio: ${medios[medio].nombre}  ·  plantilla: ${plantilla}`);
  console.log(`  FTP: ${r.virtual}/`);
  console.log(`\n  npm start -- ${slug}\n`);
}

// ---------------------------------------------------------------- new (asistente)
async function asistente({ pos, op }) {
  const P = require('../lib/preguntas');
  const medios = cargarMedios();
  const opcionesMedio = Object.entries(medios)
    .sort(([, a], [, b]) => ordenMedio(a) - ordenMedio(b))
    .map(([id, v]) => ({ value: id, label: etiquetaMedio(v), pista: v.grupo === 'ppll' ? `${v.nombre} · ${id}` : id }));

  console.log(`\n${P.c.negrita('Nuevo especial de Narrativas')} ${P.c.gris('(Ctrl+C para salir)')}\n`);
  try {
    const titulo = await P.texto({ mensaje: 'Título del especial:', defecto: pos.join(' ').trim(), validar: (t) => (t ? null : 'El título es obligatorio') });
    const fecha = await P.texto({ mensaje: 'Fecha de publicación:', defecto: op.fecha || hoy(), validar: validarFecha });
    const slug = slugify(await P.texto({
      mensaje: 'Slug (carpeta y FTP):',
      defecto: op.slug || slugify(titulo),
      validar: (s) => {
        const limpio = slugify(s);
        if (!limpio) return 'El slug no puede estar vacío';
        return fs.existsSync(path.join(ESPECIALES, `${fecha}-${limpio}`)) ? `Ya existe especiales/${fecha}-${limpio}` : null;
      },
    }));
    const medio = await P.elegir({ mensaje: 'Medio:', opciones: opcionesMedio, defecto: op.medio || 'abc' });
    const plantilla = await P.elegir({
      mensaje: 'Plantilla:',
      opciones: [
        { value: 'visual', label: 'Visual', pista: 'artículo a ancho completo' },
        { value: 'standard', label: 'Estándar', pista: 'noticia estándar, contenido en la columna izquierda' },
        { value: 'foto-texto', label: 'Foto texto', pista: 'foto a ancho de columna y titular centrado debajo' },
        { value: 'esqueleto', label: 'Solo esqueleto', pista: 'solo cabecera (t3 reducida) y footer' },
      ],
      defecto: op.plantilla || 'visual',
    });

    console.log(`\n  ${P.c.gris('Carpeta:')}   especiales/${fecha}-${slug}`);
    console.log(`  ${P.c.gris('Medio:')}     ${etiquetaMedio(medios[medio])} (${medios[medio].nombre})`);
    console.log(`  ${P.c.gris('Plantilla:')} ${plantilla}\n`);
    if (!(await P.confirmar({ mensaje: '¿Crear el especial?', defecto: true }))) {
      console.log('Cancelado, no se ha creado nada.');
      return;
    }
    crearEspecial({ titulo, fecha, slug, medio, plantilla });
  } catch (e) {
    if (e.cancelado) { console.log('\nCancelado, no se ha creado nada.'); return; }
    throw e;
  } finally {
    P.cerrar();
  }
}

// ---------------------------------------------------------------- dev
async function dev({ pos, op }) {
  const dir = await elegirEspecial({ pos, op });
  const especial = leerEspecial(dir);
  const medioId = medioDe(especial, op);
  const { crearConfig, aplicarEstado } = require('../webpack/config');
  const Webpack = require('webpack');
  const Servidor = require('webpack-dev-server');
  // Estado mutable de la vista: lo cambia la pestaña de abajo a la izquierda de la página (POST /__kit/vista)
  const estado = { medioId, plantilla: op.plantilla };
  const config = crearConfig({ dir, medioId, modo: 'dev', salida: path.join(dir, 'dist'), estado });
  const port = Number(op.port || op.puerto || 8080);
  const servidor = new Servidor({
    setupMiddlewares: (middlewares, devServer) => {
      middlewares.unshift({
        name: 'kit-vista',
        path: '/__kit/vista',
        middleware: (req, res) => {
          const responder = (codigo, datos) => {
            res.statusCode = codigo;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(datos));
          };
          if (req.method !== 'POST') return responder(405, { error: 'Usa POST' });
          const q = new URL(req.url, 'http://localhost').searchParams;
          try {
            aplicarEstado(dir, estado, {
              medioId: q.has('medio') ? q.get('medio') : undefined,
              plantilla: q.has('plantilla') ? q.get('plantilla') : undefined,
            });
          } catch (e) {
            return responder(400, { error: e.message });
          }
          console.log(`  ↻ Vista: medio ${estado.medioId} · plantilla ${estado.plantilla || leerEspecial(dir).datos.plantilla || 'visual'}`);
          // Responde cuando termina la recompilación: así la recarga ya ve el medio / la plantilla nuevos
          devServer.invalidate(() => responder(200, estado));
        },
      });
      return middlewares;
    },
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
  console.log(`\n▶ ${especial.nombreCarpeta}  ·  medio: ${medioId}  ·  plantilla: ${op.plantilla || especial.datos.plantilla || 'visual'}`);
  console.log(`  http://localhost:${port}/            página completa`);
  console.log(`  http://localhost:${port}/includes-page.html  solo los includes`);
  console.log('  Medio y plantilla: pestaña abajo a la izquierda de la página\n');
}

// ---------------------------------------------------------------- build
async function build({ pos, op }) {
  const dir = await elegirEspecial({ pos, op });
  const especial = leerEspecial(dir);
  const medioId = medioDe(especial, op);
  const { crearConfig } = require('../webpack/config');
  const salida = path.join(dir, 'dist');
  await correrWebpack(crearConfig({ dir, medioId, modo: 'build', salida, plantilla: op.plantilla }));
  console.log(`✔ Build (${medioId}) en ${path.relative(RAIZ, salida)}`);
  return { dir, salida, medioId };
}

// ---------------------------------------------------------------- export
async function exportar({ pos, op }) {
  const dir = await elegirEspecial({ pos, op }, { preguntarMedio: false });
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

// ---------------------------------------------------------------- netlify
// Cada especial (y cada medio) se sube a SU sitio de Netlify, guardado en especial.json → netlify.<medio>.
// Siempre se pasa --site: así no depende de `netlify link` ni de la carpeta .netlify/ (que, al estar
// en la raíz del repo, sería la misma para todos los especiales).
// netlify-cli no se instala con el kit (pesa mucho): se usa con npx.
function netlifyCli(argv, cwd) {
  return spawnSync('npx', ['--yes', 'netlify-cli', ...argv], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
}

async function sitioNetlify(especial, medioId, op) {
  const guardado = (especial.datos.netlify || {})[medioId];
  if (op.sitio && op.sitio !== true) return { sitio: op.sitio, guardar: !guardado };
  if (guardado) return { sitio: guardado, guardar: false };

  if (!(process.stdin.isTTY && process.stdout.isTTY)) {
    throw new Error(`El especial no tiene sitio de Netlify para "${medioId}". Pásalo con --sitio <nombre> o añádelo en especial.json → "netlify": { "${medioId}": "<nombre>" }`);
  }
  const P = require('../lib/preguntas');
  try {
    const sufijo = especial.listaMedios.length > 1 ? `-${medioId}` : '';
    console.log(`\n${P.c.negrita('Este especial aún no tiene sitio de Netlify')} ${P.c.gris(`(medio ${medioId})`)}`);
    const modo = await P.elegir({
      mensaje: '¿Qué sitio uso?',
      opciones: [
        { value: 'crear', label: 'Crear uno nuevo', pista: 'netlify sites:create' },
        { value: 'existente', label: 'Uno que ya existe', pista: 'nombre o ID del sitio' },
      ],
      defecto: 'crear',
    });
    const sitio = await P.texto({
      mensaje: modo === 'crear' ? 'Nombre del sitio nuevo (será <nombre>.netlify.app):' : 'Nombre o ID del sitio:',
      defecto: `narrativas-${especial.datos.slug || especial.nombreCarpeta}${sufijo}`,
      validar: (s) => (/^[a-z0-9][a-z0-9-]*$/i.test(s.trim()) ? null : 'Solo letras, números y guiones'),
    });
    P.cerrar();
    if (modo === 'crear') {
      const r = netlifyCli(['sites:create', '--name', sitio.trim()], especial.dir || RAIZ);
      if (r.status) throw new Error('No se pudo crear el sitio en Netlify');
    }
    return { sitio: sitio.trim(), guardar: true };
  } catch (e) {
    if (e.cancelado) { console.log('\nCancelado.'); process.exit(0); }
    throw e;
  } finally {
    P.cerrar();
  }
}

async function netlify(a) {
  const { dir, salida, medioId } = await build(a);
  const especial = leerEspecial(dir);
  const { sitio, guardar } = await sitioNetlify({ ...especial, dir }, medioId, a.op);

  if (guardar) {
    const fichero = path.join(dir, 'especial.json');
    const datos = JSON.parse(fs.readFileSync(fichero, 'utf8'));
    datos.netlify = { ...(datos.netlify || {}), [medioId]: sitio };
    fs.writeFileSync(fichero, `${JSON.stringify(datos, null, 2)}\n`);
    console.log(`  Guardado en especial.json → netlify.${medioId}: "${sitio}"`);
  }

  const borrador = Boolean(a.op.borrador);
  console.log(`\n▲ Netlify: ${especial.nombreCarpeta} · ${medioId} → ${sitio}${borrador ? ' (borrador)' : ''}\n`);
  const r = netlifyCli(['deploy', `--dir=${salida}`, `--site=${sitio}`, '--no-build', ...(borrador ? [] : ['--prod'])], dir);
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

const COMANDOS = { new: asistente, dev, build, export: exportar, netlify, lista, medios, vendors };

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

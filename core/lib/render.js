/**
 * Renderizador Handlebars ÚNICO: lo usan el servidor de desarrollo, el build y el export,
 * así lo que ves en local es exactamente lo que sale al FTP.
 *
 * Orden de parciales (el último gana, así un especial puede sobrescribir uno del core con el mismo nombre):
 *   core/views/partials/**            → "base/head", "kraken-components/credits", "layout/article-header"…
 *   especial/partials/**              → "lo-que-sea"
 *   especial/includes/*.hbs           → "includes/<nombre>"
 *   especial/ai2html/*.html|hbs       → "ai2html/<nombre>"
 *   especial/content.hbs              → "content"
 * Los "./" y "../" delante del nombre se ignoran ({{> ./base/head}} == {{> base/head}}) y,
 * si un nombre no existe pero su último trozo es único, se usa ese (p. ej. {{> article-bar}}).
 */
const fs = require('fs');
const path = require('path');
const Handlebars = require('handlebars');
const { CORE } = require('./especial');

const EXT_PARCIAL = /\.(hbs|html)$/;

function recorrer(dir, base = dir, salida = []) {
  if (!fs.existsSync(dir)) return salida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(p, base, salida);
    else if (EXT_PARCIAL.test(e.name)) salida.push({ fichero: p, nombre: path.relative(base, p).replace(/\\/g, '/').replace(EXT_PARCIAL, '') });
  }
  return salida;
}

const normalizar = (src) => src.replace(/\{\{(#?>)\s*(?:\.\.?\/)+/g, '{{$1 ');

function fuentesDeParciales(dirEspecial) {
  const fuentes = [
    ...recorrer(path.join(CORE, 'views', 'partials')),
    ...recorrer(path.join(dirEspecial, 'partials')),
    ...recorrer(path.join(dirEspecial, 'includes')).map((p) => ({ ...p, nombre: `includes/${p.nombre}` })),
    ...recorrer(path.join(dirEspecial, 'ai2html')).map((p) => ({ ...p, nombre: `ai2html/${p.nombre}` })),
  ];
  const contenido = path.join(dirEspecial, 'content.hbs');
  if (fs.existsSync(contenido)) fuentes.push({ fichero: contenido, nombre: 'content' });
  return fuentes;
}

function cargarHelpers(hb, dirs) {
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
      const ruta = path.join(dir, f);
      delete require.cache[require.resolve(ruta)];
      hb.registerHelper(path.basename(f, '.js'), require(ruta));
    }
  }
}

/** Crea un entorno Handlebars nuevo (se rehace en cada compilación: así el live reload siempre ve lo último). */
function crearEntorno(dirEspecial) {
  const hb = Handlebars.create();
  cargarHelpers(hb, [path.join(CORE, 'views', 'helpers'), path.join(dirEspecial, 'helpers')]);

  hb.registerHelper('ifMedio', function (...args) {
    const opts = args.pop();
    return args.includes(opts.data.root.medio.id) ? opts.fn(this) : opts.inverse(this);
  });
  hb.registerHelper('ifGrupo', function (grupo, opts) {
    return opts.data.root.medio.grupo === grupo ? opts.fn(this) : opts.inverse(this);
  });
  hb.registerHelper('ifTema', function (tema, opts) {
    return opts.data.root.medio.tema === tema ? opts.fn(this) : opts.inverse(this);
  });
  hb.registerHelper('id', (v) => v); // para parciales dinámicos: {{> (id nombre) @root}}
  hb.registerHelper('json', (v) => new hb.SafeString(JSON.stringify(v)));

  const fuentes = fuentesDeParciales(dirEspecial);
  const porNombre = new Map(fuentes.map((f) => [f.nombre, f]));
  for (const f of porNombre.values()) hb.registerPartial(f.nombre, normalizar(fs.readFileSync(f.fichero, 'utf8')));
  // Cada especial trae su propio includes/pre-article-header.hbs; si no lo tiene, la página no se rompe.
  if (!porNombre.has('includes/pre-article-header')) hb.registerPartial('includes/pre-article-header', '');

  // Alias por último trozo del nombre si es único
  const cuenta = {};
  for (const n of porNombre.keys()) { const b = n.split('/').pop(); cuenta[b] = (cuenta[b] || 0) + 1; }
  for (const [n, f] of porNombre) {
    const b = n.split('/').pop();
    if (cuenta[b] === 1 && !porNombre.has(b)) hb.registerPartial(b, hb.partials[n]);
    void f;
  }
  return { hb, fuentes };
}

function render(dirEspecial, plantilla, contexto) {
  const { hb } = crearEntorno(dirEspecial);
  const src = fs.existsSync(plantilla) ? fs.readFileSync(plantilla, 'utf8') : plantilla;
  return hb.compile(normalizar(src))(contexto);
}

/** Renderiza un parcial concreto (p. ej. "includes/scrolly-1") con el contexto. */
function renderParcial(dirEspecial, nombre, contexto) {
  const { hb } = crearEntorno(dirEspecial);
  const p = hb.partials[nombre];
  if (!p) throw new Error(`No existe el parcial "${nombre}"`);
  const fn = typeof p === 'function' ? p : hb.compile(p);
  return fn(contexto, { data: { root: contexto } });
}

/** Ficheros cuyos cambios deben recompilar (para watch). */
function dependencias(dirEspecial) {
  return [
    path.join(CORE, 'views'),
    path.join(dirEspecial, 'partials'),
    path.join(dirEspecial, 'includes'),
    path.join(dirEspecial, 'ai2html'),
    path.join(dirEspecial, 'helpers'),
    path.join(dirEspecial, 'pages'),
  ].filter((d) => fs.existsSync(d));
}

module.exports = { crearEntorno, render, renderParcial, dependencias, fuentesDeParciales };

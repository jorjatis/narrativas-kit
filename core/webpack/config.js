/**
 * Config de webpack para UN especial y UN medio.
 *   modo 'dev'    → servidor local (index.html + includes-page.html), sourcemaps.
 *                   Con o.estado, el medio y la plantilla se pueden cambiar en caliente (selector de vista).
 *   modo 'build'  → dist/ minificado con páginas (preview Netlify)
 *   modo 'export' → solo scripts.js + styles.css + assets/vendors (los includes los genera export.js)
 *
 * La carpeta de salida tiene SIEMPRE la misma forma que el FTP:
 *   index.html  styles.css  scripts.js  images/  videos/  audio/  lotties/  vendors/
 */
const fs = require('fs');
const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const { CORE, leerEspecial, resolverMedio, etiquetaMedio, ordenMedio } = require('../lib/especial');
const { render, dependencias } = require('../lib/render');
const { resolverVendors } = require('../lib/vendors');
const { resolverSeccion } = require('../lib/secciones');

const CARPETAS_ASSETS = ['images', 'videos', 'audio', 'lotties', 'fonts', 'data'];

/** Genera especial/.kit/<carpeta>/_medio.scss con las variables del medio (carpeta = id del medio, o 'dev' en el servidor). */
function escribirScssMedio(dir, medio, base, carpeta = medio.id) {
  const genDir = path.join(dir, '.kit', carpeta);
  fs.mkdirSync(genDir, { recursive: true });
  const scss = [
    '// GENERADO por narrativas-kit a partir de medios.js. No editar.',
    `$medio: ${medio.id};`,
    `$grupo: ${medio.grupo};`,
    `$tema: ${medio.tema || 'null'};`,
    `$color-medio: ${medio.colores.primario};`,
    `$color-medio-2: ${medio.colores.secundario || medio.colores.primario};`,
    `$base: '${base || ''}';`,
    '',
  ].join('\n');
  const fichero = path.join(genDir, '_medio.scss');
  if (!fs.existsSync(fichero) || fs.readFileSync(fichero, 'utf8') !== scss) fs.writeFileSync(fichero, scss);
  return genDir;
}

const PLANTILLAS = ['visual', 'standard', 'foto-texto', 'esqueleto'];
const ETIQUETAS_PLANTILLA = { visual: 'Visual', standard: 'Estándar', 'foto-texto': 'Foto texto', esqueleto: 'Solo esqueleto' };

/** Lo que el JS del especial ve como __MEDIO__. */
const medioJs = (m) => ({ id: m.id, nombre: m.nombre, grupo: m.grupo, tema: m.tema, colores: m.colores });

/** Datos del selector de vista (solo dev): medios de medios.js y plantillas, con el activo marcado. */
function datosSelector(ctx, pagina) {
  const medios = Object.entries(ctx.mediosTodos)
    .sort(([, a], [, b]) => ordenMedio(a) - ordenMedio(b))
    .map(([id, v]) => ({ id, etiqueta: etiquetaMedio(v), color: v.colores.primario, activo: id === ctx.medio.id }));
  return {
    pagina,
    medios,
    plantillas: PLANTILLAS.map((id) => ({ id, etiqueta: ETIQUETAS_PLANTILLA[id], activo: id === ctx.plantilla })),
    medioActual: etiquetaMedio(ctx.medio),
    plantillaActual: ETIQUETAS_PLANTILLA[ctx.plantilla],
  };
}

/** Contexto de las plantillas: especial.json + medio + datos del kit. */
function crearContexto(especial, medio, { modo, base = '', vendors = [], plantilla }) {
  const d = especial.datos;
  // Plantilla de la página local: 'visual' (por defecto), 'standard', 'foto-texto' o 'esqueleto' (solo cabecera t3 reducida + footer).
  // Solo afecta a index.html, no a los includes.
  const p = plantilla || d.plantilla || 'visual';
  if (!PLANTILLAS.includes(p)) throw new Error(`Plantilla "${p}" no existe (hay: ${PLANTILLAS.join(', ')})`);
  return {
    ...d,
    metadata: d.metadata || {},
    seccion: resolverSeccion(d.seccion),
    medio,
    plantilla: p,
    esStandard: p === 'standard',
    esFotoTexto: p === 'foto-texto',
    esEsqueleto: p === 'esqueleto',
    // Cabecera y entorno de noticia (v-h--t2, ediciones, ticker…): estándar y foto texto
    esNoticia: p === 'standard' || p === 'foto-texto',
    kit: {
      modo,
      dev: modo === 'dev',
      base,
      css: 'styles.css',
      js: 'scripts.js',
      vendors: vendors.filter((v) => v.conScript).map((v) => `vendors/${v.fichero}`),
    },
  };
}

/** Rehace el contexto en cada compilación: cambios en especial.json o medios.js se ven al guardar. */
function contextoFresco(dir, medioId, modo, plantilla) {
  const especial = leerEspecial(dir);
  const medio = resolverMedio(especial.medios, medioId);
  const ctx = crearContexto(especial, medio, { modo, plantilla, vendors: resolverVendors(especial.datos.vendors) });
  Object.defineProperty(ctx, 'mediosTodos', { value: especial.medios }); // no enumerable: no se cuela en el HTML
  return ctx;
}

/** Hace que webpack vigile plantillas, especial.json y medios.js. */
class VigilarPlantillas {
  constructor(dir) { this.dir = dir; }
  apply(compiler) {
    compiler.hooks.afterCompile.tap('VigilarPlantillas', (compilation) => {
      for (const d of dependencias(this.dir)) compilation.contextDependencies.add(d);
      for (const f of ['especial.json', 'content.hbs']) compilation.fileDependencies.add(path.join(this.dir, f));
      compilation.fileDependencies.add(path.join(CORE, '..', 'medios.js'));
    });
  }
}

function paginas(dir, estado, modo) {
  const lista = [
    { nombre: 'index.html', pagina: 'index', plantilla: path.join(CORE, 'views', 'layouts', 'page.hbs') },
    { nombre: 'includes-page.html', pagina: 'includes', plantilla: path.join(CORE, 'views', 'layouts', 'includes-page.hbs') },
  ];
  const extra = path.join(dir, 'pages');
  if (fs.existsSync(extra)) {
    for (const f of fs.readdirSync(extra).filter((x) => x.endsWith('.hbs'))) {
      lista.push({ nombre: f.replace(/\.hbs$/, '.html'), pagina: f.slice(0, -4), plantilla: path.join(extra, f) });
    }
  }
  return lista.map((p) => new HtmlWebpackPlugin({
    filename: p.nombre,
    inject: false,
    minify: false,
    cache: false,
    templateContent: () => {
      const ctx = contextoFresco(dir, estado.medioId, modo, estado.plantilla);
      if (ctx.kit.dev) ctx.kit.selector = datosSelector(ctx, p.pagina);
      // Para includes-page.hbs: todos los includes del especial, en orden alfabético
      const inc = path.join(dir, 'includes');
      ctx.kit.includes = fs.existsSync(inc)
        ? fs.readdirSync(inc).filter((f) => f.endsWith('.hbs')).sort().map((f) => `includes/${f.replace(/\.hbs$/, '')}`)
        : [];
      return render(dir, p.plantilla, ctx);
    },
  }));
}

/**
 * @param {object} o
 * @param {string} o.dir        carpeta del especial
 * @param {string} o.medioId    id en medios.js
 * @param {'dev'|'build'|'export'} o.modo
 * @param {string} o.salida     carpeta de salida
 * @param {string} [o.base]     URL pública (export) para asset() y $base
 * @param {string} [o.plantilla] 'visual' | 'standard' | 'foto-texto' | 'esqueleto' (si no, la de especial.json)
 * @param {{medioId: string, plantilla?: string}} [o.estado] solo dev: objeto mutable que el servidor cambia
 *        desde el selector de vista. Al cambiarlo hay que llamar a aplicarEstado() e invalidar el compilador.
 */
function crearConfig({ dir, medioId, modo, salida, base = '', plantilla, estado }) {
  const especial = leerEspecial(dir);
  const medio = resolverMedio(especial.medios, medioId);
  const vendors = resolverVendors(especial.datos.vendors);
  const produccion = modo !== 'dev';
  const vivo = modo === 'dev' && estado;
  const est = estado || { medioId, plantilla };
  const genDir = vivo ? escribirScssMedio(dir, medio, base, 'dev') : escribirScssMedio(dir, medio, base);

  const entrada = [];
  const scss = path.join(dir, 'styles', 'styles.scss');
  if (fs.existsSync(scss)) entrada.push(scss);
  const js = path.join(dir, 'js', 'main.js');
  if (fs.existsSync(js)) entrada.push(js);

  const copiar = [];
  for (const c of CARPETAS_ASSETS) {
    const origen = path.join(dir, 'assets', c);
    if (fs.existsSync(origen)) copiar.push({ from: origen, to: c, noErrorOnMissing: true, globOptions: { ignore: ['**/.gitkeep'] } });
  }
  const ai2htmlImg = path.join(dir, 'ai2html');
  if (fs.existsSync(ai2htmlImg)) {
    copiar.push({ from: ai2htmlImg, to: 'images/ai2html', noErrorOnMissing: true, globOptions: { ignore: ['**/*.html', '**/*.hbs', '**/.gitkeep'] } });
  }
  if (modo !== 'export') copiar.push({ from: path.join(CORE, 'assets', 'images', 'logos'), to: 'images/logos' });
  // info.minimized: los vendors ya vienen minificados; así Terser no los toca (ni genera .LICENSE.txt)
  for (const v of vendors) copiar.push({ from: v.ruta, to: v.carpeta ? `vendors/${v.fichero}` : 'vendors/', info: { minimized: true } });

  return {
    mode: produccion ? 'production' : 'development',
    context: dir,
    entry: { scripts: entrada },
    output: {
      path: salida,
      filename: '[name].js',
      publicPath: '',
      clean: true,
      iife: true,
    },
    resolve: {
      alias: { '@core': CORE, '@': dir },
      modules: [path.join(CORE, '..', 'node_modules'), 'node_modules'],
    },
    resolveLoader: { modules: [path.join(CORE, '..', 'node_modules')] },
    devtool: produccion ? false : 'eval-source-map',
    module: {
      rules: [
        {
          test: /\.(c|sc|sa)ss$/,
          use: [
            MiniCssExtractPlugin.loader,
            // url:false → las rutas de url() se quedan tal cual: styles.css vive junto a images/ en local y en el FTP
            { loader: 'css-loader', options: { url: false, sourceMap: !produccion } },
            {
              loader: 'sass-loader',
              options: {
                sourceMap: !produccion,
                sassOptions: { loadPaths: [genDir, path.join(CORE, 'styles'), path.join(dir, 'styles')], quietDeps: true },
              },
            },
          ],
        },
      ],
    },
    optimization: {
      minimize: produccion,
      splitChunks: false,
      runtimeChunk: false,
    },
    performance: { hints: false },
    plugins: [
      new webpack.DefinePlugin({
        // En dev se reevalúa en cada compilación para que el selector de vista pueda cambiar de medio
        __MEDIO__: vivo
          ? webpack.DefinePlugin.runtimeValue(() => JSON.stringify(medioJs(resolverMedio(leerEspecial(dir).medios, est.medioId))), true)
          : JSON.stringify(medioJs(medio)),
        __BASE__: JSON.stringify(base),
      }),
      new MiniCssExtractPlugin({ filename: 'styles.css' }),
      ...(copiar.length ? [new CopyWebpackPlugin({ patterns: copiar })] : []),
      ...(modo === 'export' ? [] : paginas(dir, est, modo)),
      new VigilarPlantillas(dir),
    ],
    stats: 'errors-warnings',
    infrastructureLogging: { level: 'warn' },
  };
}

/** Solo dev: aplica un estado nuevo del selector de vista (valida y reescribe .kit/dev/_medio.scss). */
function aplicarEstado(dir, estado, { medioId, plantilla }) {
  const especial = leerEspecial(dir);
  if (medioId !== undefined) {
    escribirScssMedio(dir, resolverMedio(especial.medios, medioId), '', 'dev');
    estado.medioId = medioId;
  }
  if (plantilla !== undefined) {
    if (!PLANTILLAS.includes(plantilla)) throw new Error(`Plantilla "${plantilla}" no existe (hay: ${PLANTILLAS.join(', ')})`);
    estado.plantilla = plantilla;
  }
  return estado;
}

module.exports = { crearConfig, crearContexto, escribirScssMedio, aplicarEstado, PLANTILLAS };

/**
 * Config de webpack para UN especial y UN medio.
 *   modo 'dev'    → servidor local (index.html + sandbox.html), sourcemaps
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
const { CORE, leerEspecial, resolverMedio } = require('../lib/especial');
const { render, dependencias } = require('../lib/render');
const { resolverVendors } = require('../lib/vendors');

const CARPETAS_ASSETS = ['images', 'videos', 'audio', 'lotties', 'fonts', 'data'];

/** Genera especial/.kit/<medio>/_medio.scss con las variables del medio. */
function escribirScssMedio(dir, medio, base) {
  const genDir = path.join(dir, '.kit', medio.id);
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

/** Contexto de las plantillas: especial.json + medio + datos del kit. */
function crearContexto(especial, medio, { modo, base = '', vendors = [] }) {
  const d = especial.datos;
  return {
    ...d,
    metadata: d.metadata || {},
    medio,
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
function contextoFresco(dir, medioId, modo) {
  const especial = leerEspecial(dir);
  const medio = resolverMedio(especial.medios, medioId);
  return crearContexto(especial, medio, { modo, vendors: resolverVendors(especial.datos.vendors) });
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

function paginas(dir, medioId, modo) {
  const lista = [
    { nombre: 'index.html', plantilla: path.join(CORE, 'views', 'layouts', 'page.hbs') },
    { nombre: 'sandbox.html', plantilla: path.join(CORE, 'views', 'layouts', 'sandbox.hbs') },
  ];
  const extra = path.join(dir, 'pages');
  if (fs.existsSync(extra)) {
    for (const f of fs.readdirSync(extra).filter((x) => x.endsWith('.hbs'))) {
      lista.push({ nombre: f.replace(/\.hbs$/, '.html'), plantilla: path.join(extra, f) });
    }
  }
  return lista.map((p) => new HtmlWebpackPlugin({
    filename: p.nombre,
    inject: false,
    minify: false,
    cache: false,
    templateContent: () => {
      const ctx = contextoFresco(dir, medioId, modo);
      // Para sandbox.hbs: todos los includes del especial, en orden alfabético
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
 */
function crearConfig({ dir, medioId, modo, salida, base = '' }) {
  const especial = leerEspecial(dir);
  const medio = resolverMedio(especial.medios, medioId);
  const vendors = resolverVendors(especial.datos.vendors);
  const produccion = modo !== 'dev';
  const genDir = escribirScssMedio(dir, medio, base);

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
        __MEDIO__: JSON.stringify({ id: medio.id, nombre: medio.nombre, grupo: medio.grupo, tema: medio.tema, colores: medio.colores }),
        __BASE__: JSON.stringify(base),
      }),
      new MiniCssExtractPlugin({ filename: 'styles.css' }),
      ...(copiar.length ? [new CopyWebpackPlugin({ patterns: copiar })] : []),
      ...(modo === 'export' ? [] : paginas(dir, medio.id, modo)),
      new VigilarPlantillas(dir),
    ],
    stats: 'errors-warnings',
    infrastructureLogging: { level: 'warn' },
  };
}

module.exports = { crearConfig, crearContexto, escribirScssMedio };

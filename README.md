# narrativas-kit

Framework común de los especiales de Narrativas: Handlebars + SCSS + JS en módulos, con **un solo `node_modules`**, **multi-medio** (ABC / El Correo / El Diario Montañés…) y **export listo para arrastrar al FTP**.

## Empezar

```bash
npm install                                   # una vez
npm run new                                   # asistente: título, fecha, medio, plantilla…
npm start -- cibeles                          # http://localhost:8080 (+ /includes-page.html)
npm run export -- cibeles                     # → especiales/…/export/abc/  → al FTP
```

`cibeles` puede ser la carpeta completa, el slug o un trozo único del nombre. Si solo hay un especial, se puede omitir.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run new [-- "Título" --medio x --plantilla x]` | Crea `especiales/AAAA-MM-DD-slug/` desde `_plantilla/` con un asistente interactivo (lo que pases sale como respuesta por defecto): pregunta título, fecha, slug, medio (ABC por defecto, PPLL azul o rojo) y plantilla (visual por defecto, estándar, foto texto o solo esqueleto) |
| `npm start -- [especial] [--medio correo] [--plantilla standard] [--port 8081] [--no-open]` | Servidor local con live reload. `index.html` = página completa con cabecera/pie del medio; `includes-page.html` = solo los includes. Abajo a la izquierda hay una pestaña (solo en local) para cambiar el medio (ABC / PPLL rojo / PPLL azul) y la plantilla (visual / estándar / foto texto / solo esqueleto) sin reiniciar |
| `npm run build -- <especial> [--medio x]` | `dist/` minificado (para netlify) |
| `npm run netlify -- <especial> [--medio x] [--sitio nombre] [--borrador]` | build + deploy a **su** sitio de Netlify (`especial.json → netlify.<medio>`). La primera vez pregunta si crear un sitio o usar uno existente y lo guarda. `--borrador` sube un deploy de prueba sin tocar producción. Usa `npx netlify-cli` |
| `npm run export -- <especial> [--medio x \| --todos]` | Genera `export/<medio>/` para el FTP |
| `npm run lista` / `medios` / `vendors` | Especiales (de más nuevo a más antiguo), medios y librerías disponibles |

Si a `start`, `build`, `export` o `netlify` no les pasas el especial, te dejan elegirlo de una lista (↑↓ y Enter), ordenada de más nuevo a más antiguo. Si el especial tiene varios medios y no pasas `--medio`, también preguntan el medio (salvo `export`). Cada comando trabaja **solo con el especial elegido**: la lista solo lee los `especial.json`, así que tener cientos de especiales no lo hace más lento.

Puedes tener varios `npm start` a la vez (uno por medio) con `--port`.

## Estructura

```
medios.js               ÍNDICE DE MEDIOS (fuente única de css, colores, logos, FTP…)
core/                   framework (no se copia: lo comparten todos los especiales)
  views/layouts/        page.hbs (index.html) e includes-page.hbs (includes-page.html)
  views/partials/       base/ (head, header, footer, foot…), kraken-components/, layout/
  views/helpers/        helpers de Handlebars (ifCond, math, inc, default…)
  styles/               _variables (Kraken + medio), _kit, _actions, kraken-components/
  js/                   ready.js (onReady), medio.js (MEDIO, asset()), helpers/
  vendors/              gsap, ScrollTrigger, SplitText, d3, three, lottie, html2canvas…
  cli/ lib/ webpack/    la maquinaria
_plantilla/             lo que copia `npm run new`
especiales/AAAA-MM-DD-slug/
  especial.json         título, fecha, medio(s), vendors, ftp, metadata
  content.hbs           cuerpo del artículo en local (texto + includes)
  includes/*.hbs        CADA FICHERO = UN INCLUDE del CMS (sale como include-<nombre>.html)
  partials/             parciales propios (si se llaman igual que uno del core, lo sustituyen)
  ai2html/              salida de ai2html (parciales "ai2html/<nombre>")
  js/main.js, modules/  módulos ES → se empaquetan en scripts.js
  styles/styles.scss    + components/  → styles.css
  assets/images|videos|audio|lotties|fonts|data
```

## especial.json

```json
{
  "titulo": "Las mil vidas de la Cibeles",
  "slug": "las-mil-vidas-de-la-cibeles",
  "fecha": "2026-07-25",
  "medio": "abc",                       // medio por defecto en dev/export
  "plantilla": "visual",                // "visual" (por defecto), "standard", "foto-texto" o "esqueleto": página local donde se ven los includes
  "seccion": "Gastronomía",             // standard/foto-texto: sección del menú y breadcrumb (core/lib/secciones.js; por defecto España)
  "medios": ["abc", "correo"],          // export --todos genera uno por medio
  "vendors": ["gsap", "ScrollTrigger"], // de core/vendors, en orden de carga
  "includePrefijo": "include-",         // "inc-" si lo prefieres
  "ftp": { "carpeta": "lasmilvidasdelacibeles" },
  "creado": "2026-07-20T10:15:00.000Z",   // lo pone `npm run new`: fecha de la firma (v-ath__p--3)
  "firma": {
    "autores": "<a href=\"…\">Nombre</a> y Narrativas ABC",  // v-ath__p--1 (admite HTML)
    "lugar": "Madrid"                                          // v-ath__p--2 (vacío = no sale)
  },
  "metadata": { … }                     // cabecera del artículo (como antes)
}
```

- `ftp.carpeta`: nombre de la carpeta en el FTP (por defecto el slug). Ruta final: `{cdn}{rutaFtp}/AAAA/MM/DD/{carpeta}/`. Con varios medios se añade `/{medio}`.
- `ftp.url` o `ftp.urls.{medio}` sobrescriben la URL entera si hace falta.
- `netlify.{medio}`: nombre (o ID) del sitio de Netlify al que sube `npm run netlify` ese medio, p. ej. `"netlify": { "abc": "narrativas-fukushima" }`. Lo rellena el propio `netlify` la primera vez. Cada especial va a su sitio: no se usa `netlify link` ni la carpeta `.netlify/`.

Para Netlify basta con hacer login una vez en el equipo: `npx netlify-cli login`.

## Medios

Todo lo que cambia entre medios está en `medios.js` y llega a las tres capas:

- **HBS**: `{{medio.nombre}}`, `{{medio.css}}`, `{{#if medio.esPpll}}`, `{{#if medio.esAbc}}`, `{{#ifMedio "correo" "montanes"}}`, `{{#ifGrupo "ppll"}}`, `{{#ifTema "azul"}}`
- **SCSS** (`@use 'variables' as *;`): `$medio`, `$grupo` (abc|ppll), `$tema` (rojo|azul|null), `$color-medio`, `$color-medio-2`. Las fuentes (`$adl`, `$ats`, `$mcs`…) cambian solas a las PPLL. En CSS: `var(--color-medio)`.
- **JS**: `import { MEDIO } from '@core/js/medio'` → `MEDIO.id`, `MEDIO.grupo`, `MEDIO.tema`, `MEDIO.colores`.

Cambiar de medio = `--medio x` (o `"medio"` en especial.json). Añadir un medio = copiar una entrada de `medios.js`. Los valores `TODO` hacen que el export avise.

## Plantilla: noticia visual o estándar

La página local (`index.html`) imita la noticia donde irán los includes. Por defecto es la **visual** (`voc26-detail-special-visual`, artículo a ancho completo). Con `"plantilla": "standard"` en especial.json (o `--plantilla standard` en dev/build) se usa la **noticia estándar** (`medios.js → cssStandard`): el contenido va en la columna izquierda y la derecha queda vacía. Es solo un esqueleto (sin publicidad ni módulos externos) y no cambia nada del export. Con `"plantilla": "foto-texto"` se usa la **foto texto** (`medios.js → cssFotoTexto`, `voc26-detail-special-photo-text`): cabecera de noticia, foto ancha arriba con el titular centrado debajo y el cuerpo en la columna central; con `metadata.img.exists: false` solo salen los titulares. Con `"plantilla": "esqueleto"` la página solo lleva la cabecera t3 de la visual en su estado reducido (`is-fixed`) y el footer, con el contenido del especial entre medias.

## Export para el FTP

`npm run export -- <especial>` deja en `especiales/<especial>/export/<medio>/`:

```
styles.css  scripts.js  include-*.html  include-recursos.html  includes-list.txt
images/  videos/  audio/  lotties/  vendors/
```

- `scripts.js` es un único fichero clásico (sin `import`), sustituye al `main-full.js` hecho a mano. Arranca con `onReady()`: no hay que borrar el `window.addEventListener('load')`.
- Las rutas `images/…`, `assets/images/…`, `videos/…`, `lotties/…` de los includes y de las cadenas del JS pasan a URL absoluta del FTP. En SCSS usa rutas relativas (`url('images/x.webp')`): `styles.css` vive junto a `images/`. En JS también puedes usar `asset('lotties/x.json')`.
- Includes sin comentarios. `include-recursos.html` lleva el `<link>` y los `<script>` (vendors + scripts.js con `?v=hash`).
- `includes-list.txt`: URLs de todo, líneas `<!-- #include virtual="…" -->` y snippet de CSS/JS.
- Comprobaciones: comentarios, rastros de desarrollo (localhost…), rutas relativas sin resolver (error) e iconos `<use href="#…">` no definidos en el include (aviso). Si hay errores, el comando termina con código 1.

**Subida**: arrastra el *contenido* de `export/<medio>/` a la ruta que indica `includes-list.txt`.

## Apertura: pre-article-header y scroll-indicator

Cada especial trae su propio `includes/pre-article-header.hbs` (no hay uno genérico en el core). Va en el lugar de la foto de cabecera porque `metadata.img.preArticleHeader` es `true` por defecto, y sale como `include-pre-article-header.html`.

El indicador "Desliza hacia abajo" es un parcial del especial: `partials/scroll-indicator.hbs` + `styles/components/_scroll-indicator.scss` + `js/modules/scrollIndicator.js` (aparece al cargar y se oculta al hacer scroll). Se usa con `{{> scroll-indicator}}` dentro del pre-article-header; si no lo quieres, quita esa línea.

## ai2html

En la configuración de ai2html pon `image_source_path: images/ai2html/` y deja la salida (`.html` + imágenes) en `especiales/<especial>/ai2html/`. Se usa como parcial desde un include: `{{> ai2html/mi-grafico}}`. Las imágenes se copian a `images/ai2html/` y sus rutas se hacen absolutas en el export.

## Vendors

Están una sola vez en `core/vendors`. Para actualizar una librería, sustituye el fichero ahí. Las carpetas (`three`, `lil-gui`) y los módulos ESM se copian pero no llevan `<script>`: se importan desde tu código.

## headerBleed: intro a sangre (detrás de la cabecera)

Por defecto la apertura de la noticia visual ocupa el alto de pantalla menos la cabecera (58px desktop / 50px hasta 698px). Para subirla hasta arriba, por detrás de una cabecera transparente (logo en blanco, hamburguesa con fondo, "Iniciar sesión" en blanco…), en `styles.scss` del especial:

```scss
@use 'kit';
@use 'variables' as *;
@use 'headerBleed';
// …resto de @use

@include headerBleed.headerBleed(
  $color: #fff,                 // login e iconos
  $hmb-bg: $cp1,                // fondo de la hamburguesa (null = sin fondo)
  $fondo: linear-gradient(rgba(0, 0, 0, .35), transparent),  // fondo de la cabecera sin fijar
);
```

Todos los parámetros (logo, bordes, hover, botón Suscríbete, alto, selector…) están documentados en `core/styles/_headerBleed.scss`. Cuando la cabecera se fija al hacer scroll (`.is-fixed`) vuelve a ser la del medio. El cintillo de suscripción, si está, se queda encima y la intro empieza debajo. Ejemplo: `especiales/2026-12-02-prueba-intro-a-sangre`.

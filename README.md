# narrativas-kit

Framework común de los especiales de Narrativas: Handlebars + SCSS + JS en módulos, con **un solo `node_modules`**, **multi-medio** (ABC / El Correo / El Diario Montañés…) y **export listo para arrastrar al FTP**.

## Empezar

```bash
npm install                                   # una vez
npm run nuevo -- "Las mil vidas de la Cibeles" --fecha 2026-07-25
npm run dev -- cibeles                        # http://localhost:8080 (+ /sandbox.html)
npm run export -- cibeles                     # → especiales/…/export/abc/  → al FTP
```

`cibeles` puede ser la carpeta completa, el slug o un trozo único del nombre. Si solo hay un especial, se puede omitir.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run nuevo -- "Título" [--fecha AAAA-MM-DD] [--medio abc] [--slug x]` | Crea `especiales/AAAA-MM-DD-slug/` desde `_plantilla/` |
| `npm run dev -- <especial> [--medio correo] [--port 8081] [--no-open]` | Servidor local con live reload. `index.html` = página completa con cabecera/pie del medio; `sandbox.html` = solo los includes |
| `npm run build -- <especial> [--medio x]` | `dist/` minificado (para preview) |
| `npm run preview -- <especial>` | build + `netlify deploy --prod` (usa `npx netlify-cli`) |
| `npm run export -- <especial> [--medio x \| --todos]` | Genera `export/<medio>/` para el FTP |
| `npm run lista` / `medios` / `vendors` | Especiales, medios y librerías disponibles |

Puedes tener varios `dev` a la vez (uno por medio) con `--port`.

## Estructura

```
medios.js               ÍNDICE DE MEDIOS (fuente única de css, colores, logos, FTP…)
core/                   framework (no se copia: lo comparten todos los especiales)
  views/layouts/        page.hbs (index.html) y sandbox.hbs
  views/partials/       base/ (head, header, footer, foot…), kraken-components/, layout/
  views/helpers/        helpers de Handlebars (ifCond, math, inc, default…)
  styles/               _variables (Kraken + medio), _kit, _actions, kraken-components/
  js/                   ready.js (onReady), medio.js (MEDIO, asset()), helpers/
  vendors/              gsap, ScrollTrigger, SplitText, d3, three, lottie, html2canvas…
  cli/ lib/ webpack/    la maquinaria
_plantilla/             lo que copia `npm run nuevo`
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
  "medios": ["abc", "correo"],          // export --todos genera uno por medio
  "vendors": ["gsap", "ScrollTrigger"], // de core/vendors, en orden de carga
  "includePrefijo": "include-",         // "inc-" si lo prefieres
  "ftp": { "carpeta": "lasmilvidasdelacibeles" },
  "creado": "2026-07-20T10:15:00.000Z",   // lo pone `npm run nuevo`: fecha de la firma (v-ath__p--3)
  "firma": {
    "autores": "<a href=\"…\">Nombre</a> y Narrativas ABC",  // v-ath__p--1 (admite HTML)
    "lugar": "Madrid"                                          // v-ath__p--2 (vacío = no sale)
  },
  "metadata": { … }                     // cabecera del artículo (como antes)
}
```

- `ftp.carpeta`: nombre de la carpeta en el FTP (por defecto el slug). Ruta final: `{cdn}{rutaFtp}/AAAA/MM/DD/{carpeta}/`. Con varios medios se añade `/{medio}`.
- `ftp.url` o `ftp.urls.{medio}` sobrescriben la URL entera si hace falta.

## Medios

Todo lo que cambia entre medios está en `medios.js` y llega a las tres capas:

- **HBS**: `{{medio.nombre}}`, `{{medio.css}}`, `{{#if medio.esPpll}}`, `{{#if medio.esAbc}}`, `{{#ifMedio "correo" "montanes"}}`, `{{#ifGrupo "ppll"}}`, `{{#ifTema "azul"}}`
- **SCSS** (`@use 'variables' as *;`): `$medio`, `$grupo` (abc|ppll), `$tema` (rojo|azul|null), `$color-medio`, `$color-medio-2`. Las fuentes (`$adl`, `$ats`, `$mcs`…) cambian solas a las PPLL. En CSS: `var(--color-medio)`.
- **JS**: `import { MEDIO } from '@core/js/medio'` → `MEDIO.id`, `MEDIO.grupo`, `MEDIO.tema`, `MEDIO.colores`.

Cambiar de medio = `--medio x` (o `"medio"` en especial.json). Añadir un medio = copiar una entrada de `medios.js`. Los valores `TODO` hacen que el export avise.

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

# AGENTS.md — narrativas-kit

Guía para agentes que trabajen en este repo. Ver README.md para el uso.

## Reglas

- El framework vive en `core/`. Cada especial (`especiales/<fecha-slug>/`) solo contiene su contenido. No copies cosas del core a un especial salvo para sobrescribirlas a propósito (mismo nombre de parcial en `partials/`).
- Nada específico de un medio se escribe a mano en plantillas, SCSS o JS: sale de `medios.js` (`medio.*` en HBS, `$color-medio`/`$grupo`/`$tema` en SCSS, `MEDIO` en JS).
- Lo que va al CMS son los ficheros de `includes/`. Deben ser autocontenidos: sin dependencias de `content.hbs`, rutas de recursos como `images/…` (el export las hace absolutas).
- El JS se escribe en módulos ES; `js/main.js` arranca con `onReady(initAll)` de `@core/js/ready`. Las librerías de `core/vendors` son globales (`gsap`, `ScrollTrigger`, `d3`, `lottie`…) y se declaran en `especial.json → vendors`.
- Todo JS que se cree en un especial se documenta, en el mismo cambio, en `especiales/<fecha-slug>/JS.md` (uno por especial, en español, una sección por fichero): para qué sirve, marcado que necesita, constantes ajustables, qué hace cada función y qué clases y variables CSS toca. Si se modifica ese JS, se actualiza su sección. Modelo: `especiales/2026-12-21-dover/JS.md`.
- SCSS: cada parcial empieza con `@use 'variables' as *;`. `styles.scss` del especial empieza con `@use 'kit';`.

## Sistema de diseño: Kraken (obligatorio)

- Todo lo que se cree (marcado, estilos, componentes, interacción) sigue el sistema de diseño **Kraken** de Vocento: https://pre-tpl.vocento.com/kraken/
- Antes de crear un componente, busca su equivalente en Kraken y reutiliza su marcado y clases (imagen, galería, juxtapose, scroll story, ficha, cifra, botón, titular `t0-max`…`t9`, cintillo `v-cnt`, iconos del sprite…). Solo se crea algo propio si Kraken no lo tiene, y entonces imitando su nomenclatura y estética.
- Catálogo resumido, esqueleto de la noticia y nomenclatura: skill `.claude/skills/kraken/SKILL.md` (léela antes de maquetar).
- Comprueba el resultado en las variantes de medio que apliquen (ABC, Medios rojos, Medios azules, Six, Mujerhoy).

## Convenciones de marcado (web de Vocento / Kraken)

- Clases cortas con prefijo `v-` y BEM (`v-scrolly__step`, `is-active`). Las clases de la plantilla del medio (`v-c-cmp`, `v-d-p`, `v-a-fig`, `v-fc`…) vienen del CSS del medio (voc26) y no se redefinen.
- Componentes de la web se activan con `data-voc-component` (kraken.js / voonto.js). Los mocks están en `core/views/partials/kraken-components/`.
- Breakpoints: `$screen-xs` 699px, `$screen-ms` 769px, `$screen-sm` 1025px, `$screen-md` 1366px, `$screen-lg` 1660px.

## Verificar

- `npm start -- <especial> --medio <id>` para cada medio del especial.
- `npm run export -- <especial> --todos` debe terminar sin `✖`.

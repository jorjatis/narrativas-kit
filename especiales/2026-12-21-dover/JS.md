# JavaScript del especial «Dover»

Qué hace cada fichero de `js/` y cada función. Si cambias el código, actualiza aquí su sección.

| Fichero | Para qué sirve | Marcado | Estilos |
|---|---|---|---|
| `js/main.js` | Punto de entrada: arranca todos los módulos | – | – |
| `js/modules/doverCollage.js` | Animación de apertura: fotos que caen y «DOVER» en recortes | `includes/pre-article-header.hbs` | `_pre-article-header.scss` |
| `js/modules/doverCronoDiscos.js` | Cronología de discos que avanza con el scroll | `includes/dover-crono-discos.hbs` | `_dover-crono-discos.scss` |
| `js/modules/scrollIndicator.js` | Muestra u oculta el aviso «Desliza hacia abajo» | `partials/scroll-indicator.hbs` | `_scroll-indicator.scss` |

Librerías globales, declaradas en `especial.json → vendors`: `gsap` y `ScrollTrigger`.

Si el marcado de un módulo no está en la página, ese módulo no hace nada.

---

## `js/main.js`

- **Listener de `pagehide`**: al salir de la página pone `history.scrollRestoration = 'manual'`, para que al recargar el navegador no vuelva al punto de scroll anterior y se empiece desde arriba.
- **`initAll()`**: añade la clase `is-ready` al `<body>`, que avisa al CSS de que el JS está en marcha (solo entonces se ocultan las cosas que luego se animan), y llama al `init…` de cada módulo.
- **`onReady(initAll)`**: helper del core. Espera al `load` de la página, pero como mucho 2,5 s desde que el DOM está listo, porque en producción la publicidad puede retrasarlo indefinidamente.

Para añadir un módulo: impórtalo y llama a su `init…` dentro de `initAll()`.

---

## `js/modules/doverCollage.js`

El HTML ya es la escena final; el JS solo monta cómo se llega a ella. La secuencia dura unos 3,2 s:

1. El papel del borde inferior se rasga de izquierda a derecha y las letras de «DOVER» entran con un fundido rápido. Caen ocho fotos, una sobre otra, mientras las letras cambian sin parar entre los logos de los ocho discos.
2. Cae la foto principal.
3. Los recortes se funden con el logo definitivo y entra el subtítulo.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `PHOTO_INTERVAL` | 0,27 s | Tiempo entre una foto y la siguiente |
| `LETTER_INTERVAL` | 0,065 s | Cada cuánto cambia una letra |
| `LETTER_FADE` | 0,25 s | Fundido de entrada de cada letra al empezar (entran casi a la vez, con 0,02 s entre una y otra) |
| `RIP_DURATION` | 1,3 s | Lo que tarda el papel en rasgarse de lado a lado, en un movimiento continuo |
| `ALBUM_COUNT` | 8 | Filas de logos de `images/dover-letras.webp`. Si cambia, hay que ajustar también el `background` en el SCSS |
| `MAX_IMAGE_WAIT` | 2500 ms | Espera máxima a las imágenes antes de empezar |

### Funciones

- **`initDoverCollage({ selector })`**: busca los bloques (`.dover-preh` por defecto) y prepara cada uno.
- **`setup(el)`**: sin GSAP, enseña directamente la escena final. Con GSAP, espera a que el bloque se vea y las imágenes estén listas, añade `is-on` y lanza la animación.
- **`waitUntilVisible(el)`**: promesa que se cumple cuando al menos la mitad del bloque está en pantalla.
- **`preloadImages(el)`**: decodifica las fotos y la imagen de las letras (saca su URL del `background-image`) para que no aparezcan a trozos. Sigue adelante si alguna falla o se agota `MAX_IMAGE_WAIT`.
- **`animate(el, gsap)`**: construye la línea de tiempo. Dentro:
  - **`$(name)`**: atajo para buscar elementos `.dover-preh__<name>`.
  - **`shuffledIndexes(length)`**: lista de índices en orden aleatorio.
  - **`dropPhoto(photo, time, side, duration)`**: hace caer una foto. `side` (−1 o 1) decide desde qué lado llega y hacia dónde gira.
  - **`changeLetter(i, time)`**: cambia una letra al logo de otro disco, con un giro y un desplazamiento mínimos. Cada letra tiene su «baraja» de discos (`decks`): no repite ninguno hasta haberlos sacado todos.
  - **Bucle con `queue`**: reparte los cambios para que todas las letras cambien una vez antes de que ninguna repita.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): hay JS. Sin ella, el SCSS muestra la escena final a los 5 s.
- `is-on`: el bloque ya es visible.
- `--rip` (en el bloque): avance del rasgado del papel, de 0 (sin papel) a 1 (completo). Por defecto vale 1. La forma dentada del frente está en `$rasgado`, en el SCSS.
- `--disco` (en cada letra): número de disco, de 0 a 7, cuyo logo se ve.

---

## `js/modules/doverCronoDiscos.js`

El bloque se queda fijo (con `position: sticky`, desde el CSS) mientras se hace scroll. El recorrido se divide en tantos tramos como discos, y cada tramo muestra uno: portada, datos, posición en la línea de tiempo y barras acumuladas. Funciona igual hacia abajo y hacia arriba.

### De dónde salen los datos

Del HTML, no del JS. Cada `<li class="dover-crono-discos__fila">` lleva los de un disco:

| Atributo | Dónde se ve |
|---|---|
| `data-titulo` | Pie de la portada |
| `data-fecha`, `data-orden` | Texto que acompaña al cursor de la línea |
| `data-canciones`, `data-reproducciones` | Contadores. Número sin puntos: `37054366` |
| `data-top` | Canción más escuchada |
| `--p` (en `style`) | Largo de la barra, de 0 a 1. Lo usa el CSS |

- `data-campo="x"` marca un texto que se sustituye por `data-x`.
- `data-contador="x"` marca una cifra que gira hasta el valor de `data-x`.

**Para añadir o quitar un disco** tienen que coincidir el número de filas, de portadas y de marcas, y el `--n` de la sección.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-crono-discos` | Nombre base de las clases |
| `ENTER_START` | `top 80%` | Punto de la pantalla en el que entran la línea y la primera barra |
| `REEL_LENGTH` | 20 | Dígitos por rodillo: dos vueltas de 0 a 9, para girar sin saltos del 9 al 0 |
| `MIN_SHIFT` | 10 px | Desplazamiento a partir del cual se recalculan las posiciones |

El scroll que dura cada disco se cambia en el SCSS, con `--paso`.

### Funciones

- **`initDoverCronoDiscos({ selector })`**: comprueba que están GSAP y ScrollTrigger, aplica el arreglo del core para el scroll suave de la web de Vocento y prepara cada bloque. Sin esas librerías, enciende todas las barras y la línea y deja el resto como está en el HTML.
- **`setup(el, gsap, ScrollTrigger)`**: localiza los elementos, muestra el primer disco y crea los disparadores de scroll. Dentro:
  - **`placeMilestone()`**: centra el texto de la fecha bajo la marca del disco actual, sin salirse de la línea.
  - **`changeMilestone(data)`**: espera a que el texto termine de desplazarse, lo cambia y lo recoloca sin animación, porque el texto nuevo puede tener otro ancho. Si llega otro disco antes, cancela el cambio pendiente.
  - **`show(index)`**: pasa al disco `index`. Cambia la portada, enciende las barras hasta ese disco, funde los textos que cambian, gira los contadores y mueve el cursor. Si ya es el actual, no hace nada.
  - **`measure()`**: guarda en CSS la altura del bloque fijo, que hace falta para centrarlo, y recoloca la fecha.
  - **`update({ progress })`**: convierte el avance del scroll (de 0 a 1) en un número de disco y llama a `show`.
- **`createCounter(node, gsap)`**: convierte una cifra en un contador de rodillos. Deja además el número completo en un texto oculto para lectores de pantalla. Devuelve `render` y `fit`. Dentro:
  - **`mod10(x)`**: resto entre 10, siempre positivo.
  - **`createSlot()`**: crea un rodillo y lo añade por la izquierda.
  - **`placeReel(slot)`**: mueve el rodillo a su posición actual.
  - **`fit()`**: ajusta el ancho de cada hueco a su dígito y esconde los que sobran. Se repite cuando cargan las tipografías.
  - **`render(value, direction, skipAnimation)`**: lleva el contador a `value`. Crea los rodillos que falten, con su punto de millar, y los gira hacia delante o hacia atrás según `direction`. Con `skipAnimation` coloca la cifra directamente, como en la primera carga.
- **`refreshOnShift(el, sticky, ScrollTrigger)`**: si algo mueve el bloque después de cargar (publicidad, imágenes, el muro de pago) o cambia su altura, recalcula los puntos de scroll. Dentro:
  - **`getTop()`**: posición del bloque en la página.
  - **`check()`**: espera 150 ms sin cambios y, si el desplazamiento llega a `MIN_SHIFT` o la altura es otra, llama a `ScrollTrigger.refresh()`. Se lanza al parar el scroll y cuando cambian de tamaño la página, el artículo (`.v-d`) o el propio bloque.

### Disparadores de scroll

1. **Recorrido principal**: desde que el bloque se queda fijo hasta que se suelta. Decide qué disco toca.
2. **Línea**: la primera vez que asoma, añade `is-in` y la línea avanza desde el origen.
3. **Primera barra**: la primera vez que asoma, la enciende. Hasta entonces espera apagada para que se vea su animación.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): activa los estados iniciales ocultos.
- `is-active` / `is-prev` (portadas): la actual y la anterior, que queda debajo durante el fundido.
- `is-on` (filas): barra visible.
- `is-in` (línea): la línea ya ha entrado.
- `--actual`: índice del disco actual, empezando en 0.
- `--alto`: altura del bloque fijo.
- `--hito-x`: posición horizontal del texto de la fecha.

---

## `js/modules/scrollIndicator.js`

- **`initScrollIndicator({ selector, threshold })`**: busca los avisos (`.scr-ind` por defecto). Si no hay ninguno, termina.
  - **`update()`**: pone `is-visible` mientras el scroll esté por debajo de `threshold` (40 px) y la quita al pasarlo. Al volver arriba, el aviso reaparece. Se ejecuta al cargar y en cada scroll.

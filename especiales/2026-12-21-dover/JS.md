# JavaScript del especial «Dover»

Qué hace cada fichero de `js/` y cada función. Si cambias el código, actualiza aquí su sección.

| Fichero | Para qué sirve | Marcado | Estilos |
|---|---|---|---|
| `js/main.js` | Punto de entrada: arranca todos los módulos | – | – |
| `js/modules/doverCollage.js` | Animación de apertura: fotos que caen y «DOVER» en recortes | `includes/pre-article-header.hbs` | `_pre-article-header.scss` |
| `js/modules/doverCronoDiscos.js` | Ventas y certificaciones de los álbumes, disco a disco con el scroll | `includes/dover-crono-discos.hbs` | `_dover-crono-discos.scss` |
| `js/modules/doverMesa.js` | Mezclador de «Serenade»: cuatro pistas sincronizadas con volumen y pruebas de escucha | `includes/dover-mesa.hbs`, `partials/dover-mesa-canal.hbs`, `partials/dover-mesa-onda-*.hbs` y `partials/doodle-{subrayado,tachon}.hbs` | `_dover-mesa.scss` |
| `js/modules/doverPhotoGrid.js` | Teclado y foco del modal que abre las fotos en grande | `includes/dover-photo-grid.hbs` y `partials/dover-photo-grid-zoom.hbs` | `_dover-photo-grid.scss` |
| `js/modules/doverIngles.js` | Línea de tiempo de los números 1 españoles cantados en inglés, con ficha de cada álbum | `includes/dover-ingles.hbs` y `partials/doodle-circulo.hbs` | `_dover-ingles.scss` |
| `js/modules/doverComparativa.js` | Comparativa de copias vendidas entre Dover y otros grupos en inglés: todas las líneas salen a la vez y solo la de Dover sigue | `includes/dover-comparativa.hbs` | `_dover-comparativa.scss` |
| `js/modules/doverEstilos.js` | Ondas con el peso de cada estilo en la discografía y el punto de inflexión, con ficha de cada disco | `includes/dover-estilos.hbs` y `partials/dover-estilos-ondas.hbs` | `_dover-estilos.scss` |
| `js/modules/doverTreemap.js` | Treemap de las escuchas en Spotify por disco y canción, con ficha de cada recuadro | `includes/dover-treemap.hbs` y `partials/dover-treemap-discos.hbs` | `_dover-treemap.scss` |
| `js/modules/doverViaje.js` | «Un viaje de ida y vuelta»: etapas de Dover con un rombo por disco | `includes/dover-viaje.hbs` | `_dover-viaje.scss` |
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

El HTML ya es la escena final; el JS solo monta cómo se llega a ella. La secuencia dura unos 3 s:

1. El papel del borde inferior se rasga de izquierda a derecha y las letras de «DOVER» entran con un fundido rápido. Caen ocho fotos, una sobre otra, mientras las letras cambian sin parar entre los logos de los ocho discos.
2. Cae la foto principal, al mismo compás y con la misma caída que las demás.
3. Los recortes se funden con el logo definitivo y entra el subtítulo.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `PHOTO_INTERVAL` | 0,27 s | Tiempo entre una foto y la siguiente, también antes de la principal |
| `PHOTO_DURATION` | 0,36 s | Lo que tarda en asentarse cada foto, la principal incluida |
| `LETTER_INTERVAL` | `PHOTO_INTERVAL` | Cada cuánto cambia cada letra. Las cinco van desfasadas a partes iguales (`LETTER_INTERVAL / 5`), así que siempre hay un cambio cada 0,054 s y ninguna se adelanta ni se queda quieta |
| `LETTER_FADE` | 0,25 s | Fundido de entrada de cada letra al empezar (entran casi a la vez, con 0,02 s entre una y otra) |
| `RIP_DURATION` | 1,3 s | Lo que tarda el papel en rasgarse de lado a lado, en un movimiento continuo |
| `LOGO_FADE` | 0,6 s | Fundido de entrada del logo blanco definitivo. |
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
  - **`dropPhoto(photo, time, side)`**: hace caer una foto en `PHOTO_DURATION`. `side` (−1 o 1) decide desde qué lado llega y hacia dónde gira.
  - **`changeLetter(i, time)`**: cambia una letra al logo de otro disco, con un giro y un desplazamiento mínimos. Cada letra tiene su «baraja» de discos (`decks`): no repite ninguno hasta haberlos sacado todos.
  - **Reparto de cambios**: baraja el orden de las letras una vez y le da a cada una un hueco fijo (`slot`) dentro del intervalo. Desde ahí, cada letra cambia cada `LETTER_INTERVAL`, con ritmo constante.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): hay JS. Sin ella, el SCSS muestra la escena final a los 5 s.
- `is-on`: el bloque ya es visible.
- `--rip` (en el bloque): avance del rasgado del papel, de 0 (sin papel) a 1 (completo). Por defecto vale 1. La forma dentada del frente está en `$rasgado`, en el SCSS.
- `--disco` (en cada letra): número de disco, de 0 a 7, cuyo logo se ve.

---

## `js/modules/doverCronoDiscos.js`

El bloque se queda fijo (con `position: sticky`, desde el CSS) mientras se hace scroll. El recorrido se divide en tantos tramos como discos, y cada tramo muestra uno: vinilo, fecha y certificación en la línea de tiempo y barra. Las fechas y las barras se van acumulando. Funciona igual hacia abajo y hacia arriba.

Las portadas forman una pila de vinilos. Al avanzar, el de arriba sale por la izquierda y vuelve hacia la derecha metiéndose debajo de la pila, y queda a la vista el siguiente. Al retroceder hace el camino inverso: el anterior sale de debajo por la izquierda y se posa encima. No hay fundidos.

### De dónde salen los datos

Del HTML, no del JS. Son las copias mínimas que certifica Promusicae (hoja `Certificaciones` de `docs/Datos.xlsx`). Fuera quedan los recopilatorios y «Complications».

- `--desde` y `--hasta` (en la figura): primer y último año. Colocan las fechas a escala; por debajo de 769 px no caben así y van repartidas por igual.
- `--n` (en la figura): número de discos.
- `--i` y `--a` (en cada `<li class="dover-crono-discos__hito">`): orden, desde 0, y año.
- `--p` (en cada `<li class="dover-crono-discos__fila">`): largo de la barra, de 0 a 1 (copias entre 400.000).
- `dover-crono-discos__fila--sin`: disco sin cifra. No lleva barra.

«Sister» sale sin datos porque no tiene certificación. ABC publicó el 28 de julio de 2023 que vendió 700 copias (`docs/ENTREVISTAS HEMEROTECA`).

**Para añadir o quitar un disco** tienen que coincidir el número de hitos, de portadas y de filas, y el `--n`.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-crono-discos` | Nombre base de las clases |
| `ENTER_START` | `top 80%` | Punto de la pantalla en el que entran la línea y la primera barra |
| `MIN_SHIFT` | 10 px | Desplazamiento a partir del cual se recalculan las posiciones |
| `PILE_SLOTS` | 4 puestos | Desplazamiento de cada puesto de la pila, en % del vinilo; el primero es el de arriba. Del cuarto vinilo en adelante comparten el último |
| `PILE_TILTS` | de −3,8° a 3,6° | Giro propio de cada vinilo dentro de la pila |
| `TOP_TILT` | 0,25 | Parte de ese giro que conserva el vinilo cuando está arriba (0 = recto) |
| `PILE_OUT` | −104 %, 2 %, −5° | Punto más alejado del recorrido. Ahí pasa de estar encima a estar debajo, así que tiene que quedar fuera de la pila: con menos de un 100 % se nota el salto |
| `PILE_DURATION` | 0,8 s | Recorrido completo: la mitad para salir y la mitad para volver |

El scroll que dura cada disco se cambia en el SCSS, con `--paso`.

### Funciones

- **`initDoverCronoDiscos({ selector })`**: comprueba que están GSAP y ScrollTrigger, aplica el arreglo del core para el scroll suave de la web de Vocento y prepara cada bloque. Sin esas librerías, enciende todas las barras, las fechas y la línea y deja el resto como está en el HTML.
- **`setup(el, gsap, ScrollTrigger)`**: localiza los elementos, muestra el primer disco y crea los disparadores de scroll. Dentro:
  - **`show(index)`**: pasa al disco `index`. Pasa los vinilos de la pila, enciende las fechas y las barras hasta ese disco y alarga la línea. Si ya es el actual, no hace nada.
  - **`measure()`**: guarda en CSS la altura del bloque fijo, que hace falta para centrarlo.
  - **`update({ progress })`**: convierte el avance del scroll (de 0 a 1) en un número de disco y llama a `show`.
- **`createPile(covers, gsap)`**: maneja la pila de vinilos. Devuelve `show`. Dentro:
  - **`depthOf(i)`**: cuántos vinilos tiene encima el `i`. La pila es circular, así que siempre quedan vinilos debajo, también en el último disco.
  - **`slotOf(i)`**: posición y giro que le tocan al vinilo `i` según su profundidad.
  - **`setLayer(i, zIndex)`**: cambia su `z-index`.
  - **`restack()`**: ordena los `z-index` de los vinilos que no están en movimiento.
  - **`stop(i)`**: cancela el recorrido del vinilo `i`.
  - **`settle(i)`**: lleva el vinilo `i` a su puesto.
  - **`fly(i, toTop)`**: recorrido por la izquierda. Con `toTop` pasa de debajo a encima; sin él, de encima a debajo. Si ya está en el lado que toca (por cambiar de sentido a medio camino), solo lo recoloca. El cambio de capa se hace en **`comeBack()`**, en el punto más alejado.
  - **`show(index, direction, skipAnimation)`**: pone arriba el vinilo `index`. Con `skipAnimation`, o si el usuario ha pedido menos movimiento en su sistema, los coloca directamente.
- **`refreshOnShift(el, sticky, ScrollTrigger)`**: si algo mueve el bloque después de cargar (publicidad, imágenes, el muro de pago) o cambia su altura, recalcula los puntos de scroll. Dentro:
  - **`getTop()`**: posición del bloque en la página.
  - **`check()`**: espera 150 ms sin cambios y, si el desplazamiento llega a `MIN_SHIFT` o la altura es otra, llama a `ScrollTrigger.refresh()`. Se lanza al parar el scroll y cuando cambian de tamaño la página, el artículo (`.v-d`) o el propio bloque.

### Disparadores de scroll

1. **Recorrido principal**: desde que el bloque se queda fijo hasta que se suelta. Decide qué disco toca.
2. **Línea**: la primera vez que asoma, añade `is-in` y la línea avanza desde el origen.
3. **Primera barra**: la primera vez que asoma, la enciende. Hasta entonces espera apagada para que se vea su animación.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): activa los estados iniciales ocultos.
- `is-active` (portadas e hitos): el actual. En móvil solo se lee la certificación del hito actual.
- `transform`, `opacity` y `z-index` de cada portada los escribe GSAP en línea.
- `is-on` (hitos y filas): ya se ha llegado a ese disco.
- `is-in` (`__tiempo`): la línea ya ha entrado.
- `--i` y `--a` (`__tiempo`): los del disco actual. Marcan hasta dónde llega la línea negra.
- `--alto` (bloque): altura del bloque fijo.
- `--portada` (SCSS): tamaño de la portada. Se ajusta al alto de la pantalla para que quepa todo.

---

## `js/modules/doverMesa.js`

Mezclador de «Serenade». Reproduce a la vez voz, bajo, batería y guitarras, y deja subir, bajar, aislar o silenciar cada una. Usa Web Audio, sin librerías. Los audios se descargan cuando el bloque se acerca a la pantalla y se decodifican con el primer play.

El fragmento suena en bucle. Se para solo al salir el bloque de la pantalla o al cambiar de pestaña.

### Marcado

- El play, la animación de sonido y los botones son componentes de Kraken (`v-ply`, `v-asn` y `v-btn`), con los estilos del medio. El `v-ply` no lleva `data-voc-component="player"` a propósito: lo maneja este módulo, no la web.
- Cada canal (`partials/dover-mesa-canal.hbs`) lleva `data-pista` (nombre interno) y `data-src` (su mp3). El `value` de su `<input type="range">` es el volumen de salida: **con los cuatro en ese valor suena la mezcla original**.
- Los botones de «Prueba a escuchar» dicen qué hacen con `data-solo` o `data-mute`: nombres de pista separados por espacios.
- La cabecera (`.dover-mesa__cab`) lleva el vinilo a la izquierda del texto. Su hueco ya cuenta con el disco abierto, así que el texto no se mueve cuando sale. El alto de la portada es `--funda`, en el SCSS: el del bloque de texto en escritorio y el del titular en móvil.

### Garabatos (SVG)

Trazos de rotulador con `pathLength="100"`, que debe cuadrar con el `stroke-dasharray` del SCSS. `--w` es el grosor de cada uno. Los anima el CSS; el JS solo pone las clases.

- `partials/doodle-subrayado.hbs`: la raya bajo «Serenade». Se dibuja al llegar al bloque, justo después de salir el disco.
- `partials/doodle-tachon.hbs`: el aspa que tacha el celo cuando la pista no se oye. Son dos líneas, una por brazo, y van por encima del nombre.

Los mp3 y las formas de onda salen de `scripts/serenade.js` (`node scripts/serenade.js`, necesita ffmpeg). Son 14 compases justos del tema completo de `docs/`, desde el segundo `INICIO`, con el final fundido con el principio para que la repetición no se note. Cada mp3 lleva `MARGEN` segundos de más por delante y por detrás, porque cada navegador deja un silencio distinto al descodificarlo. Si ahí cambian `MARGEN` o `BUCLE`, hay que cambiar aquí `LOOP_START` y `LOOP_LENGTH`. El CDN guarda los ficheros un año: si se cambia un mp3 ya publicado, hay que darle otro nombre.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-mesa` | Nombre base de las clases |
| `LOOP_START` | 0,1 s | Dónde empieza el bucle dentro del mp3 (antes hay un margen de seguridad) |
| `LOOP_LENGTH` | 27,154 s | Duración del bucle: 14 compases justos |
| `MAX_BOOST` | 8 dB | Cuánto se amplifica una pista con el fader a 100 |
| `GAIN_RAMP` | 0,015 s | Suavizado de los cambios de volumen, para que no chasqueen |
| `CUT_FADE` | 0,04 s | Fundido al parar, arrancar o saltar |
| `METER_FLOOR` | 42 dB | Margen del vúmetro: por debajo de −42 dB queda vacío |
| `METER_FALL` | 1,8 por segundo | Velocidad a la que cae el vúmetro |
| `PRELOAD_MARGIN` | 200 px | Distancia a la pantalla a la que empieza la descarga |
| `ENTER_MARGIN` | 25 % | Parte baja de la pantalla que no cuenta: la cabecera tiene que verse entera por encima para que salga el disco y se subraye «Serenade» |
| `TEXTS` | – | Textos que escribe el JS |

### Funciones

- **`initDoverMesa({ selector })`**: busca los bloques (`.dover-mesa` por defecto) y prepara cada uno.
- **`setup(el)`**: localiza los elementos, crea el reproductor y conecta los controles. Si se mueve el fader de una pista que una prueba ha silenciado, vuelve a oírse. Las pruebas arrancan la música si está parada y recuperan el volumen de una pista que estuviera a 0; pulsar la que está encendida devuelve la canción completa. La indicación «Sube o baja cada pista» solo sale en escritorio y desaparece al tocar cualquier fader. Dentro:
  - **`$(name, root)`** y **`$$(name)`**: atajos para buscar uno o todos los `.dover-mesa__<name>`.
  - **`hideHint()`**: esconde la mano y «Sube o baja cada pista» al agarrar cualquier fader o moverlo con el teclado.
  - **`isAudible(track)`**: si la pista se oye: volumen por encima de 0 y no silenciada por una prueba.
  - **`isPresetOn(preset)`**: si los solos y mutes actuales son justo los de esa prueba.
  - **`update()`**: lleva el estado al sonido y a la pantalla: ganancia, posición de la tapa, cifra, estado y prueba encendida.
  - **`showPosition(position)`**: mueve la barra, el avance de las ondas y el tiempo.
  - **`showState(state)`**: aplica `loading`, `playing`, `paused` o `error`. El aviso solo tiene texto al cargar y al fallar.
  - **`paint(time)`**: bucle de cada fotograma: vúmetros y posición. Se detiene cuando no suena nada y los vúmetros han caído.
  - **`play()`** y **`pause()`**: arrancan y paran. Si se pulsa pausa mientras carga, no llega a sonar. Si falla la carga, otro play lo reintenta.
- **`createPlayer(urls)`**: el motor de audio, sin tocar la página. Devuelve:
  - **`preload()`**: descarga los mp3 una sola vez; si falla, permite reintentar.
  - **`unlock()`**: crea o reanuda el audio. Tiene que llamarse dentro del clic, porque el navegador lo exige. Pone un limitador a la salida y pide a iOS que suene aunque el iPhone esté en silencio.
  - **`load()`**: decodifica los audios.
  - **`play()`**, **`pause()`** y **`seek(time)`**: arrancan las cuatro pistas en el mismo instante, las paran o saltan. `pause()` suspende el audio para no gastar batería.
  - **`setGain(i, gain)`**: ganancia de una pista.
  - **`getLevel(i)`**: nivel de una pista ahora mismo, de 0 a 1.
  - **`getPosition()`** e **`isPlaying()`**: posición en el bucle y si está sonando.
  - **`stopSources()`** (interna): corta lo que suena con un fundido.
- **`revealOnEnter(target, el)`**: la primera vez que la cabecera se ve entera, añade `is-visto` al bloque y deja de vigilar.
- **`makeDraggable(cap, input)`**: arrastra la tapa con ratón o dedo. Solo responde si se agarra la tapa: pulsar en el resto del carril no hace nada. El `<input>` invisible es el control real, para el teclado y los lectores de pantalla. Dentro:
  - **`valueAt(y)`**: convierte una altura de la pantalla en un volumen.
  - **`setValue(value)`**: cambia el `<input>` y avisa con un evento `input`.
- **`toGain(volume, unity)`**: convierte el volumen del fader (0 a 100) en ganancia. En `unity`, el valor de salida, es 1.
- **`formatTime(seconds)`**: pasa segundos a `00:00`.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): hay JS. Sin ella, el disco y el subrayado se ven ya puestos.
- `is-visto` (bloque): ya se ha llegado a él. Abre el vinilo y dibuja el subrayado.
- `is-play`, `is-load` (bloque y `v-ply`): sonando y cargando. Con `is-play` en el bloque, el vinilo gira. Con cualquiera de las dos en el `v-ply`, el botón del play se queda hundido hasta la pausa. En el `v-ply` las usa el CSS de Kraken.
- `is-active` (`v-ply`): ya se ha dado al play o se ha movido la barra. Hasta entonces solo se ve la duración.
- `is-usada` (bloque): ya se ha tocado algún fader. Esconde la mano y «Sube o baja cada pista».
- `is-mute` (canal): no se oye, por una prueba o por volumen 0. Tacha su celo.
- `is-agarrado` (tapa): se está arrastrando la tapa.
- `aria-pressed` (botones): encendido o apagado.
- `--v` (canal): volumen, de 0 a 1.
- `--nivel` (vúmetro): nivel, de 0 a 1.
- `--avance` (barra y ondas): avance, de 0 a 1. Esta y `--nivel` cambian en cada fotograma: van en el elemento que las usa, no en el bloque, para no recalcular los estilos de todo.

---

## Gráfico «Serenade» (sin JS)

`includes/dover-subida.hbs` es estático: no lleva JS.

La sección lleva `data-provisional` porque **los puestos de Dover antes del número 1 (13, 11, 11, 7 y 5) son los del boceto y están sin contrastar**. Las canciones que fueron número 1 salen de la hoja `N1_los40` de `docs/Datos.xlsx`, del 13 de septiembre al 18 de octubre de 1997.

- `--s` y `--p` (en cada punto): semana, desde 0, y puesto.
- `--semanas` y `--puestos` (en la sección): columnas y filas.
- **Para cambiar un puesto**: el `--p` del punto, su texto y el `points` del `<polyline>`, donde cada pareja es `semana,puesto − 1`.
- `--alto` (SCSS): altura del gráfico.

---

## `js/modules/doverPhotoGrid.js`

Las ocho fotos se abren en grande con el modal de zoom de Kraken (`v-mdl--t5`). **Lo abre y lo cierra `kraken.js`**, que ya carga la web, a partir del `popovertarget` de cada botón. Este módulo solo añade el teclado. No usa librerías.

### Marcado

- Cada foto es un `<button popovertarget="dover-foto-N">`.
- Cada modal sale de `partials/dover-photo-grid-zoom.hbs`, con `n`, `ancho`, `alto` y `alt`. Van fuera de los botones porque estos están girados, y un `transform` descolocaría el modal.
- La foto grande es `images/photo-grid-0N-big.webp`, sin el marco de polaroid (la pequeña es `photo-grid-0N-frame.webp`). Mide 2.000 px de lado como mucho y nunca se amplía por encima de su tamaño real. Los originales están en `docs/Fotografías/FOTOS ANTIGUAS`.

### Funciones

- **`initDoverPhotoGrid({ selector })`**: busca los bloques (`.dover-photo-grid` por defecto) y prepara cada uno.
- **`setup(el)`**: vigila cuándo se abre y se cierra cada modal. Al abrir lleva el foco al botón de cerrar y al cerrar lo devuelve a la foto. Escape cierra, y el tabulador no sale del modal.

### Clases CSS

- `is-open` (modal) e `is-overflow` (`<body>`): las pone `kraken.js`.

---

## `js/modules/doverIngles.js`

Línea de tiempo de los 12 álbumes españoles cantados en inglés que fueron número 1. Al pulsar un cuadrado, o con las flechas, la ficha se mueve hasta él y enseña sus datos. Empieza en Dover. No usa librerías.

### De dónde salen los datos

Del HTML; el origen es la hoja `españoles en inglés` de `docs/Datos.xlsx`. Cada `<li class="dover-ingles__album">` es un álbum:

| Dato | Dónde se ve |
|---|---|
| `--a` | Posición en la línea: el año con decimales (17 sep 2001 = `2001.71`) |
| `--n` | Piso (en móvil, columna), desde 0. Evita que se tapen los que caen en fechas muy próximas |
| `--d` | Solo en móvil: píxeles que se separa el cuadrado de su fecha exacta para no pisar al vecino. El punto del eje marca la fecha real |
| `data-artista`, `data-album`, `data-fecha`, `data-semanas`, `data-idioma`, `data-genero` | Textos de la ficha |
| `data-portada` | Ruta de la portada (`images/…`). Sin él, la ficha enseña un vinilo genérico |

Las portadas son `images/dover-ingles-01.webp` a `12.webp`, en orden de fecha (la 03 no existe: Dover usa `dover-vinilo-04.webp`). Vienen de Apple Music: **hay que confirmar los derechos antes de publicar**.

- `data-campo="x"` marca el texto de la ficha que se sustituye por `data-x`.
- `data-paso` (flechas): cuántos álbumes avanza, −1 o 1.
- `dover-ingles__q--en`, `--may` y `--bi`: color del cuadrado según el idioma.
- `--desde` y `--hasta` (en la sección): años en los que empieza y acaba la línea.
- El hueco sin números 1 va de `--a` a `--b` en `.dover-ingles__hueco`.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-ingles` | Nombre base de las clases |
| `ENTER_MARGIN` | 20 % | Parte baja de la pantalla que no cuenta para dar la línea por vista |

### Funciones

- **`initDoverIngles({ selector })`**: busca los bloques (`.dover-ingles` por defecto) y prepara cada uno.
- **`setup(el)`**: localiza los elementos y conecta los cuadrados y las flechas. Las flechas dan la vuelta al llegar a un extremo. En móvil, si la ficha termina de moverse fuera de la pantalla, la página se desplaza lo justo para enseñarla. Dentro:
  - **`show(index)`**: pasa al álbum `index`: marca su cuadrado, cambia los textos y la portada y mueve la ficha. Si ya es el actual, no hace nada.
- **`revealOnEnter(target, el, onReveal)`**: la primera vez que asoma la línea, añade `is-visto` al bloque, deja de vigilar y llama a `onReveal`, que precarga las portadas para que no tarden al cambiar de ficha.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): hay JS. Sin ella, los cuadrados y el círculo se ven ya puestos.
- `is-visto` (bloque): los cuadrados aparecen por orden de fecha y se dibuja el círculo de Dover.
- `aria-pressed` (cuadrados): el que está en la ficha.
- `--actual` (bloque): año del álbum actual. Coloca la ficha y el tallo que la une al cuadrado.
- `--nivel` y `--ajuste` (bloque): los `--n` y `--d` del álbum actual. Colocan el tallo.

Por debajo de 699 px la línea es vertical, todo desde el SCSS: `--alto` es su altura, `--ejeX` la posición del eje, y `--fichaX` y `--fichaAlto` el sitio y la altura mínima de la ficha (240 px por debajo de 360 px de pantalla, donde nombres e idiomas ocupan dos líneas). En esas pantallas `--subeTexto` separa el texto del hueco de la ficha de abajo. La ficha queda a la altura del cuadrado, pero a partir de 2007 baja al final para no tapar el texto del hueco. Las flechas (`__pasos`) se quedan fijas bajo la cabecera, a `--navHeight` más 12 px, mientras se recorre el bloque; el texto de ayuda no.

---

## `js/modules/doverComparativa.js`

Compara las copias vendidas de «Devil Came to Me» con las de los grupos que cita el texto. De los doce solo hay cifras publicadas de tres; los otros nueve no salen en el gráfico. Al entrar en pantalla, todas las líneas salen a la vez y a la misma velocidad; cada una se para en su cifra y la de Dover sigue, con el disco en la punta. Las líneas están a escala. Usa `gsap`.

### De dónde salen los datos

Del HTML. Cada `<li class="dover-comparativa__fila">` es un grupo, por orden de año:

| Dato | Qué es |
|---|---|
| `--max` (en el bloque) | Copias que ocupan todo el ancho (400.000) |
| `--c` (en la fila) | Copias del disco: longitud de la línea |
| `data-copias` (en `__valor`) | La misma cifra, para el contador. Tiene que coincidir con `--c` |
| `dover-comparativa__sr` | La cifra para lectores de pantalla. No cambia con el contador |

Origen de cada cifra (consultado el 22 de diciembre de 2026). Salvo la de Dover, no son certificaciones, sino cifras de prensa y de webs musicales, casi todas redondeadas a la baja:

| Grupo y disco | Copias | Fuente |
|---|---|---|
| Australian Blonde, «Pizza Pop» (1993) | 20.000 | [La Fonoteca](https://lafonoteca.net/disco/pizza-pop/), tras «Historias del Kronen». Amparo Llanos recuerda 8.000 [antes de 1997](https://talentoabordo.com/en/music/dover-devil-came-to-me-25-anniversary) |
| The Killer Barbies, «Dressed to Kiss» (1995) | 10.000 | [La Fonoteca](https://lafonoteca.net/grupo/the-killer-barbies/) y [Wikipedia](https://es.wikipedia.org/wiki/Killer_Barbies) («más de») |
| Dover, «Devil Came to Me» (1997) | 400.000 | Cuatro discos de platino (hoja `Certificaciones` de `docs/Datos.xlsx`) y «Music & Media» («más de»). Otras fuentes hablan de entre 500.000 y 800.000 |
| Sexy Sadie, «It’s Beautiful, It’s Love» (1998) | 15.000 | [La Fonoteca](https://lafonoteca.net/grupo/sexy-sadie/) («más de») |

El «casi nueve veces» del titular sale de 400.000 entre 45.000 (8,9). Si cambia una cifra, hay que rehacerlo.

De El Inquilino Comunista, Undershakers, Penélope Trip, Vancouvers, Pribata Idaho, Manta Ray, Cecilia Ann, Parkinson D.C. e Insanity Wave no aparecen ventas en La Fonoteca (salvo Insanity Wave, que no tiene ficha), en Wikipedia ni en prensa. **Ojo:** la biografía y los títulos de Cecilia Ann que se encuentran están en español; conviene confirmar que cantaran en inglés.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-comparativa` | Nombre base de las clases |
| `ENTER_MARGIN` | 15 % | Parte baja de la pantalla que no cuenta para empezar |
| `START_DELAY` | 0,1 s | Espera antes de que salgan las líneas |
| `DURATION` | 1,4 s | Lo que tarda Dover en llegar a su cifra. Arranca rápido y frena al final (`power2.out`) |

### Funciones

- **`initDoverComparativa({ selector })`**: busca los bloques (`.dover-comparativa` por defecto) y prepara cada uno. Sin `gsap`, sin `IntersectionObserver` o con «reducir movimiento» activado no hace nada y el gráfico se ve ya completo.
- **`setup(el)`**: lee las cifras, pone todo a cero y espera a que asome la fila de Dover para animar. Dentro:
  - **`place(sold)`**: coloca las líneas y los contadores como si cada grupo llevara `sold` copias, sin pasar de su cifra.
- **`format(number)`**: redondea y pone los puntos de millar.
- **`onEnter(target, callback)`**: llama a `callback` la primera vez que se ve la mitad del elemento y deja de vigilar.

### Clases y variables CSS

- `--v` (bloque): copias alcanzadas en cada momento. Sin ella, las líneas están completas.
- `--punta` (SCSS): dónde acaba cada línea, el menor entre `--v` y `--c`. Coloca también la cifra. Va en la fila porque necesita su `--c`.
- `--centro` (SCSS): lo mismo para la portada y la cifra de Dover, sin dejar que al empezar tapen el nombre.
- `--disco` (SCSS): tamaño de la portada.
- `dover-comparativa__fila--dover`: la fila destacada; también es la que dispara la animación.

---

## `js/modules/doverEstilos.js`

**Bloque guardado: ahora no sale en la página.** Lo sustituye «Un viaje de ida y vuelta» (`doverViaje.js`). Conserva todos sus ficheros, y su JS no hace nada mientras no esté el marcado. Para recuperarlo, en `content.hbs` se cambia `{{> includes/dover-viaje }}` por `{{> includes/dover-estilos }}`. El export sigue generando su include: no hay que subirlo al CMS.

Gráfico de ondas con el peso de cada estilo en la discografía de Dover y el punto de inflexión de 2006. Las ondas, los rótulos y los discos ya vienen en el HTML; el JS mueve la ficha y la línea al disco más cercano y lanza la aparición. Empieza en «Follow The City Lights». En móvil, la línea baja con el scroll y la ficha cambia sola de disco, desde 1995. No usa librerías.

### De dónde salen los datos

La figura lleva `data-provisional` porque **no hay datos detrás: los grosores están medidos a ojo sobre el boceto** (`docs/Dover_draft_00.pdf`), y de ellos salen también el estilo dominante y los secundarios de cada ficha. El pie avisa de que es una representación orientativa. En el boceto hay una onda sin nombre entre el grunge y el giro melódico: aquí se ha interpretado como «Rock», la misma que vuelve en 2015.

**`partials/dover-estilos-ondas.hbs` no se edita a mano**: se cambian los valores en `scripts/estilos.js` y se ejecuta `node scripts/estilos.js`. Se ajustan:

| Constante | Qué controla |
|---|---|
| `GROSOR` | Grosor de cada estilo por año. Los años con decimales son puntos intermedios que solo dan forma a la curva. Cada año de `DISCOS` necesita su fila |
| `TOTAL` | Grosor que ocupa todo el alto. Si una fila lo supera, el script se para y avisa |
| `ESTILOS` | Orden de las ondas, de arriba abajo, con su color, el de su texto, su rótulo y `sitios`: el año en el que va cada rótulo en escritorio y en móvil. Los colores son los de los discos en el treemap |
| `DISCOS` | Año, nombre, `corto` (nombre abreviado bajo la onda), `tipo`, `portada` (final del nombre de `dover-vinilo-….webp`; sin él, la ficha enseña un vinilo genérico) y `estrecho` (parte el nombre en dos líneas para no pisar al vecino) |
| `MINIMO` | Parte del grosor (8 %) que necesita un estilo para salir en la ficha |
| `SANGRE` | Cuánto siguen las ondas, en recto, más allá del primer y del último año (en milésimas del ancho) para llegar al borde de la pantalla |
| `INICIAL` | Disco que sale marcado. Si cambia, hay que cambiar también la ficha y el `--actual` de `includes/dover-estilos.hbs` |

Las portadas de «2» y «The Remixes» (`dover-vinilo-recopilatorio.webp` y `dover-vinilo-remixes.webp`) vienen de Apple Music: **hay que confirmar los derechos antes de publicar**.

El script dibuja dos versiones: horizontal y, por debajo de 699 px, vertical, con el tiempo hacia abajo.

### Marcado

- `--desde` y `--hasta` (en la figura): primer y último año.
- `--a` (disco y rótulo): año en el que se coloca. `--c`: altura del rótulo. `--am` y `--cm`: lo mismo en móvil. `--halo`: color de la onda, que separa el rótulo de la línea.
- `data-campo="x"` marca el texto de la ficha que se sustituye por el `data-x` del disco. `data-color` es el color del cuadradito y `data-portada`, la portada.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-estilos` | Nombre base de las clases |
| `ENTER_MARGIN` | 25 % | Parte baja de la pantalla que no cuenta para dar el gráfico por visto |
| `READING_LINE` | 0,55 | Solo en móvil: altura de la pantalla (0 arriba, 1 abajo) que decide el disco al hacer scroll |
| `TAP_HOLD` | 60 px | Solo en móvil: scroll que hay que hacer tras pulsar un disco para que el scroll vuelva a mandar |

### Funciones

- **`initDoverEstilos({ selector })`**: busca los bloques (`.dover-estilos` por defecto) y prepara cada uno.
- **`setup(el)`**: localiza los elementos y conecta los discos (clic, toque o teclado) y las ondas (ratón o toque). Dentro:
  - **`show(index)`**: pasa al disco `index`: lo marca, cambia la ficha y mueve la línea. Si ya es el actual, no hace nada.
  - **`showNearest(event)`**: calcula el año bajo el puntero, a lo ancho o, en móvil, a lo alto, y enseña el disco más cercano.
  - **`followScroll()`**: solo en móvil y con el gráfico en pantalla. Enseña el disco que está a la altura de `READING_LINE`. Se ejecuta como mucho una vez por fotograma. Mientras manda el scroll, los lectores de pantalla no anuncian cada cambio de la ficha.
  - **`holdTap()`**: recuerda dónde estaba el scroll al pulsar, para que el disco elegido no cambie con un movimiento pequeño.
- **`revealOnEnter(target, el, onReveal)`**: la primera vez que asoma el gráfico, añade `is-visto`, deja de vigilar y llama a `onReveal`, que precarga las portadas.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): hay JS. Sin ella, el gráfico se ve ya completo.
- `is-visto` (bloque): las ondas se descubren en orden de tiempo, aparecen los rótulos y se dibuja la flecha del punto de inflexión.
- `aria-pressed` (discos): el que está en la ficha.
- `--actual` (bloque): año del disco actual. Coloca la ficha y la línea.
- `--color` (cuadradito de la ficha): color del estilo dominante.
- `--borde` (bloque): distancia de 1995 y 2015 al borde de la pantalla. A partir de 699 px las ondas la cubren y llegan de lado a lado. Si se aumenta, puede hacer falta subir `SANGRE`.
- `--margen` (bloque): margen lateral del titular y el pie, que siguen en la columna de 985 px.

En móvil la ficha se queda fija bajo la cabecera, a `--navHeight` más 20 px (para que no corte el celo), mientras se recorre el gráfico. Entre 699 y 1025 px bajo las ondas solo van los años: los nombres no caben y están en la ficha.

---

## `js/modules/doverTreemap.js`

Treemap de las escuchas de Dover en Spotify: ocho discos de estudio y, dentro de los cuatro más escuchados, todas sus canciones. El HTML ya trae cada recuadro con su sitio y su tamaño; el JS enseña la ficha, decide qué textos caben y lanza la aparición. No usa librerías.

### De dónde salen los datos

De las hojas `Ranking_canciones_spotify` y `Discos_spotify` de `docs/Datos.xlsx`, copiadas en `scripts/treemap.js`. **`partials/dover-treemap-discos.hbs` no se edita a mano**: se cambian los números en el script y se ejecuta `node scripts/treemap.js`, que recalcula los recuadros. Si las canciones de un disco no suman su total, el script se para y avisa.

- Quedan fuera el recopilatorio «2» y «I Ka Kené: The Remixes».
- El total de los ocho discos es 183.868.472. El 45% del titular es la parte de «Devil Came to Me» (82.893.575); está escrito a mano en `includes/dover-treemap.hbs`.

En el script se ajustan:

| Constante | Qué controla |
|---|---|
| `ESCRITORIO`, `MOVIL` | `ancho` y `alto` de referencia y `reparto`: cómo se parte el espacio entre los discos. `['x', a, b]` divide en columnas, `['y', a, b]` en filas y `[0]` es el primer disco de la lista. El `alto` debe coincidir con el de `__mapa` en el SCSS |
| `CON_CANCIONES` | Cuántos discos enseñan sus canciones (4). El resto son un solo recuadro |
| `GRANDE` | Reproducciones a partir de las que una canción lleva el nombre en grande |
| `NOMBRE_CORTO` | Nombre abreviado de un disco en su etiqueta, por año |

### Marcado

- `--x`, `--y`, `--w`, `--h`: posición y tamaño en escritorio, en % de lo que lo contiene. `--mx`, `--my`, `--mw`, `--mh`: lo mismo por debajo de 699 px.
- Los discos no llevan portada: solo su color.
- `--fuerte`, `--texto` y `--suave` (en cada disco): color de la canción más escuchada o del disco completo, color de su texto y tono claro del resto de canciones. Están sacados de cada portada y se cambian en `colores`, dentro de `scripts/treemap.js`.
- `data-campo="x"` marca el texto de la ficha que se rellena con el `data-x` del recuadro. Las filas sin dato se ocultan.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-treemap` | Nombre base de las clases |
| `ENTER_MARGIN` | 25 % | Parte baja de la pantalla que no cuenta para dar el mapa por visto |
| `CARD_GAP` | 8 px | Separación entre la ficha y el recuadro |
| `FIT_CLASSES` | – | Recortes que se prueban, por orden, cuando un texto no cabe |

### Funciones

- **`initDoverTreemap({ selector })`**: busca los bloques (`.dover-treemap` por defecto) y prepara cada uno.
- **`setup(el)`**: conecta ratón, toque y teclado. Con Tab se entra una sola vez al mapa y las flechas pasan de un recuadro a otro. Si cambia el ancho, vuelve a ajustar los textos. Dentro:
  - **`show(cell)`**: rellena la ficha con los datos del recuadro, la coloca y la enseña.
  - **`hide()`**: la esconde. Ocurre al salir del mapa, al tocar fuera o con Escape.
  - **`focusCell(index)`**: lleva el foco a un recuadro; en los extremos da la vuelta.
- **`placeCard(card, cell, map)`**: pone la ficha encima del recuadro; si no cabe, debajo, y si tampoco, dentro de él. Nunca se sale por los lados.
- **`fitLabels(cells)`**: si el texto de un recuadro no cabe, primero lo reduce, luego quita la cifra y por último el nombre. No se aplica a la canción principal de cada disco.
- **`revealOnEnter(target, el)`**: la primera vez que asoma el mapa, añade `is-visto` al bloque y deja de vigilar.

### Clases CSS

- `is-ready` (en el `<body>`, la pone `main.js`): hay JS. Sin ella, el mapa se ve ya puesto.
- `is-visto` (bloque): los discos aparecen uno tras otro.
- `is-active` (recuadro y ficha): el que se está consultando.
- `is-chica`, `is-sin-valor`, `is-sin-texto` (recuadro): los recortes de `fitLabels`.

---

## `js/modules/doverViaje.js`

«Un viaje de ida y vuelta»: las cinco etapas de Dover con sus discos. El área de cada rombo es proporcional a las reproducciones del disco en Spotify, y su color es el principal de la portada, el mismo que en el treemap. Todo está en el HTML; el JS solo lanza la aparición. No usa librerías.

### De dónde salen los datos

Del HTML. Las reproducciones son las de `docs/Datos.xlsx`, las mismas que en `scripts/treemap.js`. «Sister» (1995, 3,9 M) no está porque tampoco aparece en el diseño.

- `--inicio` y `--fin` (en la figura): años en los que empieza y acaba el gráfico.
- `--desde` y `--hasta` (etapa): años que ocupa su columna. Tienen que encadenarse sin huecos.
- `--a` (disco): año en el que se coloca.
- `--k` (disco): tamaño del rombo respecto al mayor. Es la **raíz cuadrada** de sus reproducciones entre las de «Devil Came to Me», para que lo proporcional sea el área. Si cambia una cifra, hay que recalcularlo.
- `--color` (disco): color del rombo.
- `--i` (disco): orden de aparición, desde 0.

### Constantes

| Constante | Valor | Qué controla |
|---|---|---|
| `BLOCK` | `dover-viaje` | Nombre base de las clases |
| `ENTER_MARGIN` | 25 % | Parte baja de la pantalla que no cuenta para dar un rombo por visto |

### Funciones

- **`initDoverViaje({ selector })`**: busca los bloques (`.dover-viaje` por defecto) y vigila sus discos. Cada uno recibe `is-visto` la primera vez que asoma: en escritorio, todos a la vez; en móvil, uno a uno al bajar. Si el navegador no puede vigilarlos, se enseñan directamente.

### Clases y variables CSS

- `is-ready` (en el `<body>`, la pone `main.js`): hay JS. Sin ella, los rombos se ven ya puestos.
- `is-visto` (disco): el rombo crece desde el centro y aparece su cifra.
- `--mayor` (bloque): del centro a la punta del rombo más grande. De ella salen los demás.
- `--medio` (disco): lo mismo para cada rombo.

Por debajo de 769 px las etapas van una debajo de otra y los rombos asoman por la izquierda, cortados por la mitad.

---

## `js/modules/scrollIndicator.js`

- **`initScrollIndicator({ selector, threshold })`**: busca los avisos (`.scr-ind` por defecto). Si no hay ninguno, termina.
  - **`update()`**: pone `is-visible` mientras el scroll esté por debajo de `threshold` (40 px) y la quita al pasarlo. Al volver arriba, el aviso reaparece. Se ejecuta al cargar y en cada scroll.

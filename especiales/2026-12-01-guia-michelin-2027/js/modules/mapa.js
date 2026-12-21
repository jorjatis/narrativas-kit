/**
 * Mapa de la Guía Michelin con MapLibre GL (global `maplibregl`, vendor "maplibre-gl") y teselas OpenFreeMap.
 * Filtros con checkboxes (distinciones y Novedades), buscador y salto a Canarias.
 */
import {
  DISTINCIONES, ESPANA, aGeoJSON, contar, crearIndice, enCanarias, escaparHTML, expresionFiltro, masImportante, urlGoogleMaps, visible, estadoInicial,
} from './logica';
import {
  NOMBRES, ICONO_BUSCAR, ICONO_CERRAR, ICONO_CANARIAS, ICONO_PENINSULA,
  cargarIconos, imagenMapa, svgDistincion,
} from './iconos';
import { crearBuscador } from './buscador';
import { anclarAlTocar } from './anclarAlTocar';

const ESTILO = 'https://tiles.openfreemap.org/styles/positron';
const LOCALE = {
  'NavigationControl.ZoomIn': 'Acercar',
  'NavigationControl.ZoomOut': 'Alejar',
  'Popup.Close': 'Cerrar',
  'AttributionControl.ToggleAttribution': 'Atribución',
  'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para acercar o alejar el mapa',
  'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para acercar o alejar el mapa',
  'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
};

const esMovil = () => window.matchMedia('(max-width: 699px)').matches;
const relleno = () => (esMovil() ? 12 : 36);
// Color de la tierra del mapa base (un poco más oscuro que el de OpenFreeMap; el mar va en blanco)
const TIERRA = '#d3d6d1';

async function cargar(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

export async function iniciarMapa(raiz) {
  // data-mch-toponimia="oficial" (include mapa-2): comunidades y ciudades con su nombre oficial (Catalunya, Girona…)
  // en lugar del castellano (Cataluña, Gerona…)
  const oficial = raiz.dataset.mchToponimia === 'oficial';
  const cont = raiz.querySelector('.v-mch__map');
  const err = raiz.querySelector('.v-mch__err');
  anclarAlTocar(raiz);
  const fallo = (e) => { console.error('[mapa michelin]', e); err.hidden = false; };
  if (typeof maplibregl === 'undefined') { fallo('Falta el vendor maplibre-gl'); return; }

  // Iconos fijos del marcado
  raiz.querySelectorAll('[data-mch-ico="cerrar"]').forEach((el) => { el.innerHTML = ICONO_CERRAR; });
  raiz.querySelectorAll('[data-mch-ico="buscar"]').forEach((el) => { el.innerHTML = ICONO_BUSCAR; });

  let datos;
  let geo;
  let ccaa;
  try {
    [datos, geo, ccaa] = await Promise.all([cargar('data/restaurantes.json'), cargar('data/municipios.json'), cargar('data/ccaa.json'), cargarIconos()]);
  } catch (e) { fallo(e); return; }
  const rs = datos.restaurantes;
  const totales = contar(rs);
  const estado = estadoInicial();

  // ---------- Filtros (checkboxes de Kraken) ----------
  // Estrellas de cada opción: tantas como la distinción (data-n), con el color con que se pintan en el mapa
  raiz.querySelectorAll('.v-mch__est').forEach((el) => {
    el.innerHTML = Array.from({ length: Number(el.dataset.n) || 1 }, () => svgDistincion(el.dataset.d, { size: 20 })).join('');
  });
  const casillas = [...raiz.querySelectorAll('.v-mch__flts input[type="checkbox"]')];
  const casillaNov = casillas.find((c) => c.value === 'nv');
  const casillasD = casillas.filter((c) => c !== casillaNov);
  casillasD.forEach((c) => c.setAttribute('aria-label', `${NOMBRES[c.value]} (${totales[c.value]} restaurantes)`));
  if (datos.hayNovedades && totales.novedades) {
    casillaNov.disabled = false;
    casillaNov.nextElementSibling?.removeAttribute('title');
    casillaNov.setAttribute('aria-label', `Novedades (${totales.novedades} restaurantes)`);
  }
  raiz.querySelector('.v-mch__flts').addEventListener('submit', (e) => e.preventDefault());

  const num = raiz.querySelector('[data-mch-num]'); // solo lectores de pantalla
  let map;
  let popup = null;

  // Con "Novedades" marcado, las novedades se pintan en amarillo (como su casilla)
  const iconoCapa = () => (estado.novedades
    ? ['case', ['==', ['get', 'nv'], 1], 'mch-n', ['concat', 'mch-', ['get', 'd']]]
    : ['concat', 'mch-', ['get', 'd']]);

  const restablecer = raiz.querySelector('[data-mch-rst]');
  const inicial = estadoInicial();
  const esInicial = () => !estado.novedades
    && estado.distinciones.size === inicial.distinciones.size
    && [...inicial.distinciones].every((d) => estado.distinciones.has(d));

  function aplicar() {
    casillasD.forEach((c) => { c.checked = estado.distinciones.has(c.value); });
    casillaNov.checked = estado.novedades;
    // Restablecer deshabilitado (v-btn-d de Kraken) mientras los filtros sean los de inicio
    if (restablecer) {
      const teniaFoco = document.activeElement === restablecer;
      const inactivo = esInicial();
      restablecer.disabled = inactivo;
      restablecer.classList.toggle('v-btn-d', inactivo);
      // Si tenía el foco y se deshabilita, el foco pasa a la primera casilla
      if (teniaFoco && inactivo) casillasD[0]?.focus();
    }
    const n = rs.filter((r) => visible(r, estado)).length;
    num.textContent = `Se muestran ${n} de ${rs.length} restaurantes`;
    if (map?.getLayer('mch-rest')) {
      map.setFilter('mch-rest', expresionFiltro(estado));
      map.setLayoutProperty('mch-rest', 'icon-image', iconoCapa());
    }
    if (popup && popup._mchR && !visible(popup._mchR, estado)) popup.remove();
  }

  casillasD.forEach((c) => c.addEventListener('change', () => {
    if (c.checked) estado.distinciones.add(c.value);
    else estado.distinciones.delete(c.value);
    aplicar();
  }));
  casillaNov.addEventListener('change', () => { estado.novedades = casillaNov.checked; aplicar(); });
  // Restablecer: vuelve a los filtros de inicio (1, 2 y 3 Estrellas; sin Bib ni Novedades)
  restablecer?.addEventListener('click', () => {
    Object.assign(estado, estadoInicial());
    aplicar();
  });
  aplicar();

  // ---------- Mapa ----------
  try {
    map = new maplibregl.Map({
      container: cont,
      style: ESTILO,
      bounds: ESPANA.peninsula,
      fitBoundsOptions: { padding: relleno() },
      minZoom: 3.5,
      maxZoom: 17,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      cooperativeGestures: true,
      attributionControl: false,
      locale: LOCALE,
    });
  } catch (e) { fallo(e); return; }
  map.touchZoomRotate.disableRotation();

  /** Encuadre de la Península. Sirve al volver de Canarias (al cargar ya lo pone `bounds`). */
  const camaraPeninsula = () => map.cameraForBounds(ESPANA.peninsula, { padding: relleno() });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

  // La atribución (OpenFreeMap / OSM) siempre plegada: solo el botón (i); se despliega al pulsarlo.
  // MapLibre la abre sola al cargar y en pantallas anchas.
  const plegarAtribucion = () => {
    cont.querySelectorAll('.maplibregl-ctrl-attrib.maplibregl-compact-show').forEach((el) => {
      el.classList.remove('maplibregl-compact-show');
      el.removeAttribute('open');
    });
  };
  map.on('styledata', plegarAtribucion);
  map.on('sourcedata', plegarAtribucion);
  map.on('resize', plegarAtribucion);
  map.once('idle', plegarAtribucion);

  /** Mueve el mapa lo justo para que la ficha quede entera dentro (no se salga por los lados ni arriba/abajo) */
  function encajarPopup() {
    const el = popup?.getElement();
    if (!el) return;
    const c = cont.getBoundingClientRect();
    const p = el.getBoundingClientRect();
    const m = 10;
    let dx = 0;
    let dy = 0;
    if (p.left < c.left + m) dx = p.left - (c.left + m);
    else if (p.right > c.right - m) dx = p.right - (c.right - m);
    if (p.top < c.top + m) dy = p.top - (c.top + m);
    else if (p.bottom > c.bottom - m) dy = p.bottom - (c.bottom - m);
    if (dx || dy) map.panBy([dx, dy], { duration: 300 });
  }

  function abrirPopup(r) {
    popup?.remove();
    const html = `<div class="v-mch__pop">
      <p class="v-mch__pop-d"><span class="v-mch__pop-e" role="img" aria-label="${NOMBRES[r.d]}">${Array.from({ length: r.d === 'b' ? 1 : Number(r.d) }, () => svgDistincion(r.d, { size: 16 })).join('')}</span>${r.d === 'b' ? '<span>Bib Gourmand</span>' : ''}${r.nv ? `<span class="v-mch__nv-sep" aria-hidden="true">|</span><span class="v-mch__nv">${svgDistincion('n', { size: 14 })}Novedad</span>` : ''}</p>
      <h3 class="v-mch__pop-t">${escaparHTML(r.n)}</h3>
      ${r.ap ? '<p class="v-mch__pop-s v-mch__pop-ap">Ubicación aproximada</p>' : ''}
      <a class="v-mch__pop-dir" href="${escaparHTML(urlGoogleMaps(r))}" target="_blank" rel="noopener" title="Abrir en Google Maps">
        ${r.dir ? `<span>${escaparHTML(r.dir)}</span>` : ''}
        <span>${escaparHTML([[r.cp, r.m].filter(Boolean).join(' '), r.p].filter(Boolean).join(', '))}</span>
      </a>
      ${r.c || r.pr ? '<hr class="v-mch__pop-sep">' : ''}
      ${r.c ? `<p class="v-mch__pop-s"><span class="v-mch__pop-k">Cocina:</span> ${escaparHTML(r.c)}</p>` : ''}
      ${r.pr ? `<p class="v-mch__pop-s"><span class="v-mch__pop-k">Precio:</span> ${escaparHTML(r.pr)}</p>` : ''}
    </div>`;
    // Ancho máximo según el mapa, para que quepa también en móvil
    const ancho = Math.max(200, Math.min(280, cont.clientWidth - 40));
    popup = new maplibregl.Popup({ offset: 14, maxWidth: `${ancho}px`, focusAfterOpen: false })
      .setLngLat([r.lng, r.lat]).setHTML(html).addTo(map);
    requestAnimationFrame(encajarPopup);
    popup._mchR = r;
    // Botón de cerrar de Kraken (v-x + la misma aspa que el include) en lugar del "×" de texto de MapLibre
    const cerrar = popup.getElement()?.querySelector('.maplibregl-popup-close-button');
    if (cerrar) {
      cerrar.classList.add('v-x');
      cerrar.innerHTML = '<svg width="24" height="24" aria-hidden="true"><path d="M12.0006 13.0635L8.75438 16.3095C8.60954 16.4545 8.43396 16.5254 8.22763 16.522C8.02113 16.5189 7.84546 16.4449 7.70063 16.3C7.55579 16.1552 7.48338 15.978 7.48338 15.7683C7.48338 15.5586 7.55579 15.3814 7.70063 15.2365L10.9371 12L7.69113 8.7788C7.54613 8.63396 7.47529 8.45671 7.47863 8.24705C7.48179 8.03755 7.55579 7.86038 7.70063 7.71555C7.84546 7.57055 8.02271 7.49805 8.23238 7.49805C8.44204 7.49805 8.6193 7.57055 8.76413 7.71555L12.0006 10.9615L15.2219 7.71555C15.3667 7.57055 15.5423 7.49805 15.7486 7.49805C15.9551 7.49805 16.1308 7.57055 16.2756 7.71555C16.4308 7.87055 16.5084 8.0503 16.5084 8.2548C16.5084 8.4593 16.4308 8.63396 16.2756 8.7788L13.0391 12L16.2851 15.2463C16.4301 15.3911 16.5026 15.5667 16.5026 15.773C16.5026 15.9795 16.4301 16.1552 16.2851 16.3C16.1301 16.4552 15.9504 16.5328 15.7459 16.5328C15.5414 16.5328 15.3667 16.4552 15.2219 16.3L12.0006 13.0635Z"/></svg>';
    }
  }

  /**
   * Mapa base (OpenFreeMap positron) con las comunidades autónomas encima.
   * - Sin rótulos de países ni de mares; las ciudades aparecen al acercarse.
   * - Fronteras y nombres de las comunidades (assets/data/ccaa.json, generado con scripts/ccaa.js).
   */
  function pintarFondo() {
    const capa = (id) => map.getLayer(id);
    const ocultar = ['label_country_1', 'label_country_2', 'label_country_3', 'label_state', 'water_name_point_label', 'water_name_line_label'];
    ocultar.filter(capa).forEach((id) => map.setLayoutProperty(id, 'visibility', 'none'));
    [['label_city', 6.5], ['label_city_capital', 6.5], ['label_town', 7.5]].filter(([id]) => capa(id))
      .forEach(([id, z]) => map.setLayerZoomRange(id, z, 24));

    // Colores: mar (y ríos) en blanco, tierra algo más oscura y carreteras más suaves
    const pintar = (id, prop, valor) => { if (capa(id)) map.setPaintProperty(id, prop, valor); };
    pintar('background', 'background-color', TIERRA);
    pintar('water', 'fill-color', '#ffffff');
    pintar('waterway', 'line-color', '#ffffff');
    pintar('park', 'fill-color', '#cbcfc9');
    pintar('landcover_wood', 'fill-color', '#c7cbc5');
    pintar('landuse_residential', 'fill-color', '#ced0cb');
    pintar('building', 'fill-color', '#c9cac5');
    pintar('road_area_pier', 'fill-color', TIERRA);
    pintar('road_pier', 'line-color', TIERRA);
    for (const l of map.getStyle().layers) {
      if (l.type !== 'line' || l['source-layer'] !== 'transportation') continue;
      const op = map.getPaintProperty(l.id, 'line-opacity');
      map.setPaintProperty(l.id, 'line-opacity', typeof op === 'number' ? op * 0.5 : 0.5);
    }

    map.addSource('mch-ccaa', { type: 'geojson', data: ccaa.comunidades });
    map.addSource('mch-ccaa-rotulos', { type: 'geojson', data: ccaa.etiquetas });

    // Fronteras entre comunidades, por debajo de los rótulos del mapa base
    const primerRotulo = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    map.addLayer({
      id: 'mch-ccaa-borde',
      type: 'line',
      source: 'mch-ccaa',
      paint: {
        'line-color': '#ffffff',
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 8, 1.6],
      },
    }, primerRotulo);

    // Nombres de las comunidades en la vista general
    map.addLayer({
      id: 'mch-ccaa-rotulo',
      type: 'symbol',
      source: 'mch-ccaa-rotulos',
      maxzoom: 7.5,
      layout: {
        'text-field': ['get', oficial ? 'o' : 'n'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 9, 7, 12],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.08,
        'text-max-width': 7,
      },
      paint: {
        'text-color': '#555a60',
        'text-halo-color': 'rgba(255, 255, 255, 0.45)', // halo suave: sobre la tierra oscura uno blanco fuerte se vería como un borde
        'text-halo-width': 1,
      },
    });
  }

  raiz.mchMapa = map; // para depurar desde la consola
  // Las capas se crean en cuanto el estilo está listo, una sola vez. No se espera a 'load' (aguarda a todas
  // las teselas y con red lenta los puntos tardaban mucho) ni solo a 'style.load' (a veces ya ha pasado).
  let capasListas = false;
  const crearCapas = async () => {
    // map.isStyleLoaded() también espera a las teselas: aquí basta con que el estilo esté parseado
    if (capasListas || !map.style?._loaded) return;
    capasListas = true;
    // Etiquetas del mapa base: en español cuando existan o, en la versión oficial, el nombre local en alfabeto latino
    const nombre = oficial
      ? ['coalesce', ['get', 'name:latin'], ['get', 'name']]
      : ['coalesce', ['get', 'name:es'], ['get', 'name:latin'], ['get', 'name']];
    for (const l of map.getStyle().layers) {
      // Solo las etiquetas de nombre: las placas de carretera usan "ref" y se quedaban vacías
      // (primero el tipo: pedir text-field a una capa sin layout, como el fondo, lanza un error)
      if (l.type !== 'symbol') continue;
      const tf = map.getLayoutProperty(l.id, 'text-field');
      if (tf && /name/.test(JSON.stringify(tf))) {
        map.setLayoutProperty(l.id, 'text-field', nombre);
      }
    }
    pintarFondo();
    try {
      const iconos = [...DISTINCIONES, 'n']; // 'n' = novedad (amarillo)
      const imgs = await Promise.all(iconos.map((d) => imagenMapa(d)));
      iconos.forEach((d, i) => map.addImage(`mch-${d}`, imgs[i], { pixelRatio: 2 }));
    } catch (e) { fallo(e); return; }

    map.addSource('mch', { type: 'geojson', data: aGeoJSON(rs) });
    map.addLayer({
      id: 'mch-rest',
      type: 'symbol',
      source: 'mch',
      layout: {
        'icon-image': iconoCapa(),
        'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.78, 7, 0.9, 11, 1.1],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'symbol-sort-key': ['get', 'o'],
      },
    });
    aplicar();

    map.on('click', 'mch-rest', (e) => {
      // Con varios solapados, el más importante (el que está pintado encima), no el primero de la lista
      const f = masImportante(e.features);
      if (f) abrirPopup(rs[f.properties.i]);
    });
    map.on('mouseenter', 'mch-rest', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'mch-rest', () => { map.getCanvas().style.cursor = ''; });
  };
  map.on('style.load', crearCapas);
  map.on('styledata', crearCapas);
  map.once('load', crearCapas);
  crearCapas();
  map.on('error', (e) => console.warn('[mapa michelin]', e.error?.message || e));

  // ---------- Canarias ⇄ Península ----------
  // El destino lo marca un estado propio, no el centro del mapa: si se pulsaba en mitad de la animación
  // (en móvil pasaba a menudo) el centro estaba a medio camino y el viaje se invertía o se cortaba.
  const can = raiz.querySelector('.v-mch__can');
  let enIslas = false;
  let viajando = false;
  const pintarCan = () => {
    can.innerHTML = enIslas ? ICONO_PENINSULA : ICONO_CANARIAS;
    can.title = enIslas ? 'Península y Baleares' : 'Canarias';
    can.setAttribute('aria-label', enIslas ? 'Volver a la Península y Baleares' : 'Ver Canarias');
  };
  can.addEventListener('click', () => {
    if (viajando) return; // ignora toques repetidos mientras dura el viaje
    viajando = true;
    enIslas = !enIslas;
    pintarCan();
    popup?.remove();
    map.stop();
    if (enIslas) map.fitBounds(ESPANA.canarias, { padding: relleno(), duration: 900, essential: true });
    else map.easeTo({ ...camaraPeninsula(), duration: 900, essential: true });
    map.once('moveend', () => { viajando = false; });
  });
  // Si el lector llega a Canarias (o vuelve) arrastrando o con el buscador, el botón se actualiza
  map.on('moveend', () => {
    if (viajando) return;
    const alli = enCanarias(map.getCenter().toArray());
    if (alli !== enIslas) { enIslas = alli; pintarCan(); }
  });
  pintarCan();

  // ---------- Buscador ----------
  crearBuscador(raiz, crearIndice(rs, geo), {
    onLugar(it) {
      popup?.remove();
      if (it.tipo === 'provincia') map.fitBounds(it.bbox, { padding: relleno() + 20, duration: 1400, maxZoom: 10 });
      else map.flyTo({ center: [it.lng, it.lat], zoom: it.total ? 12 : 11, duration: 1400 });
    },
    onRestaurante(r) {
      // Si está oculto por los filtros, se añade su distinción (p. ej. un Bib buscado con el mapa por defecto)
      if (!visible(r, estado)) {
        estado.novedades = false;
        if (!visible(r, estado)) estado.distinciones.add(r.d);
        aplicar();
      }
      map.flyTo({ center: [r.lng, r.lat], zoom: Math.max(map.getZoom(), 14), duration: 1400 });
      map.once('moveend', () => abrirPopup(r));
    },
  });

  // Por si el contenedor cambia de tamaño (CMS, fuentes, orientación)
  if ('ResizeObserver' in window) new ResizeObserver(() => map.resize()).observe(cont);
}

/* global gsap, ScrollTrigger */
import fixSmoothScrollRefresh from '@core/js/helpers/fixSmoothScrollRefresh';

/**
 * Scrolly del reactor: los gráficos ai2html están apilados en .v-scrolly__stage (sticky) y
 * cada disparador con data-fig (cartela o marca invisible) activa su gráfico al entrar por abajo.
 */
export function initScrolly() {
  const el = document.querySelector('.v-scrolly');
  // Una sola inicialización aunque scripts.js llegue a ejecutarse dos veces
  if (!el || el.dataset.scrollyInit) return;
  el.dataset.scrollyInit = '1';

  const stage = el.querySelector('.v-scrolly__stage');
  const figs = [...el.querySelectorAll('.v-scrolly__fig')];
  const porNumero = new Map(figs.map((f) => [Number(f.dataset.fig), f]));

  // Escala cada ai2html para que su artboard visible quepa en el escenario
  const encajar = () => {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    figs.forEach((fig) => {
      const box = fig.querySelector('.voc-ai2html');
      const art = box && [...box.querySelectorAll('.g-artboard')].find((a) => a.offsetWidth);
      if (!art) return;
      box.style.setProperty('--v-scrolly-s', Math.min(W / art.offsetWidth, H / art.offsetHeight).toFixed(4));
    });
  };
  encajar();
  if ('ResizeObserver' in window) new ResizeObserver(encajar).observe(stage);
  else window.addEventListener('resize', encajar);

  let actual = 1;
  const mostrar = (n) => {
    if (n === actual || !porNumero.has(n)) return;
    porNumero.get(actual)?.classList.remove('is-active');
    porNumero.get(actual)?.setAttribute('aria-hidden', 'true');
    porNumero.get(n).classList.add('is-active');
    porNumero.get(n).removeAttribute('aria-hidden');
    actual = n;
  };

  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger);
  fixSmoothScrollRefresh(ScrollTrigger);

  // Un ScrollTrigger por disparador solo para saber dónde empieza (se recalcula en cada refresh);
  // el gráfico activo se deduce de la posición de scroll, así no falla aunque se salte de golpe.
  const disparadores = [...el.querySelectorAll('.v-scrolly__steps [data-fig]')].map((d) => ({
    n: Number(d.dataset.fig),
    st: ScrollTrigger.create({ trigger: d, start: 'top 85%' }),
  }));

  const actualizar = (self) => {
    const y = self.scroll();
    let n = 1;
    disparadores.forEach((d) => { if (y >= d.st.start) n = d.n; });
    mostrar(n);
  };

  const posicion = conservarPosicion();
  const seccion = ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => { posicion.guardar(self); actualizar(self); },
    onRefresh: actualizar,
  });
  posicion.vigilar(seccion);
  refrescarAlCambiarLaPagina(el);
}

/**
 * Los pasos miden en unidades de viewport: si cambia el alto de la ventana (abrir la consola,
 * girar el móvil…) la sección se encoge o estira y el mismo scrollY cae en otra cartela.
 * Solo en ese caso devolvemos al lector al mismo punto de la sección.
 *
 * Si lo que cambia es el contenido de encima (publicidad lazy, embeds…) NO tocamos el scroll:
 * el navegador ya lo compensa con scroll anchoring y corregirlo otra vez hacía saltar cartelas.
 *
 * El progreso se guarda en cada scroll (con los start/end válidos en ese momento) y no en
 * refreshInit, porque cuando llega el refresh el layout ya ha cambiado.
 */
function conservarPosicion() {
  let progreso = null;
  let altoVentana = window.innerHeight;
  let refrescando = false; // refresh() pasa por scroll 0: no guardar ese progreso falso
  const dentro = (st) => window.scrollY > st.start && window.scrollY < st.end;

  return {
    guardar(self) {
      if (!refrescando) progreso = dentro(self) ? self.progress : null;
    },
    vigilar(seccion) {
      ScrollTrigger.addEventListener('refreshInit', () => { refrescando = true; });
      ScrollTrigger.addEventListener('refresh', () => {
        refrescando = false;
        const cambioVentana = window.innerHeight !== altoVentana;
        altoVentana = window.innerHeight;
        if (cambioVentana && progreso !== null) {
          const y = seccion.start + progreso * (seccion.end - seccion.start);
          if (Math.abs(y - window.scrollY) > 1) {
            window.scrollTo({ top: y, behavior: 'instant' });
            ScrollTrigger.update();
          }
        }
        progreso = dentro(seccion) ? seccion.progress : null;
      });
    },
  };
}

/**
 * ScrollTrigger solo recalcula en resize de ventana: si por encima carga algo tarde (imágenes lazy,
 * vídeos, publicidad, embeds…) la sección baja y los puntos de inicio quedan desplazados.
 * Vigilamos dónde empieza la sección y refrescamos (con un pequeño debounce) solo si se ha movido.
 *
 * Ojo: ScrollTrigger.refresh() hace scrollTo(0) y vuelve. La cabecera de Kraken (dom-ready.js) se
 * fija con is-fixed al pasar su alto y cambia 2px; si eso disparase un refresh, el salto a 0 le
 * quita is-fixed, vuelve a cambiar el alto, otro refresh… y la página sube y baja sin parar.
 * Por eso no basta con mirar el alto del documento y se ignoran movimientos pequeños.
 */
function refrescarAlCambiarLaPagina(el) {
  const UMBRAL = 10;
  const inicio = () => el.getBoundingClientRect().top + window.scrollY;
  let ultimo = inicio();
  ScrollTrigger.addEventListener('refresh', () => { ultimo = inicio(); });

  let t;
  const refrescar = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (Math.abs(inicio() - ultimo) >= UMBRAL) ScrollTrigger.refresh();
    }, 150);
  };

  // En prod el paywall deja el <main> con alto fijo y el body puede no cambiar: se vigila también
  // el cuerpo del artículo (.v-d), que es donde entran la publi y los embeds lazy.
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(refrescar);
    ro.observe(document.body);
    const cuerpo = el.closest('.v-d');
    if (cuerpo) ro.observe(cuerpo);
  }

  // Red de seguridad: al terminar cada scroll se comprueba si la sección se ha movido
  // (publi que cambia de alto sin que salte el ResizeObserver, p. ej. .v-adv--lyr 600 → 343px).
  // Si no se ha movido, no hace nada; no entra en bucle porque refresh() no la mueve.
  ScrollTrigger.addEventListener('scrollEnd', refrescar);

  // Por si algo carga sin cambiar el alto del body de forma observable (fuentes, iframes…)
  window.addEventListener('load', refrescar);
  document.fonts?.ready.then(refrescar);
  document.addEventListener('load', (e) => {
    // Los PNG de los ai2html no mueven nada (sus artboards tienen alto fijo)
    if (/^(IMG|VIDEO|IFRAME)$/.test(e.target.tagName) && !e.target.closest('.v-scrolly')) refrescar();
  }, true);
}

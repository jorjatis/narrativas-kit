/**
 * Indicador "Desliza hacia abajo": visible al inicio de la página; se oculta al hacer scroll
 * y reaparece al volver arriba.
 * El marcado está en partials/scroll-indicator.hbs (se usa dentro de pre-article-header).
 */
export function initScrollIndicator({ selector = '.scr-ind', umbral = 40 } = {}) {
  const indicadores = [...document.querySelectorAll(selector)];
  if (!indicadores.length) return;

  const actualizar = () => {
    const visible = window.scrollY < umbral;
    indicadores.forEach((el) => el.classList.toggle('is-visible', visible));
  };

  actualizar();
  window.addEventListener('scroll', actualizar, { passive: true });
}

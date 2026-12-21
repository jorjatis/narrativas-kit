/**
 * Indicador "Desliza hacia abajo": aparece al cargar y se oculta en cuanto el lector hace scroll.
 * El marcado está en partials/scroll-indicator.hbs (se usa dentro de pre-article-header).
 */
export function initScrollIndicator({ selector = '.scr-ind', delay = 800, umbral = 40 } = {}) {
  const indicadores = [...document.querySelectorAll(selector)];
  if (!indicadores.length) return;

  const mostrar = setTimeout(() => {
    if (window.scrollY < umbral) indicadores.forEach((el) => el.classList.add('is-visible'));
  }, delay);

  const ocultar = () => {
    if (window.scrollY < umbral) return;
    clearTimeout(mostrar);
    indicadores.forEach((el) => el.classList.remove('is-visible'));
    window.removeEventListener('scroll', ocultar);
  };
  window.addEventListener('scroll', ocultar, { passive: true });
}

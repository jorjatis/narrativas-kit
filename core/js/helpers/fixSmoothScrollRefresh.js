/* global ScrollTrigger */

/**
 * La web de Vocento (voc26) pone `html { scroll-behavior: smooth }`. ScrollTrigger.refresh()
 * hace scrollTo(0, 0) para medir y luego vuelve a la posición: con smooth ese salto se anima,
 * así que mide en el sitio equivocado y todos los start/end quedan desplazados exactamente el
 * scrollY que hubiera en ese momento (y a veces la página acaba en 0).
 * En local no pasa porque la maqueta no lleva ese CSS.
 *
 * Basta con forzar `scroll-behavior: auto` durante el refresh: refreshInit llega antes de esos
 * scrollTo y refresh cuando ya ha terminado. Es idempotente (se instala una sola vez por página).
 *
 *   import fixSmoothScrollRefresh from '@core/js/helpers/fixSmoothScrollRefresh';
 *   fixSmoothScrollRefresh();          // después de tener ScrollTrigger (global)
 */
export default function fixSmoothScrollRefresh(ST = window.ScrollTrigger) {
  if (!ST || ST.__narrativasSmoothFix) return;
  ST.__narrativasSmoothFix = true;

  const html = document.documentElement;
  let previo = '';
  ST.addEventListener('refreshInit', () => {
    previo = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
  });
  ST.addEventListener('refresh', () => {
    html.style.scrollBehavior = previo;
  });
}

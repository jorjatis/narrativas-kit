/**
 * Arranca el especial cuando la página está lista, venga como venga cargado scripts.js
 * (en <head>, al final del <body>, con defer o inyectado tarde por el CMS).
 * Sustituye al window.addEventListener('load', initAll) que había que borrar a mano para prod.
 *
 *   import { onReady } from '@core/js/ready';
 *   onReady(initAll);
 */
export function onReady(fn, { esperarLoad = true } = {}) {
  const listo = esperarLoad ? document.readyState === 'complete' : document.readyState !== 'loading';
  if (listo) {
    fn();
    return;
  }
  if (esperarLoad) window.addEventListener('load', fn, { once: true });
  else document.addEventListener('DOMContentLoaded', fn, { once: true });
}

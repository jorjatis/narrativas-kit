/**
 * Arranca el especial cuando la página está lista, venga como venga cargado scripts.js
 * (en <head>, al final del <body>, con defer o inyectado tarde por el CMS).
 * Sustituye al window.addEventListener('load', initAll) que había que borrar a mano para prod.
 *
 *   import { onReady } from '@core/js/ready';
 *   onReady(initAll);
 *
 * Ojo en prod: con publicidad, window.load puede tardar muchísimo o no llegar nunca (alguna
 * petición se queda colgada; medido en abc.es: >60 s sin load). Por eso, con esperarLoad,
 * se espera a load como mucho `maxEspera` ms desde que el DOM está listo y luego se arranca igual.
 * Lo que cargue después (imágenes, publi…) lo recogen los refrescos de ScrollTrigger.
 */
export function onReady(fn, { esperarLoad = true, maxEspera = 2500 } = {}) {
  let hecho = false;
  const arrancar = () => {
    if (hecho) return;
    hecho = true;
    fn();
  };

  if (document.readyState === 'complete' || (!esperarLoad && document.readyState !== 'loading')) {
    arrancar();
    return;
  }

  if (!esperarLoad) {
    document.addEventListener('DOMContentLoaded', arrancar, { once: true });
    return;
  }

  window.addEventListener('load', arrancar, { once: true });
  const temporizar = () => setTimeout(arrancar, maxEspera);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', temporizar, { once: true });
  else temporizar();
}

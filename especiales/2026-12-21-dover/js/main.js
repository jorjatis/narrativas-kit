import { onReady } from '@core/js/ready';
import { initScrollIndicator } from './modules/scrollIndicator';

// Al recargar, empezar siempre arriba: al salir se pide al navegador que no recupere el scroll
window.addEventListener('pagehide', () => { history.scrollRestoration = 'manual'; });

export function initAll() {
  document.body.classList.add('is-ready');
  initScrollIndicator();
}

onReady(initAll);

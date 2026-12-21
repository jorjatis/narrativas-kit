import { onReady } from '@core/js/ready';
import { initDoverCollage } from './modules/doverCollage';
import { initDoverCronoDiscos } from './modules/doverCronoDiscos';
import { initScrollIndicator } from './modules/scrollIndicator';

window.addEventListener('pagehide', () => { history.scrollRestoration = 'manual'; });

export function initAll() {
  document.body.classList.add('is-ready');
  initDoverCollage();
  initDoverCronoDiscos();
  initScrollIndicator();
}

onReady(initAll);

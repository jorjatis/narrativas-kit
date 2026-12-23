import { onReady } from '@core/js/ready';
import { initDoverCollage } from './modules/doverCollage';
import { initDoverComparativa } from './modules/doverComparativa';
import { initDoverCronoDiscos } from './modules/doverCronoDiscos';
import { initDoverEstilos } from './modules/doverEstilos';
import { initDoverIngles } from './modules/doverIngles';
import { initDoverMesa } from './modules/doverMesa';
import { initDoverPhotoGrid } from './modules/doverPhotoGrid';
import { initDoverTreemap } from './modules/doverTreemap';
import { initDoverViaje } from './modules/doverViaje';
import { initScrollIndicator } from './modules/scrollIndicator';

window.addEventListener('pagehide', () => { history.scrollRestoration = 'manual'; });

export function initAll() {
  document.body.classList.add('is-ready');
  initDoverCollage();
  initDoverCronoDiscos();
  initDoverPhotoGrid();
  initDoverMesa();
  initDoverIngles();
  initDoverComparativa();
  initDoverEstilos();
  initDoverTreemap();
  initDoverViaje();
  initScrollIndicator();
}

onReady(initAll);

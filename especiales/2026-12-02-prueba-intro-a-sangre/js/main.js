import { onReady } from '@core/js/ready';
import { initScrollIndicator } from './modules/scrollIndicator';
import { initScrolly } from './modules/scrolly';

export function initAll() {
  initScrollIndicator();
  initScrolly();
}

onReady(initAll);

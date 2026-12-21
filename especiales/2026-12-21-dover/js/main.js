import { onReady } from '@core/js/ready';
import { initScrollIndicator } from './modules/scrollIndicator';

export function initAll() {
  initScrollIndicator();
}

onReady(initAll);

import { onReady } from '@core/js/ready';
import { initScrolly } from './modules/scrolly';

export function initAll() {
  initScrolly();
}

onReady(initAll);

import { onReady } from '@core/js/ready';
import { iniciarMapa } from './modules/mapa';

export function initAll() {
  document.querySelectorAll('[data-mch]').forEach((raiz) => iniciarMapa(raiz));
}

onReady(initAll);

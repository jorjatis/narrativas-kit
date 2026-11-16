/**
 * Medio con el que se ha compilado (sale de medios.js) y ruta pública de los recursos.
 *
 *   import { MEDIO, asset } from '@core/js/medio';
 *   if (MEDIO.grupo === 'ppll') { ... }
 *   loadLottie(el, asset('lotties/intro.json'));
 *
 * En local asset('x') === 'x'; en el export apunta a la URL del FTP del especial.
 */
/* global __MEDIO__, __BASE__ */
export const MEDIO = __MEDIO__;
export const BASE = __BASE__;

export function asset(ruta) {
  const limpia = String(ruta).replace(/^\.?\//, '').replace(/^assets\//, '');
  return BASE ? `${BASE}/${limpia}` : limpia;
}

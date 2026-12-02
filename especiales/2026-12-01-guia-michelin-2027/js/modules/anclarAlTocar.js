/**
 * Mantiene el bloque quieto en pantalla mientras se toca (iPad / iPhone).
 *
 * Safari no tiene scroll anchoring (`overflow-anchor`): si al primer toque la web carga algo por encima
 * del mapa (publicidad, cabecera, muro…) o Safari desplaza la página, el bloque baja en pantalla, la
 * página "sube" y el toque se pierde; al volver a pinchar ya va bien. Chrome lo compensa solo.
 *
 * Desde que empieza un toque y durante `duracion` ms, si el bloque baja en pantalla sin que el lector
 * esté arrastrando, se devuelve la página a donde estaba. Si arrastra (más de `umbral` px) no se toca nada.
 */
export function anclarAlTocar(raiz, { duracion = 1500, umbral = 8 } = {}) {
  const html = document.documentElement;
  let top = 0;
  let fin = 0;
  let raf = 0;
  let x0 = 0;
  let y0 = 0;

  // Sin animación: la web de Vocento pone html { scroll-behavior: smooth }
  const desplazar = (d) => {
    const previo = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollBy(0, d);
    html.style.scrollBehavior = previo;
  };

  const vigilar = () => {
    const t = raiz.getBoundingClientRect().top;
    if (t - top > 1) desplazar(t - top);
    top = raiz.getBoundingClientRect().top;
    raf = performance.now() < fin ? requestAnimationFrame(vigilar) : 0;
  };

  const parar = () => {
    fin = 0;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  raiz.addEventListener('pointerdown', (e) => {
    // En un campo de texto no: al abrirse el teclado, Safari desplaza la página para dejar el campo a la
    // vista y aquí se deshacía ese desplazamiento; al escribir Safari volvía a moverla (salto en iPad)
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) { parar(); return; }
    x0 = e.clientX;
    y0 = e.clientY;
    top = raiz.getBoundingClientRect().top;
    fin = performance.now() + duracion;
    if (!raf) raf = requestAnimationFrame(vigilar);
  }, { capture: true, passive: true });

  // Si el lector arrastra (scroll de la página o mover el mapa), es un scroll suyo: no se compensa
  raiz.addEventListener('pointermove', (e) => {
    if (fin && Math.hypot(e.clientX - x0, e.clientY - y0) > umbral) parar();
  }, { capture: true, passive: true });
  // pointercancel: el navegador se queda el gesto para hacer scroll
  raiz.addEventListener('pointercancel', parar, { capture: true, passive: true });
  raiz.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (fin && t && Math.hypot(t.clientX - x0, t.clientY - y0) > umbral) parar();
  }, { capture: true, passive: true });
  window.addEventListener('wheel', parar, { passive: true });
}

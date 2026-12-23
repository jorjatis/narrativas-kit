const BLOCK = 'dover-comparativa';
const ENTER_MARGIN = '0px 0px -15% 0px';
const START_DELAY = 0.1;
const DURATION = 1.4;

export function initDoverComparativa({ selector = `.${BLOCK}` } = {}) {
  const { gsap } = window;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!gsap || reducedMotion || !('IntersectionObserver' in window)) return;
  document.querySelectorAll(selector).forEach((el) => setup(el, gsap));
}

function setup(el, gsap) {
  const values = [...el.querySelectorAll('[data-copias]')]
    .map((node) => ({ node, copies: Number(node.dataset.copias) }));
  const top = Math.max(...values.map(({ copies }) => copies));

  const place = (sold) => {
    el.style.setProperty('--v', sold);
    values.forEach(({ node, copies }) => {
      node.textContent = format(Math.min(sold, copies));
    });
  };

  place(0);

  onEnter(el.querySelector(`.${BLOCK}__fila--dover`), () => {
    const state = { sold: 0 };
    gsap.to(state, {
      sold: top,
      delay: START_DELAY,
      duration: DURATION,
      ease: 'power2.out',
      onUpdate: () => place(state.sold),
    });
  });
}

function format(number) {
  return String(Math.round(number)).replace(/\B(?=(\d{3})+$)/g, '.');
}

function onEnter(target, callback) {
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    callback();
  }, { rootMargin: ENTER_MARGIN, threshold: 0.5 });
  observer.observe(target);
}

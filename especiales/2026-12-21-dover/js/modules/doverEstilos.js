const BLOCK = 'dover-estilos';
const ENTER_MARGIN = '0px 0px -25% 0px';
const READING_LINE = 0.55;
const TAP_HOLD = 60;

export function initDoverEstilos({ selector = `.${BLOCK}` } = {}) {
  document.querySelectorAll(selector).forEach(setup);
}

function setup(el) {
  const canvas = el.querySelector(`.${BLOCK}__lienzo`);
  const albums = [...el.querySelectorAll(`.${BLOCK}__disco`)];
  const buttons = albums.map((album) => album.querySelector('button'));
  const years = albums.map(({ style }) => Number(style.getPropertyValue('--a')));
  const fields = [...el.querySelectorAll('[data-campo]')];
  const card = el.querySelector(`.${BLOCK}__ficha`);
  const cover = el.querySelector(`.${BLOCK}__portada img`);
  const swatch = el.querySelector(`.${BLOCK}__domina i`);
  const others = el.querySelector(`.${BLOCK}__tambien`);
  const vertical = window.matchMedia('(max-width: 698px)');
  let current = buttons.findIndex((button) => button.getAttribute('aria-pressed') === 'true');
  let tapScroll = null;
  let ticking = false;

  const show = (index) => {
    if (index === current) return;
    current = index;
    const data = buttons[index].dataset;

    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    fields.forEach((node) => { node.textContent = data[node.dataset.campo]; });
    others.hidden = !data.tambien;
    swatch.style.setProperty('--color', data.color);
    cover.hidden = !data.portada;
    if (data.portada) cover.src = data.portada;
    el.style.setProperty('--actual', years[index]);
  };

  const showNearest = ({ clientX, clientY }) => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const position = vertical.matches ? (clientY - top) / height : (clientX - left) / width;
    const year = years[0] + position * (years[years.length - 1] - years[0]);
    const distances = years.map((value) => Math.abs(value - year));
    show(distances.indexOf(Math.min(...distances)));
  };

  const holdTap = () => {
    tapScroll = window.scrollY;
    card.setAttribute('aria-live', 'polite');
  };

  const followScroll = () => {
    ticking = false;
    if (!vertical.matches) return;
    const { top, bottom } = canvas.getBoundingClientRect();
    if (top > window.innerHeight || bottom < 0) return;
    if (tapScroll !== null && Math.abs(window.scrollY - tapScroll) < TAP_HOLD) return;
    tapScroll = null;
    card.setAttribute('aria-live', 'off');
    showNearest({ clientY: window.innerHeight * READING_LINE });
  };

  buttons.forEach((button, i) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    holdTap();
    show(i);
  }));
  canvas.addEventListener('click', (event) => {
    holdTap();
    showNearest(event);
  });
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(followScroll);
  }, { passive: true });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' && !event.target.closest('button')) showNearest(event);
  });

  revealOnEnter(canvas, el, () => {
    buttons.forEach(({ dataset }) => {
      if (dataset.portada) new Image().src = dataset.portada;
    });
  });
}

function revealOnEnter(target, el, onReveal) {
  if (!('IntersectionObserver' in window)) {
    el.classList.add('is-visto');
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    el.classList.add('is-visto');
    observer.disconnect();
    onReveal();
  }, { rootMargin: ENTER_MARGIN });
  observer.observe(target);
}

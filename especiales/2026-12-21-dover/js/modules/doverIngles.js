const BLOCK = 'dover-ingles';
const ENTER_MARGIN = '0px 0px -20% 0px';

export function initDoverIngles({ selector = `.${BLOCK}` } = {}) {
  document.querySelectorAll(selector).forEach(setup);
}

function setup(el) {
  const albums = [...el.querySelectorAll(`.${BLOCK}__album`)];
  const buttons = albums.map((album) => album.querySelector('button'));
  const fields = [...el.querySelectorAll('[data-campo]')];
  const card = el.querySelector(`.${BLOCK}__ficha`);
  const cover = el.querySelector(`.${BLOCK}__portada img`);
  let current = buttons.findIndex((button) => button.getAttribute('aria-pressed') === 'true');

  const show = (index) => {
    if (index === current) return;
    current = index;
    const { style } = albums[index];
    const data = buttons[index].dataset;

    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    fields.forEach((node) => { node.textContent = data[node.dataset.campo]; });
    cover.hidden = !data.portada;
    if (data.portada) cover.src = data.portada;

    el.style.setProperty('--actual', style.getPropertyValue('--a'));
    el.style.setProperty('--nivel', style.getPropertyValue('--n'));
    el.style.setProperty('--ajuste', style.getPropertyValue('--d'));
  };

  buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
  el.querySelectorAll('[data-paso]').forEach((button) => {
    button.addEventListener('click', () => {
      show((current + Number(button.dataset.paso) + albums.length) % albums.length);
    });
  });

  card.addEventListener('transitionend', ({ target, propertyName }) => {
    if (target === card && propertyName === 'top') card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  revealOnEnter(el.querySelector(`.${BLOCK}__albumes`), el, () => {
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

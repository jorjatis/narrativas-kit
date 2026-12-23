const BLOCK = 'dover-treemap';
const ENTER_MARGIN = '0px 0px -25% 0px';
const CARD_GAP = 8;
const FIT_CLASSES = ['is-chica', 'is-sin-valor', 'is-sin-texto'];

export function initDoverTreemap({ selector = `.${BLOCK}` } = {}) {
  document.querySelectorAll(selector).forEach(setup);
}

function setup(el) {
  const map = el.querySelector(`.${BLOCK}__mapa`);
  const card = el.querySelector(`.${BLOCK}__ficha`);
  const fields = [...card.querySelectorAll('[data-campo]')];
  const cells = [...el.querySelectorAll(`.${BLOCK}__b`)];
  let current = null;

  const hide = () => {
    current?.classList.remove('is-active');
    current = null;
    card.classList.remove('is-active');
  };

  const show = (cell) => {
    if (cell === current) return;
    hide();
    current = cell;
    cell.classList.add('is-active');
    fields.forEach((node) => {
      const text = cell.dataset[node.dataset.campo];
      node.textContent = text ?? '';
      const row = node.closest('div');
      if (row !== card) row.hidden = text === undefined;
    });
    placeCard(card, cell, map);
    card.classList.add('is-active');
  };

  const focusCell = (index) => {
    const next = cells[(index + cells.length) % cells.length];
    cells.forEach((cell) => { cell.tabIndex = cell === next ? 0 : -1; });
    next.focus();
  };

  cells.forEach((cell, i) => {
    cell.tabIndex = i ? -1 : 0;
    cell.addEventListener('pointerenter', ({ pointerType }) => { if (pointerType === 'mouse') show(cell); });
    cell.addEventListener('focus', () => { if (cell.matches(':focus-visible')) show(cell); });
    cell.addEventListener('blur', hide);
    cell.addEventListener('click', () => show(cell));
  });
  map.addEventListener('pointerleave', ({ pointerType }) => { if (pointerType === 'mouse') hide(); });
  document.addEventListener('pointerdown', ({ target }) => { if (!map.contains(target)) hide(); });
  map.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (event.key === 'Escape') hide();
    if (!step) return;
    event.preventDefault();
    focusCell(cells.indexOf(document.activeElement) + step);
  });

  const small = cells.filter((cell) => !cell.classList.contains(`${BLOCK}__b--top`));
  const fit = () => fitLabels(small);
  fit();
  document.fonts?.ready.then(fit);
  if ('ResizeObserver' in window) {
    let width = map.offsetWidth;
    new ResizeObserver(() => {
      if (map.offsetWidth === width) return;
      width = map.offsetWidth;
      hide();
      fit();
    }).observe(map);
  }

  revealOnEnter(map, el);
}

function placeCard(card, cell, map) {
  const frame = map.getBoundingClientRect();
  const box = cell.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = card;
  const left = box.left - frame.left + (box.width - width) / 2;
  const above = box.top - frame.top - height - CARD_GAP;
  const below = box.bottom - frame.top + CARD_GAP;
  const fitsAbove = above + frame.top > CARD_GAP + height / 2;
  const fitsBelow = below + height <= frame.height;
  const inside = box.bottom - frame.top - height - CARD_GAP;
  const top = fitsAbove && above >= 0 ? above : fitsBelow ? below : inside;

  card.style.left = `${Math.round(Math.min(Math.max(left, 0), frame.width - width))}px`;
  card.style.top = `${Math.round(top)}px`;
}

function fitLabels(cells) {
  const overflows = (cell) => cell.scrollWidth > cell.clientWidth || cell.scrollHeight > cell.clientHeight;
  cells.forEach((cell) => {
    cell.classList.remove(...FIT_CLASSES);
    FIT_CLASSES.forEach((name) => { if (overflows(cell)) cell.classList.add(name); });
  });
}

function revealOnEnter(target, el) {
  if (!('IntersectionObserver' in window)) {
    el.classList.add('is-visto');
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    el.classList.add('is-visto');
    observer.disconnect();
  }, { rootMargin: ENTER_MARGIN });
  observer.observe(target);
}

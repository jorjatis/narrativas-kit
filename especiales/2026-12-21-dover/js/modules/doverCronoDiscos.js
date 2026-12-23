import fixSmoothScrollRefresh from '@core/js/helpers/fixSmoothScrollRefresh';

const BLOCK = 'dover-crono-discos';
const ENTER_START = 'top 80%';
const MIN_SHIFT = 10;

const PILE_SLOTS = [
  { xPercent: 0, yPercent: 0 },
  { xPercent: 2.2, yPercent: 1.4 },
  { xPercent: -1.2, yPercent: 2.4 },
  { xPercent: 1.4, yPercent: 3.2 },
];
const PILE_TILTS = [-3.2, 2.6, -1.8, 3.6, -2.8, 1.9, -3.8, 2.9];
const TOP_TILT = 0.25;
const PILE_OUT = { xPercent: -104, yPercent: 2, rotation: -5 };
const PILE_DURATION = 0.8;

export function initDoverCronoDiscos({ selector = `.${BLOCK}` } = {}) {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) {
    document.querySelectorAll(`${selector} :is(.${BLOCK}__fila, .${BLOCK}__hito)`).forEach((node) => node.classList.add('is-on'));
    document.querySelectorAll(`${selector} .${BLOCK}__tiempo`).forEach((line) => line.classList.add('is-in'));
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  fixSmoothScrollRefresh(ScrollTrigger);
  document.querySelectorAll(selector).forEach((el) => setup(el, gsap, ScrollTrigger));
}

function setup(el, gsap, ScrollTrigger) {
  const sticky = el.querySelector(`.${BLOCK}__fijo`);
  const timeline = el.querySelector(`.${BLOCK}__tiempo`);
  const milestones = [...el.querySelectorAll(`.${BLOCK}__hito`)];
  const covers = [...el.querySelectorAll(`.${BLOCK}__portada`)];
  const rows = [...el.querySelectorAll(`.${BLOCK}__fila`)];
  const pile = createPile(covers, gsap);

  let current = -1;
  let firstRowSeen = false;

  const show = (index) => {
    if (index === current) return;
    const direction = index > current ? 1 : -1;

    covers.forEach((cover, i) => {
      cover.classList.toggle('is-active', i === index);
      if (i === index) cover.removeAttribute('aria-hidden');
      else cover.setAttribute('aria-hidden', 'true');
    });
    pile.show(index, direction, current < 0);
    rows.forEach((row, i) => row.classList.toggle('is-on', i <= index && (i > 0 || firstRowSeen)));
    milestones.forEach((milestone, i) => {
      milestone.classList.toggle('is-on', i <= index);
      milestone.classList.toggle('is-active', i === index);
    });

    current = index;
    timeline.style.setProperty('--i', index);
    timeline.style.setProperty('--a', milestones[index].style.getPropertyValue('--a'));
  };

  const measure = () => el.style.setProperty('--alto', `${sticky.offsetHeight}px`);

  measure();
  show(0);

  const update = ({ progress }) => {
    show(Math.min(Math.floor(progress * rows.length), rows.length - 1));
  };

  ScrollTrigger.addEventListener('refreshInit', measure);
  ScrollTrigger.create({
    trigger: el,
    start: () => `top ${getComputedStyle(sticky).top}`,
    end: () => `+=${el.offsetHeight - sticky.offsetHeight}`,
    invalidateOnRefresh: true,
    onUpdate: update,
    onRefresh: update,
  });

  ScrollTrigger.create({ trigger: timeline, start: ENTER_START, once: true, onEnter: () => timeline.classList.add('is-in') });
  ScrollTrigger.create({
    trigger: rows[0],
    start: ENTER_START,
    once: true,
    onEnter: () => {
      firstRowSeen = true;
      rows[0].classList.add('is-on');
    },
  });
  refreshOnShift(el, sticky, ScrollTrigger);
}

function createPile(covers, gsap) {
  const total = covers.length;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const flights = new Map();
  const isOver = covers.map((_, i) => i === 0);
  let top = 0;

  const depthOf = (i) => (i - top + total) % total;

  const slotOf = (i) => {
    const depth = depthOf(i);
    const tilt = PILE_TILTS[i % PILE_TILTS.length];
    return {
      ...PILE_SLOTS[Math.min(depth, PILE_SLOTS.length - 1)],
      rotation: depth ? tilt : tilt * TOP_TILT,
    };
  };

  const setLayer = (i, zIndex) => gsap.set(covers[i], { zIndex });

  const restack = () => covers.forEach((cover, i) => {
    if (!flights.has(i)) setLayer(i, total - depthOf(i));
  });

  const stop = (i) => {
    flights.get(i)?.kill();
    flights.delete(i);
  };

  const settle = (i) => {
    gsap.to(covers[i], { ...slotOf(i), duration: PILE_DURATION / 2, ease: 'power2.out', overwrite: true });
  };

  const fly = (i, toTop) => {
    stop(i);
    if (isOver[i] === toTop) {
      settle(i);
      return;
    }

    const overLayer = total * 2 - i;
    gsap.killTweensOf(covers[i]);
    setLayer(i, toTop ? 0 : overLayer);

    const comeBack = () => {
      isOver[i] = toTop;
      setLayer(i, toTop ? overLayer : 0);
      flights.set(i, gsap.to(covers[i], {
        ...slotOf(i),
        duration: PILE_DURATION / 2,
        ease: 'power2.out',
        onComplete: () => {
          flights.delete(i);
          restack();
          settle(i);
        },
      }));
    };
    flights.set(i, gsap.to(covers[i], {
      ...PILE_OUT,
      duration: PILE_DURATION / 2,
      ease: 'power2.inOut',
      onComplete: comeBack,
    }));
  };

  const show = (index, direction, skipAnimation) => {
    const previous = top;
    top = index;

    if (skipAnimation || reducedMotion.matches) {
      covers.forEach((cover, i) => {
        stop(i);
        isOver[i] = i === index;
        gsap.set(cover, { ...slotOf(i), opacity: 1, overwrite: true });
      });
      restack();
      return;
    }

    if (direction > 0) {
      fly(previous, false);
      stop(index);
      isOver[index] = true;
    } else {
      fly(index, true);
      if (!flights.has(previous)) isOver[previous] = false;
    }

    restack();
    if (direction < 0 && flights.has(index) && !flights.has(previous)) setLayer(previous, total);
    covers.forEach((cover, i) => {
      if (!flights.has(i)) settle(i);
    });
  };

  return { show };
}

function refreshOnShift(el, sticky, ScrollTrigger) {
  const getTop = () => el.getBoundingClientRect().top + window.scrollY;
  let lastTop = getTop();
  let lastHeight = sticky.offsetHeight;
  let timer;

  ScrollTrigger.addEventListener('refresh', () => {
    lastTop = getTop();
    lastHeight = sticky.offsetHeight;
  });

  const check = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (Math.abs(getTop() - lastTop) >= MIN_SHIFT || sticky.offsetHeight !== lastHeight) ScrollTrigger.refresh();
    }, 150);
  };

  ScrollTrigger.addEventListener('scrollEnd', check);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(check);
    [document.body, el.closest('.v-d'), sticky].filter(Boolean).forEach((node) => observer.observe(node));
  }
}

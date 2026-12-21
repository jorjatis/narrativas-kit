import fixSmoothScrollRefresh from '@core/js/helpers/fixSmoothScrollRefresh';

const BLOCK = 'dover-crono-discos';
const ENTER_START = 'top 80%';
const REEL_LENGTH = 20;
const MIN_SHIFT = 10;

export function initDoverCronoDiscos({ selector = `.${BLOCK}` } = {}) {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) {
    document.querySelectorAll(`${selector} .${BLOCK}__fila`).forEach((row) => row.classList.add('is-on'));
    document.querySelectorAll(`${selector} .${BLOCK}__linea`).forEach((line) => line.classList.add('is-in'));
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  fixSmoothScrollRefresh(ScrollTrigger);
  document.querySelectorAll(selector).forEach((el) => setup(el, gsap, ScrollTrigger));
}

function setup(el, gsap, ScrollTrigger) {
  const sticky = el.querySelector(`.${BLOCK}__fijo`);
  const line = el.querySelector(`.${BLOCK}__linea`);
  const milestone = el.querySelector(`.${BLOCK}__hito`);
  const marks = [...el.querySelectorAll(`.${BLOCK}__marca`)];
  const covers = [...el.querySelectorAll(`.${BLOCK}__portada`)];
  const rows = [...el.querySelectorAll(`.${BLOCK}__fila`)];
  const fields = [...el.querySelectorAll('[data-campo]')].filter((node) => !milestone.contains(node));
  const milestoneFields = [...milestone.querySelectorAll('[data-campo]')];
  const counters = [...el.querySelectorAll('[data-contador]')].map((node) => ({
    field: node.dataset.contador,
    ...createCounter(node, gsap),
  }));

  let current = -1;
  let pendingMilestone;
  let firstRowSeen = false;

  const placeMilestone = () => {
    const x = marks[Math.max(current, 0)].offsetLeft - milestone.offsetWidth / 2;
    const max = line.offsetWidth - milestone.offsetWidth;
    el.style.setProperty('--hito-x', `${Math.round(Math.min(Math.max(x, 0), max))}px`);
  };

  const changeMilestone = (data) => {
    pendingMilestone?.kill();
    const travelTime = parseFloat(getComputedStyle(milestone).transitionDuration) || 0;
    pendingMilestone = gsap.delayedCall(travelTime, () => {
      milestoneFields.forEach((node) => { node.textContent = data[node.dataset.campo]; });
      milestone.style.transition = 'none';
      placeMilestone();
      milestone.getBoundingClientRect();
      milestone.style.transition = '';
    });
  };

  const show = (index) => {
    if (index === current) return;
    const direction = index > current ? 1 : -1;
    const isFirst = current < 0;
    const data = rows[index].dataset;

    covers.forEach((img, i) => {
      img.classList.toggle('is-prev', i === current);
      img.classList.toggle('is-active', i === index);
      if (i === index) img.removeAttribute('aria-hidden');
      else img.setAttribute('aria-hidden', 'true');
    });
    rows.forEach((row, i) => row.classList.toggle('is-on', i <= index && (i > 0 || firstRowSeen)));

    fields.forEach((node) => {
      const text = data[node.dataset.campo];
      if (node.textContent === text) return;
      node.textContent = text;
      gsap.fromTo(node, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power1.out', overwrite: true });
    });
    counters.forEach(({ field, render }) => render(Number(data[field]), direction, isFirst));

    current = index;
    el.style.setProperty('--actual', index);
    placeMilestone();
    changeMilestone(data);
  };

  const measure = () => {
    el.style.setProperty('--alto', `${sticky.offsetHeight}px`);
    placeMilestone();
  };

  measure();
  show(0);
  document.fonts?.ready.then(() => {
    counters.forEach(({ fit }) => fit());
    placeMilestone();
  });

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

  ScrollTrigger.create({ trigger: line, start: ENTER_START, once: true, onEnter: () => line.classList.add('is-in') });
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

function createCounter(node, gsap) {
  const formatter = new Intl.NumberFormat('es-ES');
  const srText = Object.assign(document.createElement('span'), { className: `${BLOCK}__sr` });
  const figure = Object.assign(document.createElement('span'), { className: `${BLOCK}__cifra` });
  figure.setAttribute('aria-hidden', 'true');
  node.replaceChildren(srText, figure);

  const slots = [];
  const mod10 = (x) => ((x % 10) + 10) % 10;

  const createSlot = () => {
    const box = Object.assign(document.createElement('span'), { className: `${BLOCK}__digito` });
    const reel = document.createElement('span');
    for (let i = REEL_LENGTH - 1; i >= 0; i -= 1) {
      reel.appendChild(document.createElement('span')).textContent = i % 10;
    }
    box.append(reel);
    box.style.width = '0px';
    figure.prepend(box);
    const slot = { box, reel, position: 0, digit: null };
    slots.push(slot);
    return slot;
  };

  const placeReel = (slot) => gsap.set(slot.reel, { yPercent: (-100 * (REEL_LENGTH - 1 - slot.position)) / REEL_LENGTH });

  const fit = () => slots.forEach(({ box, reel, digit }) => {
    const hasDigit = digit !== null;
    box.style.width = hasDigit ? `${reel.children[REEL_LENGTH - 1 - digit].getBoundingClientRect().width}px` : '0px';
    box.style.opacity = hasDigit ? 1 : 0;
  });

  const render = (value, direction, skipAnimation) => {
    srText.textContent = formatter.format(value);
    const digits = [...String(value)].reverse();

    while (slots.length < digits.length) {
      const slot = createSlot();
      if (slots.length > 1 && (slots.length - 1) % 3 === 0) {
        [...slot.reel.children].forEach((child) => { child.textContent += '.'; });
      }
    }

    slots.forEach((slot, i) => {
      slot.digit = i < digits.length ? Number(digits[i]) : null;
      const target = slot.digit ?? 0;

      gsap.killTweensOf(slot);
      const from = mod10(Math.round(slot.position * 1000) / 1000);
      let to;
      if (direction > 0) {
        slot.position = from;
        to = from + mod10(target - from);
      } else {
        slot.position = from + 10;
        to = slot.position - mod10(from - target);
      }

      if (skipAnimation) {
        slot.position = to;
        placeReel(slot);
        return;
      }
      gsap.to(slot, {
        position: to,
        duration: 0.9 + i * 0.05,
        ease: 'power3.inOut',
        onUpdate: placeReel,
        onUpdateParams: [slot],
      });
    });
    fit();
  };

  return { render, fit };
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

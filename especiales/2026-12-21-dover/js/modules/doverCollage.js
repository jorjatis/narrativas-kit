const PHOTO_INTERVAL = 0.27;
const PHOTO_DURATION = 0.36;
const LETTER_INTERVAL = PHOTO_INTERVAL;
const LETTER_FADE = 0.25;
const RIP_DURATION = 1.3;
const LOGO_FADE = 0.6;
const ALBUM_COUNT = 8;
const MAX_IMAGE_WAIT = 2500;

export function initDoverCollage({ selector = '.dover-preh' } = {}) {
  document.querySelectorAll(selector).forEach(setup);
}

async function setup(el) {
  const { gsap } = window;
  if (!gsap) {
    el.classList.add('is-on');
    return;
  }

  await Promise.all([waitUntilVisible(el), preloadImages(el)]);
  el.classList.add('is-on');
  animate(el, gsap);
}

function waitUntilVisible(el) {
  return new Promise((resolve) => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      resolve();
    }, { threshold: 0.5 });
    observer.observe(el);
  });
}

function preloadImages(el) {
  const sprite = new Image();
  sprite.src = getComputedStyle(el.querySelector('.dover-preh__cuts i')).backgroundImage.slice(5, -2);
  const images = [...el.querySelectorAll('.dover-preh__p img'), sprite];
  return Promise.race([
    Promise.allSettled(images.map((img) => img.decode())),
    new Promise((resolve) => { setTimeout(resolve, MAX_IMAGE_WAIT); }),
  ]);
}

function animate(el, gsap) {
  const $ = (name) => [...el.querySelectorAll(`.dover-preh__${name}`)];
  const photos = $('p');
  const lastPhoto = photos.pop();
  const letters = $('cuts i');
  const logo = $('txt');
  const { random, shuffle } = gsap.utils;
  const shuffledIndexes = (length) => shuffle(Array.from({ length }, (_, i) => i));

  gsap.set([...photos, lastPhoto], { willChange: 'transform' });

  const tl = gsap.timeline();
  tl.set(logo, { autoAlpha: 0 }, 0).set($('cuts'), { visibility: 'visible' }, 0);

  tl.fromTo(el, { '--rip': 0 }, { '--rip': 1, duration: RIP_DURATION, ease: 'sine.inOut' }, 0);

  const dropPhoto = (photo, time, side) => tl
    .from(photo, { autoAlpha: 0, duration: 0.08, ease: 'none' }, time)
    .from(photo, {
      scale: 1.14,
      xPercent: 7 * side,
      yPercent: 8,
      rotation: `+=${6 * side}`,
      duration: PHOTO_DURATION,
      ease: 'power3.out',
      clearProps: 'transform,willChange',
    }, time);

  photos.forEach((photo, i) => dropPhoto(photo, i * PHOTO_INTERVAL, i % 2 ? 1 : -1));

  const finalTime = photos.length * PHOTO_INTERVAL;
  const decks = letters.map(() => shuffledIndexes(ALBUM_COUNT));
  const changeLetter = (i, time) => {
    if (!decks[i].length) decks[i] = shuffledIndexes(ALBUM_COUNT);
    tl.set(letters[i], { '--disco': decks[i].pop(), rotation: random(-4, 4), yPercent: random(-2, 2) }, time);
  };
  letters.forEach((_, i) => changeLetter(i, 0));
  tl.from(letters, { autoAlpha: 0, duration: LETTER_FADE, ease: 'none', stagger: 0.02 }, 0);

  const step = LETTER_INTERVAL / letters.length;
  shuffledIndexes(letters.length).forEach((letter, slot) => {
    for (let time = 0.2 + slot * step; time < finalTime + 0.16; time += LETTER_INTERVAL) {
      changeLetter(letter, time);
    }
  });

  dropPhoto(lastPhoto, finalTime, 1);
  tl.to(letters, { autoAlpha: 0, duration: 0.2, ease: 'none' }, finalTime + 0.15)
    .to(logo, { autoAlpha: 1, duration: LOGO_FADE, ease: 'power1.inOut' }, finalTime + 0.25)
    .from($('sub'), { autoAlpha: 0, y: 16, duration: 0.45, ease: 'power2.out' }, finalTime + 0.5);
}

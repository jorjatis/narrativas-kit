/* global gsap, ScrollTrigger */
import { MEDIO } from '@core/js/medio';

export function initScrolly() {
  const el = document.querySelector('.v-scrolly');
  if (!el || typeof gsap === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger);

  gsap.fromTo(el.querySelector('.v-scrolly__img'), { scale: 1 }, {
    scale: 1.25,
    ease: 'none',
    scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: true },
  });

  el.querySelectorAll('.v-scrolly__step').forEach((step) => {
    ScrollTrigger.create({
      trigger: step,
      start: 'top 60%',
      end: 'bottom 40%',
      toggleClass: 'is-active',
    });
  });

  el.dataset.medio = MEDIO.id;
}

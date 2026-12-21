export function initScrollIndicator({ selector = '.scr-ind', threshold = 40 } = {}) {
  const indicators = [...document.querySelectorAll(selector)];
  if (!indicators.length) return;

  const update = () => {
    const visible = window.scrollY < threshold;
    indicators.forEach((el) => el.classList.toggle('is-visible', visible));
  };

  update();
  window.addEventListener('scroll', update, { passive: true });
}

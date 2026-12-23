const BLOCK = 'dover-viaje';
const ENTER_MARGIN = '0px 0px -25% 0px';

export function initDoverViaje({ selector = `.${BLOCK}` } = {}) {
  const albums = [...document.querySelectorAll(`${selector} .${BLOCK}__disco`)];
  if (!('IntersectionObserver' in window)) {
    albums.forEach((album) => album.classList.add('is-visto'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.add('is-visto');
      observer.unobserve(target);
    });
  }, { rootMargin: ENTER_MARGIN });
  albums.forEach((album) => observer.observe(album));
}

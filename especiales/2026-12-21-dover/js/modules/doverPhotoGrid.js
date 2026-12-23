const BLOCK = 'dover-photo-grid';

export function initDoverPhotoGrid({ selector = `.${BLOCK}` } = {}) {
  document.querySelectorAll(selector).forEach(setup);
}

function setup(el) {
  const modals = [...el.querySelectorAll('.v-mdl')];

  modals.forEach((modal) => {
    const opener = el.querySelector(`.${BLOCK}__b[popovertarget="${modal.id}"]`);
    const closeButton = modal.querySelector('.v-x');
    let wasOpen = false;

    new MutationObserver(() => {
      const isOpen = modal.classList.contains('is-open');
      if (isOpen === wasOpen) return;
      wasOpen = isOpen;
      (isOpen ? closeButton : opener).focus({ preventScroll: true });
    }).observe(modal, { attributeFilter: ['class'] });

    modal.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') event.preventDefault();
      if (event.key === 'Escape') closeButton.click();
    });
  });
}

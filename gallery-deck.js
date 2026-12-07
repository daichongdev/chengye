const galleryDeck = document.querySelector('[data-gallery-deck]');

if (galleryDeck) {
  const previewLink = galleryDeck.querySelector('.spread-link');
  const slides = Array.from(previewLink.querySelectorAll('figure[data-slide-index]'));
  const controls = galleryDeck.querySelector('[data-gallery-controls]');
  const position = controls.querySelector('[data-gallery-position]');
  const title = controls.querySelector('[data-gallery-title]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let currentSlide = 0;
  let gesture;
  let suppressPointerClick = false;
  let unfoldObserver;

  function finishOpening() {
    unfoldObserver?.disconnect();
    unfoldObserver = undefined;
    galleryDeck.classList.remove('is-unfolding');
  }

  function turnTo(index) {
    finishOpening();
    currentSlide = (index + slides.length) % slides.length;

    slides.forEach((slide, slideIndex) => {
      const depth = (slideIndex - currentSlide + slides.length) % slides.length;
      slide.dataset.depth = String(depth);
      slide.setAttribute('aria-hidden', String(depth !== 0));
      slide.hidden = false;
    });

    const current = slides[currentSlide];
    const pageNumber = String(currentSlide + 1).padStart(2, '0');
    const pageCount = String(slides.length).padStart(2, '0');
    position.textContent = `${pageNumber} / ${pageCount}`;
    title.textContent = current.dataset.slideTitle;
    previewLink.dataset.slideIndex = String(currentSlide);

    const action = previewLink.hasAttribute('aria-haspopup') ? '预览海湾美术馆提案' : '下载海湾美术馆提案';
    previewLink.setAttribute('aria-label', `${action}，第 ${currentSlide + 1} 页，${title.textContent}`);
  }

  controls.querySelector('[data-gallery-previous]').addEventListener('click', () => turnTo(currentSlide - 1));
  controls.querySelector('[data-gallery-next]').addEventListener('click', () => turnTo(currentSlide + 1));

  galleryDeck.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    event.preventDefault();
    turnTo(currentSlide + (event.key === 'ArrowLeft' ? -1 : 1));
  });

  function stopDragging() {
    if (!gesture) return;

    const { id, slide } = gesture;
    gesture = undefined;
    slide.style.removeProperty('--deck-drag');
    galleryDeck.classList.remove('is-dragging');
    if (previewLink.hasPointerCapture?.(id)) previewLink.releasePointerCapture(id);
  }

  document.addEventListener('pointerdown', (event) => {
    if (event.isPrimary || !gesture) return;

    suppressPointerClick = true;
    stopDragging();
  }, { capture: true, passive: true });

  previewLink.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;

    suppressPointerClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, slide: slides[currentSlide], horizontal: false };
  });

  previewLink.addEventListener('pointermove', (event) => {
    if (gesture?.id !== event.pointerId) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      stopDragging();
      return;
    }

    const movementX = event.clientX - gesture.x;
    const movementY = event.clientY - gesture.y;
    if (!gesture.horizontal) {
      if (Math.max(Math.abs(movementX), Math.abs(movementY)) < 10) return;
      if (Math.abs(movementY) >= Math.abs(movementX)) {
        stopDragging();
        return;
      }

      gesture.horizontal = true;
      previewLink.setPointerCapture?.(event.pointerId);
      galleryDeck.classList.add('is-dragging');
    }

    if (!reducedMotion.matches) {
      const offset = Math.max(-28, Math.min(28, movementX * 0.35));
      gesture.slide.style.setProperty('--deck-drag', `${offset}px`);
    }
  });

  previewLink.addEventListener('pointerleave', (event) => {
    if (gesture?.id === event.pointerId && !gesture.horizontal) stopDragging();
  });

  previewLink.addEventListener('pointerup', (event) => {
    if (gesture?.id !== event.pointerId) return;

    const movementX = event.clientX - gesture.x;
    suppressPointerClick = gesture.horizontal;
    stopDragging();

    if (suppressPointerClick && Math.abs(movementX) >= 36) {
      turnTo(currentSlide + (movementX < 0 ? 1 : -1));
    }
  });

  previewLink.addEventListener('pointercancel', (event) => {
    if (gesture?.id === event.pointerId) stopDragging();
  });

  previewLink.addEventListener('lostpointercapture', (event) => {
    // A touch can transfer implicit capture from the image to this link.
    if (event.target === previewLink && gesture?.id === event.pointerId) stopDragging();
  });

  previewLink.addEventListener('click', (event) => {
    finishOpening();
    if (event.detail === 0 || !suppressPointerClick) return;

    suppressPointerClick = false;
    event.preventDefault();
  }, { capture: true });

  turnTo(0);
  galleryDeck.classList.add('is-deck');
  controls.hidden = false;

  if (!reducedMotion.matches && 'IntersectionObserver' in window) {
    unfoldObserver = new window.IntersectionObserver((entries, observer) => {
      if (unfoldObserver !== observer || !entries.some((entry) => entry.intersectionRatio >= 0.25)) return;

      observer.disconnect();
      unfoldObserver = undefined;
      if (!reducedMotion.matches) galleryDeck.classList.add('is-unfolding');
    }, { threshold: 0.25 });
    unfoldObserver.observe(previewLink);

    galleryDeck.addEventListener('pointerdown', finishOpening, { once: true });
    galleryDeck.addEventListener('focusin', finishOpening, { once: true });
    galleryDeck.addEventListener('animationend', (event) => {
      if (event.animationName === 'gallery-unfold' && event.target.dataset.depth === '2') finishOpening();
    });
    reducedMotion.addEventListener?.('change', () => {
      if (reducedMotion.matches) finishOpening();
    });
  }
}

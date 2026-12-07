const allowMotion = window.matchMedia('(prefers-reduced-motion: no-preference)');

const demoTabs = document.querySelector('[data-demo-tabs]');

if (demoTabs) {
  const tabs = Array.from(demoTabs.querySelectorAll('button[id][data-panel]'));
  const panels = tabs.map((tab) => document.getElementById(tab.dataset.panel));
  const horizontalTabs = window.matchMedia('(max-width: 680px)');
  let activeIndex = -1;

  function syncTabOrientation() {
    demoTabs.setAttribute('aria-orientation', horizontalTabs.matches ? 'horizontal' : 'vertical');
  }

  function selectTab(index, animate = false) {
    if (index === activeIndex) return;
    activeIndex = index;

    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].classList.toggle('is-switching', selected && animate);
      panels[position].hidden = !selected;
    });
  }

  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;

    tab.addEventListener('click', (event) => selectTab(index, event.detail > 0 && allowMotion.matches));
    tab.addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      let nextIndex;

      switch (event.key) {
        case 'ArrowUp':
          if (horizontalTabs.matches) return;
          nextIndex = (index - 1 + tabs.length) % tabs.length;
          break;
        case 'ArrowDown':
          if (horizontalTabs.matches) return;
          nextIndex = (index + 1) % tabs.length;
          break;
        case 'ArrowLeft':
          nextIndex = (index - 1 + tabs.length) % tabs.length;
          break;
        case 'ArrowRight':
          nextIndex = (index + 1) % tabs.length;
          break;
        case 'Home':
          nextIndex = 0;
          break;
        case 'End':
          nextIndex = tabs.length - 1;
          break;
        default:
          return;
      }

      event.preventDefault();
      selectTab(nextIndex);
      tabs[nextIndex].focus();
    });
  });

  demoTabs.setAttribute('role', 'tablist');
  syncTabOrientation();
  horizontalTabs.addEventListener('change', syncTabOrientation);
  if (!demoTabs.hasAttribute('aria-labelledby') && !demoTabs.hasAttribute('aria-label')) {
    demoTabs.setAttribute('aria-label', '制作流程');
  }
  selectTab(0);
  demoTabs.hidden = false;
}

const caseFilters = document.querySelector('[data-case-filters]');

if (caseFilters) {
  const filters = Array.from(caseFilters.querySelectorAll('button[data-filter]'));
  const cards = Array.from(document.querySelectorAll('.case-card[data-category]'));
  const caseCount = document.querySelector('[data-case-count]');

  function filterCases(category) {
    filters.forEach((filter) => {
      filter.setAttribute('aria-pressed', String(filter.dataset.filter === category));
    });

    let visibleCount = 0;
    cards.forEach((card) => {
      const visible = category === 'all' || card.dataset.category === category;
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });

    caseCount.textContent = `显示 ${visibleCount} 个案例`;
  }

  filters.forEach((filter) => {
    filter.addEventListener('click', () => filterCases(filter.dataset.filter));
  });

  filterCases('all');
  caseFilters.hidden = false;
}

const caseDialog = document.querySelector('[data-case-dialog]');

if (typeof caseDialog?.showModal === 'function') {
  const previewTitle = caseDialog.querySelector('[data-preview-title]');
  const previewImage = caseDialog.querySelector('[data-preview-image]');
  const previewArt = previewImage.parentElement;
  const previewPosition = caseDialog.querySelector('[data-preview-position]');
  const previewDownload = caseDialog.querySelector('[data-preview-download]');
  const previousButton = caseDialog.querySelector('[data-preview-prev]');
  const nextButton = caseDialog.querySelector('[data-preview-next]');
  const previewControls = caseDialog.querySelector('[data-preview-controls]');
  let opener;
  let slides = [];
  let activePage = 0;
  let turn;
  let swipe;

  function clearTurn() {
    if (!turn) return;
    turn.animation.cancel();
    turn.layer.remove();
    turn = undefined;
  }

  function showSlide(index, direction = 0) {
    const slide = slides[index];
    clearTurn();

    // Keep the real preview image as the destination. The turning layer is visual only.
    if (direction && allowMotion.matches && previewImage.complete && previewImage.naturalWidth && slide.preload.complete && slide.preload.naturalWidth) {
      const layer = document.createElement('div');
      layer.className = 'dialog-page-turn';
      layer.dataset.turn = direction > 0 ? 'next' : 'previous';
      layer.setAttribute('aria-hidden', 'true');

      const outgoing = new Image();
      outgoing.alt = '';
      outgoing.src = previewImage.currentSrc || previewImage.src;
      layer.append(outgoing);
      previewArt.append(layer);

      const animation = layer.animate([
        { transform: 'rotateY(0deg)', opacity: 1 },
        { transform: `rotateY(${-direction * 55}deg)`, opacity: 1, offset: 0.64 },
        { transform: `rotateY(${-direction * 96}deg)`, opacity: 0 },
      ], { duration: 390, easing: 'cubic-bezier(.32,.08,.35,1)', fill: 'both' });
      turn = { layer, animation };

      animation.addEventListener('finish', () => {
        if (turn?.animation === animation) clearTurn();
      }, { once: true });
    }

    activePage = index;
    previewImage.alt = slide.alt;
    previewImage.src = slide.src;
    previewPosition.textContent = `预览第 ${activePage + 1} 张，共 ${slides.length} 张`;
  }

  function turnPage(direction) {
    if (!caseDialog.open || slides.length < 2) return;
    showSlide((activePage + direction + slides.length) % slides.length, direction);
  }

  document.querySelectorAll('a[data-case-preview][href]').forEach((link) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const cover = link.querySelector('img');
      const coverSource = link.dataset.cover || cover?.currentSrc || cover?.src;
      if (!coverSource || caseDialog.open) return;

      const title = link.dataset.caseTitle;
      const extraPages = (link.dataset.pages || '').split('|').map((src) => src.trim()).filter(Boolean);
      slides = [
        { src: coverSource, alt: link.dataset.cover ? `${title}，封面` : cover.alt },
        ...extraPages.map((src, index) => ({ src, alt: `${title}，第 ${index + 2} 张预览` })),
      ].map((slide) => {
        const preload = new Image();
        preload.src = slide.src;
        return { ...slide, preload };
      });

      previewTitle.textContent = title;
      previewDownload.href = link.href;
      previewControls.hidden = slides.length === 1;
      previewArt.classList.toggle('is-flippable', slides.length > 1);
      swipe = undefined;

      const thumbnail = event.target.closest?.('[data-slide-index]');
      const requestedSlide = Number(thumbnail?.dataset.slideIndex);
      showSlide(slides[requestedSlide] ? requestedSlide : 0);
      caseDialog.showModal();
      event.preventDefault();
      opener = link;
    });
  });

  previousButton.addEventListener('click', () => turnPage(-1));
  nextButton.addEventListener('click', () => turnPage(1));

  caseDialog.addEventListener('keydown', (event) => {
    if (slides.length < 2 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    event.preventDefault();
    turnPage(event.key === 'ArrowLeft' ? -1 : 1);
  });

  // Passive touch listeners allow native vertical scrolling and pinch-to-zoom.
  function isZoomed() {
    return (window.visualViewport?.scale ?? 1) > 1.02;
  }

  document.addEventListener('touchstart', (event) => {
    swipe = undefined;
    if (!caseDialog.open || event.touches.length !== 1 || slides.length < 2 || isZoomed() || !previewArt.contains(event.target)) return;

    const touch = event.touches[0];
    swipe = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
  }, { capture: true, passive: true });

  previewArt.addEventListener('touchmove', (event) => {
    if (!swipe) return;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || touch.identifier !== swipe.id || isZoomed()) {
      swipe = undefined;
      return;
    }

    const distanceX = Math.abs(touch.clientX - swipe.x);
    const distanceY = Math.abs(touch.clientY - swipe.y);
    if (distanceY > 12 && distanceY >= distanceX) swipe = undefined;
  }, { passive: true });

  previewArt.addEventListener('touchend', (event) => {
    const start = swipe;
    swipe = undefined;
    if (!start || event.touches.length || isZoomed()) return;

    const touch = Array.from(event.changedTouches).find((touch) => touch.identifier === start.id);
    if (!touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const threshold = Math.max(48, Math.min(90, previewArt.clientWidth * 0.14));
    if (Math.abs(deltaX) >= threshold && Math.abs(deltaX) >= Math.abs(deltaY) * 1.6) {
      turnPage(deltaX < 0 ? 1 : -1);
    }
  }, { passive: true });

  for (const eventName of ['touchcancel', 'contextmenu']) {
    previewArt.addEventListener(eventName, () => { swipe = undefined; });
  }

  allowMotion.addEventListener('change', () => {
    if (!allowMotion.matches) clearTurn();
  });

  caseDialog.addEventListener('close', () => {
    if (caseDialog.open) return;
    clearTurn();
    swipe = undefined;
    slides = [];
    previewArt.classList.remove('is-flippable');
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = undefined;
  });
}

const copyPromptButton = document.querySelector('[data-copy-prompt]');
const demoPrompt = document.querySelector('[data-demo-prompt]');
const copyStatus = document.querySelector('[data-copy-status]');

if (copyPromptButton && demoPrompt && copyStatus) {
  copyPromptButton.addEventListener('click', async () => {
    const prompt = (demoPrompt.value ?? demoPrompt.textContent).trim();
    copyStatus.textContent = '';

    try {
      await navigator.clipboard.writeText(prompt);
      copyStatus.textContent = '示例指令已复制。';
      return;
    } catch {
      if (typeof demoPrompt.select === 'function') {
        demoPrompt.focus({ preventScroll: true });
        demoPrompt.select();
      } else {
        const selection = window.getSelection();
        if (!selection) {
          copyStatus.textContent = '请手动选中并复制示例指令。';
          return;
        }

        const range = document.createRange();
        range.selectNodeContents(demoPrompt);
        selection.removeAllRanges();
        selection.addRange(range);
      }

      copyStatus.textContent = '已选中示例指令，可手动复制。';
    }
  });

  copyPromptButton.hidden = false;
}

const mobileNav = document.querySelector('.mobile-nav');

if (mobileNav) {
  mobileNav.addEventListener('click', (event) => {
    if (event.target.closest('a')) mobileNav.open = false;
  });
  document.addEventListener('click', (event) => {
    if (mobileNav.open && !mobileNav.contains(event.target)) mobileNav.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobileNav.open) {
      mobileNav.open = false;
      mobileNav.querySelector('summary').focus();
    }
  });
}

// Animate visible artwork once. Layout and links remain available before observation.
if ('IntersectionObserver' in window) {
  const artworkObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      artworkObserver.unobserve(entry.target);
      if (allowMotion.matches) entry.target.classList.add('artwork-enter');
    }
  }, { threshold: .12 });
  document.querySelectorAll('.case-card .case-media').forEach((artwork) => artworkObserver.observe(artwork));
}

(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const photo = hero.querySelector('.hero-photo img');
  const canvas = hero.querySelector('.hero-drawing');
  const toggle = hero.querySelector('.drawing-toggle');
  const camera = hero.querySelector('.hero-camera');
  const context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const pointerMotion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

  // Each elevation follows its own art-directed photograph, in image coordinates.
  const landscape = {
    width: 960, height: 409.3,
    outline: [
      'M220 82 C276 78 430 96 533 121 C666 154 789 218 886 254',
      'M220 82 C368 72 608 216 827 258 Q872 269 922 272',
      'M221 83 C257 127 354 184 437 222 Q471 239 464 266 Q455 311 414 330',
      'M411 332 Q444 331 480 328 C515 274 559 249 617 247 C707 247 817 261 916 272',
      'M522 90 Q581 81 645 98 C737 120 793 160 885 254',
      'M529 119 L522 91 M658 69 Q712 67 777 99 C859 138 922 192 952 265',
      'M658 69 L660 101 M917 195 L960 199 M749 329 Q839 281 960 266'
    ],
    detail: [
      'M474 329 Q592 328 747 329 L960 336 M516 290 L516 328 M530 275 L530 328 M548 262 L548 327 M575 252 L575 328 M604 248 L604 328 M629 248 L629 328 M655 249 L655 329 M679 251 L679 329 M703 252 L703 329 M728 254 L728 329 M756 256 L756 326 M779 258 L779 313 M802 261 L802 306 M837 265 L837 292 M864 268 L864 283',
      'M541 276 Q657 271 811 283 M137 365 C174 345 355 336 458 334 Q706 332 960 340',
      'M430 339 Q454 350 457 388 M507 338 L510 365 M630 339 L630 380 M705 339 L701 360'
    ]
  };
  const portrait = {
    width: 400, height: 710.7,
    outline: [
      'M15 431 Q74 429 170 448 C229 462 284 489 352 518',
      'M16 431 C134 437 210 506 376 526',
      'M16 432 C46 465 111 491 132 503 Q144 510 142 522 Q138 544 118 560',
      'M117 561 L149 559 C173 524 190 513 224 513 Q272 513 369 526',
      'M170 432 Q209 424 250 447 Q299 471 352 518 M170 433 L176 450',
      'M238 421 Q266 418 298 435 Q352 464 387 523 M238 422 L240 439',
      'M287 560 Q333 534 400 522'
    ],
    detail: [
      'M149 559 Q233 558 293 560 L400 566 M156 551 L156 560 M165 539 L165 559 M180 527 L180 559 M195 519 L195 558 M210 515 L210 558 M227 514 L227 558 M240 514 L240 559 M255 515 L255 559 M273 518 L273 559 M290 520 L290 559 M309 523 L309 548 M322 524 L322 542 M342 526 L342 536',
      'M181 530 Q258 526 320 534 M0 576 Q56 566 114 564 Q225 560 400 567',
      'M128 567 Q141 579 140 595 M155 566 L155 579 M228 566 L228 592 M273 565 L272 583'
    ]
  };

  function drawElevation() {
    if (!context || !photo.naturalWidth) return false;
    const width = hero.clientWidth;
    const height = hero.clientHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const drawing = photo.naturalWidth < photo.naturalHeight ? portrait : landscape;
    const scale = Math.max(width / drawing.width, height / drawing.height);
    const [alignX, alignY] = getComputedStyle(photo).objectPosition.split(' ').map(parseFloat);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.translate((width - drawing.width * scale) * alignX / 100, (height - drawing.height * scale) * alignY / 100);
    context.scale(scale, scale);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const [paths, color, weight] of [[drawing.detail, '#b1c7cd', .85], [drawing.outline, '#ffdaa1', 1.45]]) {
      context.strokeStyle = color;
      context.lineWidth = weight / scale;
      for (const path of paths) context.stroke(new Path2D(path));
    }
    return true;
  }

  let introduced = false;
  function prepareDrawing() {
    if (!drawElevation()) return;
    toggle.hidden = false;
    if (introduced) return;
    introduced = true;
    if (motion.matches && !document.hidden && hero.getBoundingClientRect().bottom > 0) {
      hero.classList.add('is-arriving');
    }
  }

  if (context && typeof Path2D !== 'undefined') {
    photo.addEventListener('load', prepareDrawing);
    if (photo.complete) prepareDrawing();
    if ('ResizeObserver' in window) new ResizeObserver(prepareDrawing).observe(hero);
    else window.addEventListener('resize', prepareDrawing);

    toggle.addEventListener('click', () => {
      hero.classList.remove('is-arriving');
      toggle.setAttribute('aria-pressed', String(hero.classList.toggle('is-drawing')));
    });
    hero.addEventListener('animationend', (event) => {
      if (event.animationName === 'camera-arrive') hero.classList.remove('is-arriving');
    });
    motion.addEventListener('change', () => hero.classList.remove('is-arriving'));
  }

  let frame = 0;
  let clientX = 0;
  let clientY = 0;
  function resetCamera() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const property of ['--camera-x', '--camera-y', '--camera-pitch', '--camera-yaw']) {
      camera.style.removeProperty(property);
    }
  }

  hero.addEventListener('pointermove', (event) => {
    if (!pointerMotion.matches || event.pointerType === 'touch') return;
    clientX = event.clientX;
    clientY = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const rect = hero.getBoundingClientRect();
      const x = 2 * (clientX - rect.left) / rect.width - 1;
      const y = 2 * (clientY - rect.top) / rect.height - 1;
      camera.style.setProperty('--camera-x', `${(-x * 12).toFixed(2)}px`);
      camera.style.setProperty('--camera-y', `${(-y * 8).toFixed(2)}px`);
      camera.style.setProperty('--camera-yaw', `${(x * 1.1).toFixed(2)}deg`);
      camera.style.setProperty('--camera-pitch', `${(-y * .75).toFixed(2)}deg`);
    });
  }, { passive: true });
  hero.addEventListener('pointerleave', resetCamera);
  window.addEventListener('blur', resetCamera);
  pointerMotion.addEventListener('change', resetCamera);
})();

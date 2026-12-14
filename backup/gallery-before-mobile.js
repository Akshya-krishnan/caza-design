/* =========================================================
   CAZA DESIGN — Gallery: curved, endlessly scrolling photo strip
   Cards drift right-to-left forever. Each card is placed with a transform
   (no layout reads per frame) and bent onto a concave curve: cards at the
   edges turn toward the viewer and come forward, like the inside of a cylinder.
   Hovering slows the strip; it only animates while on screen.
   ========================================================= */
(() => {
  'use strict';
  const strip = document.querySelector('[data-gallery]');
  if (!strip) return;
  const track = strip.querySelector('.gal__track');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // repeat the set so the loop always covers wide screens
  const originals = [...track.children];
  const minCards = 18;
  while (track.children.length < minCards) originals.forEach(c => {
    const k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true');
    const img = k.querySelector('img'); if (img) img.alt = '';
    track.appendChild(k);
  });
  const cards = [...track.children];

  let cw = 0, step = 0, total = 0, vw = innerWidth, offset = 0;
  const measure = () => {
    vw = strip.clientWidth || innerWidth;
    cw = cards[0].offsetWidth;
    const gap = parseFloat(getComputedStyle(track).getPropertyValue('--gap')) || 16;
    step = cw + gap;
    total = step * cards.length;
  };

  const CURVE = 26;   // max turn (deg) at the screen edges
  const DEPTH = 150;  // how far (px) the edge cards come forward
  const place = () => {
    const half = vw / 2;
    for (let i = 0; i < cards.length; i++) {
      // wrap each card into [-step, total - step) so the strip never runs out
      let x = ((i * step + offset) % total + total) % total - step;
      const n = Math.max(-1.25, Math.min(1.25, (x + cw / 2 - half) / half));   // -1 left edge … 1 right edge
      const a = Math.abs(n);
      cards[i].style.transform =
        `translate3d(${x.toFixed(1)}px,0,${(a * a * DEPTH).toFixed(1)}px) rotateY(${(-n * CURVE).toFixed(2)}deg)`;
    }
  };

  let speed = 0.55, target = 0.55, visible = false, last = performance.now();
  strip.addEventListener('pointerenter', () => (target = 0.12));
  strip.addEventListener('pointerleave', () => (target = 0.55));

  const tick = now => {
    const dt = Math.min(64, now - last); last = now;
    speed += (target - speed) * 0.06;
    if (!reduced) offset -= speed * dt / 16.67;
    place();
    if (visible) requestAnimationFrame(tick);
  };

  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(tick); }
  }, { rootMargin: '100px 0px' }).observe(strip);

  const init = () => { measure(); offset = -(total / 2 - vw / 2) % total; place(); };
  let rT;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { measure(); place(); }, 120); });
  if (document.readyState === 'complete') init(); else addEventListener('load', init, { once: true });
  init();
})();

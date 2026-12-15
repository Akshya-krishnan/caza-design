/* =========================================================
   CAZA DESIGN — Gallery: curved, endlessly scrolling photo strip
   Cards drift right-to-left forever. Each card is placed with a transform
   (no layout reads per frame) and bent onto a concave curve: cards at the
   edges turn toward the viewer and come forward, like the inside of a cylinder.
   - The curve, depth and speed scale with the screen, so phones get a gentler bend.
   - Drag / swipe the strip to scroll it (with momentum); vertical page scrolling
     still works on touch screens.
   - Hovering with a mouse slows the strip; it only animates while on screen.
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
  let CURVE = 26, DEPTH = 150, BASE = 0.55;
  const measure = () => {
    vw = strip.clientWidth || innerWidth;
    cw = cards[0].offsetWidth || 200;
    const gap = parseFloat(getComputedStyle(track).getPropertyValue('--gap')) || 16;
    step = cw + gap;
    total = step * cards.length;
    // responsive curve: gentler bend and less forward pop on small screens
    CURVE = vw < 600 ? 16 : vw < 900 ? 21 : 26;
    DEPTH = Math.max(50, Math.min(150, vw * 0.11));
    BASE = 0.55 * Math.max(0.6, Math.min(1, cw / 250));   // keep the drift calm relative to card size
  };

  const place = () => {
    const half = vw / 2;
    for (let i = 0; i < cards.length; i++) {
      // wrap each card into [-step, total - step) so the strip never runs out
      const x = ((i * step + offset) % total + total) % total - step;
      const n = Math.max(-1.25, Math.min(1.25, (x + cw / 2 - half) / half));   // -1 left edge … 1 right edge
      const off = x < -step * 1.2 || x > vw + step * 0.2;          // fully off screen: hide it, skip the update
      if (off !== cards[i]._off) { cards[i]._off = off; cards[i].style.visibility = off ? 'hidden' : ''; }
      if (off) continue;
      const a = Math.abs(n);
      cards[i].style.transform =
        `translate3d(${x.toFixed(1)}px,0,${(a * a * DEPTH).toFixed(1)}px) rotateY(${(-n * CURVE).toFixed(2)}deg)`;
    }
  };

  /* drift speed: eased toward the target; hover (mouse) slows it down */
  let speed = BASE, slow = false, visible = false, last = performance.now();
  strip.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') slow = true; });
  strip.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') slow = false; });

  /* drag / swipe with momentum */
  let dragging = false, dragX = 0, dragY = 0, decided = false, fling = 0;
  strip.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    dragging = true; decided = e.pointerType === 'mouse'; dragX = e.clientX; dragY = e.clientY; fling = 0;
    if (decided) strip.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - dragX, dy = e.clientY - dragY;
    if (!decided) {                                   // touch: only take over clearly horizontal swipes
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) { dragging = false; return; }
      decided = true; strip.setPointerCapture(e.pointerId);
    }
    offset += dx; fling = dx; dragX = e.clientX; dragY = e.clientY;
    strip.classList.add('is-dragging');
  });
  const endDrag = () => { if (!dragging) return; dragging = false; strip.classList.remove('is-dragging'); };
  strip.addEventListener('pointerup', endDrag);
  strip.addEventListener('pointercancel', endDrag);

  const tick = now => {
    const dt = Math.min(64, now - last); last = now;
    const k = dt / 16.67;
    const pageScroll = window.CazaScrolling && !dragging;          // the page is moving: let the strip rest so scrolling stays smooth
    speed += ((pageScroll ? 0 : slow ? BASE * 0.22 : BASE) - speed) * (pageScroll ? 0.25 : 0.06);
    if (pageScroll && speed < 0.01) speed = 0;
    const before = offset;
    if (!dragging) {
      if (Math.abs(fling) > 0.05) { offset += fling * k; fling *= Math.pow(0.93, k); }   // momentum after a swipe
      if (!reduced) offset -= speed * k;
    }
    if (offset !== before || dragging) place();                  // nothing moved: no redraw
    if (visible) requestAnimationFrame(tick);
  };

  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(tick); }
  }, { rootMargin: '100px 0px' }).observe(strip);

  const init = () => { measure(); speed = BASE; offset = -(total / 2 - vw / 2) % total; place(); };
  let rT;
  let gW = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === gW) return;                   // height-only change (mobile URL bar): nothing to re-measure
    gW = innerWidth;
    clearTimeout(rT); rT = setTimeout(() => { measure(); place(); }, 120);
  });
  if (document.readyState === 'complete') init(); else addEventListener('load', init, { once: true });
  init();
})();

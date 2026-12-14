/* Services: a 3D coverflow of project cards, each showing the newer (finished) room by default.
   Click (or tap) a side card to bring it forward; point at "Older" on the centre card to see the room
   before the work, and at "Newer" to return (tap them on touch screens). Arrows, dots, swipe and the keyboard also move between projects. */
(() => {
  const root = document.querySelector('[data-cf]');
  if (!root) return;
  const cards = [...root.querySelectorAll('.cf__card')], n = cards.length;
  const dotsBox = root.querySelector('.cf__dots');
  let cur = Math.floor(n / 2);

  const dots = cards.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cf__dot'; b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', 'Project ' + (i + 1));
    b.addEventListener('click', () => go(i));
    dotsBox.appendChild(b);
    return b;
  });

  // where each card sits, by its distance from the centre (wraps around, so there is always a card on each side)
  const place = () => {
    const wide = innerWidth > 900;
    cards.forEach((c, i) => {
      let d = i - cur;
      if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      const a = Math.abs(d), s = Math.sign(d);
      const x = a === 0 ? 0 : s * (wide ? (a === 1 ? 58 : 98) : (a === 1 ? 64 : 110));   // % of a card width
      const ry = a === 0 ? 0 : -s * (a === 1 ? 26 : 34);
      const sc = a === 0 ? 1 : a === 1 ? .84 : .7;
      const z = a === 0 ? 0 : a === 1 ? -120 : -260;
      c.style.transform = `translateX(${x}%) translateZ(${z}px) rotateY(${ry}deg) scale(${sc})`;
      c.style.zIndex = 10 - a;
      c.style.filter = a === 0 ? 'none' : `brightness(${a === 1 ? .78 : .6}) saturate(${a === 1 ? .9 : .75})`;
      c.style.opacity = a > 2 || (!wide && a > 1) ? 0 : 1;
      c.style.pointerEvents = a > 2 || (!wide && a > 1) ? 'none' : '';
      c.classList.toggle('is-center', a === 0);
      c.tabIndex = a === 0 ? 0 : -1;
      c.setAttribute('aria-hidden', a === 0 ? 'false' : 'true');
      if (a !== 0) setAfter(c, true, true);
    });
    dots.forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-selected', i === cur); });
  };

  // before -> after, with a soft wash of light over the change
  const setAfter = (c, on, quiet) => {
    c.querySelectorAll('.cf__btn').forEach(b => { const me = (b.dataset.state === 'after') === on; b.classList.toggle('on', me); b.setAttribute('aria-pressed', me); });
    if (c.classList.contains('show-after') === on) return;
    c.classList.toggle('show-after', on);
    if (quiet) return;
    c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
  };
  cards.forEach(c => c.addEventListener('animationend', () => c.classList.remove('flash')));

  const go = i => { cur = (i % n + n) % n; place(); };
  root.querySelector('[data-cf-prev]')?.addEventListener('click', () => go(cur - 1));
  root.querySelector('[data-cf-next]')?.addEventListener('click', () => go(cur + 1));

  cards.forEach((c, i) => {
    // the Before / After buttons: pointing at one shows that view (mouse); a tap or click does the same
    c.querySelectorAll('.cf__btn').forEach(b => {
      const show = () => { if (i === cur) setAfter(c, b.dataset.state === 'after'); };
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(); });
      b.addEventListener('click', e => { e.stopPropagation(); show(); });
      b.addEventListener('focus', show);
    });
    c.addEventListener('click', () => {
      if (moved) return;
      if (i !== cur) go(i);                                       // a side card comes forward
    });
    c.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAfter(c, !c.classList.contains('show-after')); }
    });
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { go(cur - 1); cards[cur].focus({ preventScroll: true }); }
    if (e.key === 'ArrowRight') { go(cur + 1); cards[cur].focus({ preventScroll: true }); }
  });

  // swipe / drag
  let sx = null, moved = false;
  const stage = root.querySelector('.cf__stage');
  stage.addEventListener('pointerdown', e => { sx = e.clientX; moved = false; });
  stage.addEventListener('pointermove', e => { if (sx !== null && Math.abs(e.clientX - sx) > 10) moved = true; });
  const end = e => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 45) go(cur + (dx < 0 ? 1 : -1));
    setTimeout(() => { moved = false; }, 0);
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', () => { sx = null; moved = false; });

  addEventListener('resize', place);
  place();

  // the section is no longer pinned, so reveal its heading here when it scrolls into view
  const sec = root.closest('section');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { sec.classList.add('in'); io.disconnect(); } }, { rootMargin: '0px 0px -18% 0px' });
    io.observe(sec);
  } else sec.classList.add('in');
})();

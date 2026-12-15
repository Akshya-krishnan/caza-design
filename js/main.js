/* =========================================================
   CAZA DESIGN — scroll engine (no dependencies)
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => 1 - Math.pow(1 - t, 3);                 // easeOutCubic
  const smooth = t => t * t * (3 - 2 * t);                   // smoothstep
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => matchMedia('(max-width: 900px)').matches;
  let vh = innerHeight, vw = innerWidth;

  // we restore the scroll position ourselves (after layout is measured), so a refresh stays on the same section
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const SCROLL_KEY = 'caza:scrollY';
  const savedY = (() => { try { return +sessionStorage.getItem(SCROLL_KEY) || 0; } catch (_) { return 0; } })();
  const saveScroll = () => { try { sessionStorage.setItem(SCROLL_KEY, String(Math.round(scrollY))); } catch (_) {} };
  addEventListener('pagehide', saveScroll);
  addEventListener('beforeunload', saveScroll);
  scrollTo(0, 0);

  /* ---------------------------------------------------------
     Frame-sequence player (scroll-scrubbed "video" on canvas)
     --------------------------------------------------------- */
  class Seq {
    constructor(canvas) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.path = canvas.dataset.seq;
      this.count = +canvas.dataset.count;
      this.imgs = new Array(this.count);
      this.ok = new Array(this.count).fill(false);
      this.cur = -1;
      this.want = 0;
    }
    src(i) { return `${this.path}/${String(i + 1).padStart(3, '0')}.jpg`; }
    load(onEach) {
      // load every 4th frame first so scrubbing works early, then fill gaps — only a few at a time, so the
      // downloads + decodes never compete with the scroll animation
      const order = [];
      for (let i = 0; i < this.count; i += 4) order.push(i);
      for (let i = 0; i < this.count; i++) if (i % 4) order.push(i);
      const one = i => new Promise(res => {
        const img = new Image();
        img.decoding = 'async';
        const done = () => { onEach && onEach(); res(); };
        img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => { this.ok[i] = true; if (Math.abs(i - this.want) < 3) this.draw(this.want, true); done(); }); };
        img.onerror = done;
        img.src = this.src(i);
        this.imgs[i] = img;
      });
      let next = 0;
      const worker = async () => { while (next < order.length) await one(order[next++]); };
      return Promise.all([worker(), worker(), worker()]);
    }
    resize() {
      const r = this.c.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      this.c.width = Math.max(1, Math.round(r.width * dpr));
      this.c.height = Math.max(1, Math.round(r.height * dpr));
      this.draw(this.want, true);
    }
    draw(f, force) {
      f = Math.round(clamp(f, 0, this.count - 1));
      this.want = f;
      if (f === this.cur && !force) return;
      let i = f, d = 0;                       // nearest loaded frame
      while (d < this.count) {
        if (this.ok[f - d]) { i = f - d; break; }
        if (this.ok[f + d]) { i = f + d; break; }
        d++;
      }
      if (!this.ok[i]) return;
      const img = this.imgs[i], { width: W, height: H } = this.c;
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      this.ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      this.cur = f;
    }
  }
  const seqs = {};
  $$('canvas[data-seq]').forEach(c => { seqs[c.closest('[data-pin]').dataset.pin] = new Seq(c); });

  /* ---------------------------------------------------------
     Split headings into words for staggered reveals
     --------------------------------------------------------- */
  $$('[data-split]').forEach(el => {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const wi = document.createElement('span'); wi.className = 'wi';
            wi.style.setProperty('--i', i++); wi.textContent = part;
            w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
  });

  /* reveal on view */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px 8% 0px', threshold: 0 });   // fire just before a section enters, so it is already alive when it arrives
  $$('.pin:not(.hero), .contact, .gal, [data-reveal], .contact [data-split]').forEach(el => io.observe(el));

  /* ---------------------------------------------------------
     Pin engine: each [data-pin] section maps scroll → 0..1
     --------------------------------------------------------- */
  const pins = $$('[data-pin]').map(el => ({ el, key: el.dataset.pin, top: 0, h: 0, p: 0, sp: -1 }));
  const pinBy = k => pins.find(x => x.key === k);
  const measure = () => {
    vh = innerHeight; vw = innerWidth;
    if (typeof swSetMode === 'function') swSetMode();
    pins.forEach(o => { o.top = o.el.getBoundingClientRect().top + scrollY; o.h = o.el.offsetHeight; });
    Object.values(seqs).forEach(s => s.resize());
    window.CazaHero && window.CazaHero.layout();
    pins.forEach(o => { o.sp = -1; o.p = -1; });
    docH = document.documentElement.scrollHeight - vh;
  };
  let lenis = null;                                   // created once the loader finishes
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  // fallback tween for when Lenis isn't running (touch devices): a timed, eased window scroll
  let tweenId = 0;
  const tweenScroll = (y, duration, easing) => {
    const id = ++tweenId, y0 = scrollY, t0 = performance.now();
    const stepT = now => {
      if (id !== tweenId) return;
      const k = Math.min(1, (now - t0) / (duration * 1000));
      scrollTo(0, y0 + (y - y0) * easing(k));
      if (k < 1) requestAnimationFrame(stepT);
    };
    requestAnimationFrame(stepT);
  };
  // opts (optional): { duration (seconds), easing, lock } - used by the hero's skip-intro autoplay
  const goTo = (y, smoothScroll = true, opts = {}) => {
    // default glide time grows gently with distance; eased in and out so jumps start and land softly
    const dist = Math.abs(y - scrollY) / Math.max(1, vh);
    const duration = opts.duration || Math.min(2.2, 0.9 + dist * 0.12);
    const easing = opts.easing || easeInOut;
    if (lenis) lenis.scrollTo(y, { immediate: !smoothScroll, duration, easing, lock: !!opts.lock, force: true });
    else if (smoothScroll && opts.duration) tweenScroll(y, duration, easing);
    else scrollTo({ top: y, behavior: smoothScroll ? 'smooth' : 'auto' });
  };
  const scrollToProgress = (key, p, smoothScroll = true, opts) => {
    const o = pinBy(key);
    goTo(o.top + clamp(p) * (o.h - vh), smoothScroll, opts);
  };
  const progressOf = key => { const o = pinBy(key); return o ? clamp((scrollY - o.top) / Math.max(1, o.h - vh)) : 0; };
  window.CazaScroll = { goTo, toProgress: scrollToProgress, progressOf };

  /* ---------- 1. HERO ---------- */
  // scene + 40s timeline are defined in js/hero-scene.js
  const updHero = p => window.CazaHero && window.CazaHero.update(p);

  /* ---------- step lists ---------- */
  const setSteps = (list, thresholds, p) => {
    let idx = 0;
    thresholds.forEach((t, i) => { if (p >= t) idx = i; });
    if (list._idx === idx) return idx;
    list._idx = idx;
    [...list.children].forEach((li, i) => li.classList.toggle('on', i === idx));
    return idx;
  };

  /* ---------- 2. SKETCH ---------- */
  const sk = { steps: $('#imagine [data-steps]'), num: $('[data-bignum]'), meter: $('#imagine .frame__meter span') };
  const updSketch = p => {
    if (seqs.sketch) seqs.sketch.draw(range(p, 0.04, 0.92) * (seqs.sketch.count - 1));
    if (!sk.steps) return;
    const i = setSteps(sk.steps, [0, 0.14, 0.34, 0.56], p);
    if (sk.num) sk.num.textContent = '0' + (i + 1);
    if (sk.meter) sk.meter.style.transform = `scaleY(${p})`;
  };

  let dragging = false;                               // (kept: read by the pin loop)

  /* ---------- 4. UNBOX ---------- */
  const ub = { el: $('.unbox'), steps: $('.unbox [data-steps]') };
  const SAND = [231, 223, 210], NAVY = [8, 22, 30];
  const updUnbox = p => {
    seqs.unbox.draw(range(p, 0.04, 0.9) * (seqs.unbox.count - 1));
    setSteps(ub.steps, [0, 0.2, 0.46, 0.7], p);
    const t = smooth(range(p, 0.4, 0.5)) - smooth(range(p, 0.64, 0.74));
    const c = SAND.map((v, i) => Math.round(lerp(v, NAVY[i], t)));
    ub.el.style.setProperty('--bg', `rgb(${c})`);
    ub.el.classList.toggle('dark', t > 0.5);
  };

  /* ---------- 5. MATERIALS ---------- */
  const mt = {
    wins: $$('.win'), stack: $('[data-stack]'), live: null, bg: $('.materials__bg img'), info: $('.materials__info'),
    i: $('[data-mat-i]'), name: $('[data-mat-name]'), desc: $('[data-mat-desc]'),
  };
  // Looping stack: the front card flies off and comes back in at the back, so the stack never empties.
  // Desktop: driven by scrolling through the pinned section. Phones: the section is not pinned — the cards
  // are swiped (or tapped) instead, and the page scrolls straight past.
  const drawStack = gone => {
    const n = mt.wins.length, m = mobile();
    const step = m ? 12 : 26;                       // offset between stacked cards (kept tight)
    const dir = sw.on ? -1 : 1;                     // phones: the card leaves the way the finger swipes (left)
    mt.wins.forEach((w, i) => {
      const local = (((gone - i) % n) + n) % n;    // 0–1: this card is flying off; 1–n: waiting, moving forward
      const flying = local < 1;
      const fly = flying ? ease(local) : 0;
      const depth = flying ? 0 : n - local;
      const x = -depth * step + dir * fly * (m ? 90 : 60) * vw / 100;
      const y = -depth * step * 0.9 - fly * (m ? vh * 0.12 : vh * 0.45);
      const sc = 1 - depth * 0.035;
      const fade = depth > n - 2 ? clamp(n - 1 - depth) : 1;   // the card re-entering at the back fades in
      w.style.zIndex = String(100 - Math.round(depth * 10));
      w.style.transform = `translate(${x}px,${y}px) rotate(${dir * fly * 16}deg) scale(${sc})`;
      w.style.opacity = (1 - fly * fly) * fade;
    });
    const settled = sw.on ? Math.round(sw.target) : Math.floor(gone + 0.5);   // phones: the card the swipe will land on
    const idx = ((settled % n) + n) % n;
    if (mt._idx !== idx) {
      const first = mt._idx === undefined;
      mt._idx = idx;
      const w = mt.wins[idx];
      const apply = () => {
        mt.i.textContent = String(idx + 1).padStart(2, '0');
        mt.name.textContent = w.dataset.name; mt.desc.textContent = w.dataset.desc;
        mt.info.classList.remove('swap');
      };
      if (first) apply(); else { mt.info.classList.add('swap'); clearTimeout(mt._t); mt._t = setTimeout(apply, 260); }
      if (mt.dots) mt.dots.forEach((d, k) => d.classList.toggle('on', k === idx));
    }
  };
  const updMaterials = p => {
    if (sw.on) return;                              // phones: the cards follow the finger, not the scroll
    const n = mt.wins.length;
    const slot = 0.92 / n;                          // scroll share per card
    const j = clamp((p - 0.04) / slot, 0, n);
    drawStack(Math.min(n, Math.floor(j) + smooth(clamp((j % 1) / 0.94))));   // fly takes 94% of a slot (eased)
  };

  /* phones: swipe the stack (left = next card, right = previous), or tap it for the next card */
  const sw = { on: false, cur: 0, target: 0, raf: 0, last: 0, drag: null };
  const swSection = $('#materials');
  const swAnimate = now => {
    const dt = Math.min(64, now - (sw.last || now)); sw.last = now;
    sw.cur += (sw.target - sw.cur) * (1 - Math.exp(-dt / 140));
    if (Math.abs(sw.target - sw.cur) < 0.001) sw.cur = sw.target;
    drawStack(sw.cur);
    sw.raf = sw.cur !== sw.target ? requestAnimationFrame(swAnimate) : 0;
  };
  const swGo = t => { sw.target = t; if (!sw.raf) { sw.last = 0; sw.raf = requestAnimationFrame(swAnimate); } };
  const swSetMode = () => {
    const on = mobile();
    if (on === sw.on) return;
    sw.on = on;
    if (swSection) {
      swSection.style.setProperty('--h', on ? 'calc(var(--sv,1svh)*100)' : '300vh');
      swSection.classList.toggle('is-swipe', on);
    }
    if (on) { sw.cur = sw.target = Math.round(sw.cur); drawStack(sw.cur); }
  };
  if (mt.stack) {
    // progress dots (phones)
    const dotsEl = document.createElement('div');
    dotsEl.className = 'materials__dots'; dotsEl.setAttribute('aria-hidden', 'true');
    dotsEl.innerHTML = mt.wins.map(() => '<i></i>').join('');
    mt.stack.insertAdjacentElement('afterend', dotsEl);
    mt.dots = [...dotsEl.children];
    mt.dots[0] && mt.dots[0].classList.add('on');
    const W = () => mt.stack.offsetWidth || 300;
    mt.stack.addEventListener('pointerdown', e => {
      if (!sw.on || e.button > 0) return;
      sw.drag = { x: e.clientX, y: e.clientY, start: sw.cur, decided: e.pointerType === 'mouse', moved: false, id: e.pointerId };
      if (sw.drag.decided) mt.stack.setPointerCapture(e.pointerId);
    });
    mt.stack.addEventListener('pointermove', e => {
      const d = sw.drag; if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.decided) {                              // a vertical swipe stays a page scroll
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) { sw.drag = null; return; }
        d.decided = true; mt.stack.setPointerCapture(e.pointerId);
      }
      d.moved = d.moved || Math.abs(dx) > 6;
      const k = clamp(-dx / (W() * 0.8), -1, 1);
      sw.cur = d.start + k;
      cancelAnimationFrame(sw.raf); sw.raf = 0;
      drawStack(sw.cur);
    });
    const swEnd = () => {
      const d = sw.drag; if (!d) return; sw.drag = null;
      const k = sw.cur - d.start;
      if (!d.moved) swGo(Math.round(sw.target) + 1);                       // tap: next card
      else swGo(k > 0.18 ? Math.ceil(sw.cur - 1e-4) : k < -0.18 ? Math.floor(sw.cur + 1e-4) : Math.round(sw.cur));
    };
    mt.stack.addEventListener('pointerup', swEnd);
    mt.stack.addEventListener('pointercancel', () => { if (sw.drag) { sw.drag = null; swGo(Math.round(sw.cur)); } });
    // 3) once a swipe is clearly sideways, the page must not wobble up and down with it
    mt.stack.addEventListener('touchmove', e => { if (sw.on && sw.drag && sw.drag.decided) e.preventDefault(); }, { passive: false });
  }
  swSetMode();

  /* ---------- 6. PALETTE ---------- */
  const MOODS = [
    { n: 'Olive Classic', t: '#e5e2d6' }, { n: 'Sunlit Oak', t: '#efe4cf' }, { n: 'Sage Retreat', t: '#dde7e0' },
    { n: 'Pistachio Calm', t: '#e6e6d2' }, { n: 'Coastal Blue', t: '#dfe5ec' }, { n: 'Golden Hour', t: '#f0e5c9' },
  ];
  const pl = { el: $('.palette'), imgs: $$('.palette__frame img'), name: $('[data-mood-name]'), sw: $$('[data-swatches] button') };
  const PL_A = 0.06, PL_B = 0.94, last = MOODS.length - 1;
  const updPalette = p => {
    const k = range(p, PL_A, PL_B) * last;
    const i = Math.min(Math.floor(k), last - 1);
    const t = smooth(range(k - i, 0.3, 0.75));
    pl.imgs.forEach((img, j) => {
      if (!j) return;
      const r = j <= i ? 150 : j === i + 1 ? t * 150 : 0;
      img.style.clipPath = `circle(${r}% at 50% 100%)`;
    });
    const active = t > 0.5 ? i + 1 : i;
    if (pl._a !== active) {
      pl._a = active;
      pl.name.textContent = MOODS[active].n;
      pl.el.style.setProperty('--tint', MOODS[active].t);
      pl.sw.forEach((b, j) => { b.classList.toggle('on', j === active); b.setAttribute('aria-pressed', j === active); });
    }
  };
  pl.sw.forEach((b, j) => b.addEventListener('click', () =>
    scrollToProgress('palette', PL_A + (j / last) * (PL_B - PL_A) + (j ? 0 : 0.001))));

  /* ---------- 7. FLOAT ---------- */
  const fl = { g: $$('.float__ghost span') };
  const updFloat = p => {
    seqs.float.draw(range(p, 0.04, 0.94) * (seqs.float.count - 1));
    const s = (0.5 - p) * 40;
    fl.g[0].style.transform = `translateX(${s}vw)`;
    fl.g[1].style.transform = `translateX(${-s + 10}vw)`;
  };

  /* ---------- 8. SERVICES (horizontal) ---------- */
  const sv = { track: $('[data-htrack]'), bar: $('.services__bar span') };
  const updServices = p => {
    const q = range(p, 0.08, 0.92);
    const max = Math.max(0, sv.track.scrollWidth - vw);
    sv.track.style.transform = `translateX(${-q * max}px)`;
    sv.bar.style.transform = `scaleX(${q})`;
  };

  const handlers = { hero: updHero, sketch: updSketch, unbox: updUnbox, materials: updMaterials, palette: updPalette, float: updFloat, services: updServices };

  /* ---------------------------------------------------------
     Global chrome: progress, nav
     --------------------------------------------------------- */
  const bar = $('.progress span'), nav = $('.nav');
  let lastY = scrollY, vel = 0, docH = 1, navRun = 0, scrollIdleAt = 0;


  /* ---------------------------------------------------------
     Main loop
     --------------------------------------------------------- */
  let lastNow = performance.now();
  const tick = now => {
    now = now || performance.now();
    const dt = Math.min(64, now - lastNow); lastNow = now;
    if (lenis) lenis.raf(now);                       // smooth wheel scrolling (desktop)
    const y = scrollY;
    // Lenis already eases the scroll, so pins follow it closely; without it (touch) add a light, frame-rate independent ease
    const follow = lenis ? 1 : 1 - Math.pow(1 - 0.35, dt / 16.67);   // Lenis already smooths; touch gets a light ease
    pins.forEach(o => {
      const target = clamp((y - o.top) / Math.max(1, o.h - vh));
      const visible = y + vh > o.top - vh * 0.5 && y < o.top + o.h + vh * 0.5;
      if (!visible && o.sp >= 0) return;
      if (o.sp < 0 || reduced || dragging) o.sp = target;
      else o.sp += (target - o.sp) * follow;
      if (Math.abs(target - o.sp) < 0.00005) o.sp = target;
      if (o.sp !== o.p) { o.p = o.sp; handlers[o.key](o.p); }
    });
    if (window.CazaHero && window.CazaHero.frame) window.CazaHero.frame(now);   // 3D hero renders in the same frame

    bar.style.transform = `scaleX(${docH > 0 ? y / docH : 0})`;

    const dy = y - lastY;
    if (Math.abs(dy) > 0.3) {
      scrollIdleAt = now + 160;
      if (!window.CazaScrolling) { window.CazaScrolling = true; document.documentElement.classList.add('is-scrolling'); }
    } else if (window.CazaScrolling && now > scrollIdleAt) {
      window.CazaScrolling = false; document.documentElement.classList.remove('is-scrolling');
    }
    vel = lerp(vel, dy, 0.1);
    // navbar: hide only after a clear run downward, show only after a clear run upward —
    // tiny back-and-forth wobbles (trackpads, the end of a glide) no longer make it flicker in and out
    if (dy && Math.sign(dy) !== Math.sign(navRun)) navRun = 0;
    navRun += dy;
    if (y < vh * 0.6) nav.classList.remove('hide');
    else if (navRun > 80) nav.classList.add('hide');
    else if (navRun < -60) nav.classList.remove('hide');
    nav.classList.toggle('scrolled', y > 40);
    lastY = y;



    requestAnimationFrame(tick);
  };

  /* mobile menu */
  const menu = $('#menu'), burger = $('.nav__burger');
  const setMenu = open => {
    menu.classList.toggle('open', open);
    menu.hidden = false;
    nav.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); }, true);   // capture: close (and unpause scrolling) before the link scrolls
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false); });

  /* nav anchors
     Short hops glide. Long jumps (e.g. "Start a project" → Contact) use a quick fade "curtain":
     fade to the page colour, jump instantly, fade back in, so visitors only see where they land,
     never the sections (and their scroll animations) rushing past in between. */
  const curtain = document.createElement('div');
  curtain.className = 'jump-curtain';
  curtain.setAttribute('aria-hidden', 'true');
  document.body.appendChild(curtain);
  let jumping = false;
  const FADE = 380;                                    // ms, keep in step with .jump-curtain in the CSS
  const curtainJump = y => {
    if (jumping) return;
    jumping = true;
    curtain.classList.add('on');
    setTimeout(() => {
      goTo(y, false);                                  // instant jump while the screen is covered
      pins.forEach(o => { o.sp = -1; });               // pinned sections snap to their new state, no catch-up animation
      requestAnimationFrame(() => {
        if (window.CazaHero && window.CazaHero.snap) window.CazaHero.snap();   // hero lands on its new frame, no visible rewind
        requestAnimationFrame(() => {
          curtain.classList.remove('on');
          setTimeout(() => { jumping = false; }, FADE);
        });
      });
    }, FADE);
  };
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href').slice(1);
    const t = id === 'top' ? document.body : document.getElementById(id);
    if (!t) return;
    e.preventDefault();
    const y = id === 'top' ? 0 : t.getBoundingClientRect().top + scrollY;
    if (Math.abs(y - scrollY) > vh * 1.5 && !reduced) curtainJump(y);
    else goTo(y);
  }));

  /* contact form — front-end only.
     To receive enquiries, POST the FormData to your endpoint (e.g. Formspree, your own API) where marked. */
  const form = $('.form');
  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = true;
    $$('input[required]', form).forEach(inp => {
      const bad = !inp.value.trim() || (inp.type === 'email' && !/^\S+@\S+\.\S+$/.test(inp.value));
      inp.classList.toggle('err', bad);
      if (bad) ok = false;
    });
    if (!ok) return;
    // fetch('YOUR_ENDPOINT', { method: 'POST', body: new FormData(form) });
    $('.form__done', form).hidden = false;
    form.querySelector('button[type=submit]').disabled = true;
    form.reset();
  });

  $('[data-year]').textContent = new Date().getFullYear();

  /* ---------------------------------------------------------
     Start-up: no brand splash — the page opens straight onto the
     3D hero with a short fade from black. Everything else (image
     sequences, stills) loads in the background.
     --------------------------------------------------------- */
  const loader = $('.loader');
  let ready = false;
  [...(window.CazaHero ? window.CazaHero.assets : []), 'assets/img/before.jpg', 'assets/img/after.jpg']
    .forEach(s => { const i = new Image(); i.src = s; });
  const finish = () => {
    if (ready) return; ready = true;
    measure();
    if (savedY > 0) { scrollTo(0, Math.min(savedY, docH)); lastY = scrollY; }   // back to where the reader was before the refresh
    // touch screens scroll natively (Lenis would only resize the page as the phone's toolbars move)
    if (window.Lenis && !matchMedia('(hover: none) and (pointer: coarse)').matches) {                              // smooth scrolling on every desktop, even with OS animations turned off
      lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1.15, touchMultiplier: 1, smoothWheel: true, syncTouch: false });   // continuous glide that keeps up with the hand: smooth on wheels and trackpads; touch stays native
    }
    requestAnimationFrame(tick);
    loader.classList.add('done');
    document.body.classList.add('ready');
    setTimeout(() => {
      document.body.classList.remove('is-loading');
      loader.style.display = 'none';
      // image sequences load in the background, nearest section first
    }, reduced ? 0 : 900);
    // image sequences load in the background, nearest section first, after the hero's own pictures
    setTimeout(() => Object.values(seqs).reduce((chain, s) => chain.then(() => s.load()), Promise.resolve()), 2500);
  };
  // open as soon as the page (and the 3D scene) is ready — two frames lets the first 3D frame paint under the fade
  const start = () => requestAnimationFrame(() => requestAnimationFrame(finish));
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  if (window.CazaHero && window.CazaHero.ready) window.CazaHero.ready.then(start);
  setTimeout(finish, 2500);                           // never block on a slow network

  /* re-measure on resize / late font load */
  let rT;
  let mW = innerWidth, mH = innerHeight;
  addEventListener('resize', () => {
    const touch = matchMedia('(hover: none)').matches;
    if (touch && innerWidth === mW && Math.abs(innerHeight - mH) < 160) return;   // just the mobile URL bar moving
    mW = innerWidth; mH = innerHeight;
    clearTimeout(rT); rT = setTimeout(measure, 120);
  });
  document.fonts && document.fonts.ready.then(() => ready && measure());
})();

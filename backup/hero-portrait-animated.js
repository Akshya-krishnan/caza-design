/* =========================================================
   CAZA DESIGN — Hero for phones and tablets held upright (portrait)
   Built from three portrait photos of the same room (assets/hero/portrait/):
     room-1  empty room          room-2  + walnut wall and curtains          room-3  furnished
   Scroll story (seconds of the timeline):
     0–2    title over the dark empty room
     2.6–8  the walnut wall slides in, then the curtains draw across
     9–19   the furniture arrives piece by piece while the camera visits each one
     19.6–  everything settles into the finished photograph, the lights warm up, the Caza logo appears
   The photos are not pixel-identical, so each one is scaled/shifted onto photo 1's frame (measured alignment).
   Every piece is a soft-edged cut-out of photo 3 laid over photo 2 — the backgrounds match, so no seams show.
   Same API as the desktop hero (window.CazaHero) and the same title / timer / skip / logo overlay.
   ========================================================= */
(() => {
  'use strict';
  const MQ = matchMedia('(orientation: portrait) and (max-width: 1024px)');
  if (!MQ.matches) return;
  const root = document.getElementById('heroScene');
  if (!root) return;
  window.CazaHeroPortrait = true;                      // tells the desktop hero (hero-scene.js) to stand down
  // turning the device to landscape (or back) switches heroes: reload in place (scroll position is kept)
  MQ.addEventListener && MQ.addEventListener('change', () => location.reload());
  const section = root.closest('.hero');
  if (section) section.style.setProperty('--h', '900vh');   // shorter scroll than desktop: fewer swipes on a phone

  const DURATION = 28;
  const W = 1752, H = 2336, C = [W / 2, H / 2];
  const DIR = 'assets/hero/portrait/';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    smooth: t => t * t * t * (t * (t * 6 - 15) + 10),
  };

  /* measured alignment of each photo onto photo 1: photo pixel u ≈ s·(x − c) + c + d  (x = photo-1 pixel) */
  const ALIGN = { 2: { s: .926, d: [0, -66] }, 3: { s: .961, d: [30, -40.5] } };
  const toWorld = (k, u, v) => { const a = ALIGN[k]; return [(u - C[0] - a.d[0]) / a.s + C[0], (v - C[1] - a.d[1]) / a.s + C[1]]; };

  /* cut-outs: [name, photo, polygon in that photo's pixels, time in, time out, how it arrives]
     wipe-down / wipe-right / wipe-left / wipe-up = revealed by a moving soft edge; rise = fades in while settling */
  const CUTS = [
    ['wall',    2, [[0, 560], [282, 772], [282, 1548], [0, 1712]],                               2.6, 4.6, 'wipe-down'],
    ['curtL',   2, [[272, 780], [606, 780], [606, 1548], [272, 1548]],                            4.8, 6.6, 'wipe-right'],
    ['curtR',   2, [[1150, 780], [1490, 780], [1490, 1560], [1150, 1560]],                        5.1, 6.9, 'wipe-left'],
    ['tv',      3, [[0, 1040], [340, 1040], [340, 1715], [0, 1715]],                              9.2, 10.6, 'rise'],
    ['plantL',  3, [[236, 1050], [512, 1050], [512, 1585], [236, 1585]],                          10.7, 12.0, 'rise'],
    ['lounge',  3, [[226, 1900], [1630, 1900], [1560, 1690], [1480, 1600], [1466, 1480], [1392, 1433], [1312, 1383], [1090, 1383],
                    [1078, 1418], [1045, 1398], [990, 1398], [963, 1418], [900, 1446], [925, 1360], [880, 1328], [775, 1328],
                    [770, 1360], [735, 1346], [560, 1346], [548, 1420], [540, 1560], [466, 1580]], 12.2, 15.0, 'wipe-up', 10],
    ['lamp',    3, { box: [1020, 984, 1396, 1404], shade: [1080, 1113, 54, 44],
                    arc: [[1080, 1068], [1100, 1040], [1130, 1015], [1165, 999], [1210, 992], [1250, 1000], [1285, 1015], [1315, 1040], [1340, 1070],
                          [1360, 1110], [1372, 1160], [1379, 1210], [1381, 1260], [1382, 1310], [1383, 1360], [1384, 1404]], width: 9 }, 15.5, 16.9, 'drop'],
    ['plantR',  3, [[1398, 1300], [1420, 1250], [1480, 1226], [1560, 1238], [1606, 1300], [1612, 1400], [1580, 1490], [1550, 1500],
                    [1550, 1604], [1460, 1604], [1460, 1500], [1420, 1470], [1398, 1400]], 17.1, 18.3, 'rise', 8],
    ['art',     3, [[1620, 786], [1752, 786], [1752, 1452], [1620, 1452]],                        17.7, 19.0, 'rise'],
  ];
  const FULL2 = [7.0, 7.6];          // photo 2 fully replaces photo 1 (window frame, beam)
  const FULL3 = [19.4, 20.6];        // photo 3 fully replaces the assembled pieces (clean final photograph)
  const WARM = [20.8, 23.0];         // lights warm up
  const FEATHER = 26;                // soft edge of every cut-out (photo px)

  /* camera keys: [t, centre x, centre y, zoom] in photo-1 pixels; zoom 1 = the photo fills the screen */
  const KEYS = [
    [0, 876, 1180, 1.0], [2.2, 876, 1170, 1.0],
    [3.8, 520, 1160, 1.06],              // the walnut wall
    [6.2, 876, 1120, 1.03],              // the curtains
    [8.6, 876, 1170, 1.0],
    [10.0, 520, 1330, 1.12],             // TV
    [11.6, 600, 1320, 1.12],             // plant
    [13.6, 876, 1520, 1.1],              // the lounge set unrolls
    [15.2, 900, 1440, 1.04],
    [16.6, 1120, 1240, 1.1],             // arc lamp
    [18.6, 1240, 1240, 1.1],             // plant + wall art
    [20.4, 876, 1170, 1.0],              // the whole room
    [28, 876, 1170, 1.0],
  ];
  const CHAPTERS = [[0, 'An empty room'], [2.6, 'The walls'], [4.8, 'The curtains'], [9, 'Every piece has its place'],
    [19.4, 'Coming together'], [20.8, 'Lights on'], [23.4, 'Designed by Caza']];

  /* ---------- markup (same overlay classes as the desktop hero) ---------- */
  const fullStyle = k => { const [x0, y0] = toWorld(k, 0, 0); return `left:${x0}px;top:${y0}px;width:${W / ALIGN[k].s}px;height:${H / ALIGN[k].s}px`; };
  root.innerHTML = `
  <div class="hp__world" aria-hidden="true">
    <img class="hp__img" src="${DIR}room-1.webp" alt="" draggable="false" style="left:0;top:0;width:${W}px;height:${H}px">
    <div class="hp__cuts hp__cuts--2"></div>
    <img class="hp__img hp__full2" src="${DIR}room-2.webp" alt="" draggable="false" style="${fullStyle(2)};opacity:0">
    <div class="hp__cuts hp__cuts--3"></div>
    <img class="hp__img hp__full3" src="${DIR}room-3.webp" alt="" draggable="false" style="${fullStyle(3)};opacity:0">
    <i class="hp__warm"></i>
  </div>
  <div class="h3__shade" aria-hidden="true"></div>
  <h1 class="h2__logo">
    <img class="h2__mark" src="assets/img/logo-mark.png" alt="">
    <img class="h2__word" src="assets/img/logo-text.png" alt="Caza Design — Your Dedicated Interior Partner">
  </h1>
  <p class="h2__intro">Spaces shaped<br><em>around you.</em></p>
  <div class="h2__hint"><span>Scroll to design the room</span><i></i></div>
  <div class="h2__hud" aria-hidden="true">
    <span class="h2__tc">00:00</span><span class="h2__dur">/ 00:${DURATION}</span>
    <b class="h2__ch">${CHAPTERS[0][1]}</b>
  </div>
  <button type="button" class="h2__skip" data-cursor="Skip">Skip intro <i>↓</i></button>
  <div class="h2__bar" aria-hidden="true"><span></span></div>
  <div class="h2__end" aria-hidden="true"><span>Scroll to explore</span><i></i></div>`;

  const q = s => root.querySelector(s);
  const world = q('.hp__world'), full2 = q('.hp__full2'), full3 = q('.hp__full3'), warm = q('.hp__warm');
  const shadeEl = q('.h3__shade'), mark = q('.h2__mark'), word = q('.h2__word'), logo = q('.h2__logo');
  const intro = q('.h2__intro'), hint = q('.h2__hint'), hud = q('.h2__hud'), tc = q('.h2__tc'), ch = q('.h2__ch');
  const bar = q('.h2__bar span'), skip = q('.h2__skip'), end = q('.h2__end');

  /* ---------- cut-outs: drawn once from the photos, with a feathered edge ---------- */
  const cuts = [];
  const load = src => new Promise(res => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(() => res(i)); i.onerror = () => res(null); i.src = src; });
  const makeCut = (img, poly, k, feather) => {
    const shape = Array.isArray(poly) ? null : poly;
    const F = feather || (shape ? 4 : FEATHER);
    const xs = shape ? [shape.box[0], shape.box[2]] : poly.map(p => p[0]), ys = shape ? [shape.box[1], shape.box[3]] : poly.map(p => p[1]);
    const bx = Math.max(0, Math.min(...xs) - F), by = Math.max(0, Math.min(...ys) - F);
    const bw = Math.min(W, Math.max(...xs) + F) - bx, bh = Math.min(H, Math.max(...ys) + F) - by;
    const cv = document.createElement('canvas'); cv.width = Math.round(bw); cv.height = Math.round(bh);
    const g = cv.getContext('2d');
    g.drawImage(img, bx, by, bw, bh, 0, 0, bw, bh);
    // feathered mask: draw the polygon's shadow (works in every browser, unlike ctx.filter)
    const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height;
    const mg = m.getContext('2d'), OFF = 10000;
    mg.shadowColor = '#000'; mg.shadowBlur = F; mg.shadowOffsetX = OFF;
    if (shape) {
      mg.strokeStyle = '#000'; mg.lineWidth = shape.width; mg.lineCap = 'round'; mg.lineJoin = 'round';
      mg.beginPath(); shape.arc.forEach(([x, y], i) => (i ? mg.lineTo : mg.moveTo).call(mg, x - bx - OFF, y - by)); mg.stroke();
      const [sx, sy, rx, ry] = shape.shade;
      mg.beginPath(); mg.ellipse(sx - bx - OFF, sy - by, rx, ry, 0, 0, Math.PI * 2); mg.fill();
    } else {
      mg.beginPath(); poly.forEach(([x, y], i) => (i ? mg.lineTo : mg.moveTo).call(mg, x - bx - OFF, y - by)); mg.closePath(); mg.fill();
    }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0);
    const [wx, wy] = toWorld(k, bx, by);
    cv.className = 'hp__cut';
    cv.style.cssText = `left:${wx}px;top:${wy}px;width:${bw / ALIGN[k].s}px;height:${bh / ALIGN[k].s}px;opacity:0`;
    cv.style.transformOrigin = '50% 100%';
    return cv;
  };
  const ready = Promise.all([load(DIR + 'room-1.webp'), load(DIR + 'room-2.webp'), load(DIR + 'room-3.webp')]).then(([, i2, i3]) => {
    CUTS.forEach(([name, k, poly, t0, t1, how, feather]) => {
      const img = k === 2 ? i2 : i3;
      if (!img) return;
      const el = makeCut(img, poly, k, feather);
      q(`.hp__cuts--${k}`).appendChild(el);
      cuts.push({ name, el, t0, t1, how, last: '' });
    });
    dirty = true;
  });

  /* ---------- layout ---------- */
  const L = {};
  const layout = () => {
    const vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight;
    L.vw = vw; L.vh = vh;
    L.cover = Math.max(vw / W, vh / H);
    L.lw = Math.min(300, vw * .62);
    logo.style.width = L.lw + 'px';
    logo.style.top = (vh / 2 - L.lw * (466 / 584) / 2) + 'px';
    dirty = true;
  };

  /* ---------- camera: smooth (Catmull-Rom) path through the keys ---------- */
  const cam = t => {
    let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
    const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
    const u = E.inOut(clamp((t - k1[0]) / (k2[0] - k1[0]))) * .35 + clamp((t - k1[0]) / (k2[0] - k1[0])) * .65;
    const u2 = u * u, u3 = u2 * u;
    return [1, 2, 3].map(d => .5 * (2 * k1[d] + (-k0[d] + k2[d]) * u + (2 * k0[d] - 5 * k1[d] + 4 * k2[d] - k3[d]) * u2 + (-k0[d] + 3 * k1[d] - 3 * k2[d] + k3[d]) * u3));
  };

  let T = 0, Ts = 0, dirty = true, visible = true, lastCh = -1, lastWorld = '';
  const render = t => {
    const [cx0, cy0, z] = cam(t);
    const S = L.cover * Math.max(1, z);
    const hw = L.vw / 2 / S, hh = L.vh / 2 / S;
    const cx = clamp(cx0, hw, W - hw), cy = clamp(cy0, hh, H - hh);
    const wt = `translate3d(${(L.vw / 2 - cx * S).toFixed(2)}px,${(L.vh / 2 - cy * S).toFixed(2)}px,0) scale(${S.toFixed(5)})`;
    if (wt !== lastWorld) { world.style.transform = wt; lastWorld = wt; }

    for (const c of cuts) {
      const r = range(t, c.t0, c.t1), e = E.smooth(r);
      let op, clip = 'none', tf = 'none';
      if (c.how.startsWith('wipe')) {
        const hide = ((1 - E.inOut(r)) * 100).toFixed(2);
        op = r > 0 ? '1' : '0';
        if (r < 1) clip = c.how === 'wipe-down' ? `inset(0 0 ${hide}% 0)` : c.how === 'wipe-up' ? `inset(${hide}% 0 0 0)`
          : c.how === 'wipe-right' ? `inset(0 ${hide}% 0 0)` : `inset(0 0 0 ${hide}%)`;
      } else if (c.how === 'drop') {
        op = E.out(range(t, c.t0, c.t0 + (c.t1 - c.t0) * .6)).toFixed(3);
        if (r < 1) tf = `translate3d(0,${((1 - E.out(r)) * -90).toFixed(1)}px,0)`;
      } else {
        op = e.toFixed(3);
        if (r < 1) tf = `translate3d(0,${((1 - E.out(r)) * 26).toFixed(1)}px,0) scale(${(1 + (1 - E.out(r)) * .025).toFixed(4)})`;
      }
      const key = op + clip + tf;
      if (key !== c.last) {
        c.last = key;
        const st = c.el.style;
        st.opacity = op; st.clipPath = clip; st.webkitClipPath = clip; st.transform = tf;
      }
    }
    full2.style.opacity = E.smooth(range(t, FULL2[0], FULL2[1])).toFixed(3);
    full3.style.opacity = E.smooth(range(t, FULL3[0], FULL3[1])).toFixed(3);
    warm.style.opacity = (E.inOut(range(t, WARM[0], WARM[1])) * .9).toFixed(3);
  };

  const update = p => {
    const t = clamp(p) * DURATION;
    if (t !== T) dirty = true;
    T = t;
    intro.style.opacity = 1 - range(t, .5, 1.8);
    intro.style.transform = `translate(-50%,-50%) translateY(${-range(t, .5, 1.8) * 40}px)`;
    hint.style.opacity = 1 - range(t, 0, .8);
    shadeEl.style.opacity = .9 * (1 - E.out(range(t, .4, 2.4))) + .66 * E.inOut(range(t, 23.2, 24.6));
    mark.style.opacity = range(t, 23.8, 25.0);
    mark.style.transform = `translateY(${(1 - E.out(range(t, 23.8, 25.2))) * -24}px) scale(${lerp(1.1, 1, E.out(range(t, 23.8, 25.2)))})`;
    const w = E.out(range(t, 24.4, 26.2));
    word.style.clipPath = `inset(0 0 ${(1 - w) * 100}% 0)`;
    word.style.transform = `translateY(${(1 - w) * 30}px)`;
    word.style.opacity = w > 0 ? 1 : 0;
    end.style.opacity = range(t, 26.0, 27.2);
    const hudOut = 1 - range(t, 22.8, 23.6);
    hud.style.opacity = range(t, .4, 1.4) * hudOut;
    skip.style.opacity = hudOut;
    skip.style.pointerEvents = hudOut > .1 ? 'auto' : 'none';
    bar.style.transform = `scaleX(${t / DURATION})`;
    tc.textContent = `00:${String(Math.floor(t)).padStart(2, '0')}`;
    let c = 0; CHAPTERS.forEach(([ct], i) => { if (t >= ct) c = i; });
    if (c !== lastCh) {
      lastCh = c; ch.textContent = CHAPTERS[c][1];
      ch.classList.remove('swap'); void ch.offsetWidth; ch.classList.add('swap');
    }
  };

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  let lastNow = 0;
  const GLIDE = .14;                       // light smoothing only: touch scrolling already has momentum
  const frame = nowMs => {
    const dt = lastNow ? Math.min(.1, (nowMs - lastNow) / 1000) : .016; lastNow = nowMs;
    if (!visible || document.hidden) { Ts = T; return; }
    const moving = Math.abs(T - Ts) > .0005;
    if (moving) { Ts += (T - Ts) * (1 - Math.exp(-dt / GLIDE)); if (Math.abs(T - Ts) <= .0005) Ts = T; }
    if (dirty || moving) { render(Ts); dirty = false; }
  };

  skip.addEventListener('click', () => {
    const S = window.CazaScroll;
    if (!S) return;
    const from = S.progressOf ? S.progressOf('hero') : 0;
    const left = Math.max(0, 0.995 - from);
    const duration = Math.max(2.5, Math.min(7, left * 7));
    const easeSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
    skip.style.pointerEvents = 'none';
    S.toProgress('hero', 0.995, true, { duration, easing: easeSine, lock: true });
  });

  layout();
  render(0);
  if ('ResizeObserver' in window) {
    let rw = root.clientWidth, rh = root.clientHeight, rq = 0;
    new ResizeObserver(() => {
      if (root.clientWidth === rw && root.clientHeight === rh) return;
      rw = root.clientWidth; rh = root.clientHeight;
      cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { layout(); render(Ts); });
    }).observe(root);
  }

  window.CazaHero = { update, layout, frame, ready, snap: () => { Ts = T; dirty = true; }, assets: ['assets/img/logo-mark.png', 'assets/img/logo-text.png'] };
})();

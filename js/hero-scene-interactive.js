/* =========================================================
   CAZA DESIGN — Hero: a 30-second scroll story with a hands-on moment
   Built from real photographic layers (assets/hero/):
   a black metal box drops into the bare room, lands in a puff of dust and opens
   on all four sides; the furniture rises out of it and flies into a tray (the
   "dock") while the walls and curtains get their makeover. Then the scroll
   pauses: light grey dotted outlines show where every piece belongs, and the
   visitor drags (or taps) each piece onto its outline. Once the room is
   complete the scroll carries on — the finished photo fades in, a short camera
   tour, the ceiling work, the chandelier, lights on, the brand.

   Plain DOM + CSS transforms (GPU-composited) — no WebGL.
   Timeline is in "seconds" (0–30) mapped to hero scroll progress.
   Scroll length is set on the section in index.html: --h:1950vh.
   (The earlier floating-furniture version is kept in js/hero-scene-floating.js.)
   ========================================================= */
(() => {
  'use strict';
  const DURATION = 30;
  const W = 2720, H = 1530;                 // source image size (all layers share it)
  const root = document.getElementById('heroScene');
  if (!root) return;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    smooth: t => t * t * t * (t * (t * 6 - 15) + 10),      // smootherstep: zero speed + zero acceleration at both ends
  };
  const f2 = v => Math.round(v * 100) / 100;
  const DIR = 'assets/hero/';

  /* ---------- pieces: [file, x, y, w, h, label] — the cut-out's exact place in the 2720×1530 photo.
     Order = paint order (back to front), so a piece always sits correctly behind / in front of its neighbours. */
  const PIECES = [
    ['rug',          568, 1081, 1626, 407, 'rug'],
    ['wall-art',    2168,  218,  412, 855, 'wall art'],
    ['tv-unit',       84,  948,  621, 345, 'TV unit'],
    ['tv',           214,  559,  347, 432, 'TV'],
    ['plant-1',      563,  585,  349, 566, 'tall plant'],
    ['floor-lamp',  1468,  502,  490, 678, 'floor lamp'],   // stands behind the plant and the sofa (as in the photo)
    ['plant-2',     1899,  759,  282, 425, 'plant'],
    ['side-table',  1323,  950,  242, 234, 'side table'],
    ['armchair',     936,  875,  333, 315, 'armchair'],
    ['sofa',        1533,  913,  503, 479, 'sofa'],
    ['coffee-table',1075, 1052,  392, 289, 'coffee table'],
  ];
  // order of the pieces in the tray (left → right); they also come out of the box in this order
  const DOCK_ORDER = ['sofa', 'armchair', 'coffee-table', 'side-table', 'rug', 'tv-unit', 'tv', 'floor-lamp', 'plant-1', 'plant-2', 'wall-art'];

  /* ---------- timeline (seconds) ---------- */
  const B = {
    fall: [.6, 2.9],        // real gravity: keeps speeding up until it hits the floor at 2.9
    hop: [3.0, 3.36],       // one small rebound off the floor
    shake: [2.9, 3.5],      // camera nudge on impact
    dust: [2.9, 5.4],       // dust bursts out at the moment of impact, never before
    lid: [4.0, 4.7],        // the lid lifts off…
    walls: [4.3, .7],       // …then all four walls fold down flat (start, duration each)
    out: [7.5, 8.3],        // the empty box fades away
  };
  const EMERGE = 4.75, EMERGE_GAP = .15, EMERGE_LEN = 1.6;   // pieces rise out of the box one after another, into the tray
  const DOCK_IN = [4.3, 4.8];
  const MK = {                                                // makeover: wood wall + curtains on the bare room
    wall: [6.0, 7.8], beam: [7.3, 7.8], curtains: [7.7, 8.8], settle: [8.8, 9.3],
    // left wall in photo px: ceiling edge (200,0)→(664,300), back corner x=664, floor edge (664,1102)→(0,1434)
    wallTop: x => (x <= 200 ? 0 : (x - 200) * 300 / 464), wallBot: x => 1434 - x * 332 / 664,
    back: [664, 2062], beamY: [288, 338], curtY: [300, 1106], curtL: 1046, curtR: 1678,
  };
  const MARKS = [8.6, 9.5];                 // the dotted outlines appear
  const CAN_DRAG = 8.8;
  const GATE = 10;                          // the scroll stops here until every piece is placed
  const GATE_CAM = [7.4, 9.2, 10.3, 11.8];  // blend into / out of the "whole room" placing view
  const RESUME = 11.2;                      // where the page glides to once the room is complete
  const FINAL = [10.6, 12.0];               // crossfade to the finished photograph
  const CEIL = {
    quad: [[644, 300], [2070, 300], [2520, 0], [200, 0]],   // (u,v) = (0,0) (1,0) (1,1) (0,1) in photo pixels
    panel: [.28, .72, .1, 1.45],                            // u0 u1 v0 v1 of the slat panel (between the track lights)
    cove: .025,                                             // LED gap around the panel (in u/v)
    reveal: [21.0, 22.7],                                   // slats sweep in
    led: [22.6, 23.4],                                      // LED cove switches on
  };
  /* ceiling chandelier: lowers from the ceiling on its cables, then switches on. Cut-out is 640×963, drawn at 60 %. */
  const CHAND = { x: 1048, w: 384, h: 578, drop: [22.5, 24.3], on: [24.4, 25.2], glowX: 1240, glowY: 420 };

  /* ---------- camera keys: [t, centreX, centreY, zoom, fit] (image px; zoom 1 = fill the screen) ---------- */
  const KEYS = [
    [0,    1360,  800, 1.0,  .4],   // empty room, the box is about to drop
    [2.6,  1360,  940, 1.1,  .4],   // follow the fall
    [4.4,  1360,  990, 1.22, .35],  // close on the box as it opens
    [6.8,  1360,  880, 1.08, .3],   // furniture flies out into the tray
    [9,    1360,  820, 1.0,  .1],   // (the placing view takes over here — see GATE_CAM)
    [10.8, 1360,  820, 1.04, 0],    // the room comes together
    [12.8, 1160, 1030, 1.8,  0],    // the reading corner
    [14.9,  520,  850, 1.7,  0],    // the media wall
    [17,   1880,  980, 1.75, 0],    // the lounge
    [19.2, 1270, 1150, 2.2,  0],    // close-up: coffee table, the orchid
    [20.9, 1290, 1100, 2.05, 0],
    [22.6, 1360,  430, 1.3,  .3],   // look up: the ceiling work appears, the chandelier comes down
    [24.4, 1360,  640, 1.1,  .8],
    [25.3, 1360,  765, 1.0,  1],    // the full look — straight, whole room
    [30,   1360,  765, 1.0,  1],
  ];
  const CHAPTERS = [
    [0, 'Special delivery'], [3.8, 'Unboxing'], [6, 'The makeover'], [8.8, 'Your turn'], [10.5, 'Coming together'],
    [12.2, 'The reading corner'], [14.2, 'The media wall'], [16.3, 'The lounge'], [18.6, 'Finishing details'],
    [20.9, 'The ceiling'], [22.5, 'Lighting'], [24.4, 'Lights on'], [25.9, 'Designed by Caza'],
  ];

  /* ---------- the box: a real 3D black-metal box built in CSS ---------- */
  const CUBE = { x: 1360, floor: 1325, w: 400, h: 280, d: 300, yaw: -22, persp: 2600, eyeY: 720 };
  const WALL_YAW = [0, 90, 180, -90];                       // front, right, back, left
  const WALL_W = [CUBE.w, CUBE.d, CUBE.w, CUBE.d];
  const WALL_OFF = [CUBE.d / 2, CUBE.w / 2, CUBE.d / 2, CUBE.w / 2];
  const WALL_DELAY = [0, .12, .24, .12];                    // front first, sides, then back
  const DS = .5;                                            // dust size
  const RIM_Y = CUBE.floor - 40;                            // pieces start on the box floor

  /* ---------- markup ---------- */
  const N = PIECES.length;
  const pieceHTML = PIECES.map(([n, x, y, w, h]) =>
    `<i class="hr__shadow" data-s="${n}" style="left:${x + w * .08}px;top:${y + h - Math.max(26, w * .07)}px;width:${w * .84}px;height:${Math.max(40, w * .14)}px"></i>` +
    `<img class="hr__piece" data-p="${n}" src="${DIR}${n}.webp" alt="" draggable="false" decoding="async" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`
  ).join('');
  const markHTML = PIECES.map(([n, x, y, w, h]) =>
    `<img class="hr__mark" data-m="${n}" src="${DIR}mark-${n}.webp" alt="" draggable="false" decoding="async" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`
  ).join('');
  const slotHTML = DOCK_ORDER.map(n => {
    const i = PIECES.findIndex(p => p[0] === n);
    return `<button type="button" class="hr__slot" data-i="${i}" aria-label="Place the ${PIECES[i][5]}" data-cursor="Drag"><img src="${DIR}${n}.webp" alt="" draggable="false"></button>`;
  }).join('');

  root.innerHTML = `
  <div class="hr__backdrop" aria-hidden="true"></div>
  <div class="hr__world" aria-hidden="true">
    <img class="hr__room" src="${DIR}room-bare.webp" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="wall" src="${DIR}room-empty.webp" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="beam" src="${DIR}room-empty.webp" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="curtL" src="${DIR}room-empty.webp" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="curtR" src="${DIR}room-empty.webp" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="full" src="${DIR}room-empty.webp" alt="" draggable="false">
    <img class="hr__dust" src="${DIR}dust.webp" alt="" draggable="false" style="left:${CUBE.x - 1350 * DS}px;top:${CUBE.floor + 20 - 892 * DS}px;width:${2700 * DS}px;height:${892 * DS}px">
    <div class="hr__marks" style="width:${W}px;height:${H}px">${markHTML}</div>
    <div class="hr__scene" style="left:${CUBE.x}px;top:${CUBE.floor}px;perspective:${CUBE.persp}px;perspective-origin:0 ${CUBE.eyeY - CUBE.floor}px">
      <div class="hr__yaw" style="transform:rotateY(${CUBE.yaw}deg)">
        <i class="hr__fshadow" style="left:${-CUBE.w / 2 - 40}px;top:${-CUBE.d / 2 - 40}px;width:${CUBE.w + 80}px;height:${CUBE.d + 80}px"></i>
        <div class="hr__cube">
          <i class="hr__base" style="left:${-CUBE.w / 2}px;top:${-CUBE.d / 2}px;width:${CUBE.w}px;height:${CUBE.d}px"></i>
          ${[0, 1, 2, 3].map(i => `<i class="hr__wall hr__wall--${i}" style="left:${-WALL_W[i] / 2}px;top:${-CUBE.h}px;width:${WALL_W[i]}px;height:${CUBE.h}px;transform:rotateY(${WALL_YAW[i]}deg) translateZ(${WALL_OFF[i]}px)"></i>`).join('')}
          <i class="hr__lid" style="left:${-CUBE.w / 2 - 6}px;top:${-CUBE.d / 2 - 6}px;width:${CUBE.w + 12}px;height:${CUBE.d + 12}px"></i>
        </div>
      </div>
    </div>
    ${pieceHTML}
    <img class="hr__room hr__final" src="${DIR}room-final.webp" alt="" draggable="false">
    <div class="hr__ceil" style="width:${W}px;height:${H}px">
      <i class="hr__slats"></i>
      <i class="hr__night" style="background:radial-gradient(ellipse 34% 42% at ${CHAND.glowX / W * 100}% ${(CHAND.glowY + 60) / H * 100}%,rgba(10,7,4,.05),rgba(10,7,4,.5) 55%,rgba(8,6,4,.8))"></i>
      <i class="hr__cove"></i>
    </div>
    <i class="hr__glow" style="left:${CHAND.glowX - 900}px;top:${CHAND.glowY - 700}px;width:1800px;height:1400px"></i>
    <div class="hr__chand" style="left:${CHAND.x}px;top:0;width:${CHAND.w}px;height:${CHAND.h}px">
      <img src="${DIR}ceiling-light.webp" alt="" draggable="false">
      <img class="hr__chand-on" src="${DIR}ceiling-light-on.webp" alt="" draggable="false">
    </div>
    <div class="hr__light"></div>
  </div>
  <div class="h3__shade" aria-hidden="true"></div>
  <h1 class="h2__logo">
    <img class="h2__mark" src="assets/img/logo-mark.png" alt="">
    <img class="h2__word" src="assets/img/logo-text.png" alt="Caza Design — Your Dedicated Interior Partner">
  </h1>
  <p class="h2__intro">Every piece already<br><em>knows its place.</em></p>
  <div class="h2__hint"><span>Scroll to unbox the room</span><i></i></div>
  <div class="h2__hud" aria-hidden="true">
    <span class="h2__tc">00:00</span><span class="h2__dur">/ 00:${DURATION}</span>
    <b class="h2__ch">Special delivery</b>
  </div>
  <button type="button" class="h2__skip" data-cursor="Skip">Skip intro <i>↓</i></button>
  <div class="h2__bar" aria-hidden="true"><span></span></div>
  <div class="h2__end" aria-hidden="true"><span>Scroll to explore</span><i></i></div>
  <div class="hr__dock" role="group" aria-label="Furniture to place">
    <div class="hr__dock-head">
      <p class="hr__tip" aria-live="polite"><b>Your turn</b><span>Drag each piece onto its dotted outline — or tap it.</span></p>
      <span class="hr__count"><em>0</em> / ${N}</span>
      <button type="button" class="hr__auto" data-cursor="Place">Place all for me</button>
    </div>
    <div class="hr__slots">${slotHTML}</div>
  </div>
  <div class="hr__ghost" aria-hidden="true"><img alt="" draggable="false"></div>`;

  const q = s => root.querySelector(s);
  const qa = s => [...root.querySelectorAll(s)];
  const scene = q('.hr__scene'), cube = q('.hr__cube'), lid = q('.hr__lid'), fshadow = q('.hr__fshadow'), dust = q('.hr__dust');
  const walls = qa('.hr__wall');
  const mk = {}; qa('[data-mk]').forEach(el => { mk[el.dataset.mk] = el; });
  const ceil = q('.hr__ceil'), cove = q('.hr__cove'), slats = q('.hr__slats'), night = q('.hr__night');
  const chand = q('.hr__chand'), chandOn = q('.hr__chand-on'), glow = q('.hr__glow');
  const world = q('.hr__world'), finalImg = q('.hr__final'), light = q('.hr__light'), shadeEl = q('.h3__shade');
  const mark = q('.h2__mark'), word = q('.h2__word'), logo = q('.h2__logo');
  const intro = q('.h2__intro'), hint = q('.h2__hint'), hud = q('.h2__hud'), tc = q('.h2__tc'), ch = q('.h2__ch');
  const bar = q('.h2__bar span'), skip = q('.h2__skip'), end = q('.h2__end');
  const dock = q('.hr__dock'), dockHead = q('.hr__dock-head'), tip = q('.hr__tip'), countEl = q('.hr__count em'), autoBtn = q('.hr__auto');
  const marksEl = q('.hr__marks'), ghost = q('.hr__ghost'), ghostImg = q('.hr__ghost img');

  /* ---------- ceiling perspective: map flat rectangles onto the photo's ceiling with a homography ---------- */
  const solveH = (src, dst) => {           // 4 point pairs → 3×3 projective matrix (h22 = 1)
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [X, Y] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y);
    }
    for (let c = 0; c < 8; c++) {           // Gauss-Jordan
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r++) if (r !== c) {
        const k = A[r][c] / A[c][c];
        for (let j = c; j < 8; j++) A[r][j] -= k * A[c][j];
        b[r] -= k * b[c];
      }
    }
    return b.map((v, i) => v / A[i][i]);
  };
  const Hc = solveH([[0, 0], [1, 0], [1, 1], [0, 1]], CEIL.quad);
  const onCeil = (u, v) => { const d = Hc[6] * u + Hc[7] * v + 1; return [(Hc[0] * u + Hc[1] * v + Hc[2]) / d, (Hc[3] * u + Hc[4] * v + Hc[5]) / d]; };
  const fitCeil = (el, u0, u1, v0, v1, w = 1000, h = 1000) => {
    el.style.width = w + 'px'; el.style.height = h + 'px';
    const m = solveH([[0, 0], [w, 0], [w, h], [0, h]], [onCeil(u0, v1), onCeil(u1, v1), onCeil(u1, v0), onCeil(u0, v0)]);
    el.style.transform = `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, 1].map(v => +v.toFixed(9)).join(',')})`;
  };
  {
    const [u0, u1, v0, v1] = CEIL.panel, g = CEIL.cove;
    fitCeil(slats, u0, u1, v0, v1);
    fitCeil(cove, u0 - g, u1 + g, v0 - g, v1);
    const bx = g / (u1 - u0 + 2 * g) * 1000, by = g / (v1 - v0 + g) * 1000;
    cove.style.borderWidth = `0 ${bx.toFixed(1)}px ${by.toFixed(1)}px`;
  }

  const pieces = PIECES.map(([n, x, y, w, h, label], i) => {
    const slot = DOCK_ORDER.indexOf(n);
    const btn = q(`.hr__slot[data-i="${i}"]`);
    return {
      i, n, label, x, y, w, h, el: q(`[data-p="${n}"]`), sh: q(`[data-s="${n}"]`), mk: q(`[data-m="${n}"]`),
      btn, thumb: btn.querySelector('img'), slot,
      cx: x + w / 2, cy: y + h / 2,
      oy: y + h * .85,                                     // transform-origin point (50% 85%): it starts on the box floor
      es: EMERGE + slot * EMERGE_GAP,
      spin: (i % 2 ? 1 : -1) * (6 + (i * 5) % 8),
      mx: CUBE.x + ((i * 37) % 5 - 2) * 34,                // spread slightly across the opened box
      placed: false, anim: null, last: '', tv: -1,
    };
  });

  /* ---------- camera: time-aware Hermite spline through the keys (no stops between keys) ---------- */
  const NK = KEYS.length, DIMS = 4;
  const val = (k, d) => (d === 3 ? Math.log(k[d]) : k[d]);   // zoom is interpolated in log space
  const tan = KEYS.map((k, i) => {
    const m = [];
    for (let d = 1; d <= DIMS; d++) {
      if (i === 0 || i === NK - 1) { m.push(0); continue; }
      const a = KEYS[i - 1], b = KEYS[i + 1];
      m.push((val(b, d) - val(a, d)) / (b[0] - a[0]) * .85);
    }
    return m;
  });
  const cam = t => {
    let i = 0;
    while (i < NK - 2 && t > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h);
    const u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const out = [];
    for (let d = 1; d <= DIMS; d++) {
      const v = h00 * val(a, d) + h10 * h * tan[i][d - 1] + h01 * val(b, d) + h11 * h * tan[i + 1][d - 1];
      out.push(d === 3 ? Math.exp(v) : v);
    }
    return out;     // [cx, cy, zoom, fit]
  };

  /* ---------- state + layout ---------- */
  let T = 0, Ts = 0, dirty = true, visible = true, lastCh = -1;
  let placedCount = 0, allDone = false, doneAt = 0, drag = null;
  const L = { cam: { tx: 0, ty: 0, S: 1 }, slots: [], D: 60, vw: 1, vh: 1 };
  const measureDock = () => {
    const r0 = root.getBoundingClientRect();
    pieces.forEach(p => {
      const r = p.btn.getBoundingClientRect();
      L.slots[p.i] = { x: r.left - r0.left + r.width / 2, y: r.top - r0.top + r.height / 2 };
    });
    const b = pieces[0].btn, cs = getComputedStyle(b);
    L.D = Math.max(20, b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    L.dockTop = dock.getBoundingClientRect().top - r0.top;
  };
  const layout = () => {
    const vw = innerWidth, vh = innerHeight;
    L.vw = vw; L.vh = vh;
    L.cover = Math.max(vw / W, vh / H);
    L.contain = Math.min(vw / W, vh / H);
    L.portrait = vw / vh < 1;
    L.fitScale = L.portrait ? Math.min(L.cover, L.contain * 1.25) : L.cover;
    L.zoomK = L.portrait ? .6 : 1;           // gentler zooms on phones (cover already crops a lot)
    L.lw = Math.min(320, vw * .58);          // end logo size
    L.top = vh / 2 - L.lw * (466 / 584) / 2;
    logo.style.width = L.lw + 'px';
    logo.style.top = L.top + 'px';
    measureDock();
    // the placing view: every outline on screen, above the tray (x 84–2580, y 218–1488 hold all the pieces)
    const top = vw < 700 ? 56 : 70, avail = Math.max(120, L.dockTop - 16 - top);
    L.gS = Math.max(vw / W * .78, Math.min(vw / 2600, avail / 1330));
    L.gsx = vw / 2; L.gsy = top + avail / 2;
    let gcx = 1332;
    const hw = vw / 2 / L.gS;
    if (hw * 2 < W) gcx = clamp(gcx, hw, W - hw);
    L.gcx = gcx; L.gcy = 853;
    dirty = true;
  };

  /* ---------- the box: drop → land (squash, rebound, dust) → lid lifts → four walls fold down flat ---------- */
  let boxGone = false;
  const hideBox = v => { scene.style.visibility = dust.style.visibility = v; };
  const renderBox = t => {
    if (t >= B.out[1]) { if (!boxGone) { hideBox('hidden'); boxGone = true; } return; }
    if (boxGone) { hideBox(''); boxGone = false; }

    const u = range(t, B.fall[0], B.fall[1]);
    const fall = u * u;
    let y = -1500 * (1 - fall);
    const hp = range(t, B.hop[0], B.hop[1]);
    y -= Math.sin(Math.PI * hp) * 14 * (hp < 1 ? 1 : 0);
    const sq = range(t, B.fall[1], B.fall[1] + .14);
    const squash = Math.sin(Math.PI * sq) * .04 * (sq < 1 ? 1 : 0);
    cube.style.transform = `translate3d(0,${f2(y)}px,0) scale3d(${f2(1 + squash)},${f2(1 - squash)},${f2(1 + squash)})`;

    const lk = E.inOut(range(t, B.lid[0], B.lid[1]));
    lid.style.transform = `translate3d(0,${f2(-CUBE.h - lk * 220)}px,0) rotateX(${f2(90 + lk * 14)}deg) rotateZ(${f2(lk * 6)}deg)`;
    lid.style.opacity = f2(1 - E.inOut(range(t, B.lid[0] + .25, B.lid[1])));

    walls.forEach((w, i) => {
      const k = range(t, B.walls[0] + WALL_DELAY[i], B.walls[0] + WALL_DELAY[i] + B.walls[1]);
      const fallA = k < .82 ? Math.pow(k / .82, 2) * 90 : 90 - Math.sin(Math.PI * (k - .82) / .18) * 5;
      w.style.transform = `rotateY(${WALL_YAW[i]}deg) translateZ(${WALL_OFF[i]}px) rotateX(${f2(-fallA)}deg)`;
    });

    scene.style.opacity = f2(1 - E.inOut(range(t, B.out[0], B.out[1])));

    const landed = range(t, B.fall[1] - .015, B.fall[1] + .04);
    fshadow.style.opacity = f2((.5 * fall * fall + .45 * landed) * (1 - .6 * Math.sin(Math.PI * hp) * (hp < 1 ? 1 : 0)) * (1 - E.inOut(range(t, B.walls[0], B.walls[0] + 1))));
    fshadow.style.transform = `translate3d(0,1px,0) rotateX(90deg) scale(${f2(lerp(1.6, 1, fall))})`;

    const d = range(t, B.dust[0], B.dust[1]);
    dust.style.opacity = f2(t < B.dust[0] ? 0 : .6 * E.out(range(t, B.dust[0], B.dust[0] + .18)) * (1 - E.inOut(range(t, B.dust[0] + .7, B.dust[1]))));
    dust.style.transform = `translate3d(0,${f2(-E.out(d) * 20)}px,0) scale(${f2(lerp(.3, 1.15, E.out(d)))},${f2(lerp(.22, 1, E.out(d)))})`;
  };

  /* ---------- makeover: wood wall + curtains appear on the bare room ---------- */
  let mkDone = -1;
  const rect = (x0, y0, x1, y1) => `polygon(${x0}px ${y0}px,${x1}px ${y0}px,${x1}px ${y1}px,${x0}px ${y1}px)`;
  const renderMakeover = t => {
    const done = t >= MK.settle[1] ? 1 : 0;
    if (done && mkDone === 1) return;
    mkDone = done;
    const w = E.inOut(range(t, MK.wall[0], MK.wall[1])), X = 664 * (1 - w) - 2;
    mk.wall.style.clipPath = w <= 0 ? 'polygon(0 0,0 0,0 0)' :
      `polygon(${f2(X)}px ${f2(MK.wallTop(X))}px,${X < 200 ? '200px 0px,' : ''}666px 299px,666px 1104px,${f2(X)}px ${f2(MK.wallBot(X) + 2)}px)`;
    const b = E.inOut(range(t, MK.beam[0], MK.beam[1]));
    mk.beam.style.clipPath = rect(MK.back[0] - 2, MK.beamY[0], f2(lerp(MK.back[0], MK.back[1], b)), MK.beamY[1]);
    const c = E.inOut(range(t, MK.curtains[0], MK.curtains[1]));
    mk.curtL.style.clipPath = rect(MK.back[0] - 2, MK.curtY[0], f2(lerp(MK.back[0], MK.curtL, c)), MK.curtY[1]);
    mk.curtR.style.clipPath = rect(f2(lerp(MK.back[1], MK.curtR, c)), MK.curtY[0], MK.back[1] + 2, MK.curtY[1]);
    mk.full.style.opacity = f2(E.inOut(range(t, MK.settle[0], MK.settle[1])));
  };

  /* ---------- helpers: screen ↔ world ---------- */
  const toWorld = (sx, sy) => [(sx - L.cam.tx) / L.cam.S, (sy - L.cam.ty) / L.cam.S];
  const thumbScale = p => Math.min(L.D / p.w, L.D / p.h);      // screen scale of a piece sitting in its tray slot
  // translation for a piece (scaled sc around its 50%/85% origin) so that its centre lands on world point (wx, wy)
  const centreAt = (p, wx, wy, sc) => [wx - p.cx, wy - p.oy - (p.cy - p.oy) * sc];
  const setPiece = (p, px, py, rot, sc, op) => {
    const tf = `translate3d(${f2(px)}px,${f2(py)}px,0) rotate(${f2(rot)}deg) scale(${sc.toFixed(4)})`;
    if (tf !== p.last) { p.el.style.transform = tf; p.last = tf; }
    p.el.style.opacity = f2(op);
  };
  const setThumb = (p, v) => { if (v !== p.tv) { p.tv = v; p.thumb.style.opacity = v; } };

  /* ---------- per-frame render ---------- */
  let animating = false;
  const render = (t, now) => {
    renderBox(t);
    renderMakeover(t);

    // camera: the spline, blended into a fixed "whole room" view while the visitor places the furniture
    const [cx0, cy0, z0, fit] = cam(t);
    const z = 1 + (z0 - 1) * L.zoomK;
    const S1 = lerp(L.cover, L.fitScale, clamp(fit)) * z;
    const hw = L.vw / 2 / S1, hh = L.vh / 2 / S1;
    const cx1 = hw * 2 >= W ? W / 2 : clamp(cx0, hw, W - hw);
    const cy1 = hh * 2 >= H ? H / 2 : clamp(cy0, hh, H - hh);
    const gz = E.smooth(range(t, GATE_CAM[0], GATE_CAM[1])) * (1 - E.smooth(range(t, GATE_CAM[2], GATE_CAM[3])));
    const S = Math.exp(lerp(Math.log(S1), Math.log(L.gS), gz));
    const cx = lerp(cx1, L.gcx, gz), cy = lerp(cy1, L.gcy, gz);
    // while the tray is on screen the view centres in the space above it (so it never hides the box)
    const dz = E.smooth(range(t, DOCK_IN[0] - .8, DOCK_IN[1])) * (1 - E.smooth(range(t, GATE_CAM[2], GATE_CAM[3])));
    const lift = Math.max(0, L.vh - L.dockTop) * .5 * Math.max(dz, gz);
    const sx = lerp(L.vw / 2, L.gsx, gz), sy = lerp(L.vh / 2 - lift, L.gsy, gz);
    const sk = range(t, B.shake[0], B.shake[1]);
    const shake = sk > 0 && sk < 1 ? Math.sin(sk * Math.PI * 6) * Math.pow(1 - sk, 2.5) * Math.min(9, L.vw * .007) : 0;
    const tx = sx - cx * S + shake * .6, ty = sy - cy * S + shake;
    L.cam.tx = tx; L.cam.ty = ty; L.cam.S = S;
    world.style.transform = `translate3d(${f2(tx)}px,${f2(ty)}px,0) scale(${S.toFixed(5)})`;

    const fin = E.inOut(range(t, FINAL[0], FINAL[1]));
    const roomVis = range(t, 4.8, 5.4);                     // placed pieces belong to the room once the box is open
    animating = false;
    pieces.forEach(p => {
      if (p.placed) {
        // placed: glides from where it was dropped (or from its tray slot) onto its outline, then sits there
        let wx = p.cx, wy = p.cy, sc = 1, land = 1;
        if (p.anim) {
          const a = p.anim, k = clamp((now - a.at) / a.dur);
          if (k >= 1) p.anim = null;
          else {
            animating = true;
            const e = E.inOut(k);
            wx = lerp(a.wx, p.cx, e);
            wy = lerp(a.wy, p.cy, e) - a.arc * Math.sin(Math.PI * k);
            sc = lerp(a.s0, 1, E.out(k));
            land = E.inOut(range(k, .55, 1));
          }
        }
        const [px, py] = centreAt(p, wx, wy, sc);
        setPiece(p, px, py, 0, sc, roomVis);
        p.sh.style.opacity = f2(.85 * land * roomVis * (1 - fin));
        p.sh.style.transform = `scale(${f2(lerp(1.4, 1, land))})`;
        setThumb(p, 0);
        return;
      }
      // not placed yet: rises out of the opened box, then flies down into its tray slot, shrinking to fit
      const ek = range(t, p.es, p.es + EMERGE_LEN);
      const rise = E.smooth(clamp(ek / .35)), go = E.smooth(clamp((ek - .3) / .7));
      const slot = L.slots[p.i];
      const [wx, wy] = toWorld(slot.x, slot.y);
      const sc = lerp(lerp(.05, .5, rise), thumbScale(p) / S, go);
      const [bx, by] = centreAt(p, wx, wy, sc);
      const ax = p.mx - p.cx, ay = RIM_Y - p.oy - rise * 240;   // base on the box floor, lifting straight up
      const dragged = drag && drag.p === p && drag.moved;
      const op = dragged ? 0 : range(t, p.es, p.es + .12) * (1 - range(ek, .9, 1));
      setPiece(p, lerp(ax, bx, go), lerp(ay, by, go), p.spin * (1 - go), sc, op);
      p.sh.style.opacity = 0;
      setThumb(p, dragged ? .2 : f2(range(ek, .9, 1)));
      p.btn.classList.toggle('ready', ek >= 1);
    });

    // tray + outlines
    const dockOp = range(t, DOCK_IN[0], DOCK_IN[1]) * (allDone ? 1 - range(now - doneAt, 900, 1500) : 1);
    if (allDone && now - doneAt < 1600) animating = true;
    dock.style.opacity = f2(dockOp);
    dock.style.visibility = dockOp > 0 ? 'visible' : 'hidden';
    dock.classList.toggle('live', dockOp > .6 && t >= CAN_DRAG && !allDone);
    dockHead.style.opacity = f2(range(t, MARKS[0], MARKS[1]));
    marksEl.style.opacity = f2(range(t, MARKS[0], MARKS[1]) * (1 - fin));
    marksEl.style.visibility = t > MARKS[0] && fin < 1 ? 'visible' : 'hidden';

    finalImg.style.opacity = fin;
    // ceiling work: the slats sweep in across the ceiling, then the hidden LED cove glows warm around the panel
    const rv = range(t, CEIL.reveal[0], CEIL.reveal[1]);
    ceil.style.visibility = rv > 0 ? 'visible' : 'hidden';
    if (rv > 0) {
      const re = E.inOut(rv);
      slats.style.clipPath = rv >= 1 ? 'none' : `inset(0 ${f2((1 - re) * 100)}% 0 0)`;
      slats.style.opacity = f2(E.out(clamp(rv * 3)));
      cove.style.opacity = f2(E.inOut(range(t, CEIL.led[0], CEIL.led[1])));
    }
    // chandelier: lowers on its cables, sways gently and settles; then the lights switch on (with a little flicker)
    const ck = range(t, CHAND.drop[0], CHAND.drop[1]);
    chand.style.visibility = ck > 0 ? 'visible' : 'hidden';
    if (ck > 0) {
      const ce = E.smooth(ck);
      const sway = Math.sin(ck * Math.PI * 3) * (1 - ck) * 2.4;
      chand.style.transform = `translate3d(0,${f2(-(1 - ce) * (CHAND.h + 40))}px,0) rotate(${f2(sway)}deg)`;
      const ok = range(t, CHAND.on[0], CHAND.on[1]);
      const on = ok <= 0 ? 0 : ok < .25 ? ok / .25 * .7 : ok < .4 ? .7 - (ok - .25) / .15 * .45 : E.out((ok - .4) / .6) * .75 + .25;
      chandOn.style.opacity = f2(on);
      glow.style.opacity = f2(on);
      night.style.opacity = f2(E.inOut(clamp(on)));
    } else { chandOn.style.opacity = 0; glow.style.opacity = 0; night.style.opacity = 0; }
    const sw = range(t, FINAL[0] - .4, FINAL[1] + .8);
    light.style.opacity = f2(Math.sin(Math.PI * sw) * .55);
    light.style.transform = `translate3d(${f2(lerp(-600, 600, sw))}px,0,0)`;
  };

  /* ---------- placing the furniture ---------- */
  const canPlace = p => !p.placed && !allDone && Ts >= CAN_DRAG && Ts >= p.es + EMERGE_LEN - .05;
  const place = (p, from) => {
    if (p.placed) return;
    p.placed = true;
    p.anim = from ? { at: performance.now() + (from.delay || 0), dur: from.dur, wx: from.wx, wy: from.wy, s0: from.s0, arc: from.arc } : null;
    p.mk.classList.add('done');
    p.btn.classList.add('done');
    p.btn.disabled = true;
    placedCount++;
    countEl.textContent = placedCount;
    dirty = true;
    if (placedCount === N) complete();
  };
  const fromSlot = (p, delay = 0) => {               // a tapped piece flies from its tray slot onto its outline
    const s = L.slots[p.i], [wx, wy] = toWorld(s.x, s.y);
    return { wx, wy, s0: thumbScale(p) / L.cam.S, dur: 820, arc: 140, delay };
  };
  const complete = () => {
    allDone = true; doneAt = performance.now();
    dock.classList.add('complete');
    tip.innerHTML = '<b>Beautiful.</b><span>Every piece is in its place.</span>';
    // carry on with the story: glide a little further so the finished room comes together
    setTimeout(() => {
      if (Math.abs(T - GATE) < 1.2 && window.CazaScroll && window.CazaScroll.toProgress) window.CazaScroll.toProgress('hero', RESUME / DURATION);
    }, 1200);
  };
  const placeAll = instant => {
    let k = 0;
    DOCK_ORDER.forEach(n => {
      const p = pieces.find(o => o.n === n);
      if (p.placed) return;
      place(p, instant ? null : fromSlot(p, k++ * 120));
    });
  };
  autoBtn.addEventListener('click', () => placeAll(false));

  // drag a piece out of the tray: it grows to its true size in the room as it leaves the tray
  const ghostSize = p => [p.w * L.cam.S, p.h * L.cam.S];
  const moveGhost = (x, y) => {
    const [gw, gh] = ghostSize(drag.p);
    ghost.style.transform = `translate3d(${f2(x - gw / 2)}px,${f2(y - gh / 2)}px,0)`;
    const [wx, wy] = toWorld(x, y), p = drag.p;
    const hot = Math.abs(wx - p.cx) < p.w / 2 + 60 && Math.abs(wy - p.cy) < p.h / 2 + 60;
    if (hot !== drag.hot) { drag.hot = hot; p.mk.classList.toggle('hot', hot); ghost.classList.toggle('hot', hot); }
  };
  const startGhost = () => {
    const p = drag.p, [gw, gh] = ghostSize(p);
    ghostImg.src = p.el.src;
    ghost.style.width = gw + 'px'; ghost.style.height = gh + 'px';
    ghost.classList.remove('back');
    ghostImg.style.transition = 'none';
    ghostImg.style.transform = `scale(${f2(Math.min(L.D / gw, L.D / gh))})`;
    ghost.classList.add('on');
    void ghostImg.offsetWidth;
    ghostImg.style.transition = '';
    ghostImg.style.transform = 'scale(1)';
    setThumb(p, .2);
    p.mk.classList.add('target');
    root.classList.add('dragging');
  };
  const endDrag = (x, y, cancel) => {
    const d = drag; drag = null;
    root.classList.remove('dragging');
    const p = d.p;
    p.mk.classList.remove('hot', 'target');
    ghost.classList.remove('hot');
    const [wx, wy] = toWorld(x, y);
    if (!cancel && d.hot) {
      ghost.classList.remove('on');
      place(p, { wx, wy, s0: 1, dur: 460, arc: 26 });
      return;
    }
    // missed: the piece slides back into the tray
    const s = L.slots[p.i], [gw, gh] = ghostSize(p);
    ghost.classList.add('back');
    ghost.style.transform = `translate3d(${f2(s.x - gw / 2)}px,${f2(s.y - gh / 2)}px,0)`;
    ghostImg.style.transform = `scale(${f2(Math.min(L.D / gw, L.D / gh))})`;
    setTimeout(() => {
      if (drag && drag.moved) return;
      ghost.classList.remove('on', 'back');
      dirty = true;
    }, 360);
    if (!cancel) { p.btn.classList.remove('nope'); void p.btn.offsetWidth; p.btn.classList.add('nope'); }
  };
  const local = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  pieces.forEach(p => {
    const b = p.btn;
    b.addEventListener('pointerdown', e => {
      if (drag || !canPlace(p) || e.button > 0) return;
      e.preventDefault();
      drag = { p, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, hot: false };
      try { b.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    });
    b.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) { drag.moved = true; startGhost(); }
      if (drag.moved) moveGhost(...local(e));
    });
    const up = cancel => e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.moved) {                                   // a tap: the piece flies to its spot by itself
        const d = drag; drag = null;
        if (!cancel) place(d.p, fromSlot(d.p));
        return;
      }
      endDrag(...local(e), cancel);
    };
    b.addEventListener('pointerup', up(false));
    b.addEventListener('pointercancel', up(true));
    b.addEventListener('click', e => { if (e.detail === 0 && canPlace(p)) place(p, fromSlot(p)); });   // keyboard
  });
  let nudgeT = 0;
  const nudge = () => {                     // the visitor tried to scroll past: point at the tray
    const now = performance.now();
    if (now - nudgeT < 1400 || allDone) return;
    nudgeT = now;
    dock.classList.remove('nudge'); void dock.offsetWidth; dock.classList.add('nudge');
  };

  /* ---------- scroll update (overlay) ---------- */
  const update = p => {
    let t = clamp(p) * DURATION;
    if (!allDone) t = Math.min(t, GATE);     // never run past the gate before the room is complete
    if (t !== T) dirty = true;
    T = t;

    intro.style.opacity = 1 - range(t, .5, 1.8);
    intro.style.transform = `translate(-50%,-50%) translateY(${-range(t, .5, 1.8) * 40}px)`;
    hint.style.opacity = 1 - range(t, 0, .8);
    shadeEl.style.opacity = .78 * (1 - E.out(range(t, .4, 2.6))) + .66 * E.inOut(range(t, 25.7, 27.3));

    mark.style.opacity = range(t, 26.3, 27.5);
    mark.style.transform = `translateY(${(1 - E.out(range(t, 26.3, 27.7))) * -24}px) scale(${lerp(1.1, 1, E.out(range(t, 26.3, 27.7)))})`;
    const w = E.out(range(t, 27.0, 28.9));
    word.style.clipPath = `inset(0 0 ${(1 - w) * 100}% 0)`;
    word.style.transform = `translateY(${(1 - w) * 30}px)`;
    word.style.opacity = w > 0 ? 1 : 0;
    end.style.opacity = range(t, 28.8, 29.7);

    // the tray takes the bottom of the screen while it is out: the timecode and skip button step aside
    const trayOut = range(t, DOCK_IN[0], DOCK_IN[1]) * (1 - range(t, GATE_CAM[2], GATE_CAM[2] + .6));
    const hudOut = (1 - range(t, 25.3, 26.1)) * (1 - trayOut);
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
  // the scene follows the scroll through a short time-based glide (frame-rate independent)
  let lastNow = 0;
  const GLIDE = .22;
  const frame = nowMs => {
    const dt = lastNow ? Math.min(.1, (nowMs - lastNow) / 1000) : .016; lastNow = nowMs;
    if (!visible || document.hidden) { Ts = T; return; }
    const moving = Math.abs(T - Ts) > .0005;
    if (moving) { Ts += (T - Ts) * (1 - Math.exp(-dt / GLIDE)); if (Math.abs(T - Ts) <= .0005) Ts = T; }
    if (dirty || moving || animating) { render(Ts, nowMs); dirty = false; }
  };

  skip.addEventListener('click', () => {
    placeAll(true);
    const next = document.getElementById('imagine');
    if (!next) return;
    const y = next.getBoundingClientRect().top + scrollY;
    if (window.CazaScroll) window.CazaScroll.goTo(y); else scrollTo({ top: y, behavior: 'smooth' });
  });
  addEventListener('load', () => { measureDock(); dirty = true; });
  layout();
  render(0, 0);

  window.CazaHero = {
    update, layout, frame, nudge,
    placeAll: () => placeAll(true),
    gate: () => (allDone ? null : GATE / DURATION),          // scroll progress the page may not pass yet
    assets: ['assets/img/logo-mark.png', 'assets/img/logo-text.png'],
  };
})();

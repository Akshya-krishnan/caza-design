/* =========================================================
   CAZA DESIGN — Hero: a 40-second scroll-driven living room
   Built from real photographic layers (assets/hero/):
   a black metal box drops into the bare room, lands and opens
   on all four sides. Light grey dotted outlines show where every piece belongs;
   the walls and curtains get their makeover, and one after another each piece
   rises out of the box and settles onto its own outline — automatically, as you
   scroll. Then the finished photo fades in, a short camera tour, the ceiling
   work, the chandelier, lights on, the brand.

   Plain DOM + CSS transforms (GPU-composited) — no WebGL.
   Timeline is in "seconds" (0–40) mapped to hero scroll progress.
   Scroll length is set on the section in index.html: --h:2620vh.
   (Earlier versions: js/hero-scene-floating.js, js/hero-scene-interactive.js.)
   ========================================================= */
(() => {
  'use strict';
  const DURATION = 40;
  const W = 2720, H = 1530;                 // source image size (all layers share it)
  const root = document.getElementById('heroScene');
  if (!root) return;
  if (window.CazaHeroPortrait) return;       // phones/tablets held upright use js/hero-portrait.js instead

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
    ['orchid',      1175,  870,  230, 262, 'orchid'],      // the potted orchid that stands on the coffee table (no outline mark)
  ];
  // the order the pieces come out of the box and find their place (back of the room first; rug + coffee table last,
  // once the box has gone, because they sit where the box stands)
  const ORDER = ['rug', 'wall-art', 'tv-unit', 'tv', 'plant-1', 'floor-lamp', 'plant-2', 'sofa', 'armchair', 'side-table', 'coffee-table', 'orchid'];

  /* ---------- timeline (seconds) ---------- */
  const B = {
    fall: [.6, 2.9],        // real gravity: keeps speeding up until it hits the floor at 2.9
    hop: [3.0, 3.36],       // one small rebound off the floor
    shake: [2.9, 3.5],      // camera nudge on impact
    lid: [4.0, 4.7],        // the lid lifts off…
    walls: [4.3, .7],       // …then all four walls fold down flat (start, duration each)
    out: [15.4, 16.6],      // the empty box fades away while the last pieces come out
  };
  const EMERGE_LEN = 3.4;                  // each piece: out of the box → onto its outline (start times are set by the camera path)
  /* the interiors come first, before any furniture: the walnut wall, then the ceiling (CEIL.reveal / led below),
     then the curtain rail and the curtains — then the furniture is assembled */
  const MK = {                                                // makeover: wood wall + curtains on the bare room
    wall: [5.4, 7.0], beam: [8.6, 9.1], curtains: [9.0, 10.0], settle: [10.0, 10.4],   // (re-timed to the camera in buildShots)
    // left wall in photo px: ceiling edge (200,0)→(664,300), back corner x=664, floor edge (664,1102)→(0,1434)
    wallTop: x => (x <= 200 ? 0 : (x - 200) * 300 / 464), wallBot: x => 1434 - x * 332 / 664,
    back: [664, 2062], beamY: [288, 338], curtY: [300, 1106], curtL: 1046, curtR: 1678,
  };
  const MARKS = [10.3, 11.1];                 // the dotted outlines appear on the floor and walls
  const ROOM_CAM = [-1, 0, 30.0, 31.8];    // the follow-camera runs from the very start: interiors → box → furniture  // blend into / out of the follow-camera while the pieces find their places
  const FINAL = [29.2, 30.6];               // crossfade to the finished photograph
  const CEIL = {
    quad: [[644, 300], [2070, 300], [2520, 0], [200, 0]],   // (u,v) = (0,0) (1,0) (1,1) (0,1) in photo pixels
    panel: [.28, .72, .1, 1.45],                            // u0 u1 v0 v1 of the slat panel (between the track lights)
    sides: [[0, .235], [.765, 1]],                          // u ranges of the side panels (left and right of the centre panel)
    cove: .025,                                             // LED gap around the panel (in u/v)
    reveal: [7.2, 8.6],                                     // slats sweep in (right after the wood wall)
    led: [8.5, 9.2],                                        // LED cove switches on
  };
  /* ceiling chandelier: lowers from the ceiling on its cables, then switches on. Cut-out is 640×963, drawn at 60 %. */
  const CHAND = { x: 1048, w: 384, h: 578, drop: [32.0, 33.8], on: [33.9, 34.7], glowX: 1240, glowY: 420 };

  /* ---------- camera keys: [t, centreX, centreY, zoom, fit] (image px; zoom 1 = fill the screen) ---------- */
  const KEYS = [
    [0,    1360,  800, 1.0,  .4],   // empty room, the box is about to drop
    [2.6,  1360,  900, 1.0,  .4],   // follow the fall
    [4.4,  1360,  930, 1.0,  .35],  // close on the box as it opens — from here one continuous camera journey takes over (ROOM_CAM)
    [30.0, 1360,  820, 1.0,  0],    // the assembled room: the camera holds still while the finished photo fades in
    [32.2, 1360,  560, 1.0,  .3],   // look up: the chandelier comes down
    [33.9, 1360,  700, 1.0,  .8],
    [34.8, 1360,  765, 1.0,  1],    // the full look — straight, whole room
    [40,   1360,  765, 1.0,  1],
  ];
  const CHAPTERS = [
    [0, 'Special delivery'], [3.8, 'Unboxing'], [5.4, 'The walls'], [7.6, 'The ceiling'], [9.6, 'The curtains'],
    [11.6, 'Every piece has its place'], [29.2, 'Coming together'], [32, 'Lighting'], [33.9, 'Lights on'], [35.4, 'Designed by Caza'],
  ];

  /* ---------- the box: a real 3D black-metal box built in CSS ---------- */
  const CUBE = { x: 1360, floor: 1325, w: 400, h: 280, d: 300, yaw: -22, persp: 2600, eyeY: 720 };
  const WALL_YAW = [0, 90, 180, -90];                       // front, right, back, left
  const WALL_W = [CUBE.w, CUBE.d, CUBE.w, CUBE.d];
  const WALL_OFF = [CUBE.d / 2, CUBE.w / 2, CUBE.d / 2, CUBE.w / 2];
  const WALL_DELAY = [0, .12, .24, .12];                    // front first, sides, then back
  const RIM_Y = CUBE.floor - 40;                            // pieces start on the box floor

  /* ---------- markup ---------- */
  const N = PIECES.length;
  const NO_SHADOW = ['rug', 'wall-art', 'tv', 'tv-unit', 'orchid'];
  const pieceTag = ([n, x, y, w, h]) =>
    (NO_SHADOW.includes(n) ? '' : `<i class="hr__shadow" data-s="${n}" style="left:${x + w * .08}px;top:${y + h - Math.max(26, w * .07)}px;width:${w * .84}px;height:${Math.max(40, w * .14)}px"></i>`) +
    `<img class="hr__piece" data-p="${n}" src="${DIR}${n}.webp?v=2" alt="" draggable="false" decoding="async" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`;
  // the rug lies UNDER the box (it is unrolled first, from beneath it); everything else is drawn above
  const rugHTML = pieceTag(PIECES.find(p => p[0] === 'rug'));
  const pieceHTML = PIECES.filter(p => p[0] !== 'rug').map(pieceTag).join('');
  const markHTML = PIECES.filter(p => p[0] !== 'orchid').map(([n, x, y, w, h]) =>
    `<img class="hr__mark" data-m="${n}" src="${DIR}mark-${n}.webp" alt="" draggable="false" decoding="async" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`
  ).join('');
  root.innerHTML = `
  <div class="hr__backdrop" aria-hidden="true"></div>
  <div class="hr__world" aria-hidden="true">
    <img class="hr__room" src="${DIR}room-bare.webp?v=3" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="wall" src="${DIR}room-empty.webp?v=3" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="beam" src="${DIR}room-empty.webp?v=3" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="curtL" src="${DIR}room-empty.webp?v=3" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="curtR" src="${DIR}room-empty.webp?v=3" alt="" draggable="false">
    <img class="hr__room hr__mk" data-mk="full" src="${DIR}room-empty.webp?v=3" alt="" draggable="false">
    <i class="hr__bs hr__bs--ao" style="left:880px;top:1150px;width:960px;height:380px"></i>
    <i class="hr__bs hr__bs--cast" style="left:1050px;top:1300px;width:600px;height:190px"></i>
    <i class="hr__bs hr__bs--contact" style="left:1085px;top:1262px;width:540px;height:140px"></i>
    <div class="hr__marks" style="width:${W}px;height:${H}px">${markHTML}</div>
    ${rugHTML}
    <div class="hr__scene" style="left:${CUBE.x}px;top:${CUBE.floor}px;perspective:${CUBE.persp}px;perspective-origin:0 ${CUBE.eyeY - CUBE.floor}px">
      <div class="hr__yaw" style="transform:rotateY(${CUBE.yaw}deg)">
        <div class="hr__cube">
          <i class="hr__base" style="left:${-CUBE.w / 2}px;top:${-CUBE.d / 2}px;width:${CUBE.w}px;height:${CUBE.d}px"></i>
          ${[0, 1, 2, 3].map(i => `<i class="hr__wall hr__wall--${i}" style="left:${-WALL_W[i] / 2}px;top:${-CUBE.h}px;width:${WALL_W[i]}px;height:${CUBE.h}px;transform:rotateY(${WALL_YAW[i]}deg) translateZ(${WALL_OFF[i]}px)"></i>`).join('')}
          <i class="hr__lid" style="left:${-CUBE.w / 2 - 6}px;top:${-CUBE.d / 2 - 6}px;width:${CUBE.w + 12}px;height:${CUBE.d + 12}px"></i>
        </div>
      </div>
    </div>
    ${pieceHTML}
    <img class="hr__room hr__final" src="${DIR}room-final.webp?v=3" alt="" draggable="false">
    <div class="hr__ceil" style="width:${W}px;height:${H}px">
      <i class="hr__side"></i><i class="hr__side"></i>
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
  <p class="h2__intro">Spaces shaped<br><em>around you.</em></p>
  <div class="h2__hint"><span>Scroll to unbox the room</span><i></i></div>
  <div class="h2__hud" aria-hidden="true">
    <span class="h2__tc">00:00</span><span class="h2__dur">/ 00:${DURATION}</span>
    <b class="h2__ch">Special delivery</b>
  </div>
  <button type="button" class="h2__skip" data-cursor="Skip">Skip intro <i>↓</i></button>
  <div class="h2__bar" aria-hidden="true"><span></span></div>
  <div class="h2__end" aria-hidden="true"><span>Scroll to explore</span><i></i></div>
</div>`;

  const q = s => root.querySelector(s);
  const qa = s => [...root.querySelectorAll(s)];
  const scene = q('.hr__scene'), cube = q('.hr__cube'), lid = q('.hr__lid'), fshadow = q('.hr__bs--contact'), cshadow = q('.hr__bs--cast'), ao = q('.hr__bs--ao');
  const walls = qa('.hr__wall');
  const mk = {}; qa('[data-mk]').forEach(el => { mk[el.dataset.mk] = el; });
  const sides = qa('.hr__side');
  const ceil = q('.hr__ceil'), cove = q('.hr__cove'), slats = q('.hr__slats'), night = q('.hr__night');
  const chand = q('.hr__chand'), chandOn = q('.hr__chand-on'), glow = q('.hr__glow');
  const world = q('.hr__world'), finalImg = q('.hr__final'), light = q('.hr__light'), shadeEl = q('.h3__shade');
  const mark = q('.h2__mark'), word = q('.h2__word'), logo = q('.h2__logo');
  const intro = q('.h2__intro'), hint = q('.h2__hint'), hud = q('.h2__hud'), tc = q('.h2__tc'), ch = q('.h2__ch');
  const bar = q('.h2__bar span'), skip = q('.h2__skip'), end = q('.h2__end');
  const marksEl = q('.hr__marks');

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
    CEIL.sides.forEach(([a, b], i) => {
      fitCeil(sides[i], a, b, 0, v1);
      // same slat spacing as the centre panel (each panel is a 1000×1000 box stretched over its own part of the ceiling)
      sides[i].style.backgroundSize = `100% 100%,${f2(72 * (u1 - u0) / (b - a))}px ${f2(150 * (v1 - v0) / v1)}px`;
    });
    fitCeil(cove, u0 - g, u1 + g, v0 - g, v1);
    const bx = g / (u1 - u0 + 2 * g) * 1000, by = g / (v1 - v0 + g) * 1000;
    cove.style.borderWidth = `0 ${bx.toFixed(1)}px ${by.toFixed(1)}px`;
  }

  const pieces = PIECES.map(([n, x, y, w, h], i) => {
    const k = ORDER.indexOf(n);
    return {
      i, n, x, y, w, h, el: q(`[data-p="${n}"]`), sh: q(`[data-s="${n}"]`), mk: q(`[data-m="${n}"]`),
      cx: x + w / 2, cy: y + h / 2,
      oy: y + h * .85,                                     // transform-origin point (50% 85%): it starts on the box floor
      len: n === 'coffee-table' ? EMERGE_LEN * 1.5 : n === 'orchid' ? EMERGE_LEN * .8 : EMERGE_LEN,   // the coffee table comes in more slowly
      es: 99,                                              // set in buildShots()
      spin: (i % 2 ? 1 : -1) * (4 + (i * 5) % 6),
      mx: CUBE.x + ((i * 37) % 5 - 2) * 34,                // spread slightly across the opened box
      last: '', mo: -1,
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
  const L = {};
  const layout = () => {
    // size of the hero box itself (on phones it is the full screen height, address bar or not)
    const vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight;
    L.vw = vw; L.vh = vh;
    L.cover = Math.max(vw / W, vh / H);
    L.contain = Math.min(vw / W, vh / H);
    L.portrait = vw / vh < 1;
    // the finished room on tall screens: show (nearly) the whole width
    L.fitScale = L.portrait ? Math.min(L.cover, L.contain * 1.25) : L.cover;
    L.zoomK = L.portrait ? .6 : 1;           // gentler zooms on phones (cover already crops a lot)
    L.lw = Math.min(320, vw * .58);          // end logo size
    L.top = vh / 2 - L.lw * (466 / 584) / 2;
    logo.style.width = L.lw + 'px';
    logo.style.top = L.top + 'px';
    // the whole-room view while the pieces find their places: fills the width, every outline in view
    L.gS = L.portrait ? Math.min(L.cover, vw / 1500) : Math.max(vw / W, Math.min(L.cover, (vh - 40) / 1330));
    const hw = vw / 2 / L.gS, hh = vh / 2 / L.gS;
    L.gcx = hw * 2 >= W ? W / 2 : clamp(1340, hw, W - hw);
    L.gcy = hh * 2 >= H ? H / 2 : clamp(860, hh, H - hh);
    buildShots();
    dirty = true;
  };

  /* ---------- the box: drop → land (squash, rebound) → lid lifts → four walls fold down flat ---------- */
  let boxGone = false;
  const hideBox = v => { scene.style.visibility = fshadow.style.visibility = cshadow.style.visibility = ao.style.visibility = v; };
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

    const gone = E.inOut(range(t, B.out[0], B.out[1]));
    scene.style.opacity = f2(1 - gone);

    const landed = range(t, B.fall[1] - .015, B.fall[1] + .04);
    const hopK = 1 - .6 * Math.sin(Math.PI * hp) * (hp < 1 ? 1 : 0);
    const opened = E.inOut(range(t, B.walls[0], B.walls[0] + 1));
    fshadow.style.opacity = f2((.45 * fall * fall + .55 * landed) * hopK * (1 - .6 * opened) * (1 - gone));
    cshadow.style.opacity = f2((.25 * fall * fall + .55 * landed) * hopK * (1 - opened));
    cshadow.style.transform = `scale(${f2(lerp(1.6, 1, fall))})`;
    ao.style.opacity = f2(.8 * opened * (1 - gone));
    fshadow.style.transform = `scale(${f2(lerp(1.7, 1, fall))})`;

  };

  /* ---------- makeover: wood wall + curtains appear on the bare room ---------- */
  let mkDone = -1;
  const rect = (x0, y0, x1, y1) => `polygon(${x0}px ${y0}px,${x1}px ${y0}px,${x1}px ${y1}px,${x0}px ${y1}px)`;
  const show = (el, on) => { if (el._on !== on) { el._on = on; el.style.visibility = on ? '' : 'hidden'; } };
  const bare = q('.hr__room');                 // the bare-room photo (first layer)
  const renderMakeover = t => {
    const done = t >= MK.settle[1] ? 1 : 0;
    // once the full photo has settled in, the bare room and the four partial copies underneath are invisible: drop them
    show(bare, !done); show(mk.wall, !done && t > MK.wall[0]); show(mk.beam, !done && t > MK.beam[0]);
    show(mk.curtL, !done && t > MK.curtains[0]); show(mk.curtR, !done && t > MK.curtains[0]); show(mk.full, t > MK.settle[0]);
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

  /* follow camera: while the furniture is assembled, the camera travels from spot to spot and frames each piece as it
     lands (the TV wall for the TV, the corner for the plant…), then pulls back to the whole room.
     It runs on ONE smooth curve (Catmull-Rom through every shot) at a CONSTANT speed — easing in only at the very
     start and out at the very end — so it never rushes on a long pan or crawls on a short hop. The pieces are
     timed to the camera: each one comes out of the box so that it touches down as the camera arrives at its spot.
     Built per screen size in layout(). */
  const PATH = [0.6, 29.6];                 // camera travel (seconds); the room view blends in/out around it (ROOM_CAM)
  const SHOT_EVEN = 0.8;                    // 0 = time by distance only; higher = every shot gets more equal time
  const ROLL = { k: 2.2, max: .75 };          // action-movie camera: a slight banking tilt on fast pans (degrees)
  const PUNCH = { amt: .02, len: .8 };        // …and a quick push-in when the box hits the floor
  const RAMP = 1.2;                         // ease-in / ease-out at the two ends of the journey
  const INTERIOR_SHOTS = [[900, 760, 1], [1360, 0, 1], [1360, 740, 1]];   // the ceiling shot looks up: top edge of the photo, closer in   // wide: the whole room stays in view   // [centre x, centre y, zoom × room view]
  let SAMP = [], PV = 1, PD = 1;
  const keep = (cx, cy, S) => {             // a framing that stays inside the photo
    const hw = L.vw / 2 / S, hh = L.vh / 2 / S;
    return [hw * 2 >= W ? W / 2 : clamp(cx, hw, W - hw), hh * 2 >= H ? H / 2 : clamp(cy, hh, H - hh), Math.log(S)];
  };
  // distance travelled along the path after tau seconds (trapezoid speed profile) and its inverse
  const distAt = tau => {
    const P = PATH[1] - PATH[0], r = RAMP, v = PV;
    if (tau <= 0) return 0;
    if (tau < r) return v * tau * tau / (2 * r);
    if (tau < P - r) return v * (tau - r / 2);
    if (tau < P) return PD - v * (P - tau) * (P - tau) / (2 * r);
    return PD;
  };
  const timeAt = d => {
    const P = PATH[1] - PATH[0], r = RAMP, v = PV;
    if (d < v * r / 2) return Math.sqrt(2 * r * d / v);
    if (d < PD - v * r / 2) return d / v + r / 2;
    return P - Math.sqrt(Math.max(0, 2 * r * (PD - d) / v));
  };
  const buildShots = () => {
    const vw = L.vw, vh = L.vh, gS = L.portrait ? Math.max(L.gS, L.cover * .72) : L.gS;   // phones: never pull back to a tiny room
    // ORDER OF THE STORY: the bare room → the walnut wall and the ceiling → the box drops and opens →
    // the curtains and then the furniture are assembled, piece by piece → the whole room
    const ish = ([cx, cy, k]) => keep(cx, cy, gS * k);
    const boxShot = keep(CUBE.x, 1000, gS);
    const pts = [keep(L.gcx, L.gcy, gS),                                         // 0: the whole bare room
      ish(INTERIOR_SHOTS[0]), ish(INTERIOR_SHOTS[1]), ish(INTERIOR_SHOTS[1]),    // 1–3: walnut wall, ceiling (the camera holds, looking up)
      boxShot, boxShot,                                                          // 4–5: the camera holds on the box while it drops and opens
      ish(INTERIOR_SHOTS[2])];                                                   // 6: the window — the curtains go up
    ORDER.forEach(n => {
      const [, x, y, w, h] = PIECES.find(p => p[0] === n);
      const S = clamp(Math.min(vh * .62 / h, vw * .6 / w), gS, gS);   // the whole room always in view (no push-in)   // wide view: only a light push-in towards each piece       // a gentle close-up: the piece with plenty of room around it
      pts.push(keep(x + w / 2, y + h / 2, S));
    });
    pts.push(keep(L.gcx, L.gcy, gS));                                            // pull back: the whole room, every piece home
    // sample the curve and measure it: distance = how far the picture moves on screen (pan + zoom)
    const STEPS = 48, knotI = [], C = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      knotI.push(C.length ? C.length - 1 : 0);
      for (let j = 0; j <= STEPS; j++) {
        if (i > 0 && j === 0) continue;
        const u = j / STEPS, u2 = u * u, u3 = u2 * u;
        const r = [0, 1, 2].map(d => .5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3));
        C.push(keep(r[0], r[1], Math.exp(r[2])));               // measure the path as it will be seen (inside the photo)
      }
    }
    knotI.push(C.length - 1);
    // each step: how far the picture moves on screen
    const n = C.length, step = new Array(n).fill(0);
    for (let k = 1; k < n; k++) {
      const c = C[k], q = C[k - 1], S = Math.exp((c[2] + q[2]) / 2);
      step[k] = Math.hypot(c[0] - q[0], c[1] - q[1]) * S / vw + .7 * Math.abs(c[2] - q[2]);
    }
    // every shot also gets an equal share of time, not only its travel distance: pieces standing close
    // together (sofa, armchair, side table, coffee table) no longer rush in one after another.
    // The share is spread evenly along each move, so the camera still glides without stops.
    const avg = step.reduce((a, b) => a + b, 0) / (n - 1);
    for (let k = 1; k < n; k++) step[k] += avg * SHOT_EVEN;
    SAMP = []; let D = 0;
    for (let k = 0; k < n; k++) { if (k) D += step[k]; SAMP.push([D, C[k][0], C[k][1], C[k][2]]); }
    const knotD = knotI.map(k => SAMP[k][0]);
    PD = Math.max(1e-6, D); PV = PD / (PATH[1] - PATH[0] - RAMP);
    const at = i => PATH[0] + timeAt(knotD[i]);                                  // when the camera reaches shot i
    // each interior change plays out while the camera is looking at it (its middle ≈ the moment the camera arrives)
    const [aw, ac] = [at(1), at(2)];
    MK.wall[0] = aw - 1.7; MK.wall[1] = aw + 1.1;
    const ah = at(3);                                                            // the camera stays on the ceiling until ah
    CEIL.reveal[0] = ac - 1.2; CEIL.reveal[1] = ac + .9; CEIL.led[0] = Math.min(ac + .7, ah - 1.1); CEIL.led[1] = CEIL.led[0] + .8;
    // the box: drops once the walls and the ceiling are done, as the camera settles on the middle of the floor
    const f0 = Math.max(at(4) - .4, CEIL.led[1] + .2), f1 = f0 + 2.3;   // real gravity: keeps speeding up until it hits the floor
    B.fall[0] = f0; B.fall[1] = f1;
    B.hop[0] = f1 + .1; B.hop[1] = f1 + .46;                                     // one small rebound
    B.shake[0] = f1; B.shake[1] = f1 + .6;                                       // camera nudge on impact
    B.lid[0] = f1 + 1.1; B.lid[1] = f1 + 1.8;                                    // the lid lifts off…
    B.walls[0] = f1 + 1.4;                                                       // …then the four walls fold down flat
    MARKS[0] = B.walls[0] + .5; MARKS[1] = B.walls[0] + 1.5;                     // the dotted outlines appear as the box opens
    // the curtains: once the box is open, the rail runs across the window and the curtains draw out from it
    const aw2 = Math.max(at(6), B.walls[0] + 1.9);
    MK.beam[0] = aw2 - 1.6; MK.beam[1] = aw2 - .7; MK.curtains[0] = aw2 - 1.0; MK.curtains[1] = aw2 + 1.2;
    MK.settle[0] = aw2 + 1.2; MK.settle[1] = aw2 + 1.7;
    // chapter titles follow the new order
    CHAPTERS.splice(0, CHAPTERS.length,
      [0, 'The walls'], [ac - 1.5, 'The ceiling'], [f0, 'Special delivery'], [B.lid[0] - .2, 'Unboxing'], [MK.beam[0], 'The curtains'],
      [MK.curtains[1] - .2, 'Every piece has its place'], [29.2, 'Coming together'], [32, 'Lighting'], [33.9, 'Lights on'], [35.4, 'Designed by Caza']);
    // each piece leaves the box once the curtains are going up, and lands when the camera reaches its spot
    let last = MK.curtains[0] - .1;
    ORDER.forEach((n, k) => {
      const p = pieces.find(o => o.n === n);
      const arrive = at(k + 7);                                                  // shots 7…: the pieces
      if (n === 'orchid') {                     // the orchid leaves the box once the coffee table is nearly down, and lands on it
        const ct = pieces.find(o => o.n === 'coffee-table');
        p.es = ct.es + ct.len * .6;
      } else p.es = Math.max(last + .45, arrive - p.len * .82);
      last = p.es;
    });
    B.out = [last + 1.0, last + 2.2];                                            // the box goes once the last piece is out
  };
  const shot = t => {
    const d = distAt(t - PATH[0]);
    let lo = 0, hi = SAMP.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SAMP[m][0] <= d) lo = m; else hi = m; }
    const A = SAMP[lo], Bq = SAMP[hi], u = Bq[0] > A[0] ? clamp((d - A[0]) / (Bq[0] - A[0])) : 0;
    const S = Math.exp(lerp(A[3], Bq[3], u));
    return [lerp(A[1], Bq[1], u), lerp(A[2], Bq[2], u), S];
  };
  const setPiece = (p, px, py, rot, sc, op) => {
    const tf = `translate3d(${f2(px)}px,${f2(py)}px,0) rotate(${f2(rot)}deg) scale(${sc.toFixed(4)})`;
    if (tf !== p.last) { p.el.style.transform = tf; p.last = tf; }
    p.el.style.opacity = f2(op);
  };

  /* ---------- per-frame render ---------- */
  const render = (t, now) => {
    renderBox(t);
    renderMakeover(t);

    // camera: the spline, blended into the follow-camera while the furniture is assembled
    const [cx0, cy0, z0, fit] = cam(t);
    const z = 1 + (z0 - 1) * L.zoomK;
    const S1 = lerp(L.cover, L.fitScale, clamp(fit)) * z;
    const hw = L.vw / 2 / S1, hh = L.vh / 2 / S1;
    const cx1 = hw * 2 >= W ? W / 2 : clamp(cx0, hw, W - hw);
    const cy1 = hh * 2 >= H ? H / 2 : clamp(cy0, hh, H - hh);
    const gz = E.smooth(range(t, ROOM_CAM[0], ROOM_CAM[1])) * (1 - E.smooth(range(t, ROOM_CAM[2], ROOM_CAM[3])));
    const [scx, scy, sS] = gz > 0 ? shot(t) : [0, 0, 1];
    // never zoom out past "cover": the room always fills the screen (no empty bands on tall phones)
    const S = Math.max(L.cover, Math.exp(lerp(Math.log(S1), Math.log(sS), gz)));
    const chw = L.vw / 2 / S, chh = L.vh / 2 / S;
    const cx = clamp(lerp(cx1, scx, gz), chw, W - chw), cy = clamp(lerp(cy1, scy, gz), chh, H - chh);
    const sk = range(t, B.shake[0], B.shake[1]);
    const shake = sk > 0 && sk < 1 ? Math.sin(sk * Math.PI * 6) * Math.pow(1 - sk, 2.5) * Math.min(9, L.vw * .007) : 0;
    // ACTION-MOVIE CAMERA (kept subtle): the frame banks a little into fast pans, and punches in on the box impact
    let roll = 0;
    if (gz > 0 && SAMP.length) {
      const a = shot(t - .12), b = shot(t + .12);
      const vx = (b[0] - a[0]) * S / .24;                                         // pan speed on screen (px per timeline second)
      roll = clamp(vx / L.vw * ROLL.k, -ROLL.max, ROLL.max) * gz;
    }
    const rr = Math.abs(roll) * Math.PI / 180;
    const over = Math.cos(rr) + Math.max(L.vw / L.vh, L.vh / L.vw) * Math.sin(rr);   // zoom just enough to hide the corners
    const pk = range(t, B.fall[1], B.fall[1] + PUNCH.len);
    const punch = pk > 0 && pk < 1 ? 1 + PUNCH.amt * Math.min(1, pk * 7) * Math.pow(1 - pk, 2) : 1;
    const Sx = S * over * punch;
    world.style.transform = `translate3d(${f2(L.vw / 2 + shake * .6)}px,${f2(L.vh / 2 + shake)}px,0) rotate(${roll.toFixed(3)}deg) scale(${Sx.toFixed(5)}) translate3d(${f2(-cx)}px,${f2(-cy)}px,0)`;

    const fin = E.inOut(range(t, FINAL[0], FINAL[1]));
    pieces.forEach(p => {
      // 1) rises straight up out of the opened box (small, as if from deep inside), 2) glides on a gentle arc to its
      // outline, growing to full size, 3) sets down softly — its contact shadow appears and its outline fades
      const ek = range(t, p.es, p.es + p.len);
      if (p.n === 'rug') {
        // the floor rug spreads out flat from under the opened box until it covers its outline — it never leaves the floor
        // spreads out flat from under the box in a soft oval (wide, as the floor is seen in perspective) until it is all down
        const sp = E.inOut(ek);
        const ox = f2((CUBE.x - p.x) / p.w * 100), oy = f2((CUBE.floor - 70 - p.y) / p.h * 100);
        const rx = f2(lerp(16, 130, sp)), ry = f2(lerp(28, 230, sp));
        const m = sp >= 1 ? 'none' : `radial-gradient(ellipse ${rx}% ${ry}% at ${ox}% ${oy}%,#000 91%,transparent 100%)`;
        if (m !== p.last) { p.el.style.webkitMaskImage = m; p.el.style.maskImage = m; p.last = m; p.el.style.transform = 'none'; }
        p.el.style.opacity = f2(range(ek, 0, .05));
        const mo = f2(1 - E.inOut(range(ek, .75, 1)));
        if (mo !== p.mo) { p.mo = mo; if (p.mk) p.mk.style.opacity = mo; }
        return;
      }
      const rise = E.smooth(clamp(ek / .32)), go = E.smooth(clamp((ek - .2) / .8));
      const sc = lerp(lerp(.05, .45, rise), 1, go);
      const ax = p.mx - p.cx, ay = RIM_Y - p.oy - rise * 240;   // base on the box floor, lifting straight up
      const arc = Math.sin(Math.PI * go) * 80 * (1 - go * .3);
      setPiece(p, lerp(ax, 0, go), lerp(ay, 0, go) - arc, p.spin * (1 - go), sc, range(t, p.es, p.es + .12));
      const land = E.inOut(range(ek, .65, 1));
      if (p.sh) p.sh.style.opacity = f2(.85 * land * (1 - fin));
      if (p.sh) p.sh.style.transform = `scale(${f2(lerp(1.5, 1, land))})`;
      const mo = f2(1 - E.inOut(range(ek, .8, 1)));
      if (mo !== p.mo) { p.mo = mo; if (p.mk) p.mk.style.opacity = mo; }
    });
    marksEl.style.opacity = f2(range(t, MARKS[0], MARKS[1]));
    marksEl.style.visibility = t > MARKS[0] && t < FINAL[1] ? 'visible' : 'hidden';

    finalImg.style.opacity = fin;
    if ((fin >= 1) !== world._fin) { world._fin = fin >= 1; world.classList.toggle('is-final', world._fin); }
    // ceiling work: the slats sweep in across the ceiling, then the hidden LED cove glows warm around the panel
    const rv = range(t, CEIL.reveal[0], CEIL.reveal[1]);
    ceil.style.visibility = rv > 0 ? 'visible' : 'hidden';
    if (rv > 0) {
      const re = E.inOut(rv);
      slats.style.clipPath = rv >= 1 ? 'none' : `inset(0 ${f2((1 - re) * 100)}% 0 0)`;
      slats.style.opacity = f2(E.out(clamp(rv * 3)));
      // the two side panels: walnut slats sweep out from the centre panel towards the walls
      const se = E.inOut(clamp(rv * 1.25 - .1));
      sides[0].style.clipPath = se >= 1 ? 'none' : `inset(0 0 0 ${f2((1 - se) * 100)}%)`;
      sides[1].style.clipPath = se >= 1 ? 'none' : `inset(0 ${f2((1 - se) * 100)}% 0 0)`;
      sides[0].style.opacity = sides[1].style.opacity = f2(E.out(clamp(se * 3)));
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

  /* ---------- scroll update (overlay) ---------- */
  /* ---------- cinematic pacing: scroll progress → timeline seconds ----------
     Scroll used to map evenly onto the 40 s timeline, so busy moments (the fall, the impact, the
     chandelier) rushed by while quiet holds dragged. Each beat now gets its own share of the scroll —
     [timeline second, scroll weight of the stretch that ENDS here] — and a smooth monotone curve joins
     them, so speed ramps gently between beats (no jumps), like speed-ramping in a film edit. */
  const BEATS = [
    [0,    0],
    [0.6,  0.7],   // opening hold on the title (bare room)
    [5.6,  5.3],   // the walnut wall, then the ceiling
    [7.9,  2.4],   // the box drops
    [9.0,  1.3],   // impact + rebound
    [10.4, 1.6],   // lid lifts, walls fold down
    [12.3, 2.1],   // the curtains go up
    [29.2, 17.0],  // the pieces come out of the box and land, one continuous camera move
    [31.8, 2.8],   // the finished photograph fades in
    [34.8, 3.4],   // chandelier lowers, lights flicker on
    [38.6, 4.0],   // logo reveal
    [40,   0.5],   // tiny hold, then the page moves straight on (no dead scroll)
  ];   // weights keep every stretch within ~±12% of the same speed, so nothing rushes or drags
  const timeWarp = (() => {
    const n = BEATS.length, U = [0], Tt = BEATS.map(b => b[0]);
    const tot = BEATS.reduce((s, b) => s + b[1], 0);
    for (let i = 1; i < n; i++) U.push(U[i - 1] + BEATS[i][1] / tot);
    U[n - 1] = 1;
    // Fritsch–Carlson monotone cubic: smooth (C1) and never runs backwards
    const d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((Tt[i + 1] - Tt[i]) / (U[i + 1] - U[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
    }
    return u => {
      u = clamp(u);
      let i = 0; while (i < n - 2 && u > U[i + 1]) i++;
      const hgt = U[i + 1] - U[i], s = (u - U[i]) / hgt, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * Tt[i] + (s3 - 2 * s2 + s) * hgt * m[i] + (-2 * s3 + 3 * s2) * Tt[i + 1] + (s3 - s2) * hgt * m[i + 1];
    };
  })();

  const update = p => {
    const t = Math.min(DURATION, Math.max(0, timeWarp(p)));
    if (t !== T) dirty = true;
    T = t;

    intro.style.opacity = 1 - range(t, .5, 1.8);
    intro.style.transform = `translate(-50%,-50%) translateY(${-range(t, .5, 1.8) * 40}px)`;
    hint.style.opacity = 1 - range(t, 0, .8);
    shadeEl.style.opacity = .9 * (1 - E.out(range(t, .4, 2.6))) + .66 * E.inOut(range(t, 35.2, 36.8));

    mark.style.opacity = range(t, 35.8, 37.0);
    mark.style.transform = `translateY(${(1 - E.out(range(t, 35.8, 37.2))) * -24}px) scale(${lerp(1.1, 1, E.out(range(t, 35.8, 37.2)))})`;
    const w = E.out(range(t, 36.5, 38.4));
    word.style.clipPath = `inset(0 0 ${(1 - w) * 100}% 0)`;
    word.style.transform = `translateY(${(1 - w) * 30}px)`;
    word.style.opacity = w > 0 ? 1 : 0;
    end.style.opacity = range(t, 38.3, 39.6);

    const hudOut = 1 - range(t, 34.8, 35.6);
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
  const GLIDE = .32;                        // blends the separate wheel steps into one steady motion (s): no speed pulses per notch
  const frame = nowMs => {
    const dt = lastNow ? Math.min(.1, (nowMs - lastNow) / 1000) : .016; lastNow = nowMs;
    if (!visible || document.hidden) { Ts = T; return; }
    const moving = Math.abs(T - Ts) > .0005;
    if (moving) { Ts += (T - Ts) * (1 - Math.exp(-dt / GLIDE)); if (Math.abs(T - Ts) <= .0005) Ts = T; }
    if (dirty || moving) { render(Ts, nowMs); dirty = false; }
  };

  // Skip intro: play the rest of the intro as a smooth, self-running glide (box opens, pieces land,
  // lights come on) and settle on the finished room with the Caza logo. Wheel/touch input is
  // paused during the glide so it can't stutter; afterwards the visitor scrolls on when ready.
  skip.addEventListener('click', () => {
    const S = window.CazaScroll;
    if (!S) return;
    const from = S.progressOf ? S.progressOf('hero') : 0;
    const left = Math.max(0, 0.995 - from);                 // share of the intro still to play
    const duration = Math.max(2.5, Math.min(9, left * 9));  // about 9s from the very start, shorter if already partway
    const easeSine = t => -(Math.cos(Math.PI * t) - 1) / 2; // gentle start and landing, even pace in between
    skip.style.pointerEvents = 'none';
    S.toProgress('hero', 0.995, true, { duration, easing: easeSine, lock: true });
  });
  layout();
  render(0, 0);
  // re-frame whenever the hero box really changes size (rotation, window resize) — not on every scroll
  if ('ResizeObserver' in window) {
    let rw = root.clientWidth, rh = root.clientHeight, rq = 0;
    new ResizeObserver(() => {
      if (root.clientWidth === rw && root.clientHeight === rh) return;
      rw = root.clientWidth; rh = root.clientHeight;
      cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { layout(); render(Ts, performance.now()); });
    }).observe(root);
  }

  const first = q('.hr__room');
  const ready = new Promise(res => { if (first.complete && first.naturalWidth) res(); else { first.addEventListener('load', res, { once: true }); first.addEventListener('error', res, { once: true }); } });
  ready.then(async () => {
    const extra = ['metal.webp', 'wood-slats.webp', 'room-final.webp?v=3'].map(n => { const i = new Image(); i.src = DIR + n; return i; });
    for (const img of [...root.querySelectorAll('img')].concat(extra)) { try { await img.decode(); } catch (_) { /* ignore */ } }
  });

  window.CazaHero = { update, layout, frame, ready, snap: () => { Ts = T; dirty = true; }, assets: ['assets/img/logo-mark.png', 'assets/img/logo-text.png'] };
})();

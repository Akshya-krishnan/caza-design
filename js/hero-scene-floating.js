/* =========================================================
   CAZA DESIGN — Hero: 52-second scroll-driven living room
   Built from real photographic layers (assets/hero/):
   a cardboard box drops into the empty room, lands in a puff of
   dust, shakes, bursts open and the furniture flies out of it; each furniture cut-out floats
   in mid-air and settles into its exact place, the camera
   pans / zooms between corners, then the finished photo
   (with its real shadows, orchid and books) fades in and the
   brand appears.

   Plain DOM + CSS transforms (GPU-composited) — no WebGL.
   Timeline is in "seconds" (0–52: 0–12 unboxing, 12–52 the room)
   mapped to hero scroll progress.
   Scroll length is set on the section in index.html: --h:3380vh.
   (The earlier three.js version is kept in js/hero-scene-3d.js.)
   ========================================================= */
(() => {
  'use strict';
  const DURATION = 52;
  const OFF = 12;                           // the unboxing intro; the room runs on "room time" m = t - OFF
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
  const DIR = 'assets/hero/';

  /* ---------- pieces: [file, x, y, w, h, t0, t1, dx, dy, scale, rot°, tiltX°, shadow] ----------
     x/y/w/h are the cut-out's exact place in the 2720×1530 photo; dx/dy/scale/rot describe where
     it hovers before it lands. The floating layout is a calm "exploded view" of the finished room:
     every floor piece hovers the same height above its own spot, the rug floats just under them,
     wall pieces ease slightly off the wall. Order = paint order (back to front). t0/t1 in room time. */
  const LIFT = 220;
  const PIECES = [
    ['rug',          568, 1081, 1626, 407,  4.0,  7.4,    0, -150, 1.0,   0,  -16, 0],
    ['wall-art',    2168,  218,  412, 855, 23.2, 26.2,    0,  -50, 1.04,  0,    0, 0],
    ['tv-unit',       84,  948,  621, 345, 13.6, 16.8,    0, -120, 1.03,  0,    0, 0],
    ['tv',           214,  559,  347, 432, 14.8, 18.0,    0,  -70, 1.04,  0,    0, 0],
    ['plant-1',      563,  585,  349, 566, 16.2, 19.4,    0, -LIFT, 1.03, -1.5, 0, 1],
    ['floor-lamp',  1468,  502,  490, 678, 26.6, 29.8,    0, -LIFT, 1.03, 1,    0, 1],   // stands behind the plant and the sofa (as in the photo)
    ['plant-2',     1899,  759,  282, 425, 25.4, 28.6,    0, -LIFT, 1.03, 1.5,  0, 1],
    ['side-table',  1323,  950,  242, 234,  5.0,  8.4,    0, -LIFT, 1.03, 1.5,  0, 1],
    ['armchair',     936,  875,  333, 315,  6.2,  9.6,    0, -LIFT, 1.04, -1.5, 0, 1],
    ['sofa',        1533,  913,  503, 479, 24.2, 27.4,    0, -LIFT, 1.04, 1,    0, 1],
    ['coffee-table',1075, 1052,  392, 289,  7.4, 10.8,    0, -LIFT, 1.04, -1,   0, 1],
  ];
  /* ceiling chandelier (room time): lowers from the ceiling on its cables while the camera pulls back,
     then switches on — warm glow — in the full-look view. Cut-out is 640×963. */
  const CHAND = { x: 1048, w: 384, h: 578, drop: [32.8, 34.6], on: [34.7, 35.5], glowX: 1240, glowY: 420 };   // drawn at 60 %, hanging high
  /* ceiling work (room time): a recessed walnut-slat panel with a hidden warm LED cove, fitted to the photo's
     ceiling in true perspective. The ceiling plane: u = left→right wall, v = back wall (0) → image top (1). */
  /* makeover (absolute time): the room starts bare — plain white walls, no curtains (room-bare). As the furniture
     comes out of the box, the walnut slat wall spreads from the back corner, the curtain rail appears and the
     curtains draw in from the sides; then the full room-empty photo settles in (seamless). */
  const MK = {
    wall: [8.6, 10.8], beam: [10.0, 10.6], curtains: [10.4, 12.2], settle: [12.2, 12.9],
    // left wall in photo px: ceiling edge (200,0)→(664,300), back corner x=664, floor edge (664,1102)→(0,1434)
    wallTop: x => (x <= 200 ? 0 : (x - 200) * 300 / 464), wallBot: x => 1434 - x * 332 / 664,
    back: [664, 2062], beamY: [288, 338], curtY: [300, 1106], curtL: 1046, curtR: 1678,
  };
  const CEIL = {
    quad: [[644, 300], [2070, 300], [2520, 0], [200, 0]],   // (u,v) = (0,0) (1,0) (1,1) (0,1) in photo pixels
    panel: [.28, .72, .1, 1.45],                            // u0 u1 v0 v1 of the slat panel (between the track lights)
    cove: .025,                                             // LED gap around the panel (in u/v)
    reveal: [31.3, 33.0],                                   // slats sweep in
    led: [32.9, 33.7],                                      // LED cove switches on
  };
  const SETTLED = 29.9;                     // every piece is home
  const FINAL = [30.8, 32.8];               // crossfade to the finished photograph

  /* ---------- camera keys: [t, centreX, centreY, zoom, fit] (image px; zoom 1 = fill the screen) ---------- */
  const BOX_KEYS = [
    [0,    1360,  800, 1.0,  .4],   // empty room, the box is about to drop
    [2.6,  1360,  940, 1.1,  .4],   // follow the fall
    [4.4,  1360,  990, 1.22, .35],  // close on the box as it opens
    [7.6,  1360,  900, 1.1,  .3],   // furniture rises out
    [10.6, 1360,  850, 1.05, .2],   // open up the view as the last pieces come out
  ];
  const ROOM_KEYS = [
    [0,    1360,  820, 1.04, 0],   // wide: everything floating
    [2.6,  1360,  800, 1.1,  0],
    [4.8,  1220, 1010, 1.5,  0],   // zoom into the reading corner
    [7.6,  1120, 1030, 1.95, 0],   // push in on the armchair
    [10.2, 1250, 1080, 1.6,  0],
    [12.6, 1360,  820, 1.08, 0],   // step back — wide
    [15,    520,  860, 1.6,  0],   // media wall
    [17.8,  420,  780, 2.0,  0],   // push in on the TV
    [20.4,  600,  880, 1.5,  0],
    [22.6, 1360,  820, 1.1,  0],   // step back — wide
    [25,   1950,  860, 1.55, 0],   // the lounge
    [27.6, 1820, 1010, 1.9,  0],   // push in on the sofa
    [29.8, 1270, 1150, 2.3,  0],   // close-up: coffee table, the orchid appears
    [31.2, 1290, 1100, 2.05, 0],
    [32.9, 1360,  430, 1.3,  .3],   // look up: the ceiling work appears, the chandelier comes down
    [34.7, 1360,  640, 1.1,  .8],
    [35.6, 1360,  765, 1.0,  1],   // the full look — straight, whole room
    [40,   1360,  765, 1.0,  1],
  ];
  const KEYS = BOX_KEYS.concat(ROOM_KEYS.map(([t, ...r]) => [t + OFF, ...r]));

  const CHAPTERS = [[0, 'Special delivery'], [3.8, 'Unboxing']].concat([
    [0, 'Parts in motion'], [4.6, 'The reading corner'], [12, 'Stepping back'], [14.6, 'The media wall'],
    [22, 'Stepping back'], [24.6, 'The lounge'], [29.4, 'Finishing details'], [31, 'The ceiling'], [32.8, 'Lighting'], [34.7, 'Lights on'], [36.2, 'Designed by Caza'],
  ].map(([t, n]) => [t + OFF, n]));

  /* ---------- the box (absolute time t): a real 3D black-metal box built in CSS ---------- */
  // x/floor = where it stands in the photo; w/h/d = size in photo pixels; eyeY = the photo's eye level (horizon),
  // so the box is seen from the same height as the room; yaw turns it slightly to show a side.
  const CUBE = { x: 1360, floor: 1325, w: 400, h: 280, d: 300, yaw: -22, persp: 2600, eyeY: 720 };
  const WALL_YAW = [0, 90, 180, -90];                       // front, right, back, left
  const WALL_W = [CUBE.w, CUBE.d, CUBE.w, CUBE.d];
  const WALL_OFF = [CUBE.d / 2, CUBE.w / 2, CUBE.d / 2, CUBE.w / 2];
  const WALL_DELAY = [0, .12, .24, .12];                    // front first, sides, then back
  const DS = .5;                                            // dust size
  const B = {
    fall: [.6, 2.9],        // real gravity: keeps speeding up until it hits the floor at 2.9
    hop: [3.0, 3.36],       // one small rebound off the floor
    shake: [2.9, 3.5],      // camera nudge on impact
    dust: [2.9, 5.4],       // dust bursts out at the moment of impact, never before
    lid: [4.0, 4.7],        // the lid lifts off…
    walls: [4.3, .7],       // …then all four walls fold down flat (start, duration each)
    out: [9.4, 10.4],       // the opened box fades once the furniture is out
  };
  const EMERGE = 4.8, EMERGE_GAP = .26, EMERGE_LEN = 2.4;   // pieces rise from the opened box one after another
  const BOX = { rimY: CUBE.floor - 40 };                    // pieces start on the box floor

  /* ---------- markup ---------- */
  const pieceHTML = PIECES.map(([n, x, y, w, h, , , , , , , , sh]) =>
    (sh ? `<i class="hr__shadow" data-s="${n}" style="left:${x + w * .08}px;top:${y + h - Math.max(26, w * .07)}px;width:${w * .84}px;height:${Math.max(40, w * .14)}px"></i>` : '') +
    `<img class="hr__piece" data-p="${n}" src="${DIR}${n}.webp" alt="" draggable="false" decoding="async" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`
  ).join('');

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
  <div class="h2__end" aria-hidden="true"><span>Scroll to explore</span><i></i></div>`;

  const q = s => root.querySelector(s);
  const scene = q('.hr__scene'), cube = q('.hr__cube'), lid = q('.hr__lid'), fshadow = q('.hr__fshadow'), dust = q('.hr__dust');
  const walls = [...root.querySelectorAll('.hr__wall')];
  const mk = {}; root.querySelectorAll('[data-mk]').forEach(el => { mk[el.dataset.mk] = el; });
  const ceil = q('.hr__ceil'), cove = q('.hr__cove'), slats = q('.hr__slats'), night = q('.hr__night');
  const chand = q('.hr__chand'), chandOn = q('.hr__chand-on'), glow = q('.hr__glow');
  const world = q('.hr__world'), finalImg = q('.hr__final'), light = q('.hr__light'), shadeEl = q('.h3__shade');
  const mark = q('.h2__mark'), word = q('.h2__word'), logo = q('.h2__logo');
  const intro = q('.h2__intro'), hint = q('.h2__hint'), hud = q('.h2__hud'), tc = q('.h2__tc'), ch = q('.h2__ch');
  const bar = q('.h2__bar span'), skip = q('.h2__skip'), end = q('.h2__end');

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
  // place an element of size w×h so its corners land on ceiling rectangle u0..u1 × v0..v1 (top edge = nearest the camera)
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

  const pieces = PIECES.map(([n, x, y, w, h, t0, t1, dx, dy, s, r, tilt], i) => ({
    el: q(`[data-p="${n}"]`), sh: q(`[data-s="${n}"]`),
    cx: x + w / 2, cy: y + h / 2, t0, t1, dx, dy, s, r, tilt, ph: (x + w / 2) / 520, last: '',
    es: EMERGE + [5, 9, 3, 7, 1, 8, 0, 4, 10, 2, 6][i] * EMERGE_GAP,   // mixed order out of the box
    spin: (i % 2 ? 1 : -1) * (6 + (i * 5) % 8),
    oy: y + h * .85,                                     // transform-origin point (50% 85%): it starts on the box floor
    mx: CUBE.x + ((i * 37) % 5 - 2) * 34,                // spread slightly across the opened box
  }));

  /* ---------- camera: time-aware Hermite spline through the keys (no stops between keys) ---------- */
  const N = KEYS.length, DIMS = 4;
  const val = (k, d) => (d === 3 ? Math.log(k[d]) : k[d]);   // zoom is interpolated in log space
  const tan = KEYS.map((k, i) => {
    const m = [];
    for (let d = 1; d <= DIMS; d++) {
      if (i === 0 || i === N - 1) { m.push(0); continue; }
      const a = KEYS[i - 1], b = KEYS[i + 1];
      m.push((val(b, d) - val(a, d)) / (b[0] - a[0]) * .85);
    }
    return m;
  });
  const cam = t => {
    let i = 0;
    while (i < N - 2 && t > KEYS[i + 1][0]) i++;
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
  let T = 0, dirty = true, visible = true, lastCh = -1;
  const L = {};
  const layout = () => {
    const vw = innerWidth, vh = innerHeight;
    L.vw = vw; L.vh = vh;
    L.cover = Math.max(vw / W, vh / H);
    L.contain = Math.min(vw / W, vh / H);
    L.portrait = vw / vh < 1;
    // the finished room on tall screens: show (nearly) the whole width
    L.fitScale = L.portrait ? Math.min(L.cover, L.contain * 1.25) : L.cover;
    L.zoomK = L.portrait ? .6 : 1;           // gentler zooms on phones (cover already crops a lot)
    L.lw = Math.min(320, vw * .58);              // end logo size
    L.top = vh / 2 - L.lw * (466 / 584) / 2;
    logo.style.width = L.lw + 'px';
    logo.style.top = L.top + 'px';
    dirty = true;
  };

  /* ---------- the box: drop → land (squash, rebound, dust) → lid lifts → four walls fold down flat ---------- */
  let boxGone = false;
  const hideBox = v => { scene.style.visibility = dust.style.visibility = v; };
  const renderBox = t => {
    if (t >= B.out[1]) { if (!boxGone) { hideBox('hidden'); boxGone = true; } return; }
    if (boxGone) { hideBox(''); boxGone = false; }

    const u = range(t, B.fall[0], B.fall[1]);
    // falls like a heavy object: accelerates all the way down, squashes on impact, then one small rebound
    const fall = u * u;
    let y = -1500 * (1 - fall);
    const hp = range(t, B.hop[0], B.hop[1]);
    y -= Math.sin(Math.PI * hp) * 14 * (hp < 1 ? 1 : 0);
    const sq = range(t, B.fall[1], B.fall[1] + .14);
    const squash = Math.sin(Math.PI * sq) * .04 * (sq < 1 ? 1 : 0);
    cube.style.transform = `translate3d(0,${f2(y)}px,0) scale3d(${f2(1 + squash)},${f2(1 - squash)},${f2(1 + squash)})`;

    // the lid lifts straight up, tilts and fades away
    const lk = E.inOut(range(t, B.lid[0], B.lid[1]));
    lid.style.transform = `translate3d(0,${f2(-CUBE.h - lk * 220)}px,0) rotateX(${f2(90 + lk * 14)}deg) rotateZ(${f2(lk * 6)}deg)`;
    lid.style.opacity = f2(1 - E.inOut(range(t, B.lid[0] + .25, B.lid[1])));

    // the four walls fold outward on their bottom hinges and land flat on the floor (with a small settle)
    walls.forEach((w, i) => {
      const k = range(t, B.walls[0] + WALL_DELAY[i], B.walls[0] + WALL_DELAY[i] + B.walls[1]);
      const fallA = k < .82 ? Math.pow(k / .82, 2) * 90 : 90 - Math.sin(Math.PI * (k - .82) / .18) * 5;   // gravity, then a tiny bounce
      w.style.transform = `rotateY(${WALL_YAW[i]}deg) translateZ(${WALL_OFF[i]}px) rotateX(${f2(-fallA)}deg)`;
    });

    // fade the opened box once the furniture is out
    const out = E.inOut(range(t, B.out[0], B.out[1]));
    scene.style.opacity = f2(1 - out);

    // floor shadow: grows and darkens as the box comes down; tight contact once it lands
    const landed = range(t, B.fall[1] - .015, B.fall[1] + .04);
    fshadow.style.opacity = f2((.5 * fall * fall + .45 * landed) * (1 - .6 * Math.sin(Math.PI * hp) * (hp < 1 ? 1 : 0)) * (1 - E.inOut(range(t, B.walls[0], B.walls[0] + 1))));
    fshadow.style.transform = `translate3d(0,1px,0) rotateX(90deg) scale(${f2(lerp(1.6, 1, fall))})`;

    // dust bursts out from under the base at the moment of impact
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
    // walnut wall: spreads from the back corner toward the camera
    const w = E.inOut(range(t, MK.wall[0], MK.wall[1])), X = 664 * (1 - w) - 2;
    mk.wall.style.clipPath = w <= 0 ? 'polygon(0 0,0 0,0 0)' :
      `polygon(${f2(X)}px ${f2(MK.wallTop(X))}px,${X < 200 ? '200px 0px,' : ''}666px 299px,666px 1104px,${f2(X)}px ${f2(MK.wallBot(X) + 2)}px)`;
    // curtain rail / beam: draws across the top of the window wall
    const b = E.inOut(range(t, MK.beam[0], MK.beam[1]));
    mk.beam.style.clipPath = rect(MK.back[0] - 2, MK.beamY[0], f2(lerp(MK.back[0], MK.back[1], b)), MK.beamY[1]);
    // curtains: draw in from both sides toward the window
    const c = E.inOut(range(t, MK.curtains[0], MK.curtains[1]));
    mk.curtL.style.clipPath = rect(MK.back[0] - 2, MK.curtY[0], f2(lerp(MK.back[0], MK.curtL, c)), MK.curtY[1]);
    mk.curtR.style.clipPath = rect(f2(lerp(MK.back[1], MK.curtR, c)), MK.curtY[0], MK.back[1] + 2, MK.curtY[1]);
    // then the full photo settles in, so there are no seams
    mk.full.style.opacity = f2(E.inOut(range(t, MK.settle[0], MK.settle[1])));
  };

  /* ---------- per-frame render ---------- */
  const f2 = v => Math.round(v * 100) / 100;
  const render = (T_abs, now) => {
    const t = T_abs - OFF;                  // room time (the original 40 s timeline)
    renderBox(T_abs);
    renderMakeover(T_abs);
    const [cx0, cy0, z0, fit] = cam(T_abs);
    const z = 1 + (z0 - 1) * L.zoomK;
    const S = lerp(L.cover, L.fitScale, clamp(fit)) * z;
    // keep the view inside the photo (centre the photo if it is smaller than the screen)
    const hw = L.vw / 2 / S, hh = L.vh / 2 / S;
    const cx = hw * 2 >= W ? W / 2 : clamp(cx0, hw, W - hw);
    const cy = hh * 2 >= H ? H / 2 : clamp(cy0, hh, H - hh);
    // impact: a short, decaying camera shake when the box hits the floor
    const sk = range(T_abs, B.shake[0], B.shake[1]);
    const shake = sk > 0 && sk < 1 ? Math.sin(sk * Math.PI * 6) * Math.pow(1 - sk, 2.5) * Math.min(9, L.vw * .007) : 0;
    world.style.transform = `translate3d(${f2(L.vw / 2 - cx * S + shake * .6)}px,${f2(L.vh / 2 - cy * S + shake)}px,0) scale(${S.toFixed(5)})`;

    const fin = E.inOut(range(t, FINAL[0], FINAL[1]));
    pieces.forEach(p => {
      // slow, glide-in landing: no bounce. x arrives a little before y, so each piece drifts down on a soft arc
      const k = range(t, p.t0, p.t1), e = E.smooth(k), inv = 1 - e, fl = inv;
      const invX = 1 - E.smooth(clamp(k * 1.12));
      // floating: slow, gentle bob + sway; nearer to camera (scale) + a touch of parallax against the camera
      const bob = Math.sin(now * .7 - p.ph) * 9 * fl;                 // a slow wave travelling across the room
      const sway = Math.sin(now * .45 - p.ph) * .6 * fl;
      let px = p.dx * invX + (p.cx - cx) * .02 * fl;
      let py = p.dy * inv + (p.cy - cy) * .015 * fl + bob;
      let sc = lerp(1, p.s, inv), rot = p.r * inv + sway;
      // out of the box: each piece starts tiny INSIDE the opening (its base on the rim), rises straight up
      // out of the box, then glides across to its floating spot, growing to full size on the way
      const ek = range(T_abs, p.es, p.es + EMERGE_LEN), em = E.smooth(ek), emIn = 1 - em;
      const appear = clamp(range(T_abs, p.es, p.es + .15));
      if (emIn > 0) {
        const sx0 = p.mx - p.cx, sy0 = BOX.rimY - p.oy;            // translation that puts the piece's base on the rim
        const rise = E.smooth(clamp(ek / .4));                     // 1) straight up out of the box
        const go = E.smooth(clamp((ek - .28) / .72));              // 2) then across to its floating spot
        px = lerp(sx0, px, go);
        py = lerp(sy0 - rise * 200, py, go);
        sc = lerp(.05, sc, E.smooth(clamp(ek / .85)));
        rot += p.spin * (1 - go);
      }
      const tilt = p.tilt * inv;
      const tf = `translate3d(${f2(px)}px,${f2(py)}px,0)${tilt ? ` perspective(1600px) rotateX(${f2(tilt)}deg)` : ''} rotate(${f2(rot)}deg) scale(${sc.toFixed(4)})`;
      if (tf !== p.last) { p.el.style.transform = tf; p.last = tf; }
      p.el.style.opacity = appear;
      if (p.sh) {
        // contact shadow stays on the floor and tightens as the piece lands; the photo's own shadows take over at the end
        p.sh.style.opacity = f2(em * (.18 + .72 * E.inOut(k)) * (1 - fin));
        p.sh.style.transform = `translate3d(${f2((p.cx - cx) * .07 * fl * .3)}px,0,0) scale(${f2(lerp(1, 1.55, inv))},${f2(lerp(1, 1.3, inv))})`;
      }
    });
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
      night.style.opacity = f2(E.inOut(clamp(on)));   // the room dims so the light becomes the focus
    } else { chandOn.style.opacity = 0; glow.style.opacity = 0; night.style.opacity = 0; }
    // a soft sweep of daylight across the room while the finished photo arrives
    const sw = range(t, FINAL[0] - .4, FINAL[1] + .8);
    light.style.opacity = f2(Math.sin(Math.PI * sw) * .55);
    light.style.transform = `translate3d(${f2(lerp(-600, 600, sw))}px,0,0)`;
  };

  /* ---------- scroll update (overlay) ---------- */
  const update = p => {
    const t = clamp(p) * DURATION;
    if (t !== T) dirty = true;
    T = t;

    const m = t - OFF;                      // room time

    intro.style.opacity = 1 - range(t, .5, 1.8);
    intro.style.transform = `translate(-50%,-50%) translateY(${-range(t, .5, 1.8) * 40}px)`;
    hint.style.opacity = 1 - range(t, 0, .8);
    shadeEl.style.opacity = .78 * (1 - E.out(range(t, .4, 2.6))) + .66 * E.inOut(range(m, 36, 37.6));

    mark.style.opacity = range(m, 36.6, 37.8);
    mark.style.transform = `translateY(${(1 - E.out(range(m, 36.6, 38))) * -24}px) scale(${lerp(1.1, 1, E.out(range(m, 36.6, 38)))})`;
    const w = E.out(range(m, 37.3, 39.2));
    word.style.clipPath = `inset(0 0 ${(1 - w) * 100}% 0)`;
    word.style.transform = `translateY(${(1 - w) * 30}px)`;
    word.style.opacity = w > 0 ? 1 : 0;
    end.style.opacity = range(m, 39.1, 40);

    const hudOut = 1 - range(m, 35.6, 36.4);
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

  // called once per frame from main.js's loop, after scroll + progress are updated: one loop, no lag
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  // the scene follows the scroll through a short time-based glide, so uneven wheel / trackpad input
  // never reaches the furniture as jerks (frame-rate independent)
  let Ts = 0, lastNow = 0;
  const GLIDE = .22;                       // seconds — higher = floatier
  const frame = nowMs => {
    const dt = lastNow ? Math.min(.1, (nowMs - lastNow) / 1000) : .016; lastNow = nowMs;
    if (!visible || document.hidden) { Ts = T; return; }
    const moving = Math.abs(T - Ts) > .0005;
    if (moving) { Ts += (T - Ts) * (1 - Math.exp(-dt / GLIDE)); if (Math.abs(T - Ts) <= .0005) Ts = T; }
    // keep animating while pieces float (they bob) or the glide is catching up, otherwise only when the scroll moved
    if (dirty || moving || Ts < SETTLED + OFF) { render(Ts, nowMs / 1000); dirty = false; }
  };

  skip.addEventListener('click', () => {
    const next = document.getElementById('imagine');
    if (!next) return;
    const y = next.getBoundingClientRect().top + scrollY;
    if (window.CazaScroll) window.CazaScroll.goTo(y); else scrollTo({ top: y, behavior: 'smooth' });
  });
  layout();
  render(0, 0);

  window.CazaHero = { update, layout, frame, assets: ['assets/img/logo-mark.png', 'assets/img/logo-text.png'] };
})();

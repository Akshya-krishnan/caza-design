/* =========================================================
   CAZA DESIGN — Hero: 40-second scroll-built room
   An empty room draws itself, furniture flies in and settles,
   evening falls, the camera pulls back and the room becomes
   the doorway of the Caza mark → full brand reveal.

   Timeline is in "seconds" (0–40) mapped to hero scroll progress.
   Scroll length is set on the section: style="--h:2000vh".
   ========================================================= */
(() => {
  'use strict';
  const DURATION = 40;
  const root = document.getElementById('heroScene');
  if (!root) return;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    bounce: t => {
      const n = 7.5625, d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75;
      if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375;
      return n * (t -= 2.625 / d) * t + .984375;
    },
  };

  /* ---------- floor boards in one-point perspective (VP = back-wall centre) ---------- */
  let boards = '';
  for (let x = 450; x <= 1150; x += 50) {
    const xb = 800 + (x - 800) * (300 / 225);
    boards += `<path d="M${x} 600 L${xb.toFixed(1)} 900"/>`;
  }

  /* ---------- markup ---------- */
  root.innerHTML = `
  <div class="h2__scene">
    <svg class="h2__svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="gWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ece5d9"/><stop offset="1" stop-color="#ddd3c4"/></linearGradient>
        <linearGradient id="gSideL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9bdab"/><stop offset="1" stop-color="#dcd2c3"/></linearGradient>
        <linearGradient id="gSideR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#c9bdab"/><stop offset="1" stop-color="#dcd2c3"/></linearGradient>
        <linearGradient id="gCeil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2dbcf"/><stop offset="1" stop-color="#f1ece3"/></linearGradient>
        <linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5835f"/><stop offset="1" stop-color="#6f533b"/></linearGradient>
        <linearGradient id="gGlass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f2e6"/><stop offset="1" stop-color="#dfe8e2"/></linearGradient>
        <linearGradient id="gDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18243a"/><stop offset="1" stop-color="#4b4658"/></linearGradient>
        <linearGradient id="gBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0" stop-opacity=".6"/><stop offset="1" stop-color="#fffaf0" stop-opacity="0"/></linearGradient>
        <linearGradient id="gWalnut" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8e6a4b"/><stop offset="1" stop-color="#5b412d"/></linearGradient>
        <radialGradient id="gGlow"><stop offset="0" stop-color="#ffd596" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb867" stop-opacity=".35"/><stop offset="1" stop-color="#ff9a40" stop-opacity="0"/></radialGradient>
        <radialGradient id="gShadow"><stop offset="0" stop-color="#1e140a" stop-opacity=".55"/><stop offset="1" stop-color="#1e140a" stop-opacity="0"/></radialGradient>
      </defs>

      <!-- room surfaces -->
      <g class="h2-fills">
        <polygon points="0,0 1600,0 1180,150 420,150" fill="url(#gCeil)"/>
        <polygon points="0,0 420,150 420,600 0,900" fill="url(#gSideL)"/>
        <polygon points="1600,0 1180,150 1180,600 1600,900" fill="url(#gSideR)"/>
        <rect x="420" y="150" width="760" height="450" fill="url(#gWall)"/>
        <polygon points="420,600 1180,600 1600,900 0,900" fill="url(#gFloor)"/>
        <g stroke="#3c2a1b" stroke-opacity=".22" stroke-width="1.4">${boards}</g>
        <rect x="420" y="586" width="760" height="14" fill="#d3c8b7"/>
        <!-- window -->
        <rect x="450" y="190" width="130" height="350" fill="#2b2622"/>
        <rect x="456" y="196" width="118" height="338" fill="url(#gGlass)"/>
        <g fill="#a9b597" opacity=".7"><rect x="468" y="300" width="5" height="234"/><rect x="530" y="270" width="6" height="264"/><rect x="556" y="320" width="4" height="214"/></g>
        <g fill="#b9c4a5" opacity=".8"><ellipse cx="470" cy="290" rx="26" ry="40"/><ellipse cx="534" cy="262" rx="32" ry="46"/><ellipse cx="560" cy="318" rx="20" ry="30"/></g>
        <rect class="h2-dusk" x="456" y="196" width="118" height="338" fill="url(#gDusk)" opacity="0"/>
        <rect x="513" y="196" width="4" height="338" fill="#2b2622"/>
        <rect x="456" y="360" width="118" height="4" fill="#2b2622"/>
        <polygon class="h2-beam" points="456,600 574,600 880,900 560,900" fill="url(#gBeam)" opacity="0"/>
      </g>

      <!-- construction lines (draw first) -->
      <g class="h2-shell" fill="none" stroke="#ece5d9" stroke-width="1.6" stroke-linecap="round">
        <path d="M420 150 H1180 V600 H420 Z"/>
        <path d="M420 150 L0 0"/><path d="M1180 150 L1600 0"/>
        <path d="M420 600 L0 900"/><path d="M1180 600 L1600 900"/>
        <path d="M450 190 H580 V540 H450 Z"/><path d="M515 190 V540"/><path d="M450 362 H580"/>
        <path d="M420 586 H1180"/>
        ${boards}
      </g>

      <!-- art on the wall -->
      <g data-piece="art">
        <rect x="700" y="248" width="200" height="190" fill="#2b2622"/>
        <rect x="710" y="258" width="180" height="170" fill="#f3eee6"/>
        <rect x="726" y="274" width="148" height="138" fill="#e6dccb"/>
        <circle cx="772" cy="330" r="34" fill="#c07a4f"/>
        <rect x="822" y="290" width="34" height="62" fill="#d6a84c"/>
        <path d="M726 384 Q770 342 812 372 T874 352 V412 H726 Z" fill="#3f4630"/>
      </g>

      <!-- rug -->
      <g data-piece="rug">
        <polygon points="540,628 1060,628 1170,762 430,762" fill="#d9cdb9"/>
        <polygon points="556,636 1044,636 1146,754 454,754" fill="none" stroke="#b8a78c" stroke-width="2"/>
        <polygon points="574,644 1026,644 1120,746 480,746" fill="none" stroke="#b8a78c" stroke-width="1" stroke-dasharray="6 6"/>
      </g>

      <!-- contact shadows (fade in as each piece lands) -->
      <g class="h2-shadows">
        <ellipse data-shadow="sofa"  cx="800"  cy="652" rx="240" ry="17" fill="url(#gShadow)"/>
        <ellipse data-shadow="arm"   cx="1110" cy="726" rx="95"  ry="12" fill="url(#gShadow)"/>
        <ellipse data-shadow="table" cx="800"  cy="772" rx="165" ry="19" fill="url(#gShadow)"/>
        <ellipse data-shadow="lamp"  cx="1060" cy="645" rx="42"  ry="7"  fill="url(#gShadow)"/>
        <ellipse data-shadow="plant" cx="472"  cy="667" rx="40"  ry="7"  fill="url(#gShadow)"/>
        <ellipse data-shadow="side"  cx="548"  cy="653" rx="30"  ry="6"  fill="url(#gShadow)"/>
      </g>

      <!-- plant -->
      <g data-piece="plant">
        <g stroke="#4a5636" stroke-width="2" fill="none"><path d="M472 612 Q466 580 452 560"/><path d="M472 612 Q478 578 492 552"/><path d="M472 612 V530"/></g>
        <ellipse cx="452" cy="560" rx="12" ry="36" fill="#55643f" transform="rotate(-25 452 560)"/>
        <ellipse cx="492" cy="552" rx="12" ry="40" fill="#55643f" transform="rotate(22 492 552)"/>
        <ellipse cx="472" cy="528" rx="13" ry="46" fill="#4d5a38"/>
        <ellipse cx="440" cy="592" rx="10" ry="28" fill="#6f7d50" transform="rotate(-58 440 592)"/>
        <ellipse cx="506" cy="588" rx="10" ry="28" fill="#6f7d50" transform="rotate(58 506 588)"/>
        <path d="M444 612 H500 L493 666 H451 Z" fill="#e8e1d4"/>
        <path d="M444 612 H500 L499 620 H445 Z" fill="#d6cebf"/>
      </g>

      <!-- side table -->
      <g data-piece="side">
        <rect x="545" y="600" width="6" height="50" fill="#5e4430"/>
        <ellipse cx="548" cy="651" rx="16" ry="4" fill="#5e4430"/>
        <ellipse cx="548" cy="600" rx="27" ry="6" fill="url(#gWalnut)"/>
        <circle cx="548" cy="584" r="12" fill="#b8925a"/>
        <circle cx="544" cy="580" r="4" fill="#e9cf9d" opacity=".7"/>
      </g>

      <!-- arc floor lamp -->
      <g data-piece="lamp">
        <ellipse cx="1060" cy="642" rx="26" ry="7" fill="#2b2622"/>
        <path d="M1060 640 V345 Q1060 292 1012 288 Q972 286 952 312" stroke="#b8925a" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M918 338 Q952 290 986 338 Z" fill="#2b2622"/>
        <ellipse class="h2-bulb" cx="952" cy="338" rx="28" ry="4" fill="#f3d9a8" opacity=".6"/>
      </g>

      <!-- sofa -->
      <g data-piece="sofa">
        <rect x="612" y="640" width="8" height="14" fill="#b8925a"/><rect x="980" y="640" width="8" height="14" fill="#b8925a"/>
        <rect x="595" y="585" width="410" height="60" rx="12" fill="#cbbfae"/>
        <rect x="605" y="505" width="390" height="98" rx="28" fill="#ddd3c4"/>
        <rect x="640" y="572" width="160" height="38" rx="12" fill="#e8e0d3"/>
        <rect x="800" y="572" width="160" height="38" rx="12" fill="#e3dacb"/>
        <rect x="585" y="540" width="60" height="104" rx="24" fill="#d3c8b7"/>
        <rect x="955" y="540" width="60" height="104" rx="24" fill="#d3c8b7"/>
      </g>

      <!-- cushions + throw -->
      <g data-piece="c1"><rect x="652" y="528" width="72" height="58" rx="16" fill="#5f6544" transform="rotate(-8 688 557)"/></g>
      <g data-piece="c2"><rect x="736" y="534" width="64" height="52" rx="14" fill="#c07a4f" transform="rotate(5 768 560)"/></g>
      <g data-piece="c3"><rect x="866" y="530" width="72" height="58" rx="16" fill="#d6a84c" transform="rotate(9 902 559)"/></g>
      <g data-piece="throw">
        <path d="M946 538 Q984 528 1014 546 L1012 642 Q990 632 966 644 Z" fill="#a49685"/>
        <path d="M958 560 Q986 552 1012 566 M960 590 Q988 582 1012 596" stroke="#8c7e6c" stroke-width="2" fill="none"/>
      </g>

      <!-- armchair -->
      <g data-piece="arm">
        <path d="M1054 700 L1047 725 M1166 700 L1173 725" stroke="#b8925a" stroke-width="4" stroke-linecap="round"/>
        <rect x="1048" y="598" width="124" height="84" rx="30" fill="#5b6142"/>
        <rect x="1042" y="660" width="136" height="40" rx="14" fill="#69704d"/>
        <rect x="1032" y="638" width="28" height="66" rx="13" fill="#535a3b"/>
        <rect x="1160" y="638" width="28" height="66" rx="13" fill="#535a3b"/>
      </g>

      <!-- coffee table -->
      <g data-piece="table">
        <ellipse cx="800" cy="766" rx="62" ry="11" fill="#4f3929"/>
        <rect x="772" y="722" width="56" height="44" fill="#5e4430"/>
        <ellipse cx="800" cy="727" rx="128" ry="25" fill="#4f3929"/>
        <ellipse cx="800" cy="716" rx="128" ry="25" fill="url(#gWalnut)"/>
        <ellipse cx="800" cy="716" rx="116" ry="20" fill="none" stroke="#fff" stroke-opacity=".08"/>
      </g>

      <!-- details -->
      <g data-piece="books">
        <rect x="722" y="700" width="64" height="8" rx="1" fill="#ece5d9"/>
        <rect x="727" y="692" width="56" height="8" rx="1" fill="#3f4630"/>
        <rect x="731" y="685" width="50" height="7" rx="1" fill="#c07a4f"/>
      </g>
      <g data-piece="vase">
        <path d="M847 659 Q842 630 828 612 M848 659 Q856 628 870 618 M847 660 Q849 640 846 616" stroke="#6b5a48" stroke-width="1.6" fill="none"/>
        <g fill="#8a9a6a"><circle cx="828" cy="612" r="4"/><circle cx="870" cy="618" r="4"/><circle cx="846" cy="616" r="3.5"/></g>
        <path d="M838 708 Q828 690 836 674 Q842 666 838 658 H856 Q852 666 858 674 Q866 690 856 708 Z" fill="#e8e1d4"/>
      </g>
      <g data-piece="bowl"><path d="M872 706 Q886 720 904 706 Z" fill="#2b2622"/><ellipse cx="888" cy="706" rx="16" ry="3" fill="#3a332d"/></g>

      <!-- pendants -->
      <g data-piece="pend">
        <path d="M760 -40 V126 M800 -40 V157 M840 -40 V126" stroke="#2b2622" stroke-width="1.6"/>
        <rect x="755" y="122" width="10" height="6" fill="#b8925a"/><rect x="795" y="153" width="10" height="6" fill="#b8925a"/><rect x="835" y="122" width="10" height="6" fill="#b8925a"/>
        <circle class="h2-globe" cx="760" cy="143" r="16" fill="#f1e6cf"/>
        <circle class="h2-globe" cx="800" cy="177" r="20" fill="#f1e6cf"/>
        <circle class="h2-globe" cx="840" cy="143" r="16" fill="#f1e6cf"/>
      </g>

      <!-- evening -->
      <rect class="h2-night" x="-50" y="-50" width="1700" height="1000" fill="#120c07" opacity="0"/>
      <g class="h2-glows" opacity="0" style="mix-blend-mode:screen">
        <circle cx="800" cy="165" r="270" fill="url(#gGlow)"/>
        <circle cx="952" cy="345" r="230" fill="url(#gGlow)"/>
        <ellipse cx="930" cy="650" rx="230" ry="70" fill="url(#gGlow)" opacity=".6"/>
        <circle cx="548" cy="584" r="70" fill="url(#gGlow)" opacity=".7"/>
        <circle cx="800" cy="716" r="150" fill="url(#gGlow)" opacity=".35"/>
      </g>
    </svg>
  </div>

  <div class="h2__frame" aria-hidden="true"><span class="fl fl1"></span><span class="fl fl2"></span><span class="fl fl3"></span></div>

  <h1 class="h2__logo">
    <img class="h2__mark" src="assets/img/logo-mark.png" alt="">
    <img class="h2__word" src="assets/img/logo-text.png" alt="Caza Design — Your Dedicated Interior Partner">
  </h1>

  <p class="h2__intro">Every home begins as<br><em>an empty room.</em></p>
  <div class="h2__hint"><span>Scroll to build the room</span><i></i></div>

  <div class="h2__hud" aria-hidden="true">
    <span class="h2__tc">00:00</span><span class="h2__dur">/ 00:${DURATION}</span>
    <b class="h2__ch">The empty room</b>
  </div>
  <button type="button" class="h2__skip" data-cursor="Skip">Skip intro <i>↓</i></button>
  <div class="h2__bar" aria-hidden="true"><span></span></div>
  <div class="h2__end" aria-hidden="true"><span>Scroll to explore</span><i></i></div>`;

  /* ---------- references ---------- */
  const q = s => root.querySelector(s);
  const svg = q('.h2__svg'), scene = q('.h2__scene'), frame = q('.h2__frame');
  const fls = [...frame.children];
  const mark = q('.h2__mark'), word = q('.h2__word'), logo = q('.h2__logo');
  const intro = q('.h2__intro'), hint = q('.h2__hint'), hud = q('.h2__hud'), tc = q('.h2__tc'), ch = q('.h2__ch');
  const bar = q('.h2__bar span'), skip = q('.h2__skip'), end = q('.h2__end');
  const fills = q('.h2-fills'), shellPaths = [...q('.h2-shell').children], shell = q('.h2-shell');
  const beam = q('.h2-beam'), dusk = q('.h2-dusk'), night = q('.h2-night'), glows = q('.h2-glows');
  const globes = [...root.querySelectorAll('.h2-globe')], bulb = q('.h2-bulb');
  shellPaths.forEach(p => { p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1 1'; p.style.strokeDashoffset = 1; });

  /* ---------- choreography ----------
     t0→t1 : seconds; from: start offset (svg units), r: rotation, s: start scale,
     arc: lift during flight, ease, origin (transform-origin within the piece) */
  const P = (name, t0, t1, from = {}, opts = {}) => ({ name, t0, t1, from, ease: E.back, arc: 0, origin: '50% 50%', ...opts });
  const pieces = [
    P('rug',   7.0,  9.2,  {}, { type: 'unroll', ease: E.out, origin: '0% 50%' }),
    P('sofa',  9.0, 12.4,  { x: -1300, y: -260, r: -16 }, { arc: 140 }),
    P('arm',  11.8, 14.6,  { x: 900, y: -200, r: 28 }, { arc: 120 }),
    P('table',13.8, 16.6,  { y: -950, r: 8 }, { ease: E.bounce }),
    P('lamp', 15.8, 18.6,  { x: 700, y: -40, r: 38 }, { origin: '84% 100%', arc: 60 }),
    P('pend', 17.8, 20.4,  { y: -380 }),
    P('art',  19.8, 22.4,  { y: -520, r: -12 }),
    P('plant',21.8, 24.4,  { s: 0 }, { type: 'grow', origin: '50% 100%' }),
    P('side', 22.8, 25.2,  { x: -800, y: -140, r: -30 }, { arc: 80 }),
    P('c1',   24.4, 25.8,  { y: -300, r: -40, s: .5 }),
    P('c2',   24.9, 26.3,  { y: -300, r: 35, s: .5 }),
    P('c3',   25.4, 26.8,  { y: -300, r: -30, s: .5 }),
    P('throw',26.0, 27.6,  { x: 320, y: -240, r: 30 }, { arc: 40 }),
    P('books',26.8, 28.0,  { y: -220, r: -20 }),
    P('vase', 27.4, 28.6,  { y: -260, r: 15 }),
    P('bowl', 28.0, 29.2,  { y: -220, r: -15 }),
  ];
  pieces.forEach(p => {
    p.el = q(`[data-piece="${p.name}"]`);
    p.el.style.transformOrigin = p.origin;
    p.sh = q(`[data-shadow="${p.name}"]`);
  });

  const CHAPTERS = [
    [0, 'The empty room'], [3.8, 'Walls & light'], [7, 'Grounding the space'], [9, 'The anchor piece'],
    [11.8, 'A reading corner'], [13.8, 'The centrepiece'], [15.8, 'An arc of light'], [17.8, 'Overhead glow'],
    [19.8, 'Art on the wall'], [21.8, 'Something living'], [24.4, 'Layers of softness'], [26.8, 'Finishing details'],
    [29.6, 'Evening falls'], [33, 'Designed by Caza'],
  ];

  /* ---------- layout (depends on viewport) ---------- */
  const L = {};
  const layout = () => {
    const vw = innerWidth, vh = innerHeight, aspect = vw / vh;
    // landscape: fill the screen; portrait: show the whole room
    let vb, slice = aspect >= 1.15;
    if (slice) vb = [150, 55, 1300, 731];   // slightly zoomed so the furniture reads larger
    else if (aspect > .8) vb = [220, 0, 1160, 900];
    else vb = [420, 40, 780, 800];          // phones: tight crop around the furniture
    svg.setAttribute('viewBox', vb.join(' '));
    svg.setAttribute('preserveAspectRatio', `xMidYMid ${slice ? 'slice' : 'meet'}`);
    L.cw = vw; L.ch = slice ? vh : Math.min(vh, vw * vb[3] / vb[2]);
    // final logo geometry (logo.png is 584×466; mark occupies x195–390, y15–150)
    L.lw = Math.min(560, vw * .78);
    L.top = vh / 2 - L.lw * (466 / 584) / 2;
    L.markCY = L.top + L.lw * (83 / 584);
    L.markW = L.lw * (195 / 584);
    L.sA = (vw < 700 ? vw * .84 : Math.min(vw * .44, 720)) / L.cw;   // framed-room scale
    L.sM = L.markW / L.cw;                                            // scale matching the mark
    L.vw = vw; L.vh = vh;
    logo.style.width = L.lw + 'px';
    logo.style.top = L.top + 'px';
  };

  /* ---------- per-frame update, t in seconds ---------- */
  let lastCh = -1;
  const update = p => {
    if (!L.vw) layout();
    const t = clamp(p) * DURATION;

    // intro / hint
    intro.style.opacity = 1 - range(t, 1.2, 3);
    intro.style.transform = `translate(-50%,-50%) translateY(${-range(t, 1.2, 3) * 40}px)`;
    hint.style.opacity = 1 - range(t, 0, 1);

    // construction lines, staggered
    shellPaths.forEach((el, i) => {
      const s = 0.3 + i * 0.13;
      el.style.strokeDashoffset = 1 - E.inOut(range(t, s, s + 1.6));
    });
    shell.style.opacity = lerp(1, .12, range(t, 5, 7.2));

    // surfaces + daylight
    fills.style.opacity = E.out(range(t, 3.8, 6.2));
    beam.style.opacity = range(t, 5.6, 7.2) * (1 - range(t, 29.6, 31.5));

    // furniture
    pieces.forEach(pc => {
      const k = range(t, pc.t0, pc.t1);
      const e = pc.ease(k);
      const el = pc.el;
      if (k <= 0) { el.style.opacity = 0; if (pc.sh) pc.sh.style.opacity = 0; return; }
      el.style.opacity = range(t, pc.t0, pc.t0 + .35);
      if (pc.type === 'unroll') {
        el.style.transform = `scaleX(${Math.max(.001, e)})`;
      } else if (pc.type === 'grow') {
        el.style.transform = `scale(${Math.max(.001, e)}) rotate(${(1 - e) * -12}deg)`;
      } else {
        const f = pc.from, inv = 1 - e;
        const lift = Math.sin(Math.min(1, k * 1.15) * Math.PI) * pc.arc;
        const s = f.s === undefined ? 1 : lerp(f.s, 1, Math.min(1, e));
        el.style.transform = `translate(${(f.x || 0) * inv}px,${(f.y || 0) * inv - lift}px) rotate(${(f.r || 0) * inv}deg) scale(${s})`;
      }
      if (pc.sh) pc.sh.style.opacity = range(t, pc.t1 - .7, pc.t1);
    });

    // evening
    const ev = E.inOut(range(t, 29.6, 32.4));
    night.style.opacity = ev * .55;
    dusk.style.opacity = ev * .9;
    glows.style.opacity = ev;
    globes.forEach(g => g.setAttribute('fill', ev > .5 ? '#ffe7b5' : '#f1e6cf'));
    bulb.style.opacity = .6 + ev * .4;

    // camera: pull back into a frame, then into the logo mark
    const k1 = E.inOut(range(t, 33, 35.6));
    const k2 = E.inOut(range(t, 36.6, 38.4));
    const s = k2 > 0 ? lerp(L.sA, L.sM, k2) : lerp(1, L.sA, k1);
    const cy = lerp(L.vh / 2, L.markCY, k1);
    scene.style.transform = `translate3d(0,${cy - L.vh / 2}px,0) scale(${s})`;
    const roomFade = 1 - range(t, 37.6, 38.5);
    scene.style.opacity = roomFade;

    // frame lines hug the shrinking room
    const fw = L.cw * s, fh = L.ch * s;
    frame.style.width = fw + 'px'; frame.style.height = fh + 'px';
    frame.style.left = (L.vw - fw) / 2 + 'px'; frame.style.top = (cy - fh / 2) + 'px';
    frame.style.setProperty('--k', clamp(s / L.sA, .25, 1));
    const draw = E.inOut(range(t, 34.4, 36.4));
    fls.forEach((f, i) => {
      const d = clamp(draw * 1.3 - i * .15);
      f.style.clipPath = `inset(0 ${(1 - d) * 100}% ${(1 - d) * 100}% 0)`;
    });
    frame.style.opacity = 1 - range(t, 37.2, 38.2);

    // brand reveal
    mark.style.opacity = range(t, 37.6, 38.6);
    mark.style.transform = `scale(${lerp(1.08, 1, E.out(range(t, 37.6, 39)))})`;
    const w = E.out(range(t, 38, 39.6));
    word.style.clipPath = `inset(0 0 ${(1 - w) * 100}% 0)`;
    word.style.transform = `translateY(${(1 - w) * 30}px)`;
    word.style.opacity = w > 0 ? 1 : 0;
    end.style.opacity = range(t, 39.2, 40);

    // HUD
    const hudOut = 1 - range(t, 32.4, 33.4);
    hud.style.opacity = range(t, .4, 1.4) * hudOut;
    skip.style.opacity = hudOut;
    skip.style.pointerEvents = hudOut > .1 ? 'auto' : 'none';
    bar.style.transform = `scaleX(${t / DURATION})`;
    const sec = Math.floor(t);
    tc.textContent = `00:${String(sec).padStart(2, '0')}`;
    let c = 0; CHAPTERS.forEach(([ct], i) => { if (t >= ct) c = i; });
    if (c !== lastCh) {
      lastCh = c;
      ch.textContent = CHAPTERS[c][1];
      ch.classList.remove('swap'); void ch.offsetWidth; ch.classList.add('swap');
    }
  };

  skip.addEventListener('click', () => {
    const next = document.getElementById('imagine');
    if (next) scrollTo({ top: next.getBoundingClientRect().top + scrollY, behavior: 'smooth' });
  });

  window.CazaHero = { update, layout, assets: ['assets/img/logo-mark.png', 'assets/img/logo-text.png'] };
})();

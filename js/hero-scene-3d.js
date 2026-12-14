/* =========================================================
   CAZA DESIGN — Hero: 40-second scroll-driven 3D living room
   Furniture floats in mid-air and assembles itself, corner by
   corner (window → media wall → lounge), the camera pulls back
   to reveal the full living area, then the brand appears.

   Requires assets/vendor/three.min.js (three.js r149, MIT).
   Timeline is in "seconds" (0–40) mapped to hero scroll progress.
   Scroll length is set on the section in index.html: --h:2000vh.
   (The earlier flat SVG version is kept in js/hero-scene-svg.js.)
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
    settle: t => { const c1 = 1.1, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  };

  /* ---------- overlay markup ---------- */
  root.innerHTML = `
  <canvas class="h3__gl" aria-hidden="true"></canvas>
  <div class="h3__shade" aria-hidden="true"></div>
  <h1 class="h2__logo">
    <img class="h2__mark" src="assets/img/logo-mark.png" alt="">
    <img class="h2__word" src="assets/img/logo-text.png" alt="Caza Design — Your Dedicated Interior Partner">
  </h1>
  <p class="h2__intro">Every piece already<br><em>knows its place.</em></p>
  <div class="h2__hint"><span>Scroll to assemble the room</span><i></i></div>
  <div class="h2__hud" aria-hidden="true">
    <span class="h2__tc">00:00</span><span class="h2__dur">/ 00:${DURATION}</span>
    <b class="h2__ch">Parts in motion</b>
  </div>
  <button type="button" class="h2__skip" data-cursor="Skip">Skip intro <i>↓</i></button>
  <div class="h2__bar" aria-hidden="true"><span></span></div>
  <div class="h2__end" aria-hidden="true"><span>Scroll to explore</span><i></i></div>`;

  const q = s => root.querySelector(s);
  const canvas = q('.h3__gl'), shadeEl = q('.h3__shade');
  const mark = q('.h2__mark'), word = q('.h2__word'), logo = q('.h2__logo');
  const intro = q('.h2__intro'), hint = q('.h2__hint'), hud = q('.h2__hud'), tc = q('.h2__tc'), ch = q('.h2__ch');
  const bar = q('.h2__bar span'), skip = q('.h2__skip'), end = q('.h2__end');

  const CHAPTERS = [
    [0, 'Parts in motion'], [4.6, 'The reading corner'], [12, 'Stepping back'], [14.6, 'The media wall'],
    [22, 'Stepping back'], [24.6, 'The lounge'], [29.4, 'Finishing details'], [33, 'The full look'], [36.2, 'Designed by Caza'],
  ];

  /* =========================================================
     3D SCENE
     ========================================================= */
  let gl = null;
  try { if (window.THREE) gl = build(); } catch (err) { console.warn('Hero 3D disabled:', err); gl = null; }
  if (!gl) root.classList.add('no-gl');

  function build() {
    const T3 = THREE;
    const renderer = new T3.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 1.75));
    renderer.outputEncoding = T3.sRGBEncoding;
    renderer.toneMapping = T3.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T3.PCFSoftShadowMap;
    const aniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new T3.Scene();
    scene.background = new T3.Color(0x0d0b09);
    const camera = new T3.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 90);

    /* ---------- seeded random ---------- */
    let seed = 7;
    const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

    /* ---------- procedural textures ---------- */
    const canvasTex = (w, h, draw, { repeat, srgb = true } = {}) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const tx = new T3.CanvasTexture(c);
      if (srgb) tx.encoding = T3.sRGBEncoding;
      tx.anisotropy = aniso;
      if (repeat) { tx.wrapS = tx.wrapT = T3.RepeatWrapping; tx.repeat.set(repeat[0], repeat[1]); }
      return tx;
    };
    const woodTex = canvasTex(1024, 1024, (c, w, h) => {
      const rows = 9, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rnd() * 400;
        while (x < w) {
          const len = 300 + rnd() * 420, l = 36 + rnd() * 10, s = 20 + rnd() * 8;
          c.fillStyle = `hsl(27,${s}%,${l}%)`; c.fillRect(x, r * rh, len, rh);
          for (let g = 0; g < 26; g++) {
            c.strokeStyle = `rgba(60,35,18,${0.05 + rnd() * 0.08})`; c.lineWidth = 0.6 + rnd() * 1.4;
            const y = r * rh + rnd() * rh; c.beginPath(); c.moveTo(x, y);
            c.bezierCurveTo(x + len * .3, y + (rnd() - .5) * 8, x + len * .6, y + (rnd() - .5) * 8, x + len, y + (rnd() - .5) * 6); c.stroke();
          }
          c.fillStyle = 'rgba(30,18,8,.55)'; c.fillRect(x, r * rh, 2, rh);
          x += len;
        }
        c.fillStyle = 'rgba(30,18,8,.5)'; c.fillRect(0, r * rh, w, 2);
      }
    }, { repeat: [3.4, 2.8] });
    const concreteTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#4a5058'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const v = rnd() > .5 ? 255 : 0; c.fillStyle = `rgba(${v},${v},${v},${rnd() * .05})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
      c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
    }, { repeat: [3, 2] });
    const marbleTex = canvasTex(1024, 512, (c, w, h) => {
      c.fillStyle = '#18191b'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        c.strokeStyle = `rgba(225,225,225,${0.08 + rnd() * 0.22})`; c.lineWidth = 0.4 + rnd() * 2.2;
        let x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 5; k++) { const nx = x + (rnd() - .3) * 260, ny = y + (rnd() - .5) * 160; c.quadraticCurveTo((x + nx) / 2 + (rnd() - .5) * 80, (y + ny) / 2 + (rnd() - .5) * 80, nx, ny); x = nx; y = ny; }
        c.stroke();
      }
    });
    const artTex = canvasTex(1600, 900, (c, w, h) => {
      c.fillStyle = '#f1f0ec'; c.fillRect(0, 0, w, h);
      const stripes = (ang, gap, lw) => {
        c.save(); c.translate(w / 2, h / 2); c.rotate(ang); c.strokeStyle = '#111'; c.lineWidth = lw;
        for (let x = -w * 1.5; x < w * 1.5; x += gap) { c.beginPath(); c.moveTo(x, -h * 2); c.lineTo(x, h * 2); c.stroke(); }
        c.restore();
      };
      stripes(Math.PI / 4, 34, 13);
      const block = (cx, cy, s) => {           // isometric cube, filled with counter-stripes
        const p = [[cx, cy - s], [cx + s * .87, cy - s / 2], [cx + s * .87, cy + s / 2], [cx, cy + s], [cx - s * .87, cy + s / 2], [cx - s * .87, cy - s / 2]];
        c.save(); c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
        c.fillStyle = '#f1f0ec'; c.fill(); c.clip(); stripes(-Math.PI / 4, 30, 10);
        c.fillStyle = '#111'; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + s * .87, cy - s / 2); c.lineTo(cx + s * .87, cy + s / 2); c.lineTo(cx, cy + s); c.closePath(); c.fill();
        c.restore();
        c.strokeStyle = '#111'; c.lineWidth = 16; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
        c.moveTo(cx, cy); c.lineTo(cx, cy + s); c.moveTo(cx, cy); c.lineTo(cx - s * .87, cy - s / 2); c.moveTo(cx, cy); c.lineTo(cx + s * .87, cy - s / 2); c.stroke();
      };
      block(w * .3, h * .48, 230); block(w * .72, h * .56, 190); block(w * .53, h * .2, 110);
    });
    const exteriorTex = canvasTex(2048, 1024, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d9e2e7'); g.addColorStop(.55, '#f4f3ee'); g.addColorStop(1, '#e8ebe2');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#c9ccc9'; c.fillRect(0, h * .12, w * .3, h * .6);
      c.fillStyle = 'rgba(255,255,255,.55)';
      for (let y = h * .16; y < h * .68; y += 46) for (let x = 20; x < w * .28; x += 70) c.fillRect(x, y, 44, 28);
      c.shadowColor = 'rgba(70,100,60,.9)'; c.shadowBlur = 40;
      for (let i = 0; i < 90; i++) {
        c.fillStyle = `hsl(${95 + rnd() * 30},${22 + rnd() * 18}%,${36 + rnd() * 20}%)`;
        c.beginPath(); c.ellipse(rnd() * w, h * .5 + rnd() * h * .45, 40 + rnd() * 110, 50 + rnd() * 120, 0, 0, Math.PI * 2); c.fill();
      }
      c.shadowBlur = 0; c.fillStyle = 'rgba(40,40,40,.85)'; c.fillRect(0, h * .63, w, 7);
      for (let x = 0; x < w; x += 170) c.fillRect(x, h * .63, 6, h * .37);
      c.fillStyle = 'rgba(210,225,225,.25)'; c.fillRect(0, h * .63, w, h * .37);
    });

    /* ---------- materials ---------- */
    const std = o => new T3.MeshStandardMaterial(o);
    const M = {
      leather: std({ color: 0x0a0a0a, roughness: .5, envMapIntensity: .55 }),
      chrome: std({ color: 0xe6e6e6, metalness: 1, roughness: .13 }),
      black: std({ color: 0x151515, metalness: .55, roughness: .35 }),
      marble: std({ map: marbleTex, roughness: .16 }),
      walnut: std({ color: 0x3b281b, roughness: .55 }),
      walnutDark: std({ color: 0x221710, roughness: .7 }),
      console: std({ color: 0xe2e2df, roughness: .32 }),
      tv: std({ color: 0x0b0b0c, metalness: .4, roughness: .25 }),
      screen: std({ color: 0x050608, metalness: .2, roughness: .38 }),
      plaster: std({ color: 0xe8e7e3, roughness: .92 }),
      floor: std({ map: woodTex, roughness: .48 }),
      slab: std({ color: 0x1c1a18, roughness: .9 }),
      ceil: std({ map: concreteTex, roughness: .95, side: T3.FrontSide }),
      rug: std({ color: 0x222427, roughness: 1 }),
      leaf: std({ color: 0x2c4a2a, roughness: .5, side: T3.DoubleSide }),
      leaf2: std({ color: 0x3e6236, roughness: .5, side: T3.DoubleSide }),
      stem: std({ color: 0x4b5c33, roughness: .7 }),
      pot: std({ color: 0x1b1b1b, roughness: .55 }),
      sheer: std({ color: 0xffffff, roughness: 1, transparent: true, opacity: .38, side: T3.DoubleSide, depthWrite: false }),
      drape: std({ color: 0x2d3034, roughness: .9, side: T3.DoubleSide }),
      glass: std({ color: 0xffffff, roughness: .05, transparent: true, opacity: .18, depthWrite: false }),
      petal: std({ color: 0xf7f4ee, roughness: .6, side: T3.DoubleSide }),
      art: std({ map: artTex, roughness: .7 }),
      shade: std({ color: 0x121212, metalness: .3, roughness: .4, side: T3.DoubleSide }),
      bulb: new T3.MeshBasicMaterial({ color: 0xfff0d2 }),
      outside: new T3.MeshBasicMaterial({ map: exteriorTex }),
    };

    /* ---------- geometry helpers ---------- */
    const mk = (geo, mat, shadow = true) => { const m = new T3.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; return m; };
    const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
    const grp = (...kids) => { const g = new T3.Group(); kids.forEach(k => g.add(k)); return g; };
    const box = (w, h, d, mat) => mk(new T3.BoxGeometry(w, h, d), mat);
    // smooth rounded box: edge segments packed near the corners, analytic normals
    const rbox = (w, h, d, r, mat) => {
      const s = 10, a = .5 - 3 / s;
      const g = new T3.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, n = g.attributes.normal;
      const map = (u, half) => { const au = Math.abs(u), sg = Math.sign(u); return sg * (au <= a ? au / a * (half - r) : (half - r) + (au - a) / (.5 - a) * r); };
      const v = new T3.Vector3(), c = new T3.Vector3(), dir = new T3.Vector3();
      const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
      for (let i = 0; i < p.count; i++) {
        v.set(map(p.getX(i), w / 2), map(p.getY(i), h / 2), map(p.getZ(i), d / 2));
        c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
        dir.subVectors(v, c); if (dir.lengthSq() < 1e-10) dir.set(n.getX(i), n.getY(i), n.getZ(i)); dir.normalize();
        v.copy(c).addScaledVector(dir, r); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, dir.x, dir.y, dir.z);
      }
      return mk(g, mat);
    };
    const UP = new T3.Vector3(0, 1, 0);
    const rod = (a, b, r, mat) => {
      const A = new T3.Vector3(...a), B = new T3.Vector3(...b), d = B.clone().sub(A), len = d.length();
      const m = mk(new T3.CylinderGeometry(r, r, len, 12), mat);
      m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
    };
    const frameBox = (w, h, d, r, mat, y0 = 0) => {
      const g = new T3.Group(), x = w / 2, z = d / 2, y1 = y0 + h;
      [[-x, -z], [x, -z], [x, z], [-x, z]].forEach(([cx, cz]) => g.add(rod([cx, y0, cz], [cx, y1, cz], r, mat)));
      [y0 + r, y1].forEach(y => {
        g.add(rod([-x, y, -z], [x, y, -z], r, mat)); g.add(rod([-x, y, z], [x, y, z], r, mat));
        g.add(rod([-x, y, -z], [-x, y, z], r, mat)); g.add(rod([x, y, -z], [x, y, z], r, mat));
      });
      return g;
    };
    const lathe = (pts, mat) => mk(new T3.LatheGeometry(pts.map(([x, y]) => new T3.Vector2(x, y)), 36), std({ color: mat.color, roughness: mat.roughness, metalness: mat.metalness, side: T3.DoubleSide }));
    const leafGeo = (L, W) => {
      const s = new T3.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(W, L * .45, 0, L); s.quadraticCurveTo(-W, L * .45, 0, 0);
      const g = new T3.ShapeGeometry(s, 14), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / L; p.setZ(i, .22 * L * y * y + Math.abs(p.getX(i)) * .25); }
      g.computeVertexNormals(); return g;
    };
    const wavePlane = (w, h, amp, freq, mat) => {
      const g = new T3.PlaneGeometry(w, h, Math.round(w * 40), 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * freq) * amp);
      g.computeVertexNormals(); const m = mk(g, mat); m.castShadow = false; return m;
    };

    /* ---------- furniture builders ---------- */
    const lc = n => {                         // tubular-frame leather sofa / armchair
      const sw = .66, aw = .2, W = n * sw + 2 * aw + .04, D = .8, g = new T3.Group(), r = .013;
      const x = W / 2, z = D / 2;
      [[-x, -z], [x, -z], [x, z], [-x, z]].forEach(([cx, cz]) => g.add(rod([cx, 0, cz], [cx, .64, cz], r, M.chrome)));
      g.add(rod([-x, .64, -z], [x, .64, -z], r, M.chrome));
      g.add(rod([-x, .64, -z], [-x, .64, z], r, M.chrome)); g.add(rod([x, .64, -z], [x, .64, z], r, M.chrome));
      [[-x, -z, x, -z], [-x, z, x, z], [-x, -z, -x, z], [x, -z, x, z]].forEach(([a, b, c, d]) => g.add(rod([a, .17, b], [c, .17, d], r, M.chrome)));
      g.add(at(rbox(W - .06, .12, D - .06, .035, M.leather), 0, .24, 0));
      for (let i = 0; i < n; i++) {
        const cx = -n * sw / 2 + sw * (i + .5);
        g.add(at(rbox(sw - .02, .17, D - .25, .055, M.leather), cx, .385, .08));
        g.add(at(rbox(sw - .02, .42, .2, .065, M.leather), cx, .52, -z + .13));
      }
      [-1, 1].forEach(sd => g.add(at(rbox(aw - .02, .38, D - .08, .06, M.leather), sd * (x - aw / 2 - .02), .49, 0)));
      return g;
    };
    const nestTable = (s, h) => grp(frameBox(s, h - .02, s, .008, M.black), at(box(s + .01, .02, s + .01, M.marble), 0, h - .01, 0));
    const coffeeTable = () => grp(frameBox(1.06, .37, .56, .011, M.chrome), at(box(1.12, .03, .62, M.marble), 0, .385, 0));
    const arcLamp = () => {
      const g = new T3.Group();
      g.add(at(mk(new T3.CylinderGeometry(.17, .17, .035, 32), M.marble), 0, .018, 0));
      const curve = new T3.CatmullRomCurve3([[0, .03, 0], [0, 1.3, 0], [.08, 1.86, 0], [.42, 2.16, 0], [.95, 2.08, 0], [1.3, 1.8, 0]].map(p => new T3.Vector3(...p)));
      g.add(mk(new T3.TubeGeometry(curve, 80, .011, 8), M.black));
      g.add(at(mk(new T3.SphereGeometry(.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.shade), 1.3, 1.6, 0));
      g.add(at(mk(new T3.SphereGeometry(.045, 16, 10), M.bulb, false), 1.3, 1.62, 0));
      const pl = new T3.PointLight(0xffc98a, .55, 4.5, 2); pl.position.set(1.3, 1.5, 0); g.add(pl);
      return g;
    };
    const plant = ({ profile, potMat, potH, n, len, wid, stem, tilt = [.2, .65], rnd: rr = rnd }) => {
      const g = new T3.Group();
      g.add(lathe(profile, potMat));
      g.add(at(mk(new T3.CircleGeometry(profile[profile.length - 2][0] * .96, 24), std({ color: 0x2a2017, roughness: 1 })), 0, potH - .02, 0)).children.slice(-1)[0].rotation.x = -Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rr() * .8, tl = lerp(tilt[0], tilt[1], rr()), L = stem * (.65 + rr() * .55);
        const d = new T3.Vector3(Math.sin(tl) * Math.cos(a), Math.cos(tl), Math.sin(tl) * Math.sin(a));
        const base = [0, potH, 0], tip = [d.x * L, potH + d.y * L, d.z * L];
        g.add(rod(base, tip, .007, M.stem));
        const leaf = mk(leafGeo(len * (.75 + rr() * .45), wid * (.8 + rr() * .4)), rr() > .5 ? M.leaf : M.leaf2);
        leaf.position.set(...tip);
        const dir = d.clone().add(new T3.Vector3(d.x, .15, d.z).multiplyScalar(.6)).normalize();
        leaf.quaternion.setFromUnitVectors(UP, dir);
        leaf.rotateY(rr() * Math.PI);
        g.add(leaf);
      }
      return g;
    };
    const orchid = () => {
      const g = new T3.Group();
      g.add(lathe([[0, 0], [.06, 0], [.11, .05], [.12, .11], [.09, .17], [.05, .2], [.055, .21]], M.pot));
      for (let i = 0; i < 3; i++) {
        const lf = mk(leafGeo(.22, .07), M.leaf); lf.position.set(0, .19, 0);
        lf.rotation.set(1.15, i * 2.1, 0, 'YXZ'); g.add(lf);
      }
      [[.12, .05], [-.08, -.1]].forEach(([dx, dz], s) => {
        const c = new T3.QuadraticBezierCurve3(new T3.Vector3(0, .2, 0), new T3.Vector3(dx * .3, .62, dz * .3), new T3.Vector3(dx, .55 + s * .05, dz));
        g.add(mk(new T3.TubeGeometry(c, 30, .004, 6), M.stem));
        for (let k = 0; k < 6; k++) {
          const p = c.getPoint(.55 + k * .08), fl = new T3.Group();
          for (let pp = 0; pp < 5; pp++) {
            const pt = mk(new T3.CircleGeometry(.022, 12), M.petal); const ang = pp / 5 * Math.PI * 2;
            pt.position.set(Math.cos(ang) * .018, Math.sin(ang) * .018, 0); fl.add(pt);
          }
          fl.position.copy(p).add(new T3.Vector3(0, -.025, 0)); fl.lookAt(p.x + dx * 3, p.y - .1, p.z + dz * 3 + .2); g.add(fl);
        }
      });
      return g;
    };
    const lantern = () => grp(frameBox(.16, .26, .16, .005, M.chrome), at(box(.15, .25, .15, M.glass), 0, .13, 0),
      at(mk(new T3.CylinderGeometry(.03, .03, .08, 16), M.petal), 0, .06, 0), at(mk(new T3.SphereGeometry(.012, 8, 6), M.bulb, false), 0, .115, 0),
      at(mk(new T3.CylinderGeometry(.02, .05, .04, 16), M.chrome), 0, .28, 0));
    const branchVase = () => {
      const g = grp(lathe([[0, 0], [.05, 0], [.07, .08], [.04, .2], [.03, .24]], M.pot));
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7, h = .45 + rnd() * .2, tip = [Math.cos(a) * .12, .24 + h, Math.sin(a) * .12];
        g.add(rod([0, .22, 0], tip, .004, M.walnutDark));
        g.add(at(mk(new T3.SphereGeometry(.012, 8, 6), M.walnutDark), ...tip));
      }
      return g;
    };
    const consoleUnit = () => {
      const g = grp(at(rbox(2.1, .44, .46, .012, M.console), 0, .22 + .14, 0));
      [-.35, .35].forEach(x => g.add(at(box(.004, .38, .005, M.black), x, .36, .232)));
      return g;
    };
    const tvUnit = () => grp(box(1.72, .98, .045, M.tv), at(box(1.66, .92, .002, M.screen), 0, 0, .024));
    const art = () => grp(box(1.84, 1.04, .04, M.black), at(mk(new T3.PlaneGeometry(1.8, 1.0), M.art), 0, 0, .021));
    const rug = (w, d) => at(box(w, .012, d, M.rug), 0, .006, 0);

    /* ---------- the room (static) ---------- */
    const W = 8, D = 6, H = 3;
    const roomG = new T3.Group(); scene.add(roomG);
    const floor = mk(new T3.PlaneGeometry(W, D), M.floor); floor.rotation.x = -Math.PI / 2; roomG.add(floor);
    roomG.add(at(box(W + .4, .3, D + .2, M.slab), 0, -.151, -.1));
    const ceil = mk(new T3.PlaneGeometry(W, D), M.ceil); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; roomG.add(ceil);
    roomG.add(at(box(.2, H, D, M.plaster), -W / 2 - .1, H / 2, 0));
    roomG.add(at(box(.2, H, D, M.plaster), W / 2 + .1, H / 2, 0));
    // front wall: single-sided, faces into the room, so it is invisible from the outside cut-away camera
    const front = mk(new T3.PlaneGeometry(W, H), M.plaster); front.rotation.y = Math.PI; front.position.set(0, H / 2, D / 2); roomG.add(front);
    roomG.add(at(box(1.0, H, .2, M.plaster), -3.7, H / 2, -D / 2 - .1));
    roomG.add(at(box(2.0, H, .2, M.plaster), 3.2, H / 2, -D / 2 - .1));
    roomG.add(at(box(5.4, .2, .2, M.plaster), -.5, 2.9, -D / 2 - .1));
    [-3.2, -1.85, -.5, .85, 2.2].forEach(x => roomG.add(at(box(.05, 2.8, .08, M.black), x, 1.4, -2.98)));
    roomG.add(at(box(5.4, .05, .08, M.black), -.5, 2.42, -2.98));
    // exterior backdrop: top edge kept at wall height so it never pokes out in the cut-away shot
    const outside = new T3.Mesh(new T3.PlaneGeometry(8.4, 3.4), M.outside); outside.position.set(-.5, 1.3, -3.5); roomG.add(outside);
    const sheer = wavePlane(5.6, 2.78, .035, 9, M.sheer); sheer.position.set(-.5, 1.4, -2.82); roomG.add(sheer);
    [[-3.55, .9], [2.5, .7]].forEach(([x, w]) => { const dr = wavePlane(w, 2.86, .06, 7, M.drape); dr.castShadow = true; dr.position.set(x, 1.43, -2.78); roomG.add(dr); });
    // walnut slat media wall (left)
    roomG.add(at(box(.02, H, 3.6, M.walnutDark), -3.99, H / 2, -.3));
    {   // one instanced mesh for all ~47 slats (1 draw call instead of 47)
      const zs = []; for (let z = -2.06; z <= 1.46; z += .075) zs.push(z);
      const slats = new T3.InstancedMesh(new T3.BoxGeometry(.03, H - .02, .032), M.walnut, zs.length);
      const mtx = new T3.Matrix4();
      zs.forEach((z, i) => slats.setMatrixAt(i, mtx.makeTranslation(-3.965, H / 2, z)));
      slats.castShadow = slats.receiveShadow = true; roomG.add(slats);
    }
    // ceiling track lights
    const tracks = new T3.Group(); roomG.add(tracks);
    [-1.3, 1.5].forEach(x => {
      tracks.add(at(box(.04, .03, 4.6, M.black), x, H - .02, -.4));
      for (let z = -2.2; z <= 1.6; z += 1.25) {
        const hd = grp(rod([0, 0, 0], [0, -.08, 0], .006, M.black), at(mk(new T3.CylinderGeometry(.035, .03, .12, 16), M.black), 0, -.12, .02));
        hd.children[1].rotation.x = .6; tracks.add(at(hd, x, H - .03, z));
      }
    });

    /* ---------- lights + reflections ---------- */
    scene.add(new T3.HemisphereLight(0xe8eef4, 0x3a2b1f, .45));
    const sun = new T3.DirectionalLight(0xfff1dc, 2.1);
    sun.position.set(1.8, 4.6, -9); sun.target.position.set(-.2, 0, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 22 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .025;
    scene.add(sun, sun.target);
    const fill = new T3.SpotLight(0xf3f6ff, .55, 9, Math.PI / 3, .8, 1.5); fill.position.set(-.5, 2.6, -2.6); fill.target.position.set(0, 0, 1); scene.add(fill, fill.target);
    // soft overhead light for contact shadows under every piece
    const top = new T3.SpotLight(0xfff6ea, .7, 12, Math.PI / 2.4, 1, 1.2);
    top.position.set(.2, 2.95, -.3); top.target.position.set(.2, 0, -.3);
    top.castShadow = true; top.shadow.mapSize.set(1024, 1024); top.shadow.bias = -.0006; top.shadow.normalBias = .03; top.shadow.radius = 6;
    scene.add(top, top.target);
    // environment map built from a simple light-box scene (for chrome / leather / marble reflections)
    const pmrem = new T3.PMREMGenerator(renderer);
    const env = new T3.Scene();
    env.add(new T3.Mesh(new T3.BoxGeometry(14, 7, 14), new T3.MeshBasicMaterial({ color: 0x3a3a3c, side: T3.BackSide })));
    const panel = (w, h, c, x, y, z, ry = 0, rx = 0) => { const m = new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial({ color: new T3.Color(c, c, c), side: T3.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    panel(9, 3.5, 5, 0, 1.6, -6.8); panel(4, 2, 1.6, 0, 3.4, 0, 0, Math.PI / 2); panel(3, 2.5, 1.2, 6.8, 1.5, 1, -Math.PI / 2);
    scene.environment = pmrem.fromScene(env, .04).texture;

    /* ---------- furniture choreography ----------
       home: final position/rotation · fly: start offset + tumble · t0→t1 settle window (s) */
    const pieces = [];
    const add = (obj, home, rotY, fly, t0, t1) => {
      const pivot = new T3.Group(); pivot.add(obj); scene.add(pivot);
      pieces.push({ pivot, home: new T3.Vector3(...home), rotY, dp: new T3.Vector3(...fly[0]), rot: fly[1], t0, t1, ph: rnd() * 6.28 });
    };
    // Zone A — window corner
    add(rug(2.4, 1.7), [.6, 0, -1.75], 0, [[0, .45, -.2], [.12, .3, .1]], 4.6, 6.2);
    add(lc(1), [1.6, 0, -2.0], -.5, [[.4, 1.15, .6], [-.5, .8, .35]], 5.4, 8.0);
    add(nestTable(.55, .5), [.25, 0, -1.6], .15, [[-.3, 1.3, .25], [.6, .4, -.5]], 6.6, 8.8);
    add(nestTable(.42, .42), [.66, 0, -1.28], -.25, [[.5, 1.6, .45], [-.7, .6, .4]], 7.5, 9.6);
    add(arcLamp(), [-.95, 0, -2.45], -Math.PI / 2 + .35, [[-.5, .5, -.1], [.15, .6, -.3]], 8.5, 11.0);
    add(plant({ profile: [[0, 0], [.17, 0], [.2, .38], [.21, .42], [.19, .42]], potMat: M.pot, potH: .4, n: 13, len: .55, wid: .14, stem: .9, rnd }), [-2.1, 0, -2.4], 0, [[-.2, .9, .4], [.4, 0, .5]], 9.5, 11.8);
    // Zone B — media wall
    add(consoleUnit(), [-3.72, 0, -.35], Math.PI / 2, [[.7, .95, 0], [.3, .4, .5]], 14.2, 16.8);
    add(tvUnit(), [-3.93, 1.5, -.35], Math.PI / 2, [[.8, .15, .25], [.5, .35, .6]], 15.6, 18.2);
    add(plant({ profile: [[0, 0], [.14, 0], [.19, .2], [.17, .75], [.12, .92], [.13, .95], [.12, .95]], potMat: M.pot, potH: .93, n: 10, len: .6, wid: .13, stem: .75, tilt: [.1, .45], rnd }), [-3.55, 0, 1.1], 0, [[.5, .8, -.2], [-.5, .3, .4]], 17.0, 19.4);
    add(lantern(), [-3.7, .58, .3], 0, [[.35, .75, .1], [.6, .5, .4]], 18.4, 20.0);
    add(branchVase(), [-3.72, .58, -.95], 0, [[.4, .85, -.2], [-.6, .3, .5]], 19.0, 20.8);
    // Zone C — lounge
    add(rug(2.6, 2.1), [1.85, 0, .6], 0, [[.2, .45, 0], [.12, .3, .1]], 23.6, 25.2);
    add(lc(3), [3.35, 0, .6], -Math.PI / 2, [[-.3, 1.25, .4], [.5, -.7, .3]], 24.3, 27.0);
    add(plant({ profile: [[0, 0], [.22, 0], [.3, .2], [.32, .42], [.3, .45], [.28, .45]], potMat: M.chrome, potH: .44, n: 17, len: .42, wid: .1, stem: .85, rnd }), [3.42, 0, -1.08], 0, [[-.4, .9, .3], [.5, .2, -.4]], 25.6, 27.8);
    add(art(), [3.975, 1.75, .6], -Math.PI / 2, [[-.7, .35, .2], [.4, .4, .5]], 26.4, 28.6);
    add(coffeeTable(), [2.05, 0, .6], Math.PI / 2, [[-.25, 1.0, .3], [.5, .3, -.4]], 27.2, 29.2);
    add(orchid(), [2.05, .4, .38], 0, [[0, .7, 0], [.6, .4, .3]], 28.4, 30.2);
    const SETTLED = 30.4;

    /* ---------- camera path ---------- */
    // fit = 1 → on narrow screens, dolly back so the whole room stays in frame (used for the final wide shot)
    const K = (t, p, l, fov, fit = 0) => ({ t, p: new T3.Vector3(...p), l: new T3.Vector3(...l), fov, fit });
    // Shot list: wide establishing → zoom in → push close → pull back → wide … → full look.
    // Lower fov = zoomed in, higher fov = wide.
    const keys = [
      K(0,    [-3.1, 2.55, 2.75], [.6, .7, -1.2],    60),   // WIDE: whole room, parts floating
      K(2.6,  [-2.3, 2.2, 2.6],   [.5, .8, -1.6],    58),   //   slow drift
      K(4.8,  [-.1, 1.5, 1.2],    [.5, .9, -2.6],    50),   // zoom in: window corner
      K(7.6,  [.8, 1.15, -.3],    [1.3, .6, -2.2],   42),   //   push close: armchair + tables
      K(10.2, [.1, 1.45, .9],     [-.4, 1.0, -2.6],  54),   //   pull back: lamp + plant
      K(12.6, [2.9, 2.45, 2.7],   [-1.6, .8, -.9],   60),   // WIDE: zoom out across the room
      K(15.0, [-1.4, 1.4, -.2],   [-4, 1.15, -.35],  50),   // zoom in: media wall
      K(17.8, [-2.5, 1.45, -.35], [-4, 1.35, -.35],  42),   //   push close: TV
      K(20.4, [-1.1, 1.3, .5],    [-4, .95, -.4],    56),   //   pull back: console + vase
      K(22.6, [-3.0, 2.45, 2.7],  [1.9, .7, -.2],    60),   // WIDE: towards the lounge
      K(25.0, [-.1, 1.35, 1.0],   [3.2, .75, .5],    52),   // zoom in: lounge
      K(27.6, [1.0, 1.1, 1.05],   [3.3, .75, .5],    44),   //   push close: sofa
      K(29.8, [1.2, .98, .12],    [3.95, 1.45, .62], 42),   //   close-up: orchid + art
      K(31.2, [1.0, 1.0, .25],    [3.95, 1.4, .6],   46),   //   start pulling out
      K(33.4, [-2.6, 1.9, 2.6],   [.4, .9, -1.6],    60),   // WIDE: the full look, from the corner
      K(35.6, [0, 1.55, 8.2],     [0, 1.25, -3],     44, 1),// STRAIGHT eye-level view of the whole living area
      K(40,   [0, 1.5, 7.7],      [0, 1.22, -3],     44, 1),
    ];
    // Time-aware Hermite spline through the keys: velocity never drops to zero between shots,
    // so the camera glides continuously instead of stopping at every keyframe.
    const tang = (i, f) => {
      if (i === 0 || i === keys.length - 1) return 0;
      return (f(keys[i + 1]) - f(keys[i - 1])) / (keys[i + 1].t - keys[i - 1].t);
    };
    const comps = [k => k.p.x, k => k.p.y, k => k.p.z, k => k.l.x, k => k.l.y, k => k.l.z, k => k.fov];
    keys.forEach((k, i) => { k.m = comps.map(f => tang(i, f)); });
    const out = new Array(comps.length);
    const sample = t => {
      let i = 0; while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
      const a = keys[i], b = keys[i + 1], h = b.t - a.t, u = clamp((t - a.t) / h);
      const u2 = u * u, u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      comps.forEach((f, c) => { out[c] = h00 * f(a) + h10 * h * a.m[c] + h01 * f(b) + h11 * h * b.m[c]; });
      return { fit: lerp(a.fit, b.fit, smooth01(u)) };
    };
    const smooth01 = u => u * u * (3 - 2 * u);
    const tmpP = new T3.Vector3(), tmpL = new T3.Vector3();
    const placeCamera = t => {
      const { fit } = sample(t);
      tmpP.set(out[0], out[1], out[2]); tmpL.set(out[3], out[4], out[5]);
      const asp = camera.aspect;
      const raw = out[6];
      if (asp < 1.6 && fit > 0) tmpP.sub(tmpL).multiplyScalar(lerp(1, Math.max(1, 1.6 / asp * .74), fit)).add(tmpL);
      camera.position.copy(tmpP); camera.lookAt(tmpL);
      // interior shots: widen the lens on portrait screens to keep roughly the same framing
      let f = raw;
      if (asp < 1.45) {
        const hf = 2 * Math.atan(Math.tan(raw * Math.PI / 360) * 1.6);
        f = Math.max(raw, 2 * Math.atan(Math.tan(hf / 2) * (asp < 1 ? .5 : .8) / asp) * 180 / Math.PI);
      }
      f = lerp(f, raw, fit);
      if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
      tracks.visible = camera.position.y < H - .1;
    };

    /* ---------- apply state ---------- */
    const placePieces = (t, now) => {
      pieces.forEach(pc => {
        const k = range(t, pc.t0, pc.t1), e = E.settle(E.inOut(k)), inv = 1 - e, fl = 1 - k;
        const bob = Math.sin(now * .9 + pc.ph) * .045 * fl;
        pc.pivot.position.copy(pc.home).addScaledVector(pc.dp, inv);
        pc.pivot.position.y += bob;
        const wob = Math.sin(now * .55 + pc.ph) * .08 * fl;
        pc.pivot.rotation.set(pc.rot[0] * inv + wob, pc.rotY + pc.rot[1] * inv, pc.rot[2] * inv - wob * .6);
      });
    };
    // adaptive resolution: if frames get slow, render fewer pixels; recover when there is headroom
    const maxPR = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 1.75);
    let pr = maxPR, last = 0, avg = 16.7, calm = 0, size = [innerWidth, innerHeight];
    const tune = nowMs => {
      const dt = last ? nowMs - last : 16.7; last = nowMs;
      if (dt > 100) return;                                   // tab switch / pause, ignore
      avg += (dt - avg) * .08;
      if (avg > 24 && pr > .75) { pr = Math.max(.75, pr - .2); calm = 0; renderer.setPixelRatio(pr); renderer.setSize(size[0], size[1], false); avg = 16.7; }
      else if (avg < 15 && pr < maxPR && ++calm > 180) { pr = Math.min(maxPR, pr + .1); calm = 0; renderer.setPixelRatio(pr); renderer.setSize(size[0], size[1], false); }
    };
    const render = (t, nowMs) => { tune(nowMs); placePieces(t, nowMs / 1000); placeCamera(t); renderer.render(scene, camera); };
    const resize = (w, h) => { size = [w, h]; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    const idle = () => { last = 0; };
    return { render, resize, idle, settledAt: SETTLED };
  }

  /* =========================================================
     LAYOUT + UPDATE
     ========================================================= */
  const L = {};
  const layout = () => {
    const vw = innerWidth, vh = innerHeight;
    L.lw = Math.min(520, vw * .74);
    L.top = vh / 2 - L.lw * (466 / 584) / 2;
    logo.style.width = L.lw + 'px';
    logo.style.top = L.top + 'px';
    if (gl) { gl.resize(vw, vh); dirty = true; }
  };

  let T = 0, dirty = true, visible = true, lastCh = -1;
  const update = p => {
    const t = clamp(p) * DURATION;
    if (t !== T) dirty = true;
    T = t;

    intro.style.opacity = 1 - range(t, 1.2, 3);
    intro.style.transform = `translate(-50%,-50%) translateY(${-range(t, 1.2, 3) * 40}px)`;
    hint.style.opacity = 1 - range(t, 0, 1);
    shadeEl.style.opacity = .82 * (1 - E.out(range(t, .6, 3.4))) + .66 * E.inOut(range(t, 36, 37.6));

    mark.style.opacity = range(t, 36.6, 37.8);
    mark.style.transform = `translateY(${(1 - E.out(range(t, 36.6, 38))) * -24}px) scale(${lerp(1.1, 1, E.out(range(t, 36.6, 38)))})`;
    const w = E.out(range(t, 37.3, 39.2));
    word.style.clipPath = `inset(0 0 ${(1 - w) * 100}% 0)`;
    word.style.transform = `translateY(${(1 - w) * 30}px)`;
    word.style.opacity = w > 0 ? 1 : 0;
    end.style.opacity = range(t, 39.1, 40);

    const hudOut = 1 - range(t, 35.6, 36.4);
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

  // called once per frame from main.js's loop (after scroll + progress are updated), so the
  // 3D view and the scroll position are always in step — no double loops, no one-frame lag.
  if (gl) new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  const frame = nowMs => {
    if (!gl) return;
    if (visible && !document.hidden && (dirty || T < gl.settledAt)) { gl.render(T, nowMs); dirty = false; }
    else gl.idle();
  };

  skip.addEventListener('click', () => {
    const next = document.getElementById('imagine');
    if (!next) return;
    const y = next.getBoundingClientRect().top + scrollY;
    if (window.CazaScroll) window.CazaScroll.goTo(y); else scrollTo({ top: y, behavior: 'smooth' });
  });
  layout();

  window.CazaHero = { update, layout, frame, assets: ['assets/img/logo-mark.png', 'assets/img/logo-text.png'] };
})();

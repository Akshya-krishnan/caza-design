/* =========================================================
   CAZA DESIGN — Hero for phones and tablets held upright (portrait)
   No animation here: one full-screen photograph of the finished room with the Caza logo
   (assets/hero/portrait/hero-mobile.webp). The section is exactly one screen tall, so the
   page scrolls straight on to About. Desktop / landscape keeps the animated hero (hero-scene.js).
   The previous animated portrait version is kept in backup/hero-portrait-animated.js.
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
  if (section) { section.classList.add('hero--still'); section.style.setProperty('--h', '100svh'); }

  root.innerHTML = `
  <img class="hp__still" src="assets/hero/portrait/hero-mobile.webp?v=2" alt="" width="1752" height="2336" decoding="async" fetchpriority="high" draggable="false">
  <h1 class="sr-only">Caza Design — Your Dedicated Interior Partner</h1>`;

  const img = root.querySelector('.hp__still');
  const ready = new Promise(res => {
    if (img.complete && img.naturalWidth) res();
    else { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); }
  });

  const noop = () => {};
  window.CazaHero = { update: noop, layout: noop, frame: noop, snap: noop, ready, assets: [] };
})();

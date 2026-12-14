/* About section background: pause its ambient animations while the section is off screen (saves CPU/GPU). */
(() => {
  const bg = document.querySelector('#imagine .about-bg');
  if (!bg || !('IntersectionObserver' in window)) return;
  bg.classList.add('is-off');
  new IntersectionObserver(([e]) => bg.classList.toggle('is-off', !e.isIntersecting), { rootMargin: '10% 0px' })
    .observe(document.getElementById('imagine'));
})();

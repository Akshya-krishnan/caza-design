/* =========================================================
   Caza Design — background music
   An original, calm ambient piece played live with the Web Audio API (no audio file, no licence):
   warm pads + a soft felt-piano melody + a gentle bass, in D major at 76 BPM, through a soft reverb.
   The melody is generated as it plays, so it never repeats exactly.

   • Muted by default — browsers block sound until the visitor asks for it. A small "Sound" button
     turns it on/off; the choice is remembered (localStorage) and, if it was on, the music starts
     again at the visitor's first click / tap / key press on the next visit.
   • Full volume in the hero, softer (≈40 %) further down the page; fades in and out smoothly.
   • Pauses while the tab is hidden.
   ========================================================= */
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;

  const KEY = 'caza-sound';
  const BPM = 76, BEAT = 60 / BPM, BAR = BEAT * 4;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // four chords, two bars each (≈25 s loop): Dmaj9 – Bm9 – Gmaj9 – Asus2
  const CHORDS = [
    { bass: 38, pad: [57, 61, 64, 66], tones: [62, 66, 69, 73, 76] },
    { bass: 35, pad: [54, 57, 61, 62], tones: [62, 66, 69, 71, 74] },
    { bass: 31, pad: [59, 62, 66, 69], tones: [62, 66, 67, 71, 74] },
    { bass: 33, pad: [57, 59, 64, 66], tones: [64, 66, 69, 71, 76] },
  ];
  const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81];   // D major pentatonic, the melody's notes

  let ctx = null, master = null, bus = null, wet = null, meter = null, on = false, timer = 0;
  let nextBeat = 0, beatNo = 0, melodyIx = 3, scrollVol = 1;

  /* ---------- the sound engine ---------- */
  const reverbImpulse = (secs = 3.2) => {
    const len = Math.floor(ctx.sampleRate * secs), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  };
  const build = () => {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = .02; comp.release.value = .4;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 5200;   // keep it soft, never bright
    bus = ctx.createGain(); bus.gain.value = 1;
    const verb = ctx.createConvolver(); verb.buffer = reverbImpulse();
    wet = ctx.createGain(); wet.gain.value = .38;
    bus.connect(tone); bus.connect(verb); verb.connect(wet); wet.connect(tone);
    tone.connect(comp); comp.connect(master); master.connect(ctx.destination);
    meter = ctx.createAnalyser(); meter.fftSize = 2048; master.connect(meter);
  };

  // soft felt piano: a sine with a little triangle overtone, quick attack, long gentle decay
  const piano = (t, midi, vel = .5) => {
    const f = mtof(midi), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1800 + vel * 1400;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o1.type = 'sine'; o1.frequency.value = f;
    o2.type = 'triangle'; o2.frequency.value = f * 2; g2.gain.value = .12;
    const peak = .16 * vel, dur = 2.6 + (84 - midi) * .03;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + .006);
    g.gain.exponentialRampToValueAtTime(peak * .35, t + .35);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(bus);
    o1.start(t); o2.start(t); o1.stop(t + dur + .05); o2.stop(t + dur + .05);
  };
  // warm pad: two slightly detuned voices per note, slow swell in and out
  const pad = (t, notes, len) => {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = .4;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.05, t + 2.2);
    g.gain.setValueAtTime(.05, t + len - .6);
    g.gain.linearRampToValueAtTime(0, t + len + 2.2);
    notes.forEach(m => [-6, 6].forEach(cents => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = cents;
      o.connect(lp); o.start(t); o.stop(t + len + 2.4);
    }));
    lp.connect(g); g.connect(bus);
  };
  // gentle bass: a round sine under each chord
  const bass = (t, midi, len) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = mtof(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.14, t + .5);
    g.gain.setValueAtTime(.14, t + len - .8);
    g.gain.linearRampToValueAtTime(0, t + len + .6);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + .7);
  };

  // the melody wanders over the pentatonic scale, leaning on chord tones on the strong beats
  const nearestIx = midi => SCALE.reduce((b, m, i) => (Math.abs(m - midi) < Math.abs(SCALE[b] - midi) ? i : b), 0);
  const scheduleBeat = (t, n) => {
    const chord = CHORDS[Math.floor(n / 8) % CHORDS.length], inChord = n % 8, beat = n % 4;
    if (inChord === 0) { pad(t, chord.pad, BAR * 2); bass(t, chord.bass, BAR * 2); }
    // a low chord note on the first beat of each bar
    if (beat === 0) piano(t, chord.pad[0] + 12 * (Math.random() < .5 ? 0 : 1) - 12, .38);
    // the melody: sparse, with rests, so it breathes
    const playProb = beat === 0 ? .85 : beat === 2 ? .6 : .32;
    if (Math.random() < playProb) {
      if (beat === 0 || beat === 2) melodyIx = nearestIx(chord.tones[Math.floor(Math.random() * chord.tones.length)]);
      else melodyIx = Math.max(0, Math.min(SCALE.length - 1, melodyIx + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
      piano(t + (Math.random() - .5) * .02, SCALE[melodyIx], .42 + Math.random() * .22);
      // now and then a soft passing note on the off-beat
      if (Math.random() < .22) piano(t + BEAT / 2, SCALE[Math.max(0, melodyIx - 1)], .3);
    }
  };
  const scheduler = () => {
    while (nextBeat < ctx.currentTime + .4) { scheduleBeat(nextBeat, beatNo); nextBeat += BEAT; beatNo++; }
  };

  /* ---------- volume ---------- */
  const level = () => (on && !document.hidden ? .55 * scrollVol : 0);
  const fadeTo = (v, secs) => {
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(v, now + secs);
  };

  /* ---------- on / off ---------- */
  const start = async () => {
    if (!ctx) build();
    if (ctx.state !== 'running') await ctx.resume();
    if (!timer) { nextBeat = ctx.currentTime + .15; timer = setInterval(scheduler, 90); scheduler(); }
    on = true; fadeTo(level(), 2.5); paint();
  };
  const stop = () => {
    on = false; paint();
    if (!ctx) return;
    fadeTo(0, .9);
    setTimeout(() => { if (!on && ctx) { clearInterval(timer); timer = 0; ctx.suspend(); } }, 1000);
  };

  /* ---------- the button ---------- */
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'snd';
  btn.innerHTML = '<span class="snd__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="snd__txt">Sound</span>';
  document.body.appendChild(btn);
  const paint = () => {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Turn background music off' : 'Turn background music on');
    btn.querySelector('.snd__txt').textContent = on ? 'Sound on' : 'Sound off';
  };
  paint();
  btn.addEventListener('click', e => {
    e.stopPropagation();
    if (on) { stop(); try { localStorage.setItem(KEY, '0'); } catch (_) {} }
    else { start(); try { localStorage.setItem(KEY, '1'); } catch (_) {} }
  });

  // remembered as "on": start at the visitor's first click / tap / key press (what browsers allow)
  let wanted = false; try { wanted = localStorage.getItem(KEY) === '1'; } catch (_) {}
  if (wanted) {
    btn.classList.add('is-waiting');
    const first = e => {
      if (e.target && e.target.closest && e.target.closest('.snd')) return;   // the button handles itself
      ['pointerdown', 'keydown'].forEach(ev => removeEventListener(ev, first, true));
      btn.classList.remove('is-waiting');
      if (!on) start();
    };
    ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, first, true));
  }

  /* ---------- follow the page: full in the hero, softer below; sit above "Skip intro" in the hero ---------- */
  const hero = document.querySelector('.hero');
  const animatedHero = () => !window.CazaHeroPortrait;
  let lastVol = -1, lastIn = null;
  const onScroll = () => {
    if (!hero) return;
    const r = hero.getBoundingClientRect();
    const inHero = r.bottom > innerHeight * .6;
    if (inHero !== lastIn) { lastIn = inHero; btn.classList.toggle('in-hero', inHero && animatedHero()); }
    const past = Math.min(1, Math.max(0, (innerHeight - r.bottom) / innerHeight));   // 0 in the hero → 1 a screen below it
    scrollVol = 1 - .6 * past;
    if (on && Math.abs(scrollVol - lastVol) > .02) { lastVol = scrollVol; fadeTo(level(), .6); }
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // read-only status (handy for testing): is it on, and how loud is the output right now (RMS, 0–1)
  window.CazaMusic = {
    get on() { return on; },
    get state() { return ctx ? ctx.state : 'idle'; },
    level() { if (!meter) return 0; const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); return Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length); },
  };

  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return;
    if (document.hidden) { fadeTo(0, .3); }
    else { ctx.resume(); fadeTo(level(), 1.2); }
  });
})();

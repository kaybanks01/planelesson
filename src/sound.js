// All sound is made with code (Web Audio), so there are no sound files to download.
//   engines and wind, tyres on the runway, warning beeps, gear and flap motors, the touchdown thump,
//   the crash and its crackling fire, a chime, and spoken announcements (the browser's own voice).

export function createSound(makeContext) {
  let ctx = null, noiseBuf = null, master, viewFilter, viewGain, engineBus, windBus, tyreBus, warnBus, fxBus;
  let engine = null, wind = null, tyre = null;
  let muted = false, voiceOn = true, warnTimer = 0, gearTimer = 0, fireLeft = 0, crackle = 0;

  const filter = (type, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
  const bus = v => { const g = ctx.createGain(); g.gain.value = v; g.connect(viewFilter); return g; };
  const loopNoise = () => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random() * 1.5); return s; };

  // a short burst of noise that fades away (thumps, clicks, explosions)
  function noiseBurst(type, freq, vol, dur, target, freqEnd, delay = 0) {
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = filter(type, freq, 0.8), g = ctx.createGain();
    f.frequency.setValueAtTime(freq, t0);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(target || fxBus);
    src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
  }
  // a tone that glides from one pitch to another and fades (motors, chimes, booms)
  function tone(f0, f1, vol, dur, type = 'sine', target, delay = 0) {
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(target || fxBus);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // a flat beep for the warnings
  function beep(freq, dur, vol, delay = 0) {
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = filter('lowpass', 2500);
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.setValueAtTime(vol, t0 + dur - 0.02); g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(lp); lp.connect(g); g.connect(warnBus);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function speak(text) {
    if (!voiceOn || muted || typeof speechSynthesis === 'undefined' || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/°/g, ' degrees').replace(/\bkt\b/g, 'knots'));
    u.rate = 0.95;
    speechSynthesis.speak(u);
  }

  function start() { // call this from a click or key press, the browser only allows sound after one
    if (ctx) { ctx.resume && ctx.resume(); return; }
    ctx = makeContext ? makeContext() : new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 14; comp.attack.value = 0.003; comp.release.value = 0.2; // keeps loud moments from distorting
    viewFilter = filter('lowpass', 18000); viewGain = ctx.createGain();
    viewFilter.connect(viewGain); viewGain.connect(comp); comp.connect(master); master.connect(ctx.destination);
    engineBus = bus(1); windBus = bus(1); tyreBus = bus(1); warnBus = bus(0.8); fxBus = bus(1);

    // engines: roaring noise, a low rumble, and a whine that rises with the power
    const n1 = loopNoise(), bp = filter('bandpass', 400), g1 = ctx.createGain(); n1.connect(bp); bp.connect(g1); g1.connect(engineBus);
    const n2 = loopNoise(), lp = filter('lowpass', 160), g2 = ctx.createGain(); n2.connect(lp); lp.connect(g2); g2.connect(engineBus);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lp2 = filter('lowpass', 1200, 0.5), g3 = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle'; o1.connect(lp2); o2.connect(lp2); lp2.connect(g3); g3.connect(engineBus); o1.start(); o2.start();
    engine = { bp, g1, g2, o1, o2, g3 };
    // wind, and tyres rolling on the runway
    const n3 = loopNoise(), wbp = filter('bandpass', 800, 0.5), wg = ctx.createGain(); n3.connect(wbp); wbp.connect(wg); wg.connect(windBus);
    wind = { bp: wbp, g: wg };
    const n4 = loopNoise(), tlp = filter('lowpass', 280), tg = ctx.createGain(); n4.connect(tlp); tlp.connect(tg); tg.connect(tyreBus);
    tyre = { g: tg };
    [g1, g2, g3, wg, tg].forEach(g => { g.gain.value = 0; });
  }

  return {
    start,
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.7; if (muted && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); return muted; },
    toggleVoice() { voiceOn = !voiceOn; if (!voiceOn && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); return voiceOn; },
    reset() { fireLeft = 0; warnTimer = gearTimer = 0; if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); },
    speak,
    chime() { if (!ctx) return; tone(880, 880, 0.18, 0.4); tone(1175, 1175, 0.18, 0.6, 'sine', fxBus, 0.18); },
    pa(text) { if (!ctx) return; this.chime(); setTimeout(() => speak(text), 500); },
    gearMove() { if (!ctx) return; tone(190, 120, 0.06, 1.6, 'sawtooth'); noiseBurst('lowpass', 500, 0.4, 0.3); noiseBurst('lowpass', 400, 0.5, 0.35, fxBus, 0, 1.6); },
    flapMove() { if (!ctx) return; tone(260, 200, 0.05, 0.9, 'sawtooth'); },
    touchdown(rate) {
      if (!ctx) return;
      const v = Math.min(1, 0.35 + rate * 0.2);
      tone(90, 35, v, 0.4);                                    // the thump
      noiseBurst('lowpass', 600, 0.6 * v, 0.3);
      if (rate < 5) noiseBurst('highpass', 1800, 0.15, 0.3);   // tyres chirp
    },
    crash() {
      if (!ctx) return;
      noiseBurst('lowpass', 3000, 1.0, 2.2, fxBus, 80);
      tone(70, 28, 1.0, 1.8);
      fireLeft = 25;
    },
    // called every frame. s: { playing, throttle, speed, onGround, crashed, view, stall, gearWarn }
    update(dt, s) {
      if (!ctx) return;
      const t = ctx.currentTime, on = s.playing && !s.crashed ? 1 : 0, th = s.throttle;
      engine.bp.frequency.setTargetAtTime(250 + 1800 * th, t, 0.3);
      engine.g1.gain.setTargetAtTime(on * (0.05 + 0.26 * th), t, 0.3);
      engine.g2.gain.setTargetAtTime(on * (0.06 + 0.24 * th), t, 0.3);
      engine.o1.frequency.setTargetAtTime(140 + 520 * th, t, 0.4);
      engine.o2.frequency.setTargetAtTime(143 + 523 * th, t, 0.4);
      engine.g3.gain.setTargetAtTime(on * (0.012 + 0.07 * th), t, 0.3);
      const v = Math.min(s.speed / 70, 1.3);
      wind.bp.frequency.setTargetAtTime(500 + 1500 * v, t, 0.3);
      wind.g.gain.setTargetAtTime(on * (s.onGround ? v * 0.05 : v * v * 0.32), t, 0.3);
      tyre.g.gain.setTargetAtTime(on * (s.onGround ? Math.min(s.speed / 40, 1) * 0.3 : 0), t, 0.15);
      // inside the plane everything sounds muffled
      viewFilter.frequency.setTargetAtTime(s.view === 'cabin' ? 700 : s.view === 'cockpit' ? 3500 : 18000, t, 0.2);
      viewGain.gain.setTargetAtTime(s.view === 'cabin' ? 0.7 : 1, t, 0.2);
      // warnings: a fast beep for a stall, a two-tone chime for the gear
      if (on && s.stall) { warnTimer -= dt; if (warnTimer <= 0) { beep(900, 0.16, 0.3); warnTimer = 0.34; } } else warnTimer = 0;
      if (on && s.gearWarn) { gearTimer -= dt; if (gearTimer <= 0) { beep(660, 0.18, 0.22); beep(520, 0.22, 0.22, 0.22); gearTimer = 1.3; } } else gearTimer = 0;
      // the fire crackles after a crash, weaker and weaker
      if (fireLeft > 0) {
        fireLeft -= dt; crackle -= dt;
        if (crackle <= 0) { noiseBurst('highpass', 1200 + Math.random() * 2000, 0.05 + Math.random() * 0.14 * (fireLeft / 25), 0.05); crackle = 0.03 + Math.random() * 0.12; }
      }
    }
  };
}
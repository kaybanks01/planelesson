import { state } from './flight.js';

// On-screen flight controls for phones and tablets. They press the same keys the keyboard does, so none of the
// game code has to change. Left thumb: the stick. Right thumb: power and the gear, flaps and brake buttons.
// Everything is sized from the screen, and the middle of the screen is left free.

export const isTouch = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

const press = (key, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key }));
const tap = key => { press(key, true); press(key, false); };
const buzz = () => { if (navigator.vibrate) navigator.vibrate(8); };

export function createTouchControls() {
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;display:none';
  document.body.appendChild(root);

  const make = (parent, css = '') => {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;touch-action:none;user-select:none;-webkit-user-select:none;' + css;
    parent.appendChild(d);
    return d;
  };
  const buttons = [];
  const button = (label, onDown, onUp) => {
    const b = make(root, 'pointer-events:auto;display:flex;align-items:center;justify-content:center;background:rgba(6,16,31,.72);color:#fff;border:1px solid rgba(255,255,255,.4);border-radius:14px;font:600 13px system-ui,sans-serif');
    b.textContent = label;
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.background = 'rgba(42,95,176,.85)'; buzz(); onDown(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { b.style.background = 'rgba(6,16,31,.72)'; if (onUp) onUp(); }));
    buttons.push(b);
    return b;
  };

  // ---- the stick: slide up = nose down, slide down = nose up, left and right = roll ----
  const stick = make(root, 'pointer-events:auto;border-radius:50%;background:rgba(6,16,31,.5);border:2px solid rgba(255,255,255,.4)');
  const knob = make(stick, 'border-radius:50%;background:rgba(255,255,255,.85);pointer-events:none');
  const held = {};
  let dragging = false;
  const setStick = (dx, dy) => {
    const r = stick.offsetWidth * 0.3;
    knob.style.transform = `translate(${dx * r}px, ${dy * r}px)`;
    const want = { ArrowUp: dy < -0.3, ArrowDown: dy > 0.3, ArrowLeft: dx < -0.3, ArrowRight: dx > 0.3 };
    for (const k in want) if (want[k] !== !!held[k]) { held[k] = want[k]; press(k, want[k]); }
  };
  const moveStick = e => {
    const r = stick.getBoundingClientRect(), half = r.width / 2;
    let dx = (e.clientX - r.left - half) / half, dy = (e.clientY - r.top - half) / half;
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    setStick(dx, dy);
  };
  stick.addEventListener('pointerdown', e => { dragging = true; stick.setPointerCapture(e.pointerId); moveStick(e); });
  stick.addEventListener('pointermove', e => { if (dragging) moveStick(e); });
  ['pointerup', 'pointercancel'].forEach(ev => stick.addEventListener(ev, () => { dragging = false; setStick(0, 0); }));

  // ---- the power bar: slide up for more power ----
  const bar = make(root, 'pointer-events:auto;border-radius:12px;background:rgba(6,16,31,.5);border:2px solid rgba(255,255,255,.4);overflow:hidden');
  const fill = make(bar, 'left:0;bottom:0;width:100%;height:0;background:rgba(74,168,255,.8);pointer-events:none');
  make(bar, 'left:0;top:4px;width:100%;text-align:center;color:#fff;font:600 10px system-ui,sans-serif;pointer-events:none').textContent = 'POWER';
  let thrDrag = false;
  const setThrottle = e => { const r = bar.getBoundingClientRect(); state.throttle = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)); };
  bar.addEventListener('pointerdown', e => { thrDrag = true; bar.setPointerCapture(e.pointerId); setThrottle(e); });
  bar.addEventListener('pointermove', e => { if (thrDrag) setThrottle(e); });
  ['pointerup', 'pointercancel'].forEach(ev => bar.addEventListener(ev, () => { thrDrag = false; }));

  // ---- gear, flaps, brake, and the two rudder buttons ----
  const gear = button('GEAR', () => tap('g'));
  const flaps = button('FLAPS', () => tap('f'));
  const brake = button('BRAKE', () => press('b', true), () => press('b', false));
  const rudderL = button('⟲', () => press('a', true), () => press('a', false));
  const rudderR = button('⟳', () => press('d', true), () => press('d', false));

  // ---- a message for phones held upright ----
  const turn = document.createElement('div');
  turn.style.cssText = 'position:fixed;inset:0;background:#06101f;color:#fff;font:600 18px system-ui,sans-serif;display:none;align-items:center;justify-content:center;text-align:center;padding:24px;z-index:30';
  turn.textContent = '↻ Turn your phone sideways to play';
  document.body.appendChild(turn);

  // ---- layout, from the size of the screen ----
  const place = (el, css) => Object.assign(el.style, css);
  function layout() {
    const w = innerWidth, h = innerHeight, u = Math.min(Math.min(w, h) / 100, 6), pad = 3 * u;
    turn.style.display = h > w * 1.1 ? 'flex' : 'none';
    const s = Math.max(96, Math.min(150, 38 * u)), k = s * 0.36;
    place(stick, { left: pad + 'px', bottom: pad + 'px', width: s + 'px', height: s + 'px' });
    place(knob, { left: (s - k) / 2 - 2 + 'px', top: (s - k) / 2 - 2 + 'px', width: k + 'px', height: k + 'px' });
    const bw = Math.max(44, 12 * u), bh = Math.max(110, Math.min(170, 44 * u));
    place(bar, { right: pad + 'px', bottom: pad + 'px', width: bw + 'px', height: bh + 'px' });
    const aw = Math.max(62, 20 * u), ah = Math.max(36, 11 * u), gap = 2 * u + 2, right = pad + bw + 2 * u;
    [brake, flaps, gear].forEach((b, i) => place(b, { right: right + 'px', bottom: pad + i * (ah + gap) + 'px', width: aw + 'px', height: ah + 'px' }));
    const rw = Math.max(46, 14 * u);
    place(rudderL, { left: w / 2 - rw - gap / 2 + 'px', bottom: pad + 'px', width: rw + 'px', height: ah + 'px', fontSize: '20px' });
    place(rudderR, { left: w / 2 + gap / 2 + 'px', bottom: pad + 'px', width: rw + 'px', height: ah + 'px', fontSize: '20px' });
  }
  layout();
  addEventListener('resize', layout);
  addEventListener('orientationchange', layout);

  let lastThrottle = -1;
  return {
    setRole(role) {
      const ai = role === 'copilot' || role === 'passenger';
      root.style.display = ai ? 'none' : 'block'; // the AI roles need only the buttons along the top
      layout();
    },
    hide() { root.style.display = 'none'; setStick(0, 0); },
    update() {
      const t = Math.round(state.throttle * 100);
      if (t !== lastThrottle) { lastThrottle = t; fill.style.height = t + '%'; }
    }
  };
}
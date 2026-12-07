import { GROUND_HEIGHT } from './plane.js';

// The student's lesson: eight steps. Each step ticks itself off when you do it.
const STEPS = [
  ['Set the flaps to 10° (F key)', s => s.flaps === 10],
  ['Push the throttle to 100% (hold W)', s => s.throttle > 0.95],
  ['Accelerate down the runway to 75 kt', (s, ft, kt) => kt >= 75],
  ['Pull back gently (Down arrow) to take off', s => !s.onGround],
  ['Raise the landing gear (G key)', s => !s.gear],
  ['Climb to 400 ft, then turn back toward the runway (use the map)', (s, ft) => ft >= 400],
  ['Slow down (hold S), lower the gear (G) and set the flaps to 20° or more (F)', s => s.gear && s.flaps >= 20],
  ['Descend, land gently on the runway, then brake (B) to a stop', () => false]
];

export function createLesson() {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;top:56px;right:10px;width:310px;max-height:70vh;overflow:auto;background:#0a1220e6;color:white;font:14px sans-serif;' +
    'border:1px solid #ffffff44;border-radius:12px;padding:12px;display:none;z-index:4;line-height:1.4';
  document.body.appendChild(box);
  let index = 0;

  function render() {
    box.innerHTML = '<b style="font-size:16px">Flight lesson</b><br><br>' + STEPS.map(([text], n) => {
      const mark = n < index ? '✓' : n === index ? '▶' : '○';
      const style = n < index ? 'color:#6f6;' : n === index ? 'color:#ffd24a;font-weight:bold;' : 'opacity:.6;';
      return `<div style="${style}margin-bottom:6px">${mark} ${n + 1}. ${text}</div>`;
    }).join('');
  }

  return {
    show() { box.style.display = 'block'; render(); },
    hide() { box.style.display = 'none'; },
    reset() { index = 0; render(); },
    get index() { return index; },
    get total() { return STEPS.length; },
    current() { return STEPS[index][0]; },
    update(state, plane) {
      const ft = (plane.position.y - GROUND_HEIGHT) * 3.281, kt = state.speed * 1.944;
      if (index < STEPS.length - 1 && STEPS[index][1](state, ft, kt)) { index++; render(); }
    }
  };
}
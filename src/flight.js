import { GROUND_HEIGHT } from './plane.js';

const keys = {};
export const state = {};

// When input.auto is true, these values fly the plane instead of the keyboard (the AI captain uses them).
export const input = { auto: false, throttle: 0, pull: 0, bank: 0, rudder: 0, brake: false };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (e.key.startsWith('Arrow')) e.preventDefault();
  if (e.repeat || input.auto) return;
  if (k === 'g' && !state.onGround && !state.crashed) state.gear = !state.gear; // gear: only in the air
  if (k === 'f') state.flaps = (state.flaps + 10) % 40;                          // flaps: 0, 10, 20, 30
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

export function resetFlight(plane) {
  Object.assign(state, {
    speed: 0, throttle: 0, pitch: 0, roll: 0, yaw: 0, vy: 0,
    onGround: true, inAir: false, gear: true, flaps: 0, crashed: false, message: '', landing: null
  });
  plane.position.set(-900, GROUND_HEIGHT, 0);
}

function landed(s) {
  const rate = -s.vy; // metres per second downward
  s.landing = { rate, speed: s.speed * 1.944, flaps: s.flaps };
  if (!s.gear) {
    s.crashed = true;
    s.message = 'CRASH: landing gear was up. Press R to restart.';
  } else if (rate > 6) {
    s.crashed = true;
    s.message = 'CRASH: too hard (' + rate.toFixed(1) + ' m/s down). Press R to restart.';
  } else {
    s.message = 'Touchdown: ' + rate.toFixed(1) + ' m/s down' + (rate < 2 ? ' - smooth!' : rate < 4 ? ' - OK' : ' - hard');
  }
  if (s.crashed) s.speed = 0;
}

export function updateFlight(plane, dt) {
  const s = state;
  plane.userData.gear.visible = s.gear;
  if (s.crashed) return;

  const wasOnGround = s.onGround;
  const stallSpeed = 36 - s.flaps * 0.2; // flaps let you fly slower

  // controls: from the keyboard, or from the AI captain
  let pull, bank, rudder, brake;
  if (input.auto) {
    s.throttle += clamp(input.throttle - s.throttle, -dt, dt);
    pull = input.pull; bank = input.bank; rudder = input.rudder; brake = input.brake;
  } else {
    if (keys['w']) s.throttle = Math.min(1, s.throttle + 0.5 * dt);
    if (keys['s']) s.throttle = Math.max(0, s.throttle - 0.5 * dt);
    pull = (keys['arrowdown'] ? 1 : 0) - (keys['arrowup'] ? 1 : 0);
    bank = (keys['arrowright'] ? 1 : 0) - (keys['arrowleft'] ? 1 : 0);
    rudder = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
    brake = !!keys['b'];
  }

  // lift: 0 when too slow, 1 when fast enough
  const lift = Math.min(1, Math.max(0, (s.speed - stallSpeed * 0.75) / (stallSpeed * 0.25)));

  // speed = engine push minus drag (gear and flaps add drag)
  let accel = s.throttle * 7 - 0.0014 * s.speed * s.speed * (1 + (s.gear ? 0.3 : 0) + s.flaps / 75);
  if (s.onGround) accel -= 0.3 + (brake ? 6 : 0);
  s.speed = Math.max(0, s.speed + accel * dt);

  // pitch: pulling raises the nose
  if (!s.onGround || s.speed > stallSpeed * 0.6) s.pitch += pull * 0.45 * dt;
  else s.pitch *= 1 - 2 * dt;
  if (!s.onGround) {
    s.pitch += (0.04 - s.pitch) * 0.12 * dt * (1 - Math.abs(pull));
    s.pitch -= (1 - lift) * 0.35 * dt;
  }
  s.pitch = Math.max(s.onGround ? 0 : -0.35, Math.min(0.25, s.pitch));

  // climb or sink
  let vyTarget;
  if (s.onGround) vyTarget = (lift > 0.9 && s.pitch > 0.06) ? s.speed * Math.sin(s.pitch) : 0;
  else vyTarget = s.speed * Math.sin(s.pitch) * lift - (1 - lift) * 14;
  s.vy += (vyTarget - s.vy) * Math.min(1, dt * 1.8);
  plane.position.y += s.vy * dt;

  if (plane.position.y > GROUND_HEIGHT + 0.3) s.inAir = true;
  if (plane.position.y <= GROUND_HEIGHT) {
    if (s.inAir) { s.inAir = false; landed(s); } // we were really in the air: this is a touchdown
    plane.position.y = GROUND_HEIGHT;
    s.vy = Math.max(0, s.vy);
  }
  s.onGround = plane.position.y <= GROUND_HEIGHT + 0.02;
  if (wasOnGround && !s.onGround) s.message = '';

  // roll and rudder
  if (s.onGround) {
    s.roll *= 0.9;
    if (s.speed > 0.3) s.yaw -= rudder * 0.35 * Math.min(1, s.speed / 8) * dt;
  } else {
    s.roll += bank * 0.9 * dt - s.roll * 0.25 * dt * (1 - Math.abs(bank));
    s.roll = Math.max(-1, Math.min(1, s.roll));
    s.yaw -= (9.81 * Math.tan(s.roll) / Math.max(s.speed, 25) + rudder * 0.1) * dt;
  }

  // move forward in the direction the nose points
  plane.position.x += Math.cos(s.yaw) * s.speed * dt;
  plane.position.z -= Math.sin(s.yaw) * s.speed * dt;

  plane.rotation.order = 'YZX';
  plane.rotation.set(s.roll, s.yaw, s.pitch);
}
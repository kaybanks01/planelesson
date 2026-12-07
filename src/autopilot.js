import { state, input } from './flight.js';
import { GROUND_HEIGHT } from './plane.js';

// The AI captain. It flies the plane through the same controls you use, so the yokes and
// throttle levers in the cockpit move for real. Pattern: take off, climb, fly a rectangle over
// the airport, land. It never leaves the clear strip beside the runway, so it hits no building.

const G = GROUND_HEIGHT;
const TAN3 = Math.tan(3 * Math.PI / 180);
const TOUCHDOWN_X = -800;   // where it aims to touch down
const PATTERN_ALT = 150;    // metres
const WP = [[1800, -60], [-3600, -420], [-3600, -250]];
export const PATTERN = WP; // the map draws this route

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function createAutopilot() {
  let phase = 'takeoff', wp = 0;

  return {
    get phase() { return phase; },
    reset() { phase = 'takeoff'; wp = 0; },
    update(plane) {
      const s = state, x = plane.position.x, z = plane.position.z, alt = plane.position.y - G;
      let tSpd = 45, vyT = 0, rollT = 0, rudder = 0, pitchWant = null;

      // the roll angle that turns the nose toward a point
      const steerTo = (tx, tz, gain) => -clamp(wrap(Math.atan2(-(tz - z), tx - x) - s.yaw) * gain, -0.7, 0.7);
      // rudder that keeps the plane on the runway centre line
      const centre = () => -clamp(wrap(clamp(z * 0.004, -0.08, 0.08) - s.yaw) * 6, -1, 1);

      if (phase === 'takeoff') {
        s.gear = true; s.flaps = 10;
        rudder = centre();
        pitchWant = s.speed > 40 ? 0.12 : 0;
        if (alt > 6) phase = 'climb';
      } else if (phase === 'climb' || phase === 'pattern') {
        tSpd = alt < 60 ? 52 : 46;
        vyT = clamp((PATTERN_ALT - alt) * 0.25, -6, alt < 60 ? 6 : 8);
        if (alt > 30) s.gear = false;
        if (alt > 70 && s.speed > 44) s.flaps = 0;
        if (alt > PATTERN_ALT - 10 && phase === 'climb') phase = 'pattern';
        if (alt > 50) {
          const w = WP[wp];
          rollT = steerTo(w[0], w[1], 1.5);
          if (Math.hypot(w[0] - x, w[1] - z) < 250) { wp++; if (wp >= WP.length) phase = 'final'; }
        }
      } else if (phase === 'final' || phase === 'flare') {
        tSpd = phase === 'flare' ? 41 : 44;
        s.gear = true; s.flaps = alt < 60 ? 30 : 20;
        rollT = steerTo(x + 500, 0, 1.3);
        const ideal = Math.max(0, TOUCHDOWN_X - x) * TAN3; // height above the ground on a 3 degree glide path
        vyT = ideal < PATTERN_ALT ? -s.speed * TAN3 + (ideal - alt) * 0.2 : clamp((PATTERN_ALT - alt) * 0.25, -4, 6);
        if (alt < 12) phase = 'flare';
        if (phase === 'flare') vyT = -Math.max(0.4, alt * 0.3);
        if (s.onGround) phase = 'rollout';
      } else { // rollout and done
        tSpd = 0;
        rudder = centre();
        pitchWant = 0;
        if (s.speed < 1) phase = 'done';
      }

      // pitch: aim for the climb rate we want
      if (pitchWant === null) pitchWant = Math.asin(clamp(vyT / Math.max(s.speed, 20), -0.4, 0.4));
      input.pull = clamp((pitchWant - s.pitch) * 4, -1, 1);

      // throttle: the power that holds the wanted speed, plus a correction
      const hold = 0.0014 * tSpd * tSpd * (1 + (s.gear ? 0.3 : 0) + s.flaps / 75) / 7;
      if (phase === 'takeoff') input.throttle = 1;
      else if (phase === 'rollout' || phase === 'done') input.throttle = 0;
      else input.throttle = clamp(hold + (tSpd - s.speed) * 0.15, 0, 1);

      input.bank = clamp((rollT - s.roll) * 3, -1, 1);
      input.rudder = rudder;
      input.brake = phase === 'rollout' || phase === 'done';
    }
  };
}
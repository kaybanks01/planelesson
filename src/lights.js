import * as THREE from 'three';
import { glowTexture } from './glow.js';

// The plane's own lights at night: red on the left wing tip, green on the right, a white flash on the tail,
// and a landing light that shines on the runway ahead.
export function createPlaneLights(plane) {
  const tex = glowTexture();
  const lamp = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    s.scale.set(size, size, 1);
    s.visible = false;
    plane.add(s);
    return s;
  };
  const red = lamp(0xff2020, 6), green = lamp(0x20ff40, 6), strobe = lamp(0xffffff, 10);

  const landing = new THREE.SpotLight(0xfff0d0, 2.4, 600, 0.32, 0.6, 0);
  landing.position.set(16, -0.5, 0);
  landing.target.position.set(90, -12, 0);
  landing.visible = false;
  plane.add(landing, landing.target);

  let night = false, placed = false;
  return {
    setNight(on) { night = on; landing.visible = on; },
    update(t) {
      const spots = plane.userData.lightSpots; // found by model.js when the 3D model has loaded
      if (spots && !placed) {
        red.position.copy(spots.left); green.position.copy(spots.right); strobe.position.copy(spots.tail);
        placed = true;
      }
      red.visible = green.visible = night && placed;
      strobe.visible = night && placed && (t % 1.2) < 0.12; // a short flash about once a second
    }
  };
}
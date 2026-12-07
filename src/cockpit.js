import * as THREE from 'three';
import { pilotLook, createPilot } from './human.js';

// An airliner cockpit built from simple shapes: shell, windshield frame, dashboard with five live
// screens, pedestal with throttle / flap / gear levers, two yokes, seats, overhead panel and a pilot.
export function createCockpit(plane, displays) {
  const group = new THREE.Group();
  plane.add(group);

  const mat = color => new THREE.MeshStandardMaterial({ color });
  const box = (w, h, d, color, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const ball = (r, color, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const texture = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // a flat picture on a panel, facing the pilot (toward -X)
  const facePanel = (tex, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    m.rotation.y = -Math.PI / 2;
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  // ---------- shell: floor, ceiling, rear wall with door, side walls with window openings ----------
  box(2.6, 0.1, 2.4, 0x3a3f47, 2.8, -0.9, 0);
  box(2.6, 0.08, 2.4, 0x2a2f36, 2.8, 1.04, 0);
  box(0.1, 2.0, 2.4, 0x2f343c, 1.55, 0.1, 0);
  box(0.04, 1.6, 0.7, 0x474d57, 1.49, -0.05, 0);
  [-1.2, 1.2].forEach(z => {
    box(2.6, 1.2, 0.08, 0x2f343c, 2.8, -0.3, z);   // lower side wall
    box(2.6, 0.1, 0.08, 0x2f343c, 2.8, 1.0, z);    // upper side strip
    box(0.12, 0.8, 0.1, 0x20242a, 1.95, 0.65, z);  // rear window post
    box(0.12, 0.8, 0.1, 0x20242a, 3.7, 0.65, z);   // front window post
  });

  // windshield frame: header and five posts
  box(0.12, 0.1, 2.4, 0x15181d, 4.05, 1.0, 0);
  [-1.1, -0.55, 0, 0.55, 1.1].forEach(z => box(0.08, 0.65, 0.07, 0x15181d, 4.05, 0.68, z));

  // ---------- dashboard, glareshield and the five live screens ----------
  box(0.6, 0.95, 2.4, 0x23272e, 4.2, -0.12, 0);   // front face at x = 3.9
  box(0.3, 0.06, 2.4, 0x111418, 4.05, 0.36, 0);   // glareshield, flush with the dashboard so it hides no screen
  const screenTex = {};
  Object.keys(displays.canvases).forEach(k => {
    screenTex[k] = new THREE.CanvasTexture(displays.canvases[k]);
    screenTex[k].colorSpace = THREE.SRGBColorSpace;
  });
  [[-0.94, 'pfd'], [-0.47, 'nd'], [0, 'eicas'], [0.47, 'nd'], [0.94, 'pfd']].forEach(([z, k]) => {
    box(0.02, 0.5, 0.5, 0x0a0c10, 3.895, 0.08, z);              // bezel
    facePanel(screenTex[k], 0.46, 0.46, 3.88, 0.08, z);
  });
  // lower panel: rows of knobs and buttons
  facePanel(texture(512, 64, g => {
    g.fillStyle = '#1b1e24'; g.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = ['#777', '#c33', '#e6a23c', '#4c4'][i % 4];
      g.beginPath(); g.arc(14 + i * 21, 20 + (i % 3) * 14, 6, 0, 7); g.fill();
    }
  }), 2.0, 0.25, 3.885, -0.32, 0);

  // warning lights above the screens
  [[-0.7, 0xdd2222], [-0.62, 0xe6a23c], [0.62, 0xe6a23c], [0.7, 0x22cc44]].forEach(([z, c]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: c }));
    m.position.set(3.88, 0.34, z);
    group.add(m);
  });

  // gear lever with three lights (green when the gear is down)
  box(0.02, 0.22, 0.03, 0x000000, 3.88, -0.3, 0.55);
  const gearKnob = ball(0.05, 0xffffff, 3.85, -0.4, 0.55);
  const gearLights = [0.5, 0.57, 0.64].map(z => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0x22ff55 }));
    m.position.set(3.88, -0.14, z);
    group.add(m);
    return m;
  });

  // ---------- pedestal: throttle levers and flap lever ----------
  box(0.9, 0.5, 0.45, 0x555d68, 3.3, -0.65, 0);
  const lever = (z, color) => {
    const g = new THREE.Group();
    g.position.set(3.3, -0.4, z);
    group.add(g);
    box(0.05, 0.35, 0.05, 0x222222, 0, 0.17, 0, g);
    ball(0.05, color, 0, 0.37, 0, g);
    return g;
  };
  const throttles = [lever(-0.09, 0x333333), lever(0.09, 0x333333)];
  const flapLever = lever(0.3, 0x2ecc40);
  lever(-0.3, 0xcc3333).rotation.z = 0.35; // speed brake (does not move yet)

  // ---------- overhead panel ----------
  const overhead = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshBasicMaterial({
    map: texture(256, 300, g => {
      g.fillStyle = '#3d444d'; g.fillRect(0, 0, 256, 300);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = ['#ddd', '#e6a23c', '#4c4', '#222', '#c44'][i % 5];
        g.fillRect(10 + (i % 6) * 40, 10 + Math.floor(i / 6) * 28, 22, 14);
      }
    })
  }));
  overhead.rotation.x = Math.PI / 2;
  overhead.position.set(3.2, 0.99, 0);
  group.add(overhead);

  // ---------- yokes ----------
  const makeYoke = (z, hands) => {
    const g = new THREE.Group();
    g.position.set(3.2, -0.18, z);
    group.add(g);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 16), mat(0x111111));
    wheel.rotation.y = Math.PI / 2;
    g.add(wheel);
    box(0.25, 0.04, 0.04, 0x111111, 0.13, 0, 0, g);
    box(0.05, 0.6, 0.05, 0x333333, 3.3, -0.5, z);
    if (hands) [-0.17, 0.17].forEach(h => ball(0.045, 0xe0b08a, 0, 0, h, g));
    return g;
  };
  const yokeL = makeYoke(-0.6, false), yokeR = makeYoke(0.6, false);

  // ---------- seats ----------
  [-0.6, 0.6].forEach(z => {
    box(0.55, 0.15, 0.55, 0x3a4a66, 2.75, -0.55, z);
    box(0.12, 0.95, 0.5, 0x3a4a66, 2.45, -0.05, z);
    box(0.1, 0.22, 0.32, 0x2c3850, 2.45, 0.55, z);
    [-0.3, 0.3].forEach(o => box(0.45, 0.06, 0.07, 0x20242a, 2.75, -0.3, z + o));
  });

  // ---------- the captain (left seat) and the first officer (right seat), in uniform ----------
  // joints in the cockpit's own space; the arms are worked out every frame so the hands stay on the yoke
  const pilotJoints = zc => {
    const J = (x, y, z) => new THREE.Vector3(x, y, zc + z);
    return {
      pelvis: J(2.62, -0.37, 0), neck: J(2.68, 0.24, 0), head: J(2.7, 0.44, 0),
      shoulder: [J(2.68, 0.17, -0.19), J(2.68, 0.17, 0.19)],
      elbow: [J(2.8, -0.1, -0.24), J(2.8, -0.1, 0.24)], hand: [J(3.2, -0.18, -0.17), J(3.2, -0.18, 0.17)],
      hip: [J(2.67, -0.38, -0.1), J(2.67, -0.38, 0.1)],
      knee: [J(3.1, -0.42, -0.11), J(3.1, -0.42, 0.11)],
      ankle: [J(3.35, -0.78, -0.11), J(3.35, -0.78, 0.11)]
    };
  };
  const captain = createPilot(pilotJoints(-0.6), pilotLook(31));
  const officer = createPilot(pilotJoints(0.6), pilotLook(52));
  group.add(captain.body, captain.arms, officer.body, officer.arms);
  const grips = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function reachYokes() {
    yokeL.updateMatrix(); yokeR.updateMatrix();
    grips[0].set(0, 0, -0.17).applyMatrix4(yokeL.matrix); grips[1].set(0, 0, 0.17).applyMatrix4(yokeL.matrix);
    grips[2].set(0, 0, -0.17).applyMatrix4(yokeR.matrix); grips[3].set(0, 0, 0.17).applyMatrix4(yokeR.matrix);
    captain.reach([grips[0], grips[1]]);
    officer.reach([grips[2], grips[3]]);
  }

  const dome = new THREE.PointLight(0xffe0b0, 0, 12, 0); // soft light over the cockpit at night
  dome.position.set(2.8, 0.8, 0);
  group.add(dome);

  return {
    group,
    setNight(on) { dome.intensity = on ? 1.1 : 0; },
    // the camera sits in one pilot's head, so that pilot's body is hidden (his arms stay, as your own hands)
    setViewer(view) { captain.body.visible = view === 'copilot'; officer.body.visible = view !== 'copilot'; },
    update(state) {
      if (group.visible) Object.values(screenTex).forEach(t => { t.needsUpdate = true; });
      [yokeL, yokeR].forEach(y => {
        y.rotation.x = state.roll * 0.9;           // the wheel turns with the roll
        y.position.x = 3.2 - state.pitch * 0.15;   // and comes toward you when the nose is up
      });
      reachYokes();
      throttles.forEach(t => { t.rotation.z = 0.35 - state.throttle * 0.7; });
      flapLever.rotation.z = 0.35 - state.flaps / 30 * 0.7;
      gearKnob.position.y = state.gear ? -0.4 : -0.2;
      gearLights.forEach(l => l.material.color.setHex(state.gear ? 0x22ff55 : 0x153020));
    }
  };
}
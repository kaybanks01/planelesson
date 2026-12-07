import * as THREE from 'three';
import { personLook, attendantLook, seatedJoints, standingJoints, instancedPeople, createFigure } from './human.js';

// The passenger cabin: a round tube with real window openings, floor, ceiling lights, overhead bins,
// 20 rows of 3 + 3 seats, passengers, and a wing and an engine outside the window.
// Seen only in the Passenger role. Everything is built in code, so there is no file to download.

export const CABIN_FLOOR = 2.6; // height of the cabin floor, in plane coordinates
const F = CABIN_FLOOR;
const ROWS = 20, PITCH = 0.85, X_FIRST = 7;                      // the front row is at x = 7
const SEAT_Z = [-1.375, -0.925, -0.475, 0.475, 0.925, 1.375];    // three seats, the aisle, three seats
const R = 1.7, YC = F + 0.9;                                     // cabin radius, and the height of its centre line
const X_BACK = -10.6, X_FRONT = 8.4;
const VIEWER = { row: 8, z: 1.375 };                             // the window seat where the camera sits

// the same input always gives the same number, so the passengers never change
function rnd(a, b) { const s = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return s - Math.floor(s); }

export function createCabin(plane) {
  const group = new THREE.Group();
  plane.add(group);

  const mat = c => new THREE.MeshStandardMaterial({ color: c });
  const box = (w, h, d, c, x, y, z, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
    m.position.set(x, y, z); m.rotation.x = rx; group.add(m); return m;
  };

  // ---------- the tube: 24 planks, with window gaps on both sides ----------
  const N = 24, seg = 2 * R * Math.tan(Math.PI / N) + 0.02, len = X_FRONT - X_BACK, xc = (X_FRONT + X_BACK) / 2;
  for (let a = 0; a < N; a++) {
    const th = a * 2 * Math.PI / N, y = YC + R * Math.cos(th), z = R * Math.sin(th);
    const color = a >= 8 && a <= 16 ? 0x59606b : 0xe9e2d3; // darker lower walls
    if (a === 6 || a === 18) { // the window line: pillars between the windows
      for (let i = -2; i <= ROWS + 1; i++) box(PITCH - 0.4, 0.03, seg, color, X_FIRST - i * PITCH - PITCH / 2, y, z, th);
    } else {
      box(len, 0.03, seg, color, xc, y, z, th);
    }
  }
  const cap = (x, color) => { // front and back walls
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.1, 24), mat(color));
    m.rotation.z = Math.PI / 2; m.position.set(x, YC, 0); group.add(m);
  };
  cap(X_FRONT, 0x6b7280); cap(X_BACK, 0x6b7280);

  // floor with a red carpet down the aisle, ceiling lights, overhead bins
  box(len, 0.06, 2.95, 0x3b4252, xc, F - 0.03, 0);
  box(len, 0.02, 0.4, 0x8a2b2b, xc, F + 0.005, 0);
  [-0.4, 0.4].forEach(z => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len - 1, 0.02, 0.15), new THREE.MeshBasicMaterial({ color: 0xfff6dd }));
    m.position.set(xc, YC + R - 0.03, z); group.add(m);
  });
  [-0.95, 0.95].forEach(z => box(len - 1, 0.4, 0.5, 0xd9d2c4, xc, F + 1.95, z));

  // ---------- seats and passengers: thousands of copies for the price of a few ----------
  const seats = [];
  for (let r = 0; r < ROWS; r++) SEAT_Z.forEach(z => seats.push({ r, x: X_FIRST - r * PITCH, z }));
  const instanced = (geo, color, n) => { const m = new THREE.InstancedMesh(geo, mat(color), n); group.add(m); return m; };
  const pans = instanced(new THREE.BoxGeometry(0.5, 0.1, 0.45), 0x2f4a7a, seats.length);
  const backs = instanced(new THREE.BoxGeometry(0.1, 0.75, 0.45), 0x2f4a7a, seats.length);
  const rests = instanced(new THREE.BoxGeometry(0.08, 0.25, 0.3), 0xdde3ea, seats.length);
  const M = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion();
  const place = (mesh, i, x, y, z) => { M.compose(new THREE.Vector3(x, y, z), q, one); mesh.setMatrixAt(i, M); };
  seats.forEach((s, i) => {
    place(pans, i, s.x, F + 0.45, s.z);
    place(backs, i, s.x - 0.25, F + 0.85, s.z);
    place(rests, i, s.x - 0.25, F + 1.3, s.z);
  });

  const people = seats.filter(s => !(s.r === VIEWER.row && s.z === VIEWER.z) && rnd(s.r, s.z) < 0.7);
  instancedPeople(group, people.map((s, i) => {
    const look = personLook(i * 3 + s.r);
    return { joints: seatedJoints(look.scale), look, origin: new THREE.Vector3(s.x, F, s.z) };
  }));
  [pans, backs, rests].forEach(m => { m.frustumCulled = false; });

  // two flight attendants at the front, facing down the aisle
  [-0.55, 0.55].forEach((z, i) => {
    const f = createFigure(standingJoints(1), attendantLook(i + 5));
    f.position.set(7.9, F, z); f.rotation.y = Math.PI;
    group.add(f);
  });

  // ---------- outside the right-hand windows: the wing and an engine ----------
  const wingShape = new THREE.Shape();
  wingShape.moveTo(3.2, 1.8); wingShape.lineTo(-2.4, 1.8); wingShape.lineTo(-8.5, 18); wingShape.lineTo(-4.0, 18); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.3, bevelEnabled: false });
  wingGeo.rotateX(Math.PI / 2); // lay it flat: the shape's y becomes the world z
  const wing = new THREE.Mesh(wingGeo, mat(0xdde3ea));
  wing.position.y = F - 0.45;
  group.add(wing);
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.1, 4.5, 20), mat(0xc9d0d8));
  engine.rotation.z = Math.PI / 2; engine.position.set(2.2, F - 1.5, 6.5);
  group.add(engine);
  const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 20), mat(0x1b1f24));
  intake.rotation.z = Math.PI / 2; intake.position.set(4.5, F - 1.5, 6.5);
  group.add(intake);

  // soft cabin lights for the night
  const lamps = [-6, 0, 6].map(x => { const l = new THREE.PointLight(0xffe7c0, 0, 14, 0); l.position.set(x, YC + 1, 0); group.add(l); return l; });
  return { group, setNight(on) { lamps.forEach(l => { l.intensity = on ? 1.3 : 0; }); } };
}
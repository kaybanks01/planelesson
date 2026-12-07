import * as THREE from 'three';

// Simple 3D people, like the characters in many games: a rounded head with hair, a body in a shirt or jacket,
// arms, legs and shoes, all built from a few capsule and sphere shapes. No model files are needed.
// A person is described by "joints" (points in space) and a "look" (colours). Passengers share shapes and are
// drawn as instances, so a full cabin costs only about a dozen draw calls.

const SKINS = [0xe0b08a, 0xc68642, 0x8d5524, 0xf1c27d, 0x5c3a1e, 0xb98563];
const HAIRS = [0x15110e, 0x3b2a1a, 0x6b4a2b, 0x8a6a3a, 0x1f1f1f, 0xa8a8a8];
const SHIRTS = [0xf2f4f7, 0x3f6fb5, 0xc0392b, 0x2e8b57, 0x2b2b2b, 0xe6b422, 0x8e44ad, 0xd98880];
const PANTS = [0x2b3a55, 0x1c1c1c, 0x7a6a4f, 0x3a4a6a, 0x55341f];
const SHOES = [0x111111, 0x2b2b2b, 0x6b4423, 0xeeeeee];

const rnd = (a, b) => { const s = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return s - Math.floor(s); };
const pick = (list, r) => list[Math.floor(r * list.length)];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// the shapes every person is made of (made once)
const SHAPES = {
  torso: new THREE.CapsuleGeometry(0.15, 0.32, 4, 10),     // 0.62 long
  neck: new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8),
  head: new THREE.SphereGeometry(0.11, 14, 12),
  hair: new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.47), // a cap over the top and back of the head
  eye: new THREE.SphereGeometry(0.014, 6, 6),
  upper: new THREE.CapsuleGeometry(0.04, 0.2, 3, 8),       // 0.28 long
  fore: new THREE.CapsuleGeometry(0.035, 0.24, 3, 8),      // 0.31 long
  hand: new THREE.SphereGeometry(0.045, 8, 8),
  thigh: new THREE.CapsuleGeometry(0.065, 0.32, 3, 8),     // 0.45 long
  shin: new THREE.CapsuleGeometry(0.05, 0.33, 3, 8),       // 0.43 long
  shoe: new THREE.BoxGeometry(0.27, 0.07, 0.1),
  tie: new THREE.BoxGeometry(0.012, 1, 0.035),
  epaulette: new THREE.BoxGeometry(0.06, 0.015, 0.1)
};

// a shape stretched from point a to point b (the shape's long side is its Y axis)
const UP = V(0, 1, 0);
function limbMatrix(a, b, baseLen, sx = 1, sz = 1) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, V(sx, len / baseLen, sz));
}

// ---------- looks ----------
export function personLook(seed) {
  const r = k => rnd(seed, k);
  const business = r(1) < 0.15; // some passengers wear a jacket and tie
  return {
    skin: pick(SKINS, r(2)), hair: pick(HAIRS, r(3)),
    shirt: business ? 0xf2f4f7 : pick(SHIRTS, r(4)), sleeves: business || r(5) < 0.5,
    pants: business ? 0x1c1c1c : pick(PANTS, r(6)), shoe: pick(SHOES, r(7)),
    tie: business ? 0x20242c : null, jacket: business ? (r(8) < 0.5 ? 0xf2f4f7 : 0x3a4458) : null,
    epaulettes: false, scale: 0.94 + r(9) * 0.12, yaw: (r(10) - 0.5) * 0.8, hairSize: 0.95 + r(11) * 0.12
  };
}
export function pilotLook(seed) { // white shirt, dark tie, navy trousers, gold stripes on the shoulders
  return { ...personLook(seed), shirt: 0xf2f4f7, sleeves: true, pants: 0x151b2b, shoe: 0x111111, tie: 0x14171d, jacket: null, epaulettes: true, scale: 1, yaw: 0 };
}
export function attendantLook(seed) { // navy jacket, white shirt, red scarf
  return { ...personLook(seed), shirt: 0xf2f4f7, sleeves: true, pants: 0x1f2a44, shoe: 0x111111, tie: 0xc0392b, jacket: 0x1f2a44, epaulettes: false, scale: 1, yaw: 0 };
}

// ---------- poses: where the joints are (x forward, y up, z to the right; the origin is on the floor) ----------
export function seatedJoints(s = 1) {
  const j = {
    pelvis: V(-0.1, 0.62, 0), neck: V(-0.12, 1.25, 0), head: V(-0.1, 1.42, 0),
    shoulder: [V(-0.12, 1.2, -0.19), V(-0.12, 1.2, 0.19)],
    elbow: [V(0.0, 0.95, -0.22), V(0.0, 0.95, 0.22)],
    hand: [V(0.24, 0.78, -0.12), V(0.24, 0.78, 0.12)],
    hip: [V(-0.1, 0.6, -0.1), V(-0.1, 0.6, 0.1)],
    knee: [V(0.33, 0.52, -0.11), V(0.33, 0.52, 0.11)],
    ankle: [V(0.36, 0.08, -0.11), V(0.36, 0.08, 0.11)]
  };
  return scaleJoints(j, s);
}
export function standingJoints(s = 1) {
  const j = {
    pelvis: V(0, 0.95, 0), neck: V(0, 1.5, 0), head: V(0, 1.68, 0),
    shoulder: [V(0, 1.45, -0.2), V(0, 1.45, 0.2)],
    elbow: [V(0.03, 1.18, -0.23), V(0.03, 1.18, 0.23)],
    hand: [V(0.08, 0.93, -0.22), V(0.08, 0.93, 0.22)],
    hip: [V(0, 0.92, -0.09), V(0, 0.92, 0.09)],
    knee: [V(0.02, 0.5, -0.09), V(0.02, 0.5, 0.09)],
    ankle: [V(0, 0.08, -0.09), V(0, 0.08, 0.09)]
  };
  return scaleJoints(j, s);
}
function scaleJoints(j, s) {
  const out = {};
  for (const k in j) out[k] = Array.isArray(j[k]) ? j[k].map(v => v.clone().multiplyScalar(s)) : j[k].clone().multiplyScalar(s);
  return out;
}

// ---------- the parts of one person ----------
// noArms: leave the arms out (the pilots' arms move to reach the yoke)
export function figureParts(j, look, noArms = false) {
  const parts = [];
  const add = (shape, m, color) => parts.push({ shape, m, color });
  const body = look.jacket || look.shirt;
  const a = new THREE.Vector3().subVectors(j.neck, j.pelvis).normalize();
  const front = V(a.y, -a.x, 0); // the direction the chest faces

  add('torso', limbMatrix(j.pelvis, j.neck, 0.62, 0.85, 1.25), body);
  add('neck', limbMatrix(j.neck, j.neck.clone().add(V(0, 0.1, 0)), 0.1), look.skin);
  const yaw = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), look.yaw || 0);
  add('head', new THREE.Matrix4().compose(j.head, yaw, V(1, 1.12, 0.95)), look.skin);
  const tilt = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.35); // the hair cap leans back
  const hs = look.hairSize || 1;
  add('hair', new THREE.Matrix4().compose(j.head.clone().add(V(-0.015, 0.02, 0)), yaw.clone().multiply(tilt), V(hs, 1, hs)), look.hair);
  [-1, 1].forEach(s => add('eye', new THREE.Matrix4().makeTranslation(...j.head.clone().add(V(0.098, 0.01, s * 0.04).applyQuaternion(yaw)).toArray()), 0x111111));

  if (look.tie != null) {
    const A = j.neck.clone().addScaledVector(a, -0.06).addScaledVector(front, 0.128);
    const B = j.neck.clone().addScaledVector(a, -0.36).addScaledVector(front, 0.128);
    add('tie', limbMatrix(A, B, 1), look.tie);
  }
  [0, 1].forEach(s => {
    if (look.epaulettes) add('epaulette', new THREE.Matrix4().makeTranslation(...j.shoulder[s].clone().add(V(0, 0.055, 0)).toArray()), 0xd4af37);
    if (!noArms) {
      add('upper', limbMatrix(j.shoulder[s], j.elbow[s], 0.28), body);
      add('fore', limbMatrix(j.elbow[s], j.hand[s], 0.31), look.sleeves ? body : look.skin);
      add('hand', new THREE.Matrix4().makeTranslation(...j.hand[s].toArray()), look.skin);
    }
    add('thigh', limbMatrix(j.hip[s], j.knee[s], 0.45), look.pants);
    add('shin', limbMatrix(j.knee[s], j.ankle[s], 0.43), look.pants);
    add('shoe', new THREE.Matrix4().makeTranslation(...j.ankle[s].clone().add(V(0.05, -0.04, 0)).toArray()), look.shoe);
  });
  return parts;
}

// many people at once, sharing shapes. list: [{ joints, look, origin }]
export function instancedPeople(parent, list) {
  const groups = {};
  list.forEach(p => figureParts(p.joints, p.look).forEach(part => {
    const m = new THREE.Matrix4().makeTranslation(p.origin.x, p.origin.y, p.origin.z).multiply(part.m);
    (groups[part.shape] = groups[part.shape] || []).push({ m, c: part.color });
  }));
  const col = new THREE.Color();
  Object.keys(groups).forEach(k => {
    const arr = groups[k];
    const mesh = new THREE.InstancedMesh(SHAPES[k], new THREE.MeshStandardMaterial({ color: 0xffffff }), arr.length);
    arr.forEach((p, i) => { mesh.setMatrixAt(i, p.m); mesh.setColorAt(i, col.setHex(p.c)); });
    mesh.frustumCulled = false;
    parent.add(mesh);
  });
}

// one person as a group of meshes (for people you look at closely)
export function createFigure(joints, look) {
  const group = new THREE.Group();
  figureParts(joints, look).forEach(p => {
    const m = new THREE.Mesh(SHAPES[p.shape], new THREE.MeshStandardMaterial({ color: p.color }));
    m.matrixAutoUpdate = false; m.matrix.copy(p.m); group.add(m);
  });
  return group;
}

// a pilot: the body stays in the seat, the arms reach the yoke with two joints each (shoulder, elbow, hand)
export function createPilot(joints, look) {
  const body = new THREE.Group(), arms = new THREE.Group();
  const mk = (shape, color, parent) => {
    const m = new THREE.Mesh(SHAPES[shape], new THREE.MeshStandardMaterial({ color }));
    m.matrixAutoUpdate = false; parent.add(m); return m;
  };
  figureParts(joints, look, true).forEach(p => { mk(p.shape, p.color, body).matrix.copy(p.m); });
  const sleeve = look.jacket || look.shirt;
  const upper = [0, 1].map(() => mk('upper', sleeve, arms));
  const fore = [0, 1].map(() => mk('fore', sleeve, arms));
  const hand = [0, 1].map(() => mk('hand', look.skin, arms));
  const S = V(0, 0, 0), H = V(0, 0, 0), E = V(0, 0, 0), u = V(0, 0, 0), pole = V(0, 0, 0);
  const L1 = 0.28, L2 = 0.31;
  return {
    body, arms,
    // hands: [left, right] positions to hold, in the same space as the joints
    reach(hands) {
      [0, 1].forEach(s => {
        S.copy(joints.shoulder[s]);
        u.subVectors(hands[s], S);
        const d = Math.min(u.length(), L1 + L2 - 0.005);
        u.normalize();
        H.copy(S).addScaledVector(u, d);
        const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
        pole.set(0, -1, s === 0 ? -0.6 : 0.6);
        pole.addScaledVector(u, -pole.dot(u)).normalize();       // the elbow points down and a little outward
        E.copy(S).addScaledVector(u, a).addScaledVector(pole, h);
        upper[s].matrix.copy(limbMatrix(S, E, L1 + 0));
        fore[s].matrix.copy(limbMatrix(E, H, L2 + 0));
        hand[s].matrix.makeTranslation(H.x, H.y, H.z);
      });
    }
  };
}
import * as THREE from 'three';
import { glowTexture } from './glow.js';
import { LOW as PHONE } from './quality.js'; // true on phones and tablets
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const CELL = 90;       // metres per city block
const RADIUS = PHONE ? 14 : 24; // how many blocks are drawn around the plane (fewer on phones)
const FOOTPRINT = 40;  // metres: how wide each building is
const MAX = (2 * RADIUS + 1) ** 2;
const LOW = 'abcdefghijklmn'.split('').map(c => 'building-' + c);
const TALL = 'abcde'.split('').map(c => 'building-skyscraper-' + c);

// the same input always gives the same number, so the city never changes
function rnd(i, j, k) {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

export const CELL_SIZE = CELL;

// what stands in block (i, j): nothing, or a low or a tall building. The same answer every time.
export function cityCell(i, j) {
  const x = i * CELL + CELL / 2, z = j * CELL + CELL / 2;
  if (Math.abs(z) < 900) return null;                          // clear strip along the runway
  if (rnd(i, j, 0) < 0.3) return null;                         // empty lot
  const near = Math.max(0, 1 - Math.hypot(x, z + 800) / 2500); // downtown
  return {
    x: x + (rnd(i, j, 3) - 0.5) * 8,
    z: z + (rnd(i, j, 4) - 0.5) * 8,
    tall: rnd(i, j, 1) < 0.15 + near * 0.6,
    pick: rnd(i, j, 2),
    turn: Math.floor(rnd(i, j, 5) * 4)
  };
}

function makeGround(scene) {
  // one 90 m block drawn on a canvas: grass, pavement and roads with white dashes
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5f9a48'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#b9b7b0'; g.fillRect(34, 34, 188, 188);
  g.fillStyle = '#2f3237';
  g.fillRect(0, 0, 256, 24); g.fillRect(0, 232, 256, 24);
  g.fillRect(0, 0, 24, 256); g.fillRect(232, 0, 24, 256);
  g.fillStyle = '#ffffff';
  g.fillRect(30, 0, 50, 2); g.fillRect(30, 254, 50, 2);
  g.fillRect(0, 30, 2, 50); g.fillRect(254, 30, 2, 50);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  const N = 90;
  tex.repeat.set(N, N);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(N * CELL, N * CELL),
    new THREE.MeshStandardMaterial({ map: tex })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  return ground;
}

export function loadCity(scene) {
  scene.fog.near = 900;
  scene.fog.far = 3200;
  const ground = makeGround(scene);

  // night lights: street lamps along the roads and lit windows on the buildings
  const MAXL = PHONE ? 20000 : 40000;
  const lpos = new Float32Array(MAXL * 3), lcol = new Float32Array(MAXL * 3);
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  lgeo.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
  const lights = new THREE.Points(lgeo, new THREE.PointsMaterial({
    size: 3.5, sizeAttenuation: false, vertexColors: true, map: glowTexture(),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  lights.frustumCulled = false; lights.visible = false;
  scene.add(lights);
  let nLights = 0;
  const addLight = (x, y, z, r, g, b) => {
    if (nLights >= MAXL) return;
    lpos[nLights * 3] = x; lpos[nLights * 3 + 1] = y; lpos[nLights * 3 + 2] = z;
    lcol[nLights * 3] = r; lcol[nLights * 3 + 1] = g; lcol[nLights * 3 + 2] = b;
    nLights++;
  };
  const WINDOW_COLOURS = [[1, 0.85, 0.55], [0.85, 0.92, 1], [1, 0.7, 0.35]];

  const loader = new GLTFLoader();
  const load = name => new Promise((resolve, reject) =>
    loader.load((import.meta.env?.BASE_URL ?? '/') + 'models/city/' + name + '.glb', g => resolve(g.scene), undefined, reject));

  let kits = null, low = [], tall = [], lastI = 1e9, lastJ = 1e9;
  let grid = new Map(); // which building stands in which block, used for crashes

  Promise.all([...LOW, ...TALL].map(load)).then(models => {
    // each building becomes instanced meshes: thousands of copies for the price of a few
    kits = models.map(obj => {
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const scale = FOOTPRINT / Math.max(size.x, size.z);
      const parts = [];
      obj.traverse(m => {
        if (!m.isMesh) return;
        const inst = new THREE.InstancedMesh(m.geometry, m.material, MAX);
        inst.count = 0;
        inst.frustumCulled = false;
        scene.add(inst);
        parts.push({ inst, local: m.matrixWorld.clone() });
      });
      return { scale, lift: -box.min.y * scale, hx: size.x * scale / 2, hz: size.z * scale / 2, h: size.y * scale, parts };
    });
    low = kits.slice(0, LOW.length);
    tall = kits.slice(LOW.length);
    lastI = lastJ = 1e9; // force a rebuild on the next update
  }).catch(err => console.error('City failed to load:', err));

  const T = new THREE.Matrix4(), M = new THREE.Matrix4();
  const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);

  function rebuild(ci, cj) {
    const counts = new Map();
    grid = new Map();
    nLights = 0;
    for (let i = ci - RADIUS; i <= ci + RADIUS; i++) {
      for (let j = cj - RADIUS; j <= cj + RADIUS; j++) {
        if (Math.abs(j * CELL + CELL / 2) >= 900) { // street lamps at the road corners and along the roads
          const x0 = i * CELL, z0 = j * CELL;
          addLight(x0, 9, z0, 1, 0.62, 0.25);
          addLight(x0 + CELL / 2, 9, z0, 0.9, 0.55, 0.22);
          addLight(x0, 9, z0 + CELL / 2, 0.9, 0.55, 0.22);
        }
        const cell = cityCell(i, j);
        if (!cell) continue;
        const pool = cell.tall ? tall : low;
        const k = pool[Math.floor(cell.pick * pool.length)];
        P.set(cell.x, k.lift, cell.z);
        Q.setFromAxisAngle(UP, cell.turn * Math.PI / 2);
        grid.set(i + ',' + j, { x: P.x, z: P.z, hx: cell.turn % 2 ? k.hz : k.hx, hz: cell.turn % 2 ? k.hx : k.hz, h: k.h });
        const bx = cell.turn % 2 ? k.hz : k.hx, bz = cell.turn % 2 ? k.hx : k.hz; // lit windows on the walls
        for (let w = 0; w < (cell.tall ? 12 : 6); w++) {
          if (rnd(i + w, j, 11) < 0.4) continue; // some windows are dark
          const face = Math.floor(rnd(i, j + w, 12) * 4), u = (rnd(i + w, j + w, 13) - 0.5) * 1.8;
          const wx = face < 2 ? u * bx : (face === 2 ? bx : -bx) * 1.02;
          const wz = face < 2 ? (face === 0 ? bz : -bz) * 1.02 : u * bz;
          const col = WINDOW_COLOURS[Math.floor(rnd(i, j, 14 + w) * 3)];
          addLight(cell.x + wx, 4 + rnd(i + 2 * w, j, 15) * Math.max(1, k.h - 8), cell.z + wz, col[0], col[1], col[2]);
        }
        S.setScalar(k.scale);
        T.compose(P, Q, S);
        for (const part of k.parts) {
          const n = counts.get(part.inst) || 0;
          M.multiplyMatrices(T, part.local);
          part.inst.setMatrixAt(n, M);
          counts.set(part.inst, n + 1);
        }
      }
    }
    for (const k of kits) for (const part of k.parts) {
      part.inst.count = counts.get(part.inst) || 0;
      part.inst.instanceMatrix.needsUpdate = true;
    }
    lgeo.setDrawRange(0, nLights);
    lgeo.attributes.position.needsUpdate = true;
    lgeo.attributes.color.needsUpdate = true;
  }

  return {
    setNight(on) { lights.visible = on; },
    update(px, pz) {
      // the floor slides along with the plane, in whole blocks so the roads never shift
      ground.position.set(Math.round(px / CELL) * CELL, -0.2, Math.round(pz / CELL) * CELL);
      if (!kits) return;
      const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL);
      if (Math.abs(ci - lastI) >= 2 || Math.abs(cj - lastJ) >= 2) {
        lastI = ci; lastJ = cj;
        rebuild(ci, cj);
      }
    },
    // true when a plane at this position is inside a building (8 m safety margin)
    hit(px, py, pz) {
      const b = grid.get(Math.floor(px / CELL) + ',' + Math.floor(pz / CELL));
      return !!b && Math.abs(px - b.x) < b.hx + 8 && Math.abs(pz - b.z) < b.hz + 8 && py - 2 < b.h;
    }
  };
}
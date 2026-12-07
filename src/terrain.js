import * as THREE from 'three';
import { LOW } from './quality.js';

// Land along the runway: lakes with sandy beaches, grass, farm fields, forests, trees and farm buildings.
// The ground is drawn once into one big picture (a canvas) and laid on the ground.

const W = LOW ? 2048 : 3072, H = LOW ? 184 : 276;                                // size of the picture in pixels
const X0 = -10000, XW = 20000, Z0 = -900, ZH = 1800;    // the area it covers, in metres

// the ground picture is shared with the map
export const terrainMap = { canvas: null, X0, XW, Z0, ZH };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// smooth random numbers: the same place always gives the same number, so the land never changes
function hash(i, j) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) {
  let t = 0, a = 0.5;
  for (let o = 0; o < 4; o++) { t += a * noise(x, y); x *= 2; y *= 2; a *= 0.5; }
  return t / 0.9375; // 0 to 1
}

// what kind of land is at this spot (x, z in metres)?
function sample(x, z) {
  // keep the airport and the edges of the strip dry
  const d = Math.max(Math.abs(x) / 2400, Math.abs(z) / 430);
  const w = fbm(x / 1000 + 10, z / 1000 + 20) + clamp(1.5 - d, 0, 1) * 0.5 + clamp((Math.abs(z) - 760) / 140, 0, 1) * 0.5;
  if (w < 0.41) return { type: 'water', depth: clamp((0.41 - w) / 0.16, 0, 1) };
  if (w < 0.45) return { type: 'sand' };                              // beaches
  if (fbm(x / 1300 + 90, z / 1300 + 30) > 0.67) return { type: 'sand' }; // dry sandy areas
  const m = fbm(x / 500 + 50, z / 500 + 70);
  if (m > 0.62) return { type: 'forest' };
  if (m > 0.47) return { type: 'field', id: hash(Math.floor(x / 150), Math.floor(z / 120)) };
  return { type: 'grass' };
}

const FIELDS = [[112, 168, 72], [204, 182, 90], [142, 112, 68], [124, 172, 92], [182, 152, 72]];

function colour(s, x, z) {
  const n = noise(x / 60, z / 60), r = noise(x / 45, z / 45);
  switch (s.type) {
    case 'water': {
      const k = s.depth;
      return [60 - 32 * k + r * 22, 140 - 48 * k + r * 22, 190 - 40 * k + r * 18];
    }
    case 'sand': return [206 + n * 20, 188 + n * 20, 136 + n * 18];
    case 'forest': return [30 + n * 16, 88 + n * 20, 42 + n * 14];
    case 'field': {
      const base = FIELDS[Math.floor(s.id * FIELDS.length)];
      const stripe = 0.96 + 0.04 * Math.sin((s.id > 0.5 ? x : z) * 0.12); // soft ploughed lines, wide enough not to shimmer
      return [base[0] * stripe, base[1] * stripe, base[2] * stripe];
    }
    default: { const dry = noise(x / 300 + 5, z / 300 + 9); return [74 + n * 24 + dry * 40, 134 + n * 22 + dry * 8, 54 + n * 16]; } // grass, a bit yellower where it is dry
  }
}

export function createTerrain(scene) {
  // ---- the ground picture ----
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const img = g.createImageData(W, H);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const x = X0 + (px + 0.5) / W * XW, z = Z0 + (py + 0.5) / H * ZH;
      const c = colour(sample(x, z), x, z);
      const k = (py * W + px) * 4;
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  terrainMap.canvas = canvas;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(XW, ZH),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  scene.add(ground);

  // ---- trees in the forests (one draw call for thousands of trees) ----
  const spots = [];
  const TREE_STEP = LOW ? 56 : 28; // fewer trees on phones
  for (let x = X0; x < X0 + XW; x += TREE_STEP) {
    for (let z = Z0; z < Z0 + ZH; z += TREE_STEP) {
      if (Math.abs(x) < 2500 && Math.abs(z) < 420) continue;      // airport
      const px = x + (hash(x, z) - 0.5) * 24, pz = z + (hash(z, x) - 0.5) * 24;
      if (sample(px, pz).type === 'forest' && hash(x * 3, z * 5) < 0.85) spots.push([px, pz]);
    }
  }
  const trees = new THREE.InstancedMesh(
    new THREE.ConeGeometry(5, 16, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
    Math.max(1, spots.length)
  );
  const m = new THREE.Matrix4(), col = new THREE.Color();
  spots.forEach(([x, z], i) => {
    const s = 0.7 + hash(x, z) * 0.8;
    m.compose(new THREE.Vector3(x, 8 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    trees.setMatrixAt(i, m);
    trees.setColorAt(i, col.setRGB(0.10 + hash(z, x) * 0.08, 0.32 + hash(x, x) * 0.14, 0.14));
  });
  trees.frustumCulled = false;
  scene.add(trees);

  // ---- farm buildings in the fields ----
  const farms = [];
  for (let x = X0; x < X0 + XW; x += 150) {
    for (let z = Z0; z < Z0 + ZH; z += 120) {
      const cx = x + 75, cz = z + 60;
      if (hash(x, z) < 0.12 && sample(cx, cz).type === 'field') farms.push([cx, cz]);
    }
  }
  const houses = new THREE.InstancedMesh(
    new THREE.BoxGeometry(16, 8, 11),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
    Math.max(1, farms.length)
  );
  const roofs = [0xb5523b, 0xcfc8bd, 0x8a8f96, 0xb89c6a];
  farms.forEach(([x, z], i) => {
    m.compose(new THREE.Vector3(x, 4, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    houses.setMatrixAt(i, m);
    houses.setColorAt(i, col.setHex(roofs[Math.floor(hash(z, x) * roofs.length)]));
  });
  houses.frustumCulled = false;
  scene.add(houses);
}
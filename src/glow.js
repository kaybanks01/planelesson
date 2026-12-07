import * as THREE from 'three';

// A soft round glow, drawn with code. Every light in the night scene uses it.
let glow = null;
export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(c);
  return glow;
}

// Many glowing dots in one object. list: [x, y, z, [r, g, b]] ... (colours from 0 to 1)
export function lightPoints(list, size) {
  const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3);
  list.forEach((p, i) => { pos.set([p[0], p[1], p[2]], i * 3); col.set(p[3], i * 3); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size, sizeAttenuation: false, vertexColors: true, map: glowTexture(),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  pts.frustumCulled = false;
  pts.visible = false;
  return pts;
}
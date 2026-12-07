import * as THREE from 'three';
import { createTerrain } from './terrain.js';
import { glowTexture, lightPoints } from './glow.js';

// a texture drawn with code, so we need no image files
function drawTex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

// a flat rectangle lying on the ground
function flat(scene, w, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

function block(scene, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

// concrete with visible slab lines, one slab every 25 m
const concrete = (w, d) => new THREE.MeshStandardMaterial({
  map: drawTex(64, 64, g => {
    g.fillStyle = '#9a9d9f'; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#80838a'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64);
  }, w / 25, d / 25)
});

export function createWorld(scene) {
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0xcfe8f8, 900, 3200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x557744, 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(300, 600, 200);
  scene.add(sun);

  // mowed grass around the whole airport, stripes run along the runway
  const grass = new THREE.MeshStandardMaterial({
    map: drawTex(64, 64, g => {
      g.fillStyle = '#4f8f3a'; g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#5aa043'; g.fillRect(0, 0, 64, 32);
    }, 1, 33)
  });
  flat(scene, 4600, 660, grass, 0, 0.06, 0); // striped lawn around the runway

  // runway, concrete shoulders and white markings
  flat(scene, 2100, 70, concrete(2100, 70), 0, 0.09, 0);
  block(scene, 2000, 0.2, 45, 0x333840, 0, 0.1, 0);
  [-21.5, 21.5].forEach(z => block(scene, 2000, 0.02, 0.6, 0xffffff, 0, 0.21, z));
  for (let x = -950; x < 1000; x += 60) block(scene, 25, 0.02, 1, 0xffffff, x, 0.21, 0);
  [-1, 1].forEach(end => {
    for (let z = -18; z <= 18; z += 4.5) {
      if (Math.abs(z) > 1.5) block(scene, 30, 0.02, 2, 0xffffff, end * 975, 0.21, z);
    }
  });

  // runway edge lights
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0 });
  for (let x = -1000; x <= 1000; x += 50) {
    [-24, 24].forEach(z => {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), lightMat);
      l.position.set(x, 0.3, z);
      scene.add(l);
    });
  }

  // taxiway beside the runway, three connectors, and the apron in front of the terminal
  flat(scene, 1900, 24, concrete(1900, 24), 0, 0.08, -80);
  [-800, 0, 800].forEach(x => flat(scene, 24, 70, concrete(24, 70), x, 0.08, -50));
  flat(scene, 600, 150, concrete(600, 150), 0, 0.08, -175);
  block(scene, 1900, 0.02, 0.5, 0xf2c200, 0, 0.12, -80); // yellow taxiway line

  // terminal, control tower and hangar
  block(scene, 300, 18, 40, 0xd9dde2, 0, 9, -270);
  const glass1 = block(scene, 300, 6, 41, 0x3a6ea5, 0, 12, -270);
  block(scene, 10, 28, 10, 0xd8d8d8, 330, 14, -250);
  const glass2 = block(scene, 18, 6, 18, 0x3a6ea5, 330, 31, -250);
  block(scene, 70, 18, 50, 0xb0b6bf, -450, 9, -250);

  // lakes, beaches, fields and forests around the airport
  createTerrain(scene);

  // ---------- night: dark sky, stars, a moon, and the glowing lights of the airport ----------
  const starPos = new Float32Array(1800 * 3), starCol = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.asin(0.05 + Math.random() * 0.95), r = 9000;
    starPos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
    const b = 0.5 + Math.random() * 0.5;
    starCol.set([b, b, Math.min(1, b + 0.2)], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
  stars.frustumCulled = false; stars.visible = false; scene.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xdfe8ff, fog: false, depthWrite: false }));
  moon.scale.set(700, 700, 1); moon.visible = false; scene.add(moon);

  const WHITE = [1, 1, 1], GREEN = [0.1, 1, 0.3], RED = [1, 0.1, 0.1], BLUE = [0.3, 0.5, 1], AMBER = [1, 0.7, 0.25];
  const L = [];
  for (let x = -1000; x <= 1000; x += 25) L.push([x, 0.6, -24, x > 800 ? AMBER : WHITE], [x, 0.6, 24, x > 800 ? AMBER : WHITE]); // runway edge
  for (let x = -980; x <= 980; x += 15) L.push([x, 0.4, 0, WHITE]);                                                                // centre line
  for (let z = -20; z <= 20; z += 3) L.push([-1004, 0.5, z, GREEN], [1004, 0.5, z, RED]);                                          // green at the start, red at the far end
  for (let x = -1110; x >= -2010; x -= 30) {                                                                                       // approach lights
    L.push([x, 1.2, 0, WHITE]);
    if ((x / 30) % 3 === 0) for (let z = -15; z <= 15; z += 5) L.push([x, 1.2, z, WHITE]);
  }
  for (let x = -900; x <= 900; x += 25) L.push([x, 0.3, -68, BLUE], [x, 0.3, -92, BLUE]);                                          // taxiway
  [[-250, -175], [250, -175], [0, -120], [0, -230]].forEach(([x, z]) => L.push([x, 14, z, [1, 0.9, 0.7]]));                        // apron floodlights
  L.push([330, 36, -250, RED]);                                                                                                    // red beacon on the tower
  const airport = lightPoints(L, 5);
  scene.add(airport);

  function setNight(on) {
    scene.background.setHex(on ? 0x040916 : 0x87ceeb);
    scene.fog.color.setHex(on ? 0x070d20 : 0xcfe8f8);
    scene.fog.near = on ? 500 : 900;
    scene.fog.far = on ? 4800 : 3200;
    hemi.color.setHex(on ? 0x2b3f78 : 0xffffff);
    hemi.groundColor.setHex(on ? 0x0a0f1c : 0x557744);
    hemi.intensity = on ? 0.5 : 1.2;
    sun.color.setHex(on ? 0x93aaff : 0xffffff);
    sun.intensity = on ? 0.4 : 1.5;
    stars.visible = moon.visible = airport.visible = on;
    [glass1, glass2].forEach(g => g.material.emissive.setHex(on ? 0xffc766 : 0x000000));
  }

  return {
    setNight,
    follow(p) { stars.position.copy(p); moon.position.set(p.x - 3500, 5200, p.z - 3000); } // stars and moon travel with the plane
  };
}
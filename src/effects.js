import * as THREE from 'three';

// a soft round blob drawn with code, used for every flame and smoke puff
function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createCrashEffects(scene) {
  const tex = blobTexture();
  const sprites = [];
  for (let i = 0; i < 420; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.visible = false;
    s.userData = { life: 0, max: 1, vel: new THREE.Vector3(), size: 10, grow: 0, fire: true };
    scene.add(s);
    sprites.push(s);
  }

  // orange light that flickers over the wreck
  const light = new THREE.PointLight(0xff7a1a, 0, 300, 0);
  scene.add(light);

  // white-orange flash over the whole screen at the moment of impact
  const flash = document.createElement('div');
  flash.style.cssText = 'position:fixed;inset:0;background:#ffd9a0;opacity:0;pointer-events:none;z-index:5';
  document.body.appendChild(flash);

  const pos = new THREE.Vector3();
  let source = null, burning = 0, accFire = 0, accSmoke = 0, shakeT = 0, flashT = 0, boom = 0;

  function spawn(fire, speed, spread) {
    const s = sprites.find(p => !p.visible);
    if (!s) return;
    const u = s.userData;
    u.fire = fire;
    u.max = u.life = fire ? 0.5 + Math.random() * 0.5 : 3 + Math.random() * 2;
    u.size = fire ? 8 + Math.random() * 8 : 14 + Math.random() * 10;
    u.grow = fire ? 6 : 10;
    u.vel.set((Math.random() - 0.5) * speed, (fire ? 8 : 6) + Math.random() * speed * 0.5, (Math.random() - 0.5) * speed);
    s.position.set(
      pos.x + (Math.random() - 0.5) * spread,
      pos.y + Math.random() * spread * 0.4,
      pos.z + (Math.random() - 0.5) * spread
    );
    s.material.blending = fire ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.visible = true;
  }

  function burst(nFire, nSmoke) {
    for (let i = 0; i < nFire; i++) spawn(true, 70, 14);
    for (let i = 0; i < nSmoke; i++) spawn(false, 30, 14);
    boom = 1;
  }

  return {
    // the plane crashed: explosion now, then it keeps burning for 30 seconds
    start(obj) {
      source = obj; burning = 30; shakeT = 1.5; flashT = 0.6;
      pos.copy(obj.position); pos.y += 3;
      burst(110, 50);
    },
    // the falling plane hit the ground: a second smaller explosion
    impact() {
      if (!source) return;
      pos.copy(source.position); pos.y += 3;
      burst(70, 30); shakeT = 1.5; flashT = 0.4;
    },
    shake() { return Math.max(0, shakeT / 1.5); },
    clear() {
      sprites.forEach(s => { s.visible = false; });
      source = null; burning = 0; shakeT = 0; flashT = 0; boom = 0;
      light.intensity = 0; flash.style.opacity = '0';
    },
    update(dt) {
      if (source) {
        pos.copy(source.position); pos.y += 3;
        if (burning > 0) {
          burning -= dt;
          const k = Math.min(1, burning / 8);   // the fire gets weaker at the end
          accFire += dt * 70 * k;
          accSmoke += dt * 25;
          while (accFire >= 1) { spawn(true, 14, 16); accFire -= 1; }
          while (accSmoke >= 1) { spawn(false, 8, 16); accSmoke -= 1; }
        }
      }
      for (const s of sprites) {
        if (!s.visible) continue;
        const u = s.userData;
        u.life -= dt;
        if (u.life <= 0) { s.visible = false; continue; }
        const f = u.life / u.max; // 1 when new, 0 when gone
        s.position.addScaledVector(u.vel, dt);
        u.vel.y += (u.fire ? 6 : 3) * dt;
        s.scale.setScalar(u.size + u.grow * (1 - f) * u.max);
        if (u.fire) {
          s.material.color.setRGB(1, 0.15 + 0.6 * f, 0.05 + 0.15 * f);
          s.material.opacity = 0.9 * f;
        } else {
          const g = 0.1 + 0.15 * f;
          s.material.color.setRGB(g, g, g);
          s.material.opacity = 0.65 * f;
        }
      }
      boom = Math.max(0, boom - dt * 1.5);
      light.position.copy(pos);
      const alive = source && (burning > 0 || boom > 0);
      light.intensity = alive ? (3 + Math.random() * 1.5) * (0.3 + 0.7 * Math.min(1, burning / 8)) + boom * 6 : 0;
      shakeT = Math.max(0, shakeT - dt);
      flashT = Math.max(0, flashT - dt);
      flash.style.opacity = String(Math.min(1, flashT / 0.6) * 0.8);
    }
  };
}
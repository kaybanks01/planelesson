import * as THREE from 'three';

export const GROUND_HEIGHT = 1.9; // height of the plane's centre when its wheels touch the ground

function part(geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  return mesh;
}

export function createPlane() {
  const plane = new THREE.Group(); // nose points toward +X

  // fuselage, nose cone and tail cone (cylinders lying on their side)
  const body = part(new THREE.CylinderGeometry(1.25, 1.25, 10, 20), 0xf2f4f7, -1, 0, 0);
  const nose = part(new THREE.CylinderGeometry(0.45, 1.25, 2.4, 20), 0xd93b3b, 5.2, 0, 0);
  const tail = part(new THREE.CylinderGeometry(1.25, 0.25, 7, 20), 0xf2f4f7, -9.5, 0, 0);
    const hull = new THREE.Group();
  [body, nose, tail].forEach(m => { m.rotation.z = -Math.PI / 2; hull.add(m); });
  plane.add(hull);
  plane.userData.hull = hull;

  // wings and tail fins
  plane.add(part(new THREE.BoxGeometry(3, 0.18, 21), 0xdde3ea, -0.5, -0.55, 0));
  plane.add(part(new THREE.BoxGeometry(2.6, 3, 0.15), 0xd93b3b, -11.6, 2.4, 0));
  plane.add(part(new THREE.BoxGeometry(1.9, 0.12, 7), 0xdde3ea, -11.8, 0.9, 0));

  // three wheels
    // landing gear (a group, so we can hide it when raised)
  const gear = new THREE.Group();
  [[3.4, 0], [-0.8, -1.6], [-0.8, 1.6]].forEach(([x, z]) => {
    const strut = part(new THREE.BoxGeometry(0.12, 0.6, 0.12), 0x444444, x, -1.2, z);
    const wheel = part(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 12), 0x111111, x, -1.45, z);
    wheel.rotation.x = Math.PI / 2;
    gear.add(strut, wheel);
  });
  plane.add(gear);
  plane.userData.gear = gear;

  return plane;
}
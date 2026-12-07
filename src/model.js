import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GROUND_HEIGHT } from './plane.js';

// plane: our plane group, keep: the cockpit group, url: the model file
// turnDeg: rotate the model until its nose points forward (try 0, 90, 180, 270)
// length: how long the plane should be, in metres
export function loadPlaneModel(plane, keep, url, turnDeg = 0, length = 40) {
  new GLTFLoader().load(
    url,
    gltf => {
      const model = gltf.scene;
      model.rotation.y = turnDeg * Math.PI / 180;
      model.updateMatrixWorld(true);

      // scale so the plane is `length` metres long
      let box = new THREE.Box3().setFromObject(model);
      model.scale.setScalar(length / box.getSize(new THREE.Vector3()).x);
      model.updateMatrixWorld(true);

      // centre it, and put its lowest point (the wheels) on the ground
      box = new THREE.Box3().setFromObject(model);
      const c = box.getCenter(new THREE.Vector3());
      model.position.set(-c.x, -GROUND_HEIGHT - box.min.y, -c.z);

      // hide the placeholder shapes, keep the cockpit
      plane.children.forEach(ch => { if (ch !== keep) ch.visible = false; });
      plane.add(model);

      plane.userData.hull = model;             // main.js hides it inside
      plane.userData.gear = new THREE.Group(); // the old gear stays hidden

      // find the wing tips and the top of the tail, for the night lights
      plane.updateMatrixWorld(true);
      const left = new THREE.Vector3(), right = new THREE.Vector3(), tail = new THREE.Vector3(), v = new THREE.Vector3();
      let minZ = Infinity, maxZ = -Infinity, maxY = -Infinity;
      model.traverse(o => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          plane.worldToLocal(v);
          if (v.z < minZ) { minZ = v.z; left.copy(v); }
          if (v.z > maxZ) { maxZ = v.z; right.copy(v); }
          if (v.x < 0 && v.y > maxY) { maxY = v.y; tail.copy(v); }
        }
      });
      plane.userData.lightSpots = { left, right, tail };
    },
    undefined,
    err => console.error('Model failed to load:', err)
  );
}
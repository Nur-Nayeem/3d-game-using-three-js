
import * as THREE from 'three';

export function checkCollision(
  objectA: THREE.Object3D,
  objectB: THREE.Object3D
): boolean {

  const boxA = new THREE.Box3()
    .setFromObject(objectA);

  const boxB = new THREE.Box3()
    .setFromObject(objectB);

  return boxA.intersectsBox(boxB);
}

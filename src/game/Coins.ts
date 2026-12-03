
import * as THREE from 'three';

export class Coins {
  group: THREE.Group;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();

    const geometry = new THREE.TorusGeometry(
      0.45,
      0.12,
      12,
      24
    );

    const material = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.8,
      roughness: 0.25
    });

    const positions = [
      { x: 0, z: -12 },
      { x: 0, z: -15 },
      { x: 3, z: -20 },
      { x: -3, z: -30 },
      { x: 0, z: -35 }
    ];

    positions.forEach((position) => {
      const coin = new THREE.Mesh(
        geometry,
        material
      );

      coin.position.set(
        position.x,
        1.3,
        position.z
      );

      coin.userData.collected = false;

      this.group.add(coin);
    });

    scene.add(this.group);
  }

  update(deltaTime: number, speed: number) {
    this.group.children.forEach((coin) => {
      if (!coin.visible) return;

      // Move toward player
      coin.position.z += speed * deltaTime;

      // Rotate coin
      coin.rotation.y += 3 * deltaTime;

      // Recycle coin
      if (coin.position.z > 10) {
        coin.position.z = -60;
      }

    });
  }

  getCoins(): THREE.Object3D[] {
    return this.group.children;
  }

  collect(coin: THREE.Object3D) {
    coin.visible = false;
    coin.userData.collected = true;
  }

  reset() {
    const positions = [-12, -15, -20, -30, -35];

    this.group.children.forEach((coin, index) => {
      coin.visible = true;
      coin.userData.collected = false;
      coin.position.z = positions[index];
    });
  }
}

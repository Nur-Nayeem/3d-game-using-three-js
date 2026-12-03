import * as THREE from 'three';

export class Coins {
  readonly group: THREE.Group;

  private readonly startZ = [-12, -15, -20, -30, -35];
  private readonly spinGroups: THREE.Group[] = [];

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();

    const gold = new THREE.MeshStandardMaterial({ color: 0xf5b83d, metalness: 0.78, roughness: 0.24 });
    const brightGold = new THREE.MeshStandardMaterial({ color: 0xffd977, metalness: 0.72, roughness: 0.2 });
    const darkGold = new THREE.MeshStandardMaterial({ color: 0xb77820, metalness: 0.82, roughness: 0.31 });

    this.startZ.forEach((z, index) => {
      const coin = new THREE.Group();
      coin.position.set([0, 0, 3, -3, 0][index], 1.28, z);
      coin.userData.collected = false;
      coin.userData.respawnTimer = 0;

      const spin = new THREE.Group();
      // Front faces toward the runner (+Z); the thick edge is clearly visible while spinning.
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.16, 32, 1, false), gold);
      face.rotation.x = Math.PI / 2;
      face.castShadow = true;
      face.receiveShadow = true;
      spin.add(face);

      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.035, 8, 32), brightGold);
        rim.position.z = side * 0.085;
        rim.castShadow = true;
        spin.add(rim);

        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.018, 6, 32), darkGold);
        innerRing.position.z = side * 0.088;
        spin.add(innerRing);

        const emblem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), brightGold);
        emblem.scale.set(1, 1, 0.3);
        emblem.position.z = side * 0.09;
        emblem.rotation.z = Math.PI / 4;
        emblem.castShadow = true;
        spin.add(emblem);

        const center = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), darkGold);
        center.scale.z = 0.38;
        center.position.z = side * 0.115;
        spin.add(center);

        for (let notch = 0; notch < 12; notch++) {
          const angle = (notch / 12) * Math.PI * 2;
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 7, 5), brightGold);
          bead.position.set(Math.cos(angle) * 0.365, Math.sin(angle) * 0.365, side * 0.086);
          spin.add(bead);
        }
      }

      coin.add(spin);
      this.spinGroups.push(spin);
      this.group.add(coin);
    });

    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });

    scene.add(this.group);
  }

  update(deltaTime: number, speed: number) {
    this.group.children.forEach((coin, index) => {
      if (!coin.visible) {
        coin.userData.respawnTimer -= deltaTime;
        if (coin.userData.respawnTimer <= 0) {
          const furthestCoin = this.group.children
            .filter((other) => other !== coin && other.visible)
            .reduce((furthest, other) => Math.min(furthest, other.position.z), -40);
          coin.position.z = furthestCoin - 8;
          coin.position.x = [-3, 0, 3][(index + Math.floor(performance.now() / 1000)) % 3];
          coin.position.y = 1.28;
          coin.userData.collected = false;
          coin.visible = true;
        }
        return;
      }

      coin.position.z += speed * deltaTime;
      this.spinGroups[index].rotation.y += 2.1 * deltaTime;
      this.spinGroups[index].rotation.z = Math.sin(performance.now() * 0.0018 + index) * 0.08;
      coin.position.y = 1.28 + Math.sin(performance.now() * 0.003 + index * 1.6) * 0.08;

      if (coin.position.z > 10) {
        const furthestCoin = this.group.children
          .filter((other) => other !== coin && other.visible)
          .reduce((furthest, other) => Math.min(furthest, other.position.z), -40);
        coin.position.z = Math.min(-60, furthestCoin - 8);
        coin.userData.collected = false;
      }
    });
  }

  getCoins(): THREE.Object3D[] {
    return this.group.children;
  }

  collect(coin: THREE.Object3D) {
    coin.userData.collected = true;
    coin.userData.respawnTimer = 0.65;
    coin.visible = false;
  }

  reset() {
    this.group.children.forEach((coin, index) => {
      coin.visible = true;
      coin.userData.collected = false;
      coin.userData.respawnTimer = 0;
      coin.position.z = this.startZ[index];
      coin.position.y = 1.28;
      this.spinGroups[index].rotation.set(0, 0, 0);
    });
  }
}

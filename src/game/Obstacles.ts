
import * as THREE from 'three';

export class Obstacles {
  group: THREE.Group;

  private obstacleSpeed = 12;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();

    const geometry = new THREE.BoxGeometry(
      1.5,
      1.5,
      1.5
    );

    const material = new THREE.MeshStandardMaterial({
      color: 0xff3333
    });

    const positions = [
      { x: -3, z: -25 },
      { x: 0, z: -40 },
      { x: 3, z: -15 }
    ];

    positions.forEach((position) => {
      const obstacle = new THREE.Mesh(
        geometry,
        material
      );

      obstacle.position.set(
        position.x,
        0.75,
        position.z
      );

      obstacle.castShadow = true;

      this.group.add(obstacle);
    });

    scene.add(this.group);
  }

  update(deltaTime: number, speed: number) {
    this.group.children.forEach((obstacle) => {
      obstacle.position.z += speed * deltaTime;

      if (obstacle.position.z > 10) {
        obstacle.position.z = -50;
      }
    });
  }

  getObstacles(): THREE.Object3D[] {
    return this.group.children;
  }

  reset() {
    const positions = [-25, -40, -15];

    this.group.children.forEach((obstacle, index) => {
      obstacle.position.z = positions[index];
    });
  }
}

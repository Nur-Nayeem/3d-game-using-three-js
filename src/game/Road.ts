
import * as THREE from 'three';

export class Road {
  group: THREE.Group;

  private laneMarkers: THREE.Mesh[] = [];

  constructor() {
    this.group = new THREE.Group();

    // Main road
    const roadGeometry = new THREE.PlaneGeometry(9, 100);

    const roadMaterial = new THREE.MeshStandardMaterial({
      color: 0x333333,
      roughness: 0.9
    });

    const road = new THREE.Mesh(
      roadGeometry,
      roadMaterial
    );

    road.rotation.x = -Math.PI / 2;
    road.position.z = -35;
    road.receiveShadow = true;

    this.group.add(road);

    // Lane markings
    const lineMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff
    });

    for (const x of [-1.5, 1.5]) {
      for (let z = 10; z > -80; z -= 8) {
        const geometry = new THREE.PlaneGeometry(
          0.08,
          4
        );

        const line = new THREE.Mesh(
          geometry,
          lineMaterial
        );

        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.02, z);

        this.group.add(line);
        this.laneMarkers.push(line);
      }
    }

    // Grass
    const grassGeometry = new THREE.PlaneGeometry(
      200,
      100
    );

    const grassMaterial = new THREE.MeshStandardMaterial({
      color: 0x3cba54
    });

    const grass = new THREE.Mesh(
      grassGeometry,
      grassMaterial
    );

    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.05, -35);
    grass.receiveShadow = true;

    this.group.add(grass);
  }

  update(deltaTime: number, speed: number) {
    for (const marker of this.laneMarkers) {
      marker.position.z += speed * deltaTime;

      // Recycle markers when they pass the player
      if (marker.position.z > 12) {
        marker.position.z -= 96;
      }
    }
  }
}

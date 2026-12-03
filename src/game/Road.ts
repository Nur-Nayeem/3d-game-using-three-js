import * as THREE from 'three';

export class Road {
  group: THREE.Group;

  private laneMarkers: THREE.Mesh[] = [];
  private roadsideStones: THREE.Mesh[] = [];

  constructor() {
    this.group = new THREE.Group();

    // Broad forest floor fills the area beyond the road shoulders; without it
    // the scene background shows through as a flat pale void.
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 220),
      new THREE.MeshStandardMaterial({ color: 0x59634b, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.16, -38);
    ground.receiveShadow = true;
    this.group.add(ground);

    const verge = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 112),
      new THREE.MeshStandardMaterial({ color: 0x705b48, roughness: 1 })
    );
    verge.rotation.x = -Math.PI / 2;
    verge.position.set(0, -0.08, -38);
    verge.receiveShadow = true;
    this.group.add(verge);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 112),
      new THREE.MeshStandardMaterial({ color: 0x353b49, roughness: 0.94, metalness: 0.02 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.015, -38);
    road.receiveShadow = true;
    this.group.add(road);

    const edgeMaterial = new THREE.MeshStandardMaterial({ color: 0xf2bc78, emissive: 0x6e3a25, emissiveIntensity: 0.22, roughness: 0.6 });
    for (const x of [-4.38, 4.38]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 112), edgeMaterial);
      edge.position.set(x, 0.012, -38);
      this.group.add(edge);
    }

    const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xe6d8c0 });
    for (const x of [-1.5, 1.5]) {
      for (let z = 10; z > -80; z -= 8) {
        const marker = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 4), markerMaterial);
        marker.rotation.x = -Math.PI / 2;
        marker.position.set(x, 0.012, z);
        this.group.add(marker);
        this.laneMarkers.push(marker);
      }
    }

    const shoulderMaterial = new THREE.MeshStandardMaterial({ color: 0x6f7770, roughness: 1 });
    for (const side of [-1, 1]) {
      for (let z = 16; z > -84; z -= 14) {
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.23 + ((z + 100) % 3) * 0.035, 0), shoulderMaterial);
        stone.position.set(side * (5.4 + ((z + 84) % 2) * 0.5), 0.14, z);
        stone.scale.set(1.7, 0.6, 1);
        stone.rotation.y = z * 0.1;
        stone.castShadow = true;
        this.group.add(stone);
        this.roadsideStones.push(stone);
      }
    }
  }

  update(deltaTime: number, speed: number) {
    for (const marker of this.laneMarkers) {
      marker.position.z += speed * deltaTime;
      if (marker.position.z > 12) marker.position.z -= 96;
    }

    for (const stone of this.roadsideStones) {
      stone.position.z += speed * deltaTime;
      if (stone.position.z > 18) stone.position.z -= 100;
    }
  }
}

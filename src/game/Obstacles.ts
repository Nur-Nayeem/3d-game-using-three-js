import * as THREE from 'three';

export class Obstacles {
  readonly group: THREE.Group;

  private readonly startZ = [-25, -40, -15];

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();

    const crateWood = new THREE.MeshStandardMaterial({ color: 0x9a6540, roughness: 0.84, flatShading: true });
    const crateLight = new THREE.MeshStandardMaterial({ color: 0xc28a55, roughness: 0.79, flatShading: true });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x343b43, metalness: 0.62, roughness: 0.42 });
    const warning = new THREE.MeshStandardMaterial({ color: 0xf28b32, roughness: 0.52, flatShading: true });
    const concrete = new THREE.MeshStandardMaterial({ color: 0x87908d, roughness: 0.96, flatShading: true });
    const reflectiveWhite = new THREE.MeshStandardMaterial({ color: 0xf3e7cd, roughness: 0.45, metalness: 0.12 });

    const positions = [
      { x: -3, z: this.startZ[0] },
      { x: 0, z: this.startZ[1] },
      { x: 3, z: this.startZ[2] }
    ];

    positions.forEach((position, index) => {
      const obstacle = new THREE.Group();
      obstacle.position.set(position.x, 0, position.z);

      if (index === 0) {
        this.addCrate(obstacle, crateWood, crateLight, darkMetal);
      } else if (index === 1) {
        this.addBarrel(obstacle, warning, darkMetal, reflectiveWhite);
      } else {
        this.addBarrier(obstacle, concrete, warning, reflectiveWhite);
      }

      obstacle.traverse((part) => {
        if (part instanceof THREE.Mesh) {
          part.castShadow = true;
          part.receiveShadow = true;
        }
      });
      this.group.add(obstacle);
    });

    scene.add(this.group);
  }

  private addCrate(root: THREE.Group, wood: THREE.Material, plank: THREE.Material, metal: THREE.Material) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.45, 1.25), wood);
    body.position.y = 0.74;
    root.add(body);

    for (const y of [0.2, 0.65, 1.1, 1.45]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.31), plank);
      board.position.y = y;
      root.add(board);
    }
    for (const x of [-0.72, 0.72]) {
      for (const z of [-0.61, 0.61]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.11), plank);
        rail.position.set(x, 0.75, z);
        root.add(rail);
      }
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.56, 1.34), metal);
      strap.position.set(x, 0.77, 0);
      root.add(strap);
    }

    const braceMaterial = new THREE.MeshStandardMaterial({ color: 0xd1a16b, roughness: 0.78 });
    for (const side of [-1, 1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.48, 0.1), braceMaterial);
      brace.position.set(0, 0.75, side * 0.674);
      brace.rotation.z = Math.PI / 4;
      brace.scale.x = 1.38;
      root.add(brace);
    }
  }

  private addBarrel(root: THREE.Group, orange: THREE.Material, metal: THREE.Material, white: THREE.Material) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.57, 1.75, 12, 1), orange);
    body.position.y = 0.88;
    root.add(body);

    for (const y of [0.26, 0.42, 1.28, 1.47]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(y < 0.5 ? 0.59 : 0.63, 0.055, 8, 16), metal);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      root.add(band);
    }

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.36, 0.04), white);
    stripe.position.set(0, 0.88, 0.58);
    stripe.rotation.z = -0.24;
    root.add(stripe);
    const stripeBack = stripe.clone();
    stripeBack.position.z = -0.58;
    stripeBack.rotation.y = Math.PI;
    root.add(stripeBack);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12), metal);
    cap.position.y = 1.77;
    root.add(cap);
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.035, 12), white);
    plug.position.set(0.22, 1.83, 0.08);
    root.add(plug);
  }

  private addBarrier(root: THREE.Group, stone: THREE.Material, orange: THREE.Material, white: THREE.Material) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 1.22), stone);
    base.position.y = 0.36;
    root.add(base);

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.48, 1.03), stone);
    top.position.y = 0.92;
    root.add(top);

    const stripeMaterial = [orange, white];
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.47, 0.035), stripeMaterial[i % 2]);
      stripe.position.set(-0.52 + i * 0.26, 0.93, 0.535);
      stripe.rotation.z = i % 2 === 0 ? -0.38 : 0.38;
      root.add(stripe);
    }
  }

  update(deltaTime: number, speed: number) {
    this.group.children.forEach((obstacle) => {
      obstacle.position.z += speed * deltaTime;
      if (obstacle.position.z > 10) obstacle.position.z = -50;
    });
  }

  getObstacles(): THREE.Object3D[] {
    return this.group.children;
  }

  reset() {
    this.group.children.forEach((obstacle, index) => {
      obstacle.position.z = this.startZ[index];
    });
  }
}

import * as THREE from 'three';

export class World {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;

  private readonly cameraTarget = new THREE.Vector3(0, 1.3, -8);
  private readonly fogColor = new THREE.Color(0xffc08b);
  private readonly dayColor = new THREE.Color(0x84c9df);
  private readonly sunsetColor = new THREE.Color(0xff9b72);

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = this.fogColor;
    this.scene.fog = new THREE.Fog(this.fogColor, 30, 115);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.position.set(0, 6.4, 12.5);
    this.camera.lookAt(this.cameraTarget);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    document.body.appendChild(this.renderer.domElement);

    const hemisphere = new THREE.HemisphereLight(0xd9f4ff, 0x613e37, 1.45);
    this.scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xffd2a2, 3.2);
    sun.position.set(-9, 16, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -18;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 55;
    sun.shadow.normalBias = 0.035;
    sun.target.position.set(0, 0, -12);
    this.scene.add(sun, sun.target);

    this.addSunset();
    this.addHills();
    this.addTrees();
    this.addClouds();
  }

  private addSunset() {
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 32, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe2a1, fog: false })
    );
    sun.position.set(0, 17, -88);
    this.scene.add(sun);

    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 32, 20),
      new THREE.MeshBasicMaterial({ color: 0xffb56b, transparent: true, opacity: 0.16, depthWrite: false, fog: false })
    );
    glow.position.copy(sun.position);
    this.scene.add(glow);
  }

  private addHills() {
    const material = new THREE.MeshStandardMaterial({ color: 0x8d686d, roughness: 1, flatShading: true });
    const farMaterial = new THREE.MeshStandardMaterial({ color: 0xc27975, roughness: 1, flatShading: true });
    for (let i = 0; i < 13; i++) {
      const radius = 11 + (i % 4) * 3;
      const hill = new THREE.Mesh(
        new THREE.IcosahedronGeometry(radius, 1),
        i % 2 === 0 ? material : farMaterial
      );
      hill.scale.y = 0.38 + (i % 3) * 0.09;
      hill.position.set(-70 + i * 12, 3 + (i % 4) * 2, -76 - (i % 3) * 9);
      hill.receiveShadow = true;
      this.scene.add(hill);
    }
  }

  private addTrees() {
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x503c39, roughness: 1, flatShading: true });
    const pineMaterials = [0x285e54, 0x33715b, 0x3d8061].map(
      (color) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true })
    );
    const roundMaterials = [0xff8b5b, 0xf4ac62, 0xd76d63].map(
      (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.94, flatShading: true })
    );

    for (let i = 0; i < 38; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const z = 18 - row * 6.2;
      const x = side * (9 + (row % 4) * 2.1);
      const scale = 0.76 + ((row * 17) % 7) * 0.075;
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale);
      tree.rotation.y = (row % 3) * 0.42;

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.28, 2.6, 6), trunkMaterial);
      trunk.position.y = 1.3;
      trunk.castShadow = true;
      tree.add(trunk);

      if (row % 3 === 0) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), roundMaterials[row % roundMaterials.length]);
        crown.scale.set(1, 1.12, 0.92);
        crown.position.y = 3.35;
        crown.castShadow = true;
        tree.add(crown);
        const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), roundMaterials[(row + 1) % roundMaterials.length]);
        crown2.position.set(0.65, 4.05, 0.1);
        crown2.castShadow = true;
        tree.add(crown2);
      } else {
        for (let tier = 0; tier < 3; tier++) {
          const pine = new THREE.Mesh(new THREE.ConeGeometry(1.3 - tier * 0.22, 2.15, 7), pineMaterials[(row + tier) % pineMaterials.length]);
          pine.position.y = 2.55 + tier * 1.12;
          pine.castShadow = true;
          tree.add(pine);
        }
      }
      this.scene.add(tree);
    }
  }

  private addClouds() {
    const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xfff1dd, transparent: true, opacity: 0.54, depthWrite: false, fog: false });
    for (let i = 0; i < 7; i++) {
      const cloud = new THREE.Group();
      const z = -45 - i * 8;
      const x = -33 + (i % 4) * 19;
      for (let puff = 0; puff < 4; puff++) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), cloudMaterial);
        mesh.scale.set(3.8 - (puff % 2) * 0.8, 1.15 + (puff % 2) * 0.24, 1.05);
        mesh.position.set((puff - 1.5) * 2.6, (puff % 2) * 0.5, 0);
        cloud.add(mesh);
      }
      cloud.position.set(x, 20 + (i % 3) * 2, z);
      this.scene.add(cloud);
    }
  }

  update(deltaTime: number) {
    const t = (Math.sin(Date.now() * 0.000045) + 1) * 0.5;
    const color = this.dayColor.clone().lerp(this.sunsetColor, 0.32 + t * 0.18);
    (this.scene.background as THREE.Color).copy(color);
    (this.scene.fog as THREE.Fog).color.copy(color);

    const cameraLag = Math.min(Math.max(deltaTime, 0), 0.05);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraTarget.x, 2.8, cameraLag);
    this.camera.lookAt(this.cameraTarget);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}

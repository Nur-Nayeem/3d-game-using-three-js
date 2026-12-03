import * as THREE from 'three';

export class Player {
  readonly mesh: THREE.Group;

  private readonly lanes = [-3, 0, 3];
  private currentLane = 1;
  private readonly moveSpeed = 19;
  private readonly gravity = 25;
  private readonly jumpForce = 12;
  private readonly body = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly groundY = 0.06;
  private velocityY = 0;
  private isGrounded = true;
  private animationTime = 0;
  private difficultyScale = 1;

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Group();
    this.mesh.position.set(0, this.groundY, 0);

    const skin = new THREE.MeshStandardMaterial({ color: 0xd99a73, roughness: 0.8 });
    const jacket = new THREE.MeshStandardMaterial({ color: 0xc94f31, roughness: 0.83 });
    const jacketLight = new THREE.MeshStandardMaterial({ color: 0xe16b43, roughness: 0.78 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x26344c, roughness: 0.9 });
    const pantsLight = new THREE.MeshStandardMaterial({ color: 0x34435b, roughness: 0.88 });
    const shoeMaterial = new THREE.MeshStandardMaterial({ color: 0xe4ded0, roughness: 0.72 });
    const soleMaterial = new THREE.MeshStandardMaterial({ color: 0x403b39, roughness: 0.9 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x382820, roughness: 0.96 });
    const eye = new THREE.MeshStandardMaterial({ color: 0x292729, roughness: 0.44 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xe9bd83, roughness: 0.62 });
    const backpack = new THREE.MeshStandardMaterial({ color: 0x28605a, roughness: 0.88 });
    const buckle = new THREE.MeshStandardMaterial({ color: 0xd9a34f, metalness: 0.42, roughness: 0.45 });

    // Torso and layered running jacket.
    const torso = this.shadowMesh(new THREE.CapsuleGeometry(0.34, 0.52, 7, 16), jacket);
    torso.position.y = 1.39;
    torso.scale.set(1, 1, 0.83);
    this.body.add(torso);

    const frontPanel = this.shadowMesh(new THREE.SphereGeometry(1, 18, 14), jacketLight);
    frontPanel.scale.set(0.25, 0.37, 0.08);
    frontPanel.position.set(0, 1.4, 0.285);
    this.body.add(frontPanel);

    const zipper = this.shadowMesh(new THREE.BoxGeometry(0.026, 0.54, 0.018), trim);
    zipper.position.set(0, 1.43, 0.354);
    this.body.add(zipper);

    for (const side of [-1, 1]) {
      const chestStripe = this.shadowMesh(new THREE.BoxGeometry(0.11, 0.045, 0.025), trim);
      chestStripe.position.set(side * 0.235, 1.57, 0.29);
      chestStripe.rotation.z = side * -0.22;
      this.body.add(chestStripe);

      const pocket = this.shadowMesh(new THREE.BoxGeometry(0.15, 0.14, 0.04), jacket);
      pocket.position.set(side * 0.2, 1.2, 0.292);
      this.body.add(pocket);
      const pocketZip = this.shadowMesh(new THREE.BoxGeometry(0.09, 0.018, 0.018), buckle);
      pocketZip.position.set(side * 0.2, 1.25, 0.32);
      this.body.add(pocketZip);
    }

    const collar = this.shadowMesh(new THREE.TorusGeometry(0.205, 0.055, 8, 20), jacketLight);
    collar.position.y = 1.78;
    collar.rotation.x = Math.PI / 2;
    this.body.add(collar);

    // Neck and head, with visible face features oriented toward the camera (+Z).
    const neck = this.shadowMesh(new THREE.CylinderGeometry(0.12, 0.145, 0.22, 12), skin);
    neck.position.y = 1.78;
    this.body.add(neck);

    const head = this.shadowMesh(new THREE.SphereGeometry(0.285, 24, 18), skin);
    head.scale.set(0.91, 1.1, 0.94);
    head.position.y = 2.1;
    this.body.add(head);

    const hairCap = this.shadowMesh(new THREE.SphereGeometry(0.29, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.57), hair);
    hairCap.scale.set(0.95, 1.08, 1);
    hairCap.position.y = 2.15;
    this.body.add(hairCap);

    const fringe = this.shadowMesh(new THREE.SphereGeometry(0.2, 16, 10), hair);
    fringe.scale.set(1.18, 0.36, 0.72);
    fringe.position.set(0, 2.13, 0.205);
    this.body.add(fringe);

    for (const side of [-1, 1]) {
      const ear = this.shadowMesh(new THREE.SphereGeometry(0.067, 10, 8), skin);
      ear.scale.set(0.7, 1, 0.68);
      ear.position.set(side * 0.26, 2.08, 0.005);
      this.body.add(ear);

      const eyeWhite = this.shadowMesh(new THREE.SphereGeometry(0.052, 12, 10), shoeMaterial);
      eyeWhite.scale.set(0.8, 1, 0.38);
      eyeWhite.position.set(side * 0.105, 2.12, 0.252);
      this.body.add(eyeWhite);
      const pupil = this.shadowMesh(new THREE.SphereGeometry(0.025, 10, 8), eye);
      pupil.scale.z = 0.55;
      pupil.position.set(side * 0.103, 2.115, 0.272);
      this.body.add(pupil);

      const brow = this.shadowMesh(new THREE.CapsuleGeometry(0.018, 0.06, 3, 6), hair);
      brow.position.set(side * 0.105, 2.19, 0.253);
      brow.rotation.z = side * -0.12;
      this.body.add(brow);
    }

    const nose = this.shadowMesh(new THREE.SphereGeometry(0.045, 10, 8), skin);
    nose.scale.set(0.72, 0.62, 0.8);
    nose.position.set(0, 2.045, 0.275);
    this.body.add(nose);

    const mouth = this.shadowMesh(new THREE.BoxGeometry(0.075, 0.012, 0.015), eye);
    mouth.position.set(0, 1.975, 0.261);
    this.body.add(mouth);

    // Backpack and shoulder straps add believable depth to the silhouette.
    const pack = this.shadowMesh(new THREE.BoxGeometry(0.55, 0.66, 0.25, 3, 3, 2), backpack);
    pack.position.set(0, 1.4, -0.31);
    this.body.add(pack);
    const packPocket = this.shadowMesh(new THREE.BoxGeometry(0.36, 0.23, 0.045), jacketLight);
    packPocket.position.set(0, 1.19, -0.46);
    this.body.add(packPocket);
    const packTop = this.shadowMesh(new THREE.BoxGeometry(0.42, 0.1, 0.29), trim);
    packTop.position.set(0, 1.78, -0.31);
    this.body.add(packTop);
    for (const side of [-1, 1]) {
      const strap = this.shadowMesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), trim);
      strap.position.set(side * 0.255, 1.42, 0.05);
      strap.rotation.z = side * -0.12;
      this.body.add(strap);
      const buckleMesh = this.shadowMesh(new THREE.BoxGeometry(0.09, 0.09, 0.045), buckle);
      buckleMesh.position.set(side * 0.24, 1.24, 0.265);
      this.body.add(buckleMesh);
    }

    // Articulated legs: geometry hangs below the hip pivots, so the run cycle bends naturally.
    this.leftLeg.position.set(-0.18, 0.99, 0);
    this.rightLeg.position.set(0.18, 0.99, 0);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      const thigh = this.shadowMesh(new THREE.CapsuleGeometry(0.17, 0.34, 6, 12), pants);
      thigh.position.y = -0.27;
      leg.add(thigh);
      const knee = this.shadowMesh(new THREE.SphereGeometry(0.155, 12, 10), pantsLight);
      knee.position.y = -0.51;
      leg.add(knee);
      const shin = this.shadowMesh(new THREE.CapsuleGeometry(0.115, 0.34, 6, 10), pants);
      shin.position.y = -0.72;
      leg.add(shin);
      const cuff = this.shadowMesh(new THREE.CylinderGeometry(0.125, 0.135, 0.07, 12), jacketLight);
      cuff.position.y = -0.56;
      leg.add(cuff);

      const outsole = this.shadowMesh(new THREE.BoxGeometry(0.32, 0.1, 0.48), soleMaterial);
      outsole.position.set(0, -0.99, 0.1);
      leg.add(outsole);
      const shoeUpper = this.shadowMesh(new THREE.SphereGeometry(0.18, 16, 12), shoeMaterial);
      shoeUpper.scale.set(0.9, 0.62, 1.35);
      shoeUpper.position.set(0, -0.92, 0.09);
      leg.add(shoeUpper);
      const toeCap = this.shadowMesh(new THREE.BoxGeometry(0.23, 0.085, 0.16), shoeMaterial);
      toeCap.position.set(0, -0.9, 0.25);
      leg.add(toeCap);
      for (let lace = 0; lace < 3; lace++) {
        const laceBar = this.shadowMesh(new THREE.BoxGeometry(0.12, 0.018, 0.025), pantsLight);
        laceBar.position.set(0, -0.83 - lace * 0.035, 0.13 - lace * 0.035);
        leg.add(laceBar);
      }
      this.mesh.add(leg);
    }

    // Shoulder pivots with two-piece sleeves and cuffs.
    this.leftArm.position.set(-0.38, 1.68, 0);
    this.rightArm.position.set(0.38, 1.68, 0);
    for (const [index, arm] of [this.leftArm, this.rightArm].entries()) {
      const sign = index === 0 ? -1 : 1;
      const shoulder = this.shadowMesh(new THREE.SphereGeometry(0.2, 16, 12), jacket);
      shoulder.position.set(sign * 0.05, 0, 0);
      shoulder.scale.set(1, 1.05, 0.92);
      arm.add(shoulder);

      const upperSleeve = this.shadowMesh(new THREE.CapsuleGeometry(0.14, 0.31, 6, 10), jacketLight);
      upperSleeve.position.set(sign * 0.08, -0.25, 0);
      upperSleeve.rotation.z = sign * -0.18;
      arm.add(upperSleeve);

      const forearm = this.shadowMesh(new THREE.CapsuleGeometry(0.105, 0.28, 6, 10), jacket);
      forearm.position.set(sign * 0.13, -0.52, 0.035);
      forearm.rotation.z = sign * -0.24;
      arm.add(forearm);

      const cuff = this.shadowMesh(new THREE.CylinderGeometry(0.105, 0.11, 0.1, 12), trim);
      cuff.position.set(sign * 0.15, -0.68, 0.035);
      cuff.rotation.z = sign * -0.24;
      arm.add(cuff);

      const hand = this.shadowMesh(new THREE.SphereGeometry(0.105, 14, 10), skin);
      hand.position.set(sign * 0.16, -0.79, 0.055);
      hand.scale.set(0.88, 1.1, 0.85);
      arm.add(hand);
      this.mesh.add(arm);
    }

    this.mesh.add(this.body);
    this.mesh.traverse((object) => {
      if (object instanceof THREE.Mesh) object.castShadow = true;
    });
    scene.add(this.mesh);
  }

  private shadowMesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  moveLeft() {
    if (this.currentLane > 0) this.currentLane--;
  }

  moveRight() {
    if (this.currentLane < this.lanes.length - 1) this.currentLane++;
  }

  jump() {
    if (!this.isGrounded) return;
    this.velocityY = this.jumpForce * this.difficultyScale;
    this.isGrounded = false;
  }

  update(deltaTime: number, gameSpeed = 12) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    this.difficultyScale = Math.min(Math.max(gameSpeed / 12, 1), 1.5);
    this.animationTime += dt * this.difficultyScale;

    const targetX = this.lanes[this.currentLane];
    const lateralError = targetX - this.mesh.position.x;
    this.mesh.position.x += lateralError * (1 - Math.exp(-this.moveSpeed * this.difficultyScale * dt));
    this.mesh.rotation.y = THREE.MathUtils.clamp(-lateralError * 0.075, -0.22, 0.22);

    if (!this.isGrounded) {
      this.velocityY -= this.gravity * this.difficultyScale * dt;
      this.mesh.position.y += this.velocityY * dt;
      if (this.mesh.position.y <= this.groundY) {
        this.mesh.position.y = this.groundY;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    const stride = this.isGrounded ? Math.sin(this.animationTime * 13) : 0.35;
    const bounce = this.isGrounded ? Math.abs(Math.sin(this.animationTime * 13)) * 0.045 : 0;
    this.body.position.y = bounce;
    this.body.rotation.z = this.isGrounded ? Math.sin(this.animationTime * 13) * 0.025 : -this.velocityY * 0.009;
    this.leftLeg.rotation.x = stride * 0.58;
    this.rightLeg.rotation.x = -stride * 0.58;
    this.leftArm.rotation.x = -stride * 0.42;
    this.rightArm.rotation.x = stride * 0.42;
  }

  reset() {
    this.currentLane = 1;
    this.mesh.position.set(0, this.groundY, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.velocityY = 0;
    this.isGrounded = true;
    this.animationTime = 0;
  }
}

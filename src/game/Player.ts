import * as THREE from 'three';

export class Player {
  readonly mesh: THREE.Group;
  private readonly visual = new THREE.Group();

  private readonly lanes = [-3, 0, 3];
  private currentLane = 1;
  private readonly moveSpeed = 19;
  private readonly gravity = 25;
  private readonly jumpForce = 12;
  private readonly body = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftKnee = new THREE.Group();
  private readonly rightKnee = new THREE.Group();
  private readonly leftFoot = new THREE.Group();
  private readonly rightFoot = new THREE.Group();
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

    const skin = new THREE.MeshStandardMaterial({ color: 0xd99a73, roughness: 0.8, flatShading: true });
    const jacket = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.94, flatShading: true });
    const jacketLight = new THREE.MeshStandardMaterial({ color: 0x252932, roughness: 0.92, flatShading: true });
    const pants = new THREE.MeshStandardMaterial({ color: 0xe6d9b8, roughness: 0.96, flatShading: true });
    const pantsLight = new THREE.MeshStandardMaterial({ color: 0xcdbf9e, roughness: 0.98, flatShading: true });
    const shoeMaterial = new THREE.MeshStandardMaterial({ color: 0xb87849, roughness: 0.88, flatShading: true });
    const hair = new THREE.MeshStandardMaterial({ color: 0x684020, roughness: 0.96, flatShading: true });
    const eye = new THREE.MeshStandardMaterial({ color: 0x292729, roughness: 0.44 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xd33727, roughness: 0.72 });

    // Torso and layered running jacket.
    const torso = this.shadowMesh(new THREE.CapsuleGeometry(0.36, 0.5, 7, 16), jacket);
    torso.position.y = 1.4;
    torso.scale.set(1, 1, 0.82);
    this.body.add(torso);

    const backPanel = this.shadowMesh(new THREE.SphereGeometry(1, 18, 14), jacketLight);
    backPanel.scale.set(0.26, 0.31, 0.065);
    backPanel.position.set(0, 1.4, -0.292);
    this.body.add(backPanel);

    const hem = this.shadowMesh(new THREE.TorusGeometry(0.29, 0.035, 8, 20), jacket);
    hem.position.y = 1.08;
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1, 0.78, 1);
    this.body.add(hem);

    const collar = this.shadowMesh(new THREE.TorusGeometry(0.19, 0.045, 8, 20), jacketLight);
    collar.position.y = 1.76;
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

    const headband = this.shadowMesh(new THREE.TorusGeometry(0.258, 0.047, 8, 24), trim);
    headband.position.y = 2.19;
    headband.rotation.x = Math.PI / 2;
    headband.scale.set(1, 0.96, 1);
    this.body.add(headband);

    const hairBack = this.shadowMesh(new THREE.SphereGeometry(0.28, 18, 14), hair);
    hairBack.scale.set(0.95, 0.82, 0.72);
    hairBack.position.set(0, 2.03, -0.105);
    this.body.add(hairBack);

    for (let spike = 0; spike < 11; spike++) {
      const angle = Math.PI * 0.12 + (spike / 10) * Math.PI * 0.76;
      const x = Math.cos(angle) * 0.23;
      const z = -0.16 - Math.sin(angle) * 0.12;
      const lock = this.shadowMesh(new THREE.ConeGeometry(0.09 + (spike % 3) * 0.012, 0.3 + (spike % 4) * 0.045, 6), hair);
      lock.position.set(x, 1.97 - (spike % 3) * 0.035, z);
      lock.rotation.z = Math.cos(angle) * 0.62;
      lock.rotation.x = -0.24;
      this.body.add(lock);
    }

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

    // Articulated legs: geometry hangs below the hip pivots, so the run cycle bends naturally.
    this.leftLeg.position.set(-0.18, 0.99, 0);
    this.rightLeg.position.set(0.18, 0.99, 0);
    const legParts = [
      { leg: this.leftLeg, knee: this.leftKnee, foot: this.leftFoot },
      { leg: this.rightLeg, knee: this.rightKnee, foot: this.rightFoot }
    ];
    for (const { leg, knee, foot } of legParts) {
      const upperTrouser = this.shadowMesh(new THREE.CapsuleGeometry(0.22, 0.34, 7, 14), pants);
      upperTrouser.scale.set(1, 1.08, 0.98);
      upperTrouser.position.y = -0.24;
      leg.add(upperTrouser);

      const kneeFold = this.shadowMesh(new THREE.SphereGeometry(0.19, 12, 10), pantsLight);
      kneeFold.scale.set(1.05, 0.42, 0.94);
      kneeFold.position.set(0, -0.46, 0.025);
      leg.add(kneeFold);

      knee.position.y = -0.47;
      leg.add(knee);
      const lowerTrouser = this.shadowMesh(new THREE.CapsuleGeometry(0.17, 0.34, 7, 12), pants);
      lowerTrouser.position.y = -0.19;
      knee.add(lowerTrouser);

      for (const y of [-0.36, -0.42]) {
        const cuffFold = this.shadowMesh(new THREE.TorusGeometry(0.13, 0.04, 7, 14), pantsLight);
        cuffFold.position.set(0, y, 0);
        cuffFold.rotation.x = Math.PI / 2;
        cuffFold.scale.set(1, 0.82, 1);
        knee.add(cuffFold);
      }

      foot.position.y = -0.45;
      knee.add(foot);
      const footShape = this.shadowMesh(new THREE.SphereGeometry(0.16, 16, 12), skin);
      footShape.scale.set(0.88, 0.62, 1.45);
      footShape.position.set(0, -0.035, 0.105);
      foot.add(footShape);
      const toes = this.shadowMesh(new THREE.SphereGeometry(0.11, 12, 8), skin);
      toes.scale.set(1, 0.58, 0.82);
      toes.position.set(0, -0.04, 0.25);
      foot.add(toes);

      this.visual.add(leg);
    }

    // Shoulder pivots with two-piece sleeves and cuffs.
    this.leftArm.position.set(-0.38, 1.68, 0);
    this.rightArm.position.set(0.38, 1.68, 0);
    for (const [index, arm] of [this.leftArm, this.rightArm].entries()) {
      const sign = index === 0 ? -1 : 1;
      const shoulder = this.shadowMesh(new THREE.SphereGeometry(0.2, 16, 12), skin);
      shoulder.position.set(sign * 0.05, 0, 0);
      shoulder.scale.set(1, 1.05, 0.92);
      arm.add(shoulder);

      const upperArm = this.shadowMesh(new THREE.CapsuleGeometry(0.125, 0.31, 6, 12), skin);
      upperArm.position.set(sign * 0.08, -0.25, 0);
      upperArm.rotation.z = sign * -0.18;
      arm.add(upperArm);

      const forearm = this.shadowMesh(new THREE.CapsuleGeometry(0.09, 0.31, 6, 12), skin);
      forearm.position.set(sign * 0.13, -0.52, 0.035);
      forearm.rotation.z = sign * -0.24;
      arm.add(forearm);

      if (index === 0) {
        const wristBand = this.shadowMesh(new THREE.CylinderGeometry(0.102, 0.102, 0.13, 14), trim);
        wristBand.position.set(sign * 0.15, -0.68, 0.035);
        wristBand.rotation.z = sign * -0.24;
        arm.add(wristBand);
      }

      const hand = this.shadowMesh(new THREE.SphereGeometry(0.105, 14, 10), skin);
      hand.position.set(sign * 0.16, -0.79, 0.055);
      hand.scale.set(0.88, 1.1, 0.85);
      arm.add(hand);
      this.visual.add(arm);
    }

    this.visual.rotation.y = Math.PI;
    this.visual.add(this.body);
    this.mesh.add(this.visual);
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

    const phase = this.animationTime * 14;
    const stride = this.isGrounded ? Math.sin(phase) : 0.12;
    const leftLift = Math.max(0, Math.sin(phase));
    const rightLift = Math.max(0, Math.sin(phase + Math.PI));
    const bounce = this.isGrounded ? (0.025 + Math.abs(Math.sin(phase)) * 0.04) : 0;
    this.body.position.y = bounce;
    this.body.rotation.x = this.isGrounded ? -0.075 + stride * 0.035 : -0.12;
    this.body.rotation.z = this.isGrounded ? Math.sin(phase) * 0.018 : -this.velocityY * 0.006;
    this.leftLeg.rotation.x = stride * 0.72;
    this.rightLeg.rotation.x = -stride * 0.72;
    this.leftKnee.rotation.x = leftLift * 0.82;
    this.rightKnee.rotation.x = rightLift * 0.82;
    this.leftFoot.rotation.x = -leftLift * 0.3;
    this.rightFoot.rotation.x = -rightLift * 0.3;
    this.leftArm.rotation.x = -stride * 0.52;
    this.rightArm.rotation.x = stride * 0.52;
  }

  reset() {
    this.currentLane = 1;
    this.mesh.position.set(0, this.groundY, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.leftKnee.rotation.set(0, 0, 0);
    this.rightKnee.rotation.set(0, 0, 0);
    this.leftFoot.rotation.set(0, 0, 0);
    this.rightFoot.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.velocityY = 0;
    this.isGrounded = true;
    this.animationTime = 0;
  }
}
